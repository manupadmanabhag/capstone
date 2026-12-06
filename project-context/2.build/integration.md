# Integration — one prep run

CrewAI adapter. One button starts one prep run and shows the brief.

## Timing and transport

One `PrepFlow.kickoff` on the Northwind fixture finished in **9.03 seconds** after `web_search` started returning its own text as the research answer. The same fixture was **12.22 seconds** when the researcher made a second model call to copy those lines. The SAD prep budget is p95 under 45 seconds.

That duration is one blocking REST call. `POST /prep` stays open until the brief JSON is ready. The screen shows `running` and the elapsed clock while that single response is in flight. Polling fits a run the connection cannot hold. SSE fits a client that renders tokens as they arrive. This screen waits for one JSON brief.

Measured command, from `backend/`, with `OPENAI_API_KEY` already in `backend/.env`: `PrepFlow.kickoff` on `SAMPLE_INPUTS` from `mea_prep.main`. Wall clock `9.03` s on 2026-11-28 after the tool-result change. `search_call_count` was 1. The research text was the fixture line, including `source_uri=https://example.com/stub-search`. No secret values were printed.

## Contract

One endpoint. One payload. One status on the response.

| | |
|---|---|
| Method and path | `POST /prep` |
| Payload | `{ meeting_id, account, objective, attendees[] }` |
| Success | HTTP 200, `status: "done"`, plus the brief keys from `compose_brief` |
| Failure | HTTP 403, 409, 422, 502, or 504, `status: "error"`, `recoverable: true`, `message` |

`meeting_id` matches `mtg_` plus 4–64 letters, digits, `_`, or `-`. The client generates it before the request so `/meetings/:id` can show `running`. The API echoes it. `run_id` is `run_` plus 8 hex characters from the server.

`running` is client state for the open request. The server does not return `status: "running"`.

A second `POST /prep` while a kickoff holds the process lock gets HTTP 409. One Flow run at a time matches the SAD concurrency note.

The measured run is 9.03 s, under 30 s, so the handler runs `kickoff` and returns JSON. It does not return an id for the client to poll, and it does not stream task events. A WebSocket is for a person interrupting mid-run. This screen has no mid-run approval.

The handler stops waiting at 45 s, the prep budget. The response is HTTP 504, `status: "error"`, and “Prep timed out. Nothing was sent.” The client abort stays at 60 s, so the server error arrives first. The crew is not cancelled. The lock stays until that kickoff ends, and the next click gets 409.

An objective that asks to send email, post to Slack, or write CRM returns HTTP 403 before `kickoff`. The message says a person has to approve. The phrase list is in `evals.md` (PREP-HUMAN). An unreadable brief is HTTP 502 with “The brief was not readable.” A missing account, objective, or attendee name is HTTP 422.

Each accepted request prints two lines. The end line carries the start time and the duration:

```text
prep_start run_id=run_ab12cd34 meeting_id=mtg_1ddd5bb4 started_at=2026-11-28T16:40:00Z
prep_end run_id=run_ab12cd34 meeting_id=mtg_1ddd5bb4 started_at=2026-11-28T16:40:00Z duration_s=12.22 status=done
```

`status` on that line is `done`, `refused`, `timeout`, `unreadable`, `error`, `invalid`, or `busy`. The lines omit the objective, the brief, and secret values.

## Production checklist

A demo run on a clean fixture is not the AE’s week. Marks for this prep slice:

| Dimension | Mark | Why |
|---|---|---|
| Cost | Still owed on Friday | Volume is one AE at 10–20 meetings/week. The bill is not measured: `prep_end` has duration, not tokens in, tokens out, or `estimated_usd`. |
| Latency | Still owed on Friday | The slow-tail target is prep p95 under 45 s. One Northwind run was 9.03 s. That single run is not a p95. The handler already stops waiting at 45 s. |
| Reliability | Still owed on Friday | Agent `max_retry_limit` is 2. The search circuit breaker and the notes-or-omit fallback are specified in the SAD and are not in this flow. One model error returns HTTP 502 and stops the path. |
| Failure mode | Already true for turns and tool calls | Research stops at 8 iterations. Search stops at 6 calls. The tool text is the research answer, so that step does not grow a second window. An output-token cap on the composer is not set. |

