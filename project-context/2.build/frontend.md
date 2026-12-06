# Frontend Specification — Sprint 3 (Inputs → Run → Results)

Implemented in `frontend/`. `ux.md` Approval is `approved`. Operator approval of this spec is the `*develop-fe` request on 2026-11-19. One workflow: prep intake → Run prep → brief. Visual direction, tokens, responsive rules, and UX-001–UX-014 stay in `project-context/1.define/ux.md` and are not restated here. Where this spec differs from that contract, the difference is recorded under Assumptions. `ux.md` is not patched.

## 1. Journey

Copied from `ux.md` §2.

Who starts — The AE opens the intake form and triggers prep.
What they give — Account, attendee business contacts (name, title, company, work email), and meeting objective. No calendar, recording, live CRM, or personal PII.
What happens — One primary action: Run prep. Not a dashboard, not a chat, and not a multi-artifact approval queue.
How they know — Idle (form ready) → running (prep in progress, elapsed time, nothing is sent) → done (brief ready to read), plus error with retry. Non-streaming; loading until the run record is complete. The wait may approach 45 seconds (SAD EC-007).
What they get — A human-readable pre-meeting brief: structured claims with the citation beside the fact, talking points labelled as suggestions, unverified and omitted claims visible, and no invented URIs. `estimated_usd` and latency sit on that result, not on a second screen.

The last sentence is the approved journey line. This spec does not render `estimated_usd` or latency. That deferral is in Assumptions.

## 2. Screens / states

Four reachable states. Each screen shows a status line whose text is `idle`, `running`, `done`, or `error`. After **Run prep**, that line also shows the `meeting_id`. When the API returns, it also shows the `run_id`. Routes follow `ux.md`: intake is `/meetings/new`; running, done, and error are `/meetings/:id`. The id is the `meeting_id` the client sends on `POST /prep`.

Visible controls in this slice: **Run prep**, **Reset**, **Accept draft** on a finished brief, and, on error only, **Retry prep**. **Accept draft** records the person and sends nothing. **Add attendee** and **Remove** are intake-row controls on the idle form. They are not a second product flow.

**Reset** is visible on every state. It returns the AE to idle and does not open another workflow.

- From running, done, or error: go to `/meetings/new`, set status to `idle`, keep account, objective, and attendee rows, and clear the run result from the screen.
- From idle: stay on `/meetings/new`, clear the form to one blank attendee row, and leave status `idle`.

`ux.md` has no Reset control. See Assumptions.

### Idle

| | |
|---|---|
| Route | `/meetings/new` |
| What the AE sees | Status `idle`. The intake form and nothing else: account (single line), meeting objective (textarea), and attendee rows. One row is visible at the start. Each row has name, title, company, and work email. Hint, once, above the rows: “Business contact only: name, title, company, work email.” **Add attendee** appends a row. **Remove** deletes a row; the last remaining row can be cleared and cannot be deleted below one row. **Run prep** is a `<button type="submit">` with accessible name “Run prep”. Enter in the objective textarea inserts a newline and does not submit. **Reset** is visible. No brief, no sample claims, no status other than `idle`. |
| Next useful action | Fill account, meeting objective, and at least one attendee name, then **Run prep**. |

Validation stays on this route and keeps every value. Status stays `idle`. `startRun` is not called. Focus moves to the first invalid field. **Run prep** remains the next action. Copy:

- “Account is required.”
- “Meeting objective is required.”
- “Add at least one attendee name.”
- “Work email must be an email address, or leave it blank.”

Title and company may be blank. Work email may be blank. Account, objective, and one attendee name may not.

### Running

| | |
|---|---|
| Route | `/meetings/:id` |
| What the AE sees | Status `running`. Intake summary (account, objective, attendee names) so the page is not blank. Task line “Preparing brief.” Elapsed time from 0:00, updated each second. “Nothing is sent. This only drafts a brief.” “Usually under 45 seconds.” A polite live region announces “Preparing brief” once and does not announce every second. **Run prep** stays in the tab order, `disabled`, accessible name “Run prep”, state unavailable. **Reset** is visible. No claim text, no suggestion text, no unverified text, no omitted-gap sentence, and no fake stage percentage. |
| Next useful action | Wait on this page until `POST /prep` returns done or error. **Reset** returns to idle. |

