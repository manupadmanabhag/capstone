import { useEffect, useId, useRef, useState, type FormEvent } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import {
  acceptDraft,
  startPrep,
  type Attendee,
  type Claim,
  type DoneStatus,
  type Intake,
} from "./api"

const PREP_TIMEOUT_MS = 60_000

type Status = "idle" | "running" | "done" | "error"

type AttendeeRow = Attendee & { key: string }

type FieldErrors = {
  account?: string
  objective?: string
  attendee?: string
  emails: Record<string, string>
}

const emptyErrors: FieldErrors = { emails: {} }

function blankAttendee(key: string): AttendeeRow {
  return { key, name: "", title: "", company: "", work_email: "" }
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function formatElapsed(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${seconds.toString().padStart(2, "0")}`
}

function hasSource(claim: Claim): claim is Claim & { source_uri: string } {
  return typeof claim.source_uri === "string" && claim.source_uri.trim() !== ""
}

function attendeeLine(attendee: Attendee) {
  return [attendee.name, attendee.title, attendee.company, attendee.work_email]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ")
}

function toIntake(account: string, objective: string, rows: AttendeeRow[]): Intake {
  return {
    account: account.trim(),
    objective: objective.trim(),
    attendees: rows.map(({ name, title, company, work_email }) => ({
      name: name.trim(),
      title: title.trim(),
      company: company.trim(),
      work_email: work_email.trim(),
    })),
  }
}

function newMeetingId() {
  const bytes = crypto.getRandomValues(new Uint8Array(4))
  return `mtg_${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`
}

const screenName: Record<Status, string> = {
  idle: "Intake",
  running: "Running",
  done: "Brief",
  error: "Error",
}

export function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const formId = useId()
  const accountRef = useRef<HTMLInputElement>(null)
  const objectiveRef = useRef<HTMLTextAreaElement>(null)
  const nameRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const emailRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const runToken = useRef(0)
  const rowSeq = useRef(1)
  const abortRef = useRef<AbortController | null>(null)

  const [account, setAccount] = useState("")
  const [objective, setObjective] = useState("")
  const [rows, setRows] = useState<AttendeeRow[]>(() => [blankAttendee("row-1")])
  const [errors, setErrors] = useState<FieldErrors>(emptyErrors)
  const [status, setStatus] = useState<Status>("idle")
  const [meetingId, setMeetingId] = useState<string | null>(null)
  const [runId, setRunId] = useState("")
  const [result, setResult] = useState<DoneStatus | null>(null)
  const [errorMessage, setErrorMessage] = useState("")
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [accepted, setAccepted] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (status !== "running") return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [status])

  useEffect(() => {
    if (status !== "running") return
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", onLeave)
    return () => window.removeEventListener("beforeunload", onLeave)
  }, [status])

  useEffect(() => {
    const desired =
      status === "idle" || meetingId === null ? "/meetings/new" : `/meetings/${meetingId}`
    if (location.pathname !== desired) {
      navigate(desired, { replace: true })
    }
  }, [location.pathname, meetingId, navigate, status])

  function resetToIdle(clearFields: boolean) {
    runToken.current += 1
    abortRef.current?.abort()
    abortRef.current = null
    setStatus("idle")
    setResult(null)
    setErrorMessage("")
    setStartedAt(null)
    setAccepted(false)
    setMeetingId(null)
    setRunId("")
    setErrors(emptyErrors)
    if (clearFields) {
      rowSeq.current += 1
      setAccount("")
      setObjective("")
      setRows([blankAttendee(`row-${rowSeq.current}`)])
    }
  }

  function onReset() {
    resetToIdle(status === "idle")
  }

  function addAttendee() {
    rowSeq.current += 1
    setRows((current) => [...current, blankAttendee(`row-${rowSeq.current}`)])
  }

  function removeAttendee(key: string) {
    setRows((current) => {
      if (current.length === 1) {
        return [blankAttendee(current[0].key)]
      }
      return current.filter((row) => row.key !== key)
    })
    setErrors((current) => {
      const emails = { ...current.emails }
      delete emails[key]
      return { ...current, emails }
    })
  }

  function updateRow(key: string, field: keyof Attendee, value: string) {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    )
  }

  function validate() {
    const next: FieldErrors = { emails: {} }
    if (account.trim() === "") next.account = "Account is required."
    if (objective.trim() === "") next.objective = "Meeting objective is required."
    if (!rows.some((row) => row.name.trim() !== "")) {
      next.attendee = "Add at least one attendee name."
    }
    for (const row of rows) {
      const email = row.work_email.trim()
      if (email !== "" && !isEmail(email)) {
        next.emails[row.key] = "Work email must be an email address, or leave it blank."
      }
    }
    setErrors(next)
    if (next.account) accountRef.current?.focus()
    else if (next.objective) objectiveRef.current?.focus()
    else if (next.attendee) nameRefs.current[rows[0].key]?.focus()
    else {
      const emailKey = rows.find((row) => next.emails[row.key])?.key
      if (emailKey) emailRefs.current[emailKey]?.focus()
    }
    return !next.account && !next.objective && !next.attendee && Object.keys(next.emails).length === 0
  }

  async function runPrep(token: number, meetingId: string) {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const timer = window.setTimeout(() => controller.abort(), PREP_TIMEOUT_MS)
    setMeetingId(meetingId)
    setRunId("")
    setResult(null)
    setErrorMessage("")
    setErrors(emptyErrors)
    setStartedAt(Date.now())
    setNow(Date.now())
    setAccepted(false)
    setStatus("running")
    try {
      const next = await startPrep(
        { meeting_id: meetingId, ...toIntake(account, objective, rows) },
        controller.signal,
      )
      if (runToken.current !== token) return
      if (next.status === "done") {
        setResult(next)
        setRunId(next.run_id)
        setStatus("done")
        return
      }
      setErrorMessage(next.message)
      setRunId(next.run_id)
      setStatus("error")
    } catch {
      if (runToken.current !== token) return
      setErrorMessage("The prep request did not finish.")
      setStatus("error")
    } finally {
      window.clearTimeout(timer)
      if (runToken.current === token) setStartedAt(null)
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status !== "idle") return
    if (!validate()) return
    const token = runToken.current + 1
    runToken.current = token
    void runPrep(token, newMeetingId())
  }

  function onRetry() {
    const token = runToken.current + 1
    runToken.current = token
    void runPrep(token, meetingId ?? newMeetingId())
  }

  const elapsed = startedAt === null ? "0:00" : formatElapsed(now - startedAt)
  const names = rows.map((row) => row.name.trim()).filter(Boolean)

  return (
    <main className="wrap">
      <p className="product">Meeting Enablement Assistant</p>
      <p className="screen-name">{screenName[status]}</p>
      <p className="status">
        <span>{status}</span>
        {meetingId ? <span className="trace-id"> {meetingId}</span> : null}
        {runId ? <span className="trace-id"> {runId}</span> : null}
      </p>
      <div className="live" aria-live="polite">
        {status === "running" ? "Preparing brief" : ""}
      </div>

      {status === "idle" ? (
        <form onSubmit={onSubmit} noValidate>
          <div className="field">
            <label htmlFor={`${formId}-account`}>Account</label>
            <input
              id={`${formId}-account`}
              ref={accountRef}
              value={account}
              autoComplete="organization"
              aria-invalid={errors.account ? true : undefined}
              aria-describedby={errors.account ? `${formId}-account-error` : undefined}
              onChange={(event) => setAccount(event.target.value)}
            />
            {errors.account ? (
              <p id={`${formId}-account-error`} className="field-error">
                {errors.account}
              </p>
            ) : null}
          </div>
          <div className="field">
            <label htmlFor={`${formId}-objective`}>Meeting objective</label>
            <textarea
              id={`${formId}-objective`}
              ref={objectiveRef}
              value={objective}
              rows={4}
              aria-invalid={errors.objective ? true : undefined}
              aria-describedby={errors.objective ? `${formId}-objective-error` : undefined}
              onChange={(event) => setObjective(event.target.value)}
            />
            {errors.objective ? (
              <p id={`${formId}-objective-error`} className="field-error">
                {errors.objective}
              </p>
            ) : null}
          </div>
          <p className="hint">Business contact only: name, title, company, work email.</p>
          {rows.map((row, index) => {
            const emailError = errors.emails[row.key]
            const nameError = index === 0 ? errors.attendee : undefined
            return (
              <div className="attendee" key={row.key}>
                <div className="field">
                  <label htmlFor={`${formId}-name-${row.key}`}>Name</label>
                  <input
                    id={`${formId}-name-${row.key}`}
                    ref={(node) => {
                      nameRefs.current[row.key] = node
                    }}
                    value={row.name}
                    autoComplete="name"
                    aria-invalid={nameError ? true : undefined}
                    aria-describedby={nameError ? `${formId}-name-error` : undefined}
                    onChange={(event) => updateRow(row.key, "name", event.target.value)}
                  />
                  {nameError ? (
                    <p id={`${formId}-name-error`} className="field-error">
                      {nameError}
                    </p>
                  ) : null}
                </div>
                <div className="field">
                  <label htmlFor={`${formId}-title-${row.key}`}>Title</label>
                  <input
                    id={`${formId}-title-${row.key}`}
                    value={row.title}
                    autoComplete="organization-title"
                    onChange={(event) => updateRow(row.key, "title", event.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`${formId}-company-${row.key}`}>Company</label>
                  <input
                    id={`${formId}-company-${row.key}`}
                    value={row.company}
                    autoComplete="organization"
                    onChange={(event) => updateRow(row.key, "company", event.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`${formId}-email-${row.key}`}>Work email</label>
                  <input
                    id={`${formId}-email-${row.key}`}
                    ref={(node) => {
                      emailRefs.current[row.key] = node
                    }}
                    type="email"
                    inputMode="email"
                    value={row.work_email}
                    autoComplete="email"
                    aria-invalid={emailError ? true : undefined}
                    aria-describedby={emailError ? `${formId}-email-error-${row.key}` : undefined}
                    onChange={(event) => updateRow(row.key, "work_email", event.target.value)}
                  />
                  {emailError ? (
                    <p id={`${formId}-email-error-${row.key}`} className="field-error">
                      {emailError}
                    </p>
                  ) : null}
                </div>
                <button type="button" onClick={() => removeAttendee(row.key)}>
                  Remove
                </button>
              </div>
            )
          })}
          <div className="actions">
            <button type="button" onClick={addAttendee}>
              Add attendee
            </button>
            <button className="primary" type="submit">
              Run prep
            </button>
            <button type="button" onClick={onReset}>
              Reset
            </button>
          </div>
        </form>
      ) : null}

      {status === "running" ? (
        <section>
          <div className="summary">
            <p>{account.trim()}</p>
            <p>{objective.trim()}</p>
            <p>{names.join(", ")}</p>
          </div>
          <p className="task">Preparing brief.</p>
          <p className="elapsed">{elapsed}</p>
          <p className="reassurance">Nothing is sent. This only drafts a brief.</p>
          <p className="slo">Usually under 45 seconds.</p>
          <div className="actions">
            <button className="primary" type="button" disabled>
              Run prep
            </button>
            <button type="button" onClick={onReset}>
              Reset
            </button>
          </div>
        </section>
      ) : null}

      {status === "done" && result ? (
        <Brief
          result={result}
          intake={toIntake(account, objective, rows)}
          accepted={accepted}
          onAccept={() => {
            void acceptDraft(result.run_id).then((next) => {
              if (next === "accepted") setAccepted(true)
            })
          }}
          onReset={onReset}
        />
      ) : null}

      {status === "error" ? (
        <section className="error-panel">
          <p>
            Prep did not finish. Nothing was sent. Your intake is still here.
            {errorMessage ? ` ${errorMessage}` : ""}
          </p>
          <div className="actions">
            <button type="button" onClick={onRetry}>
              Retry prep
            </button>
            <button type="button" onClick={onReset}>
              Reset
            </button>
          </div>
        </section>
      ) : null}
    </main>
  )
}

function Brief({
  result,
  intake,
  accepted,
  onAccept,
  onReset,
}: {
  result: DoneStatus
  intake: Intake
  accepted: boolean
  onAccept: () => void
  onReset: () => void
}) {
  const cited = result.claims.filter(hasSource)
  const unverified = result.claims.filter((claim) => !hasSource(claim))
  const showGap =
    typeof result.cited_claim_count === "number" &&
    typeof result.factual_claim_count === "number"
  const lines = intake.attendees.map(attendeeLine).filter(Boolean)

  return (
    <article>
      {result.search_failure ? (
        <div className="banner" role="status">
          <p>
            Public search did not complete. Claims without a source are unverified or omitted. No
            source links were added.
          </p>
          <button type="button" onClick={onReset}>
            Reset
          </button>
        </div>
      ) : null}
      <h1>{intake.account}</h1>
      <p className="objective">Objective: {intake.objective}</p>
      <h2>Facts</h2>
      {cited.length === 0 ? <p>No cited public facts.</p> : null}
      {cited.map((claim) => (
        <ClaimWithCitation key={claim.source_uri + claim.claim_text} claim={claim} />
      ))}
      {result.suggestions.length > 0 ? (
        <>
          <h2>Suggestions — not facts</h2>
          {result.suggestions.map((suggestion) => (
            <div className="block suggestion" key={suggestion}>
              <p className="kicker">Suggestion</p>
              <p>{suggestion}</p>
            </div>
          ))}
        </>
      ) : null}
      {unverified.length > 0 ? (
        <>
          <h2>Unverified — not presented as fact</h2>
          {unverified.map((claim) => (
            <div className="block unverified" key={claim.claim_text}>
              <p className="kicker">Unverified</p>
              <p>{claim.claim_text}</p>
            </div>
          ))}
        </>
      ) : null}
      {showGap ? (
        <p className="gap">
          Cited {result.cited_claim_count} of {result.factual_claim_count} factual claims. The rest
          are unverified or omitted.
        </p>
      ) : null}
      <h2>From your intake</h2>
      <dl className="intake">
        {lines.map((line, index) => (
          <div className="intake-row" key={`${line}-${index}`}>
            <dt>Attendee</dt>
            <dd>{line}</dd>
          </div>
        ))}
      </dl>
      {accepted ? <p className="reassurance">You accepted this draft. Nothing was sent.</p> : null}
      <div className="actions">
        <button className="primary" type="button" onClick={onAccept} disabled={accepted}>
          Accept draft
        </button>
        {result.search_failure ? null : (
          <button type="button" onClick={onReset}>
            Reset
          </button>
        )}
      </div>
    </article>
  )
}

function ClaimWithCitation({ claim }: { claim: Claim & { source_uri: string } }) {
  const uri = claim.source_uri.trim()
  return (
    <div className="claim">
      <p>{claim.claim_text}</p>
      <p className="source">
        <a href={uri} target="_blank" rel="noopener noreferrer">
          {uri} <span className="newtab">(opens in a new tab)</span>
        </a>
      </p>
    </div>
  )
}
