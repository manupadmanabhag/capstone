export type Attendee = {
  name: string
  title: string
  company: string
  work_email: string
}

export type Intake = {
  account: string
  objective: string
  attendees: Attendee[]
}

export type Claim = {
  claim_text: string
  source_uri?: string
}

export type RunIds = {
  meeting_id: string
  run_id: string
}

export type IdleStatus = {
  status: "idle"
}

export type RunningStatus = {
  status: "running"
  meeting_id: string
  run_id: string
}

export type DoneStatus = {
  status: "done"
  meeting_id: string
  run_id: string
  search_failure: boolean
  brief: string
  account: string
  objective: string
  attendees: Attendee[]
  claims: Claim[]
  suggestions: string[]
  cited_claim_count: number
  factual_claim_count: number
}

export type ErrorStatus = {
  status: "error"
  meeting_id: string
  run_id: string
  recoverable: true
  message: string
}

export type RunStatus = IdleStatus | RunningStatus | DoneStatus | ErrorStatus

export const MEETING_ID = "mtg_dummy_001"
export const RUN_OK = "run_dummy_001"
export const RUN_ERROR = "run_dummy_error"

const calls = new Map<string, number>()

let forceError = false
let searchFailure = false

export function setForceError(value: boolean) {
  forceError = value
}

export function setSearchFailure(value: boolean) {
  searchFailure = value
}

export function startRun(intake: Intake): RunIds {
  void intake
  const run_id = forceError ? RUN_ERROR : RUN_OK
  calls.set(run_id, 0)
  return { meeting_id: MEETING_ID, run_id }
}

export function clearErrorScript(): RunIds {
  forceError = false
  calls.set(RUN_OK, 0)
  calls.delete(RUN_ERROR)
  return { meeting_id: MEETING_ID, run_id: RUN_OK }
}

function donePayload(): DoneStatus {
  return {
    status: "done",
    meeting_id: MEETING_ID,
    run_id: RUN_OK,
    search_failure: searchFailure,
    brief: "Northwind Analytical pre-meeting brief. Not rendered.",
    account: "Northwind Analytical",
    objective:
      "Confirm whether their ops team will pilot an onboarding workflow this quarter.",
    attendees: [
      {
        name: "Priya Shah",
        title: "VP Operations",
        company: "Northwind Analytical",
        work_email: "priya.shah@northwind.example",
      },
    ],
    claims: [
      {
        claim_text:
          "Northwind Analytical describes itself as a supply-chain analytics vendor.",
        source_uri: "https://example.com/northwind-about",
      },
      {
        claim_text: "A 2024 company post says the operations group sits in Austin.",
        source_uri: "https://example.com/northwind-ops-post",
      },
      {
        claim_text: "The operations budget increased this year.",
      },
    ],
    suggestions: [
      "Ask how they measure time-to-productivity for new operations hires.",
    ],
    cited_claim_count: 2,
    factual_claim_count: 4,
  }
}

export function getRunStatus(run_id: string): RunStatus {
  if (run_id === RUN_ERROR) {
    return {
      status: "error",
      meeting_id: MEETING_ID,
      run_id: RUN_ERROR,
      recoverable: true,
      message: "The prep stub stopped before a brief.",
    }
  }
  if (run_id !== RUN_OK) {
    return { status: "idle" }
  }
  const next = (calls.get(RUN_OK) ?? 0) + 1
  calls.set(RUN_OK, next)
  if (next === 1) {
    return { status: "running", meeting_id: MEETING_ID, run_id: RUN_OK }
  }
  return donePayload()
}

if (import.meta.env.DEV) {
  window.__prepStub = { setForceError, setSearchFailure }
}
