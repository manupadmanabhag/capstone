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

export type PrepRequest = Intake & {
  meeting_id: string
}

export type Claim = {
  claim_text: string
  source_uri?: string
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function isDone(value: unknown): value is DoneStatus {
  if (!isRecord(value) || value.status !== "done") return false
  return (
    typeof value.meeting_id === "string" &&
    typeof value.run_id === "string" &&
    typeof value.brief === "string" &&
    Array.isArray(value.claims) &&
    Array.isArray(value.suggestions)
  )
}

function isError(value: unknown): value is ErrorStatus {
  if (!isRecord(value) || value.status !== "error") return false
  return typeof value.message === "string"
}

export async function acceptDraft(runId: string): Promise<"accepted" | ErrorStatus> {
  const fallback: ErrorStatus = {
    status: "error",
    meeting_id: "",
    run_id: runId,
    recoverable: true,
    message: "The draft was not accepted.",
  }
  let response: Response
  try {
    response = await fetch(`/prep/${runId}/accept`, { method: "POST" })
  } catch {
    return fallback
  }
  const body: unknown = await response.json().catch(() => null)
  if (isRecord(body) && body.status === "accepted" && body.effect === "nothing_sent") {
    return "accepted"
  }
  if (isError(body)) {
    return {
      status: "error",
      meeting_id: typeof body.meeting_id === "string" ? body.meeting_id : "",
      run_id: typeof body.run_id === "string" ? body.run_id : runId,
      recoverable: true,
      message: body.message,
    }
  }
  return fallback
}

export async function startPrep(
  intake: PrepRequest,
  signal: AbortSignal,
): Promise<DoneStatus | ErrorStatus> {
  const fallback: ErrorStatus = {
    status: "error",
    meeting_id: intake.meeting_id,
    run_id: "",
    recoverable: true,
    message: "The prep request did not finish.",
  }
  let response: Response
  try {
    response = await fetch("/prep", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(intake),
      signal,
    })
  } catch {
    return fallback
  }
  const body: unknown = await response.json().catch(() => null)
  if (isDone(body)) return body
  if (isError(body)) {
    return {
      status: "error",
      meeting_id: typeof body.meeting_id === "string" ? body.meeting_id : intake.meeting_id,
      run_id: typeof body.run_id === "string" ? body.run_id : "",
      recoverable: true,
      message: body.message,
    }
  }
  return fallback
}