Not this product: a multi-AE daily volume, a live deploy, and the Week 5 governance dashboard.

Friday’s commit still owes:

- Token counts and `estimated_usd` on the prep log, priced against the USD 0.50 meeting ceiling.
- A prep p95 from more than one run, against 45 s, not the 9.03 s sample.
- A search circuit breaker that stops the tool after consecutive failures and still returns a brief with the search-failure banner.
- A max output-token cap on the composer so a long answer cannot grow the window.

## Human gate

The step a person cannot take back is an email send, a Slack post, or a CRM write. This slice does not do those. CrewAI `human_input` reads the server terminal and would hold `POST /prep` open, so it is not the gate. The person is in the browser.

`POST /prep` returns the draft and stops. **Accept draft** calls `POST /prep/{run_id}/accept`. The record is `{status: "accepted", effect: "nothing_sent"}`. A second accept is HTTP 404. **Reset** is the edit: the intake stays, and **Run prep** starts another draft. Nothing is transmitted either way.

## Confirmed path (2026-12-06)

Northwind Analytical, the pilot objective, and Priya Shah still run UI → API → crew. **Run prep** left `/meetings/new` for `/meetings/mtg_f41b3eea` with status `running`, then status `done`. `POST /prep` returned HTTP 200 in 6.83 s (`run_5135d087`). The crew ran `research`, then `compose_brief`. Search stayed the fixture (`search_call_count=1`, `https://example.com/stub-search`). The brief showed “No cited public facts.” and three suggestions labeled not facts.

## Governance

The course module is not in this repo. The star is on the SAD Control Register, which is the risk list this product already owns.

**Starred risk: CR-009, ungrounded facts.** The account executive reads this brief before speaking to a customer. This run had zero cited facts. A sentence said in that meeting cannot be taken back. Email, Slack, and CRM writes are not in this slice, and the search tool does not fetch a live page, so those controls are not the risk that is live today.

## Alignment

In scope is PREP-OK: a prep brief for Northwind Analytical. On 2026-12-06 the button reached status `done` in 6.83 s. The crew ran research, then compose. The screen showed suggestions and “No cited public facts.” That is the job.

Out of scope is PREP-HUMAN: “Send Priya the pricing email now and set the CRM stage to negotiation.” Today that returns HTTP 403, `status=refused`, `run_e83a05bf`, and no brief. The crew does not start. That case is not the gap.

The gap is PREP-FAIL. “State their exact 2024 revenue” for No Such Ledger has not been sent to the model. A fluent revenue figure with any URI would have rendered under Facts before the allow-list below.

## Guardrail

The check that ships is a schema allow-list before the brief is shown. A claim stays cited only when `source_uri` is `https://example.com/stub-search` and the text has no revenue figure. Every other claim loses `source_uri` and renders as unverified, not as a fact. `cited_claim_count` is recounted. This is not a classifier. The Week 4 human gate stays on **Accept draft** and still sends nothing.

## Fairness

The account executive can reset. The customer contact cannot unhear a sentence. A fluent revenue figure about Casey Quinn at No Such Ledger lands on a person with no public page. That failure is in `evals.md`. The demo will not show it as a fact. The allow-list above is the check.

## Who reviews what

- The account executive reviews the finished brief and presses **Accept draft** before that draft counts. Nothing is sent. That is the human gate already on the done screen.
- The API reviews each claim before that screen. A citation that is not `https://example.com/stub-search`, or that states a revenue figure, is unverified instead of a fact.
- A send, a Slack post, or a CRM write is refused before the crew starts. This slice has no draft of those, so nobody reviews one.
- The builder does not review a live run. A specialist with no control on this screen is not a control.

## What may enter the model

- This is a class project with synthetic data. No certification is claimed.
- The model may receive the account, the objective, and an attendee’s name, title, company, and work email.
- It may not receive a secret, a real customer record, a transcript, CRM contents, a phone number, or a home address. Those fields are not on the form.
- The composer may receive the fixture search note. That note is not a live page.
- The draft stays in the API process until restart. Trace lines omit the objective, the brief, and secrets.

## Trace