While status is `running`, register a `beforeunload` listener so refresh or close asks the browser’s own confirm. Clear that listener when `POST /prep` returns done or error, and clear it when **Reset** leaves the page. The open request does not survive a reload. After a reload that abandons a run, **Retry prep** is not on the idle form; the AE uses **Run prep** again. If the client still holds `meeting_id` when the failure is the error state below, retry uses that id.

### Done

| | |
|---|---|
| Route | `/meetings/:id` |
| What the AE sees | Status `done`. The brief, top to bottom: (1) search-failure banner only when the payload has `search_failure: true`, with **Reset** in the banner beside the message; (2) account as the title, objective under it; (3) Facts — one row per claim that has `source_uri`, `claim_text` and the URI on the same row, no per-row “Fact” kicker; zero such claims render the sentence “No cited public facts.” and nothing else; (4) Suggestions — only when `suggestions` has at least one string, heading “Suggestions — not facts”, each row kicker “Suggestion”, no URI; (5) Unverified — only when a claim has `claim_text` and no `source_uri`, heading “Unverified — not presented as fact”, each row kicker “Unverified”, no link; (6) omitted-gap line only when both `cited_claim_count` and `factual_claim_count` are present: “Cited {cited_claim_count} of {factual_claim_count} factual claims. The rest are unverified or omitted.”; (7) “From your intake” — the attendees the AE typed, below the claims. The `brief` string is on the payload and is not rendered. Empty Suggestions and Unverified regions are omitted, heading included. No source URI is shown unless it is on that claim. **Reset** is visible after the brief when the banner is absent, and inside the banner when the banner is present. It is not shown in both places. |
| Next useful action | Read the brief. **Reset** returns to idle, where **Run prep** can run again. |

Banner copy when `search_failure` is true: “Public search did not complete. Claims without a source are unverified or omitted. No source links were added.” That result is **done**, with status `done`, not the error panel. A fact URI opens in a new tab (`target="_blank"`, `rel="noopener noreferrer"`). The link’s accessible name includes “opens in a new tab.”

The default done payload below uses `search_failure: false` and includes cited claims, one suggestion, one unverified claim, and counts 2 and 4 so the gap sentence can render. One cited claim is absent from `claims` on purpose: omitted claims have no row.

### Error

| | |
|---|---|
| Route | `/meetings/:id` |
| What the AE sees | Status `error`. “Prep did not finish. Nothing was sent. Your intake is still here.” The error `message` may follow that sentence. No claim list, no suggestion list, no gap sentence, and no search-failure banner. Intake values stay on the client. **Retry prep** is visible. **Reset** is visible. |
| Next useful action | **Retry prep**. **Reset** returns to idle when the fields need to change before another run. |

**Retry prep** sends `POST /prep` again and keeps the same `meeting_id`. The AE does not see a separate create button.

Search failure that still returns a brief is the done state, not this panel.

## 3. Stub contract

Run prep calls `POST /prep` through the Vite dev proxy. The screen no longer uses `startRun` or `getRunStatus`. `GET /runs/{run_id}` is not this call. No tool trace is returned.

`ux.md` §2 maps **Run prep** to one gesture: `POST /meetings` with `{account, attendees[], objective}`, then `POST /meetings/{id}/prep`. The button sends one `POST /prep` with the intake instead of those two calls. `frontend/src/stub.ts` still defines the old pair, and the screen does not call it.

| Stub | Stands in for | Returns |
|---|---|---|
| `startRun(intake)` | Both posts as one **Run prep** | `{ meeting_id, run_id }` |
| `getRunStatus(run_id)` | The non-streaming wait until that run record is complete | `idle`, `running`, `done`, or `error`. The done result includes the brief payload. |