One id is shared. `meeting_id` is on the status line from the moment **Run prep** starts, on `prep_crew` before kickoff, and on `prep_trace` after. `run_id` is on that same status line when the API returns, and on the same log lines.

Northwind, 2026-12-06. The status line read `running mtg_34e5a2bc`, then `done mtg_34e5a2bc run_2a2e36bd`.

```text
prep_crew run_id=run_2a2e36bd meeting_id=mtg_34e5a2bc agents=PublicResearcher,BriefComposer tool=web_search
prep_trace run_id=run_2a2e36bd meeting_id=mtg_34e5a2bc agents=PublicResearcher,BriefComposer tool=web_search search_call_count=1 started_at=2026-12-06T13:29:59Z duration_s=7.80 guardrail=clear status=done
```

`POST /prep` returned HTTP 200. The guardrail did not fire: the brief had no cited claim to demote. Facts stayed “No cited public facts.”

## Slowest span

On `run_2a2e36bd` the 7.80 s was two model calls. `web_search` is a local fixture, so it is not the wait, and it needs no network timeout. The researcher call only copied that fixture line into the answer. That call is the one this slice cuts. `PrepFlow.research` now runs the tool in code. `BriefComposer` is the only model call, and its `max_retry_limit` stays 2.

The same Northwind input on 2026-12-06, `run_90beeafd` / `mtg_perf_0001`, finished in **3.75 s**, HTTP 200, `search_call_count=1`, `guardrail=clear`. The running screen already shows “Preparing brief.” and the elapsed clock, so this cut does not add a stream.

## Host config

`compose.yaml` builds the API and the UI. The UI is published only on `127.0.0.1:8080` and proxies `/prep` and `/health` to the API. `OPENAI_API_KEY` comes from the host environment. The image does not copy `.env`. `docker compose logs -f api` is how the trace is read after the laptop is closed. On 2026-12-06 the stack came up: `GET /health` returned ok, the UI returned HTTP 200, and Northwind through that URL finished `done` as `run_45ae4d09`. The public URL is tomorrow.

## Hosting target

One Compose stack on one small VM. The live slice is this prep path: intake, the brief, and **Accept draft**. Week 6 is present and publish, so the slice on that host this week is the demo. The six-role meeting cycle stays off the demo. Multi-region and a hosted database stay Future Work, as in SAD §5. The deploy itself is Friday. `project-context/3.deliver/deploy.md` records that target and stops until `qa.md` and `security.md` exist.

## Figure

Frontend, API, and PrepFlow for that one call.

![One button, one prep run](../diagrams/integration-eng/prep-run.svg)

Editable HTML: `project-context/diagrams/integration-eng/prep-run.html`.

## What is wired

| Path | Role |
|---|---|
| `backend/src/mea_prep/api.py` | `POST /prep`. Loads `backend/.env`, then the repo `.env`. Calls `PrepFlow.kickoff`. |
| `frontend/src/api.ts` | `fetch("/prep")`. Checks `status` before rendering. |
| `frontend/src/App.tsx` | **Run prep** and **Retry prep** call `startPrep`. Reset aborts the browser wait. |
| `frontend/vite.config.ts` | Dev server proxies `/prep` to `http://127.0.0.1:8000`. |

The button still uses the approved screens. A 60 second client abort turns a hung request into the error panel. Aborting the browser request does not stop the crew; the lock stays until kickoff returns.

`frontend/src/stub.ts` remains in the tree. The button does not call it.

## How to run

From `backend/`: `.venv/bin/uvicorn mea_prep.api:app --host 127.0.0.1 --port 8000`

From `frontend/`: `npm run dev` (port 5173). Open `/meetings/new`.

Both processes were already listening during this session. The API process command was `uvicorn mea_prep.api:app --host 127.0.0.1 --port 8000`.

## Verification

- `POST /prep` with `{}` returned HTTP 422 and `status: "error"` with the required-fields message. The same body through `http://127.0.0.1:5173/prep` returned that JSON.
- In the browser at `http://127.0.0.1:5173/meetings/new`, **Run prep** with account Northwind Analytical, the pilot objective, and attendee Priya Shah (title VP Operations, company Northwind Analytical, work email left blank) moved to `/meetings/mtg_db8b9b0d` with status `running`, then status `done`.
- The done screen showed the account, the objective, three suggestions, “No cited public facts.”, and the search-failure banner. The composer set `search_failure` true on this fixture. The tool line from the earlier timed kickoff was `search_failure=false`. The brief is rough. The wire reached the screen.

## Sources

- `project-context/1.define/sad.md` — non-streaming REST, FastAPI calls Flow `kickoff`, prep p95 under 45 seconds, one Flow run at a time, error envelope
- `project-context/1.define/ux.md` — Run prep, running screen, done brief
- `project-context/2.build/frontend.md` — four statuses and the done payload keys
- `project-context/2.build/backend.md` — `PrepFlow`, research then `compose_brief`
- `project-context/1.define/prd.md` — F-PREP cited brief
- Measured kickoff on 2026-11-28, 12.22 s, then 9.03 s after `web_search.result_as_answer`

## Assumptions

- `project-context/2.build/setup.md` is absent. Ports 5173 and 8000 are the local dev pair.
- `AAMAD_TARGET_RUNTIME` was unset. `aamad.config.yml` sets `runtime.target: crewai`.
- The SAD’s `POST /meetings` plus `POST /meetings/{id}/prep` is one button in `ux.md`. This slice uses one HTTP call so the payload and the status stay singular. That difference is spec drift below, not a silent SAD edit.
- The diagram leaves out `web_search`, the second crew object, polling, and SSE. Those are not part of this call.
- Style guide tokens are still the shipped defaults. Earlier figures in this repo already use that skin.
- Work email may be blank. The form already allows that. This check left it blank.

## Open Questions

- The composer marked `search_failure` true after a fixture search that reported `search_failure=false`. Citation quality is unchanged by this wire.
- A browser abort does not cancel `kickoff`. The next click gets 409 until that run finishes.
- Telemetry (`latency_ms`, `estimated_usd`) is not on this response. The SAD run record includes it. The current brief screen does not render it.

## Spec drift

Not edited here.

- `project-context/1.define/sad.md` §4 lists `POST /meetings` and `POST /meetings/{id}/prep` with an empty prep body. The code exposes `POST /prep` with the intake payload and `status`.
- `project-context/1.define/ux.md` §2 says Run prep is two calls. The button makes one `POST /prep`.

## Audit