`startPrep` is called from idle after validation succeeds, and again from **Retry prep**. The client navigates to `/meetings/:id` and sets status `running` before the response returns.

```text
startRun(intake) → { "meeting_id": "mtg_dummy_001", "run_id": "run_dummy_001" }
```

`intake` shape:

```json
{
  "account": "Northwind Analytical",
  "objective": "Confirm whether their ops team will pilot an onboarding workflow this quarter.",
  "attendees": [
    {
      "name": "Priya Shah",
      "title": "VP Operations",
      "company": "Northwind Analytical",
      "work_email": "priya.shah@northwind.example"
    }
  ]
}
```

`getRunStatus` is an in-memory script, not a poll of a server.

| Call | Result |
|---|---|
| Unknown `run_id` | `{ "status": "idle" }` |
| `run_dummy_001`, first call | `{ "status": "running", "meeting_id": "mtg_dummy_001", "run_id": "run_dummy_001" }` |
| `run_dummy_001`, second call | Done payload below |
| `run_dummy_error` | Error payload below. No `brief`, no `claims`, no `suggestions`, no counts |

The default script is `run_dummy_001`: running, then done. A local stub flag `forceError` defaults to false. When it is true, `startRun` still returns `meeting_id` `mtg_dummy_001` and returns `run_id` `run_dummy_error`. The AE has no control that sets the flag. **Retry prep** keeps `mtg_dummy_001`, clears the error script, and then follows the `run_dummy_001` sequence (running, then the done payload).

Done payload. Render rules are in the done state. `brief` is present and not shown. Counts are fixture fields for the gap sentence.

```json
{
  "status": "done",
  "meeting_id": "mtg_dummy_001",
  "run_id": "run_dummy_001",
  "search_failure": false,
  "brief": "Northwind Analytical pre-meeting brief. Not rendered.",
  "account": "Northwind Analytical",
  "objective": "Confirm whether their ops team will pilot an onboarding workflow this quarter.",
  "attendees": [
    {
      "name": "Priya Shah",
      "title": "VP Operations",
      "company": "Northwind Analytical",
      "work_email": "priya.shah@northwind.example"
    }
  ],
  "claims": [
    {
      "claim_text": "Northwind Analytical describes itself as a supply-chain analytics vendor.",
      "source_uri": "https://example.com/northwind-about"
    },
    {
      "claim_text": "A 2024 company post says the operations group sits in Austin.",
      "source_uri": "https://example.com/northwind-ops-post"
    },
    {
      "claim_text": "The operations budget increased this year."
    }
  ],
  "suggestions": [
    "Ask how they measure time-to-productivity for new operations hires."
  ],
  "cited_claim_count": 2,
  "factual_claim_count": 4
}
```

The third claim has no `source_uri`, so it renders as Unverified. `factual_claim_count` is 4 and `cited_claim_count` is 2: two cited rows, one unverified row, and one omitted claim with no row. The gap sentence is “Cited 2 of 4 factual claims. The rest are unverified or omitted.” Suggestions have no URI field.

Error payload:

```json
{
  "status": "error",
  "meeting_id": "mtg_dummy_001",
  "run_id": "run_dummy_error",
  "recoverable": true,
  "message": "The prep stub stopped before a brief."
}
```

`search_failure` is on the `POST /prep` done body so the done screen can show the `ux.md` banner.

## 4. Out of scope

- Auth, including the `ux.md` permission state and any role picker or SSO.
- Streaming. `running` is the screen while `POST /prep` is open. The response is one `done` or `error` body.
- A design-system package. Tokens stay in `ux.md`.
- A second flow: queue, HITL, transcript or post-meeting packet, CRM, Slack, metrics, `/`, `/queue`, `/meetings/:id/artifacts/:artifactId`, and `/metrics/aggregate`.
- Tool traces and `GET /runs/{run_id}`.
- Cost and telemetry wiring. `estimated_usd`, latency, and the spend meter are Week 4.
- Further integration beyond `POST /prep`: queue, transcript, and HITL.
- Chat, dashboard, approve, reject, send, or post.
- Any client besides the Vite app in `frontend/`.

## Sources

- `project-context/1.define/ux.md` — Approval `approved` (2026-11-19). §2 journey lines, routes, Run prep gesture, brief hierarchy, field contract, recovery, state matrix. Prototype fixture copy in `project-context/1.define/prototypes/prep-brief.html` used only as dummy claim text.
- `project-context/1.define/sad.md` — §3 routes and “FE epic does not wire live backend”; §4 `POST /meetings` and `POST /meetings/{id}/prep`; CR-009; CR-010; EC-007; Production Shape fallback. `GET /runs/{run_id}` noted so the stub is not that route.
- `project-context/1.define/prd.md` — F-PREP, MD-001, MN-002. MP-004 cited only for the telemetry deferral.
- `aamad.config.yml` — `project.mode: greenfield`, `runtime.target: crewai`. No `ui` keys.
- `.cursor/skills/product-design/SKILL.md` and `reference.md` — read so this spec would not enter Implement mode.
- `.cursor/agents/frontend-eng.md` — `*document-frontend` writes this file.
- Operator instruction 2026-11-19: Sprint 3 frontend build spec; client stubs; lean Run and Reset; stop after this file.

`project-context/2.build/setup.md` is not in the tree. The client lives at `frontend/` because the SAD names React 18, Vite, and TypeScript and no setup doc named another path.

## Implementation

- `frontend/src/api.ts` exports `startPrep`. `App.tsx` calls it from **Run prep** and **Retry prep**. `frontend/src/stub.ts` still exports `startRun` and `getRunStatus`. The screen does not call them.
- `frontend/src/App.tsx` stays on `running` until `POST /prep` returns or the 60 s client abort fires.
- `/` and any unknown path replace to `/meetings/new`. That redirect is not a screen.
- `setForceError` and `setSearchFailure` remain on `frontend/src/stub.ts`. The screen does not import that module, so `window.__prepStub` is not installed.
- The done screen uses client intake for the title, the objective, and “From your intake.” Claims, suggestions, counts, and `search_failure` come from the `POST /prep` body. The `brief` string is not rendered.
- `npm run dev` in `frontend/` serves http://localhost:5173. `npm run build` typechecks and builds.

## Assumptions

- `AAMAD_TARGET_RUNTIME` was unset. Resolved runtime for a future backend is `crewai` from `aamad.config.yml` `runtime.target`. The client calls that runtime through `POST /prep`.
- `project.mode` is `greenfield`. `ux.md` Approval `approved` and the operator’s `*develop-fe` request are the gates for this slice.
- Week 4 deferral: `ux.md` §2 “What they get”, brief hierarchy item 8, the populated row of the state matrix, and UX-009 put `estimated_usd` and latency on the done screen. This spec does not render them and does not wire a spend meter. `cited_claim_count` and `factual_claim_count` stay on the done payload so the omitted-gap sentence can render. They are not cost telemetry.
- Conflict with `ux.md`, recorded and not patched: `ux.md` §2 says there is no Cancel control, and the return path is **Edit intake** (hierarchy items 1 and 9, empty-brief and populated and partial rows, UX-012). This slice’s visible return control is **Reset**, including in the search-failure banner. **Retry prep** on error is unchanged from `ux.md`. The operator accepted this by requesting `*develop-fe` on this spec.
- Conflict with `ux.md`, recorded and not patched: the permission row is not a screen here because auth is out of scope.
- The running status line reads `running`, and the task line still reads “Preparing brief.” Both are required: the operator asked for the status word, and `ux.md` specifies that sentence.
- `search_failure` and the split of suggestions vs unverified vs omitted follow the `ux.md` display assumption (suggestions are strings; unverified claims have `claim_text` and no `source_uri`; omitted claims have no row). `ux.md` Open Questions still notes that SAD has no JSON enum. A later live name that differs is a hand-back to `@ux.designer`, not a silent merge.
- Dummy account, attendee, and `example.com` URIs are the approved prototype’s fictional fixture. They are not live research.
- No diagram in this action. The journey figure remains `project-context/diagrams/ux-designer/prep-journey.svg`.