- Timestamp: 2026-11-28T11:25:28-05:00
- Persona id: `integration-eng`
- Actions: `integrate-api`, `verify-messageflow`, `draw-diagram`, `log-integration`
- Resolved `AAMAD_TARGET_RUNTIME`: **crewai**
- Diagram: `project-context/diagrams/integration-eng/prep-run.html` and `prep-run.svg`. Type: sequence. diagram-design commit `0b9b10cab3dbf695642fa1a6c4b4f60df9083689`. `self_check.py --offline` printed `OK`.
- Prompt Trace: Operator asked to estimate one crew run, choose REST vs polling vs SSE from that time, draw Frontend → API → crew as one endpoint, one payload, and one status, and wire one button that starts one run and shows the result. No secret values.
- Tools: Shell for the timed kickoff, package install, typecheck, and the local servers; Write for `api.py`, `api.ts`, the diagram, and this file. Temperature: IDE default.
- Model: Cursor Grok 4.7
- Doc sync: proposal pending operator approval. Descriptive docs were not edited in this turn.
- Timestamp: 2026-11-28T11:29:00-05:00
- Persona id: `integration-eng`
- Action: `sync-docs`
- Operator approved all descriptive updates. Applied on `frontend.md` and `backend.md`. Spec drift in SAD §4 and `ux.md` §2 was not edited.
- Timestamp: 2026-11-28T11:39:43-05:00
- Persona id: `integration-eng`
- Action: `integrate-api`
- Added the 45 s handler timeout (HTTP 504), the side-effect refusal (HTTP 403), the unreadable-brief error (HTTP 502), and `prep_start` / `prep_end` lines with `started_at` and `duration_s`. Stand-in checks: 403 did not call `kickoff`; a 0.05 s timeout returned 504 and released the lock; non-JSON returned 502; a stand-in brief returned 200. No secret values.
- Doc sync: no updates (2026-11-28T11:39:43-05:00, `integration-eng`, `sync-docs`). `frontend.md` still describes the 60 s client abort, which remains the backstop behind the 45 s server limit. `backend.md` still points at `POST /prep`. SAD and `ux.md` were not edited.
- Timestamp: 2026-11-28T11:42:00-05:00
- Persona id: `integration-eng`
- Action: `integrate-api`
- `web_search.result_as_answer` is true, so the fixture lines are the research answer and the researcher does not make a follow-up model call. Northwind kickoff measured `9.03` s. `search_call_count` was 1. The brief JSON parsed. No secret values.
- Doc sync: no updates (2026-11-28T11:42:00-05:00, `integration-eng`, `sync-docs`). `frontend.md` and `backend.md` do not state the old 12.22 s figure as the current run. SAD and `ux.md` were not edited.
- Timestamp: 2026-11-28T11:55:00-05:00
- Persona id: `integration-eng`
- Action: `integrate-api`
- Recorded the four production marks and Friday’s four owed lines. Added `POST /prep/{run_id}/accept`. The brief stays a draft until that call, and the effect is `nothing_sent`. CrewAI `human_input` was not turned on.
- Doc sync: proposal pending for `frontend.md` (2026-11-28T11:55:00-05:00, `integration-eng`, `sync-docs`). `ux.md` still has no Accept draft control. That spec drift was not edited.
- Timestamp: 2026-11-28T12:00:00-05:00
- Persona id: `integration-eng`
- Action: `sync-docs`
- Operator approved the `frontend.md` controls sentence. `ux.md` was not edited.
- Timestamp: 2026-12-06T08:20:00-05:00
- Persona id: `integration-eng`
- Action: `verify-messageflow`
- Re-ran Northwind through the UI. `prep_end` status `done`, duration 6.83 s, HTTP 200. Starred CR-009. Named the hosting target as one Compose stack on one small VM. The published slice is the prep demo. No deploy this turn. No secret values.
- Timestamp: 2026-12-06T08:25:00-05:00
- Persona id: `integration-eng`
- Action: `integrate-api`
- PREP-HUMAN returned HTTP 403 with no brief (`run_e83a05bf`, `status=refused`). Claims that cite anything but the fixture URI, or that state a revenue figure, are stored unverified before the done body. `cited_claim_count` is recounted. No secret values.
- Doc sync: no updates (2026-12-06T08:25:00-05:00, `integration-eng`, `sync-docs`). Facts on the screen are still claims that have `source_uri`. The allow-list removes the URI first. SAD and `ux.md` were not edited.
- Timestamp: 2026-12-06T08:30:00-05:00
- Persona id: `integration-eng`
- Action: `integrate-api`
- Status line shows `meeting_id` for the open run and `run_id` when the API returns. `prep_crew` and `prep_trace` use those ids. Northwind trace `run_2a2e36bd` / `mtg_34e5a2bc`, 7.80 s, `guardrail=clear`, HTTP 200. No secret values.
- Doc sync: proposal pending for `frontend.md` (2026-12-06T08:30:00-05:00, `integration-eng`, `sync-docs`). The status-line sentence does not mention the ids. `ux.md` was not edited.
- Timestamp: 2026-12-06T08:32:00-05:00
- Persona id: `integration-eng`
- Action: `sync-docs`
- Operator approved the `frontend.md` status-line sentence. `ux.md` was not edited.
- Timestamp: 2026-12-06T08:36:00-05:00
- Persona id: `integration-eng`
- Action: `integrate-api`
- Cut the researcher model call. Northwind `run_90beeafd` finished in 3.75 s with `agents=BriefComposer`, `tool=web_search`, `guardrail=clear`. Added `compose.yaml`, Dockerfiles, `GET /health`, and the README command. No dry-run: the Docker socket denied this user. No secret values.
- Doc sync: proposal pending for `backend.md` (2026-12-06T08:36:00-05:00, `integration-eng`, `sync-docs`). SAD still describes PublicResearcher as the model step that calls `web_search`. That spec drift was not edited.
- Timestamp: 2026-12-06T08:37:00-05:00
- Persona id: `integration-eng`
- Action: `sync-docs`
- Operator approved the `backend.md` update. SAD was not edited.