## Open Questions

- None for this slice. The client is `frontend/`. `POST /prep` is the live call. `setForceError` and `setSearchFailure` stay on `frontend/src/stub.ts` and are not wired to the screen.

## Audit

- Timestamp: 2026-11-19T20:49:52-05:00
- Persona id: `frontend.eng`
- Action: `document-frontend`
- Resolved `project.mode`: `greenfield`
- Resolved `AAMAD_TARGET_RUNTIME`: unset in the environment; `aamad.config.yml` `runtime.target` is `crewai`. No application runtime was generated.
- `ux.md` Approval: `approved`
- This spec’s approval: pending. Implementation not started.
- Prompt Trace: Operator asked `@frontend.eng *document-frontend` for the Sprint 3 frontend build spec from approved `ux.md`, SAD, and PRD. Required coverage was the five-line journey, four states, client stubs `startRun` and `getRunStatus`, and the named out-of-scope list. Operator forbade Implement mode, app source, package installs, and the browser, and required a stop after this file.
- Tools: Read persona, product-design skill and reference, `ux.md`, `sad.md`, `prd.md`, `aamad.config.yml`, prototype HTML; Glob and Grep for the frontend template and API fields; Shell for timestamp and `AAMAD_TARGET_RUNTIME`. Temperature and max_tokens: IDE default, not exposed. No secret values.
- Model: Cursor Grok 4.7
- Diagrams: none. Existing journey figure left in place.
- `*sync-docs`: not run. This action did not change application source, runtime config, env examples, or deploy/CI config.
- Timestamp: 2026-11-19T21:15:10-05:00
- Persona id: `frontend.eng`
- Action: `develop-fe`
- Resolved `project.mode`: `greenfield`
- Resolved `AAMAD_TARGET_RUNTIME`: unset in the environment; `aamad.config.yml` `runtime.target` is `crewai`. The client does not call it.
- Prompt Trace: Operator asked `@frontend.eng *develop-fe` to implement this spec. Scope stayed on Run, Reset, Retry prep, and the four statuses. Stubs only. No FastAPI, CrewAI, streaming, tool traces, or cost telemetry. `ux.md` and the SAD were not edited.
- Tools: Read skill and spec; Write the Vite client; Shell `npm install`, `npm run build`, and the dev server; browser checks of intake validation, running, done, Reset, error, Retry prep, and the search-failure banner. Temperature and max_tokens: IDE default, not exposed. No secret values.
- Model: Cursor Grok 4.7
- Diagrams: none.
- Timestamp: 2026-11-19T21:15:10-05:00
- Persona id: `frontend.eng`
- Action: `sync-docs`
- Doc sync: no descriptive updates. Spec drift is reported to the operator and was not patched.
- Timestamp: 2026-11-28T12:00:00-05:00
- Persona id: `integration-eng`
- Action: `sync-docs`
- Operator approved the descriptive update. The visible-controls sentence now includes **Accept draft**. `ux.md` was not edited.
- Timestamp: 2026-12-06T08:32:00-05:00
- Persona id: `integration-eng`
- Action: `sync-docs`
- Operator approved the status-line sentence. It now includes `meeting_id` during the run and `run_id` when the API returns. `ux.md` was not edited.
- Timestamp: 2026-11-28T11:29:00-05:00
- Persona id: `integration-eng`
- Action: `sync-docs`
- Operator approved all descriptive updates. Replaced the sentences that still said the screen used `startRun`, `getRunStatus`, and a local stub wait. `POST /prep` is the live call. SAD and `ux.md` were not edited.
