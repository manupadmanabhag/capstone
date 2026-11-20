# UX Specification — Meeting Enablement Assistant (Sprint 3: Inputs → Run → Results)

## Context & Instructions

Interaction and visual contract for **one** greenfield slice: meeting intake, a single prep run, and the pre-meeting brief. PRD and SAD stay authoritative for later slices (post-meeting packet, per-artifact approval, mock CRM). This file does not add those screens.

**PRD**: `project-context/1.define/prd.md`  
**SAD**: `project-context/1.define/sad.md`  
**User Stories**: N/A — `project-context/1.define/user-stories/` is empty. Trace to PRD **F-PREP** and the SAD anchors named below.  
**Design-system mode**: `create` (`aamad.config.yml` does not set `ui.design_system_mode`; greenfield default)  
**Design-system source** (adopt): N/A  
**Review / as-is UI** (brownfield): N/A — `project.mode: greenfield`

Operator instruction for this increment adopts the example visual defaults the SAD already pointed at: system theme, minimal style. `aamad.config.yml` itself has no `ui.*` keys.

---

### 1. User and task

- **Who is acting.** A B2B account executive preparing an external meeting (PRD §2). One local operator. The sales manager is not a user of this slice.
- **What they need to accomplish.** Leave with a one-page brief they can read before the call: public facts that carry a source, suggestions that are not dressed up as facts, and a visible record of what was not sourced (PRD F-PREP, MD-001, MN-002).
- **The primary action.** **Run prep.** One button. It creates the meeting and starts prep. The AE does not approve, send, post, or write CRM here. SAD Work Ownership: reading the brief has no HITL send-gate.
- **Constraints.**
  - Desktop, keyboard, between other work. Ten to twenty meetings a week; the form must stay short (PRD §2, SAD §3).
  - Prep is non-streaming. The screen waits until the run record is complete (SAD §1 Streaming). Wall time may approach 45 seconds (SAD EC-007). Research itself stops around 40 seconds and still returns a brief (SAD Pattern Decision stop conditions).
  - Nothing on these screens may look like a send. Loading copy and the button label stay on drafting a brief (SAD §3: “do not imply send”).
  - Fields stay inside the business-contact allowlist: name, title, company, work email, plus account and objective (SAD CR-010, MN-004). Synthetic or operator-supplied fixtures only.

### 2. Flow and structure

**Journey**

Who starts — The AE opens the intake form and triggers prep.  
What they give — Account, attendee business contacts (name, title, company, work email), and meeting objective. No calendar, recording, live CRM, or personal PII.  
What happens — One primary action: Run prep. Not a dashboard, not a chat, and not a multi-artifact approval queue.  
How they know — Idle (form ready) → running (prep in progress, elapsed time, nothing is sent) → done (brief ready to read), plus error with retry. Non-streaming; loading until the run record is complete. The wait may approach 45 seconds (SAD EC-007).  
What they get — A human-readable pre-meeting brief: structured claims with the citation beside the fact, talking points labelled as suggestions, unverified and omitted claims visible, and no invented URIs. `estimated_usd` and latency sit on that result, not on a second screen.

Journey figure (SVG): [../diagrams/ux-designer/prep-journey.svg](../diagrams/ux-designer/prep-journey.svg). Editable HTML: `project-context/diagrams/ux-designer/prep-journey.html`.

Sentiment on the figure uses PRD journey stage 1 (neutral while giving the meeting) and stage 2 (medium-high when the brief is cited). The wait is not a PRD stage. This slice marks it medium-low because the AE has no partial brief and no stream (SAD EC-007, SAD §1). It is not the PRD stage-5 “just send” trough; that stage is out of scope here. Post-meeting stages are omitted on purpose.

**Entry.** `/meetings/new`. No home dashboard and no queue link in this slice.

**Screens and routes.**

| Screen | Route | SAD anchor |
|--------|-------|------------|
| Intake | `/meetings/new` | SAD §3 route `/meetings/new`; `POST /meetings` body `{account, attendees[], objective}` |
| Running | `/meetings/:id` | `POST /meetings/{id}/prep` in flight; SAD §3 loading with elapsed time |
| Results (brief) | `/meetings/:id` | Same route once the response exists: `{run_id, brief, claims[], telemetry}` |

`/`, `/queue`, `/meetings/:id/artifacts/:artifactId`, transcript intake, and `/metrics/aggregate` are not screens in this increment. SAD still defines them for a later slice.

**One action, two calls.** Run prep submits `POST /meetings`, then `POST /meetings/{id}/prep`, as one gesture. If create succeeds and prep fails, retry calls prep only and keeps the same `meeting_id`. The AE never sees a second button.

**Navigation.** A plain product title, “Meeting Enablement Assistant,” and the screen name. No global nav to queue, metrics, chat, or post-meeting. The exit from results is leaving the page to hold the meeting (PRD journey stage 3, out of product). There is no “complete meeting” control.

**Hierarchy on the brief** (top to bottom):

1. Search-failure banner, only when that run finished after a search outage (SAD Production Shape fallback). **Edit intake** sits in the banner, beside the message. It is not repeated at the bottom of that screen.
2. Account as the title, objective under it.
3. Facts — one row per cited claim, immediately after the title. `claim_text` and `source_uri` on the same row (PRD §6: citations beside claims, not a footer list). Component: `ClaimWithCitation` (SAD §3). No per-row “Fact” kicker; the section heading is the label. If there are zero cited claims, this section is the sentence “No cited public facts.” and nothing else.
4. Suggestions — only when the payload has at least one. Heading **Suggestions — not facts**. Each row keeps the text kicker “Suggestion” and shows no URI (SAD Assumptions; F-PREP).
5. Unverified — only when the payload has at least one. Heading **Unverified — not presented as fact**. Each row keeps the text kicker “Unverified” and has no link.
6. Omitted gap — one line from telemetry when both counts exist: “Cited {cited_claim_count} of {factual_claim_count} factual claims. The rest are unverified or omitted.” If either count is missing, do not invent the sentence.
7. “From your intake” — the attendees the AE typed. Echo, not research. Below the claims so the skim starts with evidence.
8. Run telemetry — one quiet line: estimated USD, latency, `run_id`.
9. **Edit intake** after telemetry, only when the banner is absent (a completed search, or an empty brief that is not a search-failure banner).

Empty Suggestions and Unverified regions are omitted, heading included. Do not leave a heading over a blank box.

The API `brief` string is not rendered in this slice. The title and objective already name the meeting, and a free-text overview can repeat them or carry an uncited fact. Cited rows are the factual body. If a later slice needs the string on screen, hand it back to `@ux.designer`.

**Field contract (intake).**

| Field | Required to run | Notes |
|-------|-----------------|-------|
| Account | Yes | Single line. The account name the AE already uses. Not a CRM search. |
| Meeting objective | Yes | One textarea. Replaces a separate “context” essay. Enter inserts a newline; it does not submit. |
| Attendee name | At least one | One row visible at start. **Add attendee** appends a row. **Remove** deletes a row; the last remaining name row can be cleared but not deleted below one row. |
| Title | No | On the attendee row. Blank is allowed. |
| Company | No | On the attendee row. Blank is allowed. Not copied from Account automatically. |
| Work email | No | If present, it must be an email shape. Blank is allowed. |

Hint, once, above the attendee rows: “Business contact only: name, title, company, work email.”

**Cut from the form** (these would make it heavy, and they are not SAD intake): meeting date, time, duration, location, video link, calendar attach, recording, opportunity amount, CRM stage, competitor, phone, personal email, home address, LinkedIn or other social URL, file upload, and a second free-text “context” field.

**Recovery.**

- Validation (client or HTTP 4xx field errors): stay on `/meetings/new`, keep every value, name the field, Run prep stays the next action.
- Timeout, network drop, or HTTP 5xx with `recoverable: true` and no brief: `/meetings/:id` error panel. Intake values still on the client. Next action: **Retry prep**. Copy states that nothing was sent.
- Search failure that still returns a brief: this is **done**, not a dead error. Banner, with **Edit intake** in it, plus unverified/omitted treatment. Next actions: read the cited rows, or Edit intake and run again (SAD fallback: never invent URIs).
- Schema failure that stops the chain with no brief (SAD runtime error handling): same recoverable error panel as timeout. No partial claim stream.

There is no Cancel control. SAD does not expose a user cancel on prep. The client does not abort early to beat the 45 second SLO; it waits for the response or a transport failure. Elapsed time keeps counting until one of those happens.

**Leave while running.** While the prep request is in flight, register a `beforeunload` listener. Refresh or close asks the browser’s own confirm before the page goes away. Clear the listener when the run reaches done or error. Modern browsers supply the dialog text; do not depend on a custom sentence. The AE’s risk is real either way: that request does not survive a reload, and retry uses the same `meeting_id` when create already succeeded.

**Streaming decision (closes SAD Open Question for this slice).** A wait that may approach 45 seconds does **not** require streaming. The AE reviews a finished, schema-checked brief, not tokens (SAD §1: packet reviewed as a whole). A stream of claims before omit-if-uncited would show sentences that are not yet facts. Elapsed time, a named task (“Preparing brief”), and the line “Nothing is sent” are enough to tell running from done. Streaming stays future work.

**Trace.**

| What the AE sees | SAD / PRD |
|------------------|-----------|
| Intake fields | Work Ownership intake row; CR-010; `POST /meetings` |
| Run prep | Pattern Decision steps `intake_validate` → `research` → `compose_brief`; `POST /meetings/{id}/prep` |
| Spinner and elapsed time; no send language | SAD §3 Interface Requirements |
| No partial claims while waiting | SAD §1 Streaming |
| Claim text + URI beside it | CR-009; F-PREP; BriefComposer |
| Suggestions labelled, not facts | SAD Assumptions; F-PREP |
| Unverified or omitted, no invented URI | CR-009; MN-002; Production Shape fallback |
| Search-failure banner | Production Shape fallback |
| `estimated_usd`, latency | Production Shape per-request traces; PRD §6 Transparency; MP-004 |
| No approve / reject on the brief | Work Ownership “AE reads brief”; no HITL send-gate |
| Desktop-first | SAD §3 Responsive |

### 3. Visual direction

- **Reference designs.** No operator-supplied brand file and no confirmed URL. `design_system_source` is empty. Do not fetch a marketing site to invent a skin.
- **What to borrow.** The hierarchy of a one-page brief: title, then evidence rows. Density of an operational form, not a campaign page. System fonts and the OS light/dark setting.
- **What not to copy.** Meeting-intelligence dashboards (the PRD names Gong, Chorus, Clari, and similar as the category MEA does not match). Chat transcripts. Kanban or approval queues. A metrics wall. A single “OK” that ships outbound artifacts (PRD F-HITL forbids that pattern even where HITL exists; this slice has no HITL at all).

### 4. System references

- **Canonical source.** `create`. Inventory below is the enforceable set for this increment. No second brand book.
- **Theme.** `color-scheme: light dark`. Semantic roles, not a custom palette:

| Role | Light | Dark | Use |
|------|-------|------|-----|
| Background | `#f6f6f4` | `#1b1b1b` | Page |
| Surface | `#ffffff` | `#242424` | Inputs, intake echo |
| Text | `#1a1a1a` | `#f2f2f0` | Body, headings, primary button label on a light fill inverts with the theme: button fill is Text, button label is Background |
| Muted | `#4d4d4d` | `#c8c8c4` | Hints, telemetry, intake labels. Not `GrayText` (often fails 4.5:1) |
| Line | `#d8d8d4` | `#3a3a3a` | Row rules, input borders |
| Link | `#0b3f91` | `#9ec1ff` | `source_uri` only |
| Banner | `#f4efe6` | `#2e2a24` | Search-failure only. Meaning is also in the words, not in the fill |
| Suggestion | `#f3f3f0` | `#2a2a2a` | Suggestion region |
| Unverified | `#f6f1e8` | `#2c2822` | Unverified region |
| Focus | same as Text | same as Text | 2px outline, 2px offset |

- **Typography.** `ui-sans-serif, system-ui, sans-serif`. Scale: 12px meta and kickers, 13–14px telemetry and hints, 16px body and claims, 20px section titles, 28px page title. Section headings are 13px, weight 600, uppercase, letter-spacing 0.04em. Facts are identified by the “Facts” heading, not a repeated row kicker. Suggestion and Unverified rows keep a text kicker so those states are not carried by fill color alone.
- **Spacing.** 4, 8, 12, 16, 24, 32, 48. Content column max 880px. Claim row: text, then a 240px source column on the same row with a 16px gap.
- **Components this increment may add.** Text field, textarea, attendee row, button primary (`Run prep`), button secondary (`Edit intake`, `Retry prep`, `Add attendee`, `Remove`), status line (running), error banner, `ClaimWithCitation`, suggestion block, unverified block, `RunTelemetry`, field error. Native `button`, `a`, `input`, `textarea`, `label`, headings, and lists. No component library (`libraries.approved` is unset and empty in the example config).
- **Not in this increment.** `QueueList`, `ArtifactCard`, `CrmDiff`, `ApprovalBar`. Those names stay in the SAD for a later slice.
- **Token mapping.** CSS variables on `:root`, overridden under `prefers-color-scheme: dark`. The Vite app maps these variables. No Tailwind theme unless Build adopts one later; that would be a hand-back, not a silent restyle.
- **Motion.** None required. Do not animate a fake progress percentage.

### 5. State matrix

Agent states from `.cursor/skills/product-design/states.md` are included only where this prep path can reach them. **Waiting-for-input**, **approval-required**, and **cancelled** are not reachable: prep does not pause for a human inside the run, the brief has no approve gate, and there is no cancel control. Do not draw those states.

| State | Screen / route | What the user sees | Next useful action |
|-------|----------------|--------------------|--------------------|
| Loading (agent: running) | `/meetings/:id` | Intake summary (account, objective, attendee names) so the page is not blank. Status “Preparing brief.” Elapsed time from 0:00, updated visually each second. Line: “Nothing is sent. This only drafts a brief.” “Usually under 45 seconds.” No claim text, no fake stage percentages, no send/post/sync wording. `Run prep` is disabled. A polite live region announces “Preparing brief” once; it does not announce every second. Refresh or close raises the browser leave confirm. | Wait. The control is unavailable until the response arrives. Stay on the page until done or error. |
| Empty (intake) | `/meetings/new` | The form, no brief, no sample claims. Hint about business-contact fields. | Fill account, objective, and one attendee name. Run prep. |
| Empty (brief) | `/meetings/:id` done | Title, objective, and “No cited public facts.” No empty Suggestions or Unverified heading. Unverified rows and the count line only if the payload has them. Intake echo below that. No placeholder companies or fake links. | Edit intake and run again, or read the suggestions if any exist. |
| Populated (agent: done) | `/meetings/:id` | The brief hierarchy in §2. Each fact’s URI opens in a new tab; the link’s accessible name says so. Suggestions have no URI. Unverified rows have no link. Empty suggestion and unverified regions are absent. Telemetry is one line under the brief. | Read the brief. Optional: Edit intake, then Run prep. |
| Validation | `/meetings/new` | Values kept. Errors on the fields that failed: “Account is required.” “Meeting objective is required.” “Add at least one attendee name.” “Work email must be an email address, or leave it blank.” Focus moves to the first invalid field. | Fix the named fields. Run prep. |
| Error (agent: failed) | `/meetings/:id` | Timeout, network failure, or other recoverable envelope with no brief. “Prep did not finish. Nothing was sent. Your intake is still here.” Server `message` may follow that sentence. No claim list. | Retry prep. Edit intake if they need to change fields first. |
| Permission | any route in this slice | This slice has no account switcher and no manager view. If the API rejects the call as unauthorized: “This app expects the local operator on this machine.” Do not offer a role picker or SSO. | Retry after opening the app as the local operator. |
| Unavailable | `/meetings/:id` while running | `Run prep` remains in the tab order, `disabled`, with accessible name “Run prep” and state unavailable. Elapsed status stays visible. | Wait for done or for the error panel. |
| Partial (agent: partial) | `/meetings/:id` done | A brief came back after search stop, empty search, or cap (SAD stop conditions and fallback). Search-failure banner: “Public search did not complete. Claims without a source are unverified or omitted. No source links were added.” **Edit intake** is in that banner. Cited rows follow the title. Unverified rows and the count line appear only when the payload has them. | Read what is cited. Edit intake, from the banner, and run again if the brief is too thin. |

**Proposed vs executed.** Run prep only means a draft was requested. The running screen must not say the brief is ready, and must not say mail, chat, or CRM changed. Those outbound effects are not available on this slice. Done means the run record is complete, not that anyone approved it.

**Input retention.** Validation, timeout, and transport failure keep account, objective, and attendee rows in client state. A successful done screen also keeps them for Edit intake.

### 6. Responsive behavior

**Viewports to design and later inspect:** 1280×800 (primary) and 1024×768 (minimum desktop). Mobile is not a target (SAD §3, PRD §6).

- **1280 and 1024.** One column, max width 880px, centered. Claim text and source URI stay on the same row (source column 240px). Primary action sits at the end of the form, not in a sticky mobile bar. Status and field errors stay in the column. The search banner stays at the top of the brief, with Edit intake on the same row as the message, not inside a disclosure.
- **Below 1024.** Not designed. The source URI may wrap under the claim so the row does not clip. Do not invent a separate phone layout.
- **Long labels.** Account, objective, claim text, and URIs wrap. They do not truncate with an ellipsis. Attendee rows stack their four fields vertically inside the row; rows do not become a horizontal table.
- **Empty results.** The empty-brief copy replaces the fact list and keeps the title, so the page does not collapse to a blank card.

### 7. Acceptance criteria

Observable in a rendered UI. Story column is F-PREP because no `US-*` files exist. “Pass” is for `@frontend.eng` / `@qa.eng` later; this document only states the condition.

| ID | Criterion | Story | How it is observed |
|----|-----------|-------|--------------------|
| UX-001 | Intake shows only account, meeting objective, and attendee name, title, company, and work email, plus Add/Remove attendee. No calendar, recording, CRM lookup, phone, or social field. | F-PREP; SAD CR-010 | Render `/meetings/new` and list the controls. |
| UX-002 | Run prep is a `<button type="submit">` with accessible name “Run prep”. It is reachable and visible by keyboard from the form. Enter in the objective textarea does not submit. | F-PREP; SAD §3 | Tab to the button; press it from the keyboard; press Enter inside the textarea. |
| UX-003 | While running, the AE sees “Preparing brief”, a climbing elapsed time, the intake summary, and “Nothing is sent. This only drafts a brief.” The button is disabled. No claim text appears. | SAD §3; SAD §1 Streaming; EC-007 | Start a run (or a fixture delay) and read the screen before the response. |
| UX-004 | Focus is visible on inputs, buttons, and source links. Suggestion and Unverified rows have text kickers. Fact rows have no repeated “Fact” kicker. | PRD §6 accessibility baseline | Keyboard through intake and a populated brief. |
| UX-005 | Each factual claim shows `claim_text` and a `source_uri` link on the same row. The link opens a new tab and its accessible name includes “opens in a new tab.” A footer-only bibliography does not satisfy this. | F-PREP; CR-009; PRD §6 | Populated brief fixture with two claims. Activate a source link. |
| UX-006 | Suggestions sit under “Suggestions — not facts” and show no URI. A fixture with no suggestions renders no Suggestions heading. | F-PREP; SAD Assumptions | One fixture with a suggestion and no link. One fixture with none, and no heading. |
| UX-007 | An unverified claim shows its text, the kicker “Unverified”, and no link. A fixture with no unverified claims renders no Unverified heading. When `cited_claim_count` and `factual_claim_count` are both present, the gap sentence is visible. When a count is absent, the sentence is absent. | CR-009; MN-002 | Fixture: one unverified row and counts 2 and 4. Second fixture: no unverified rows and counts omitted; heading and sentence absent. |
| UX-008 | No `source_uri` is rendered unless it was in the payload. The UI does not synthesize a link for unverified, omitted, or suggestion text. | MN-002; Production Shape | Inspect anchors on unverified and suggestion fixtures. |
| UX-009 | `estimated_usd` and latency appear once, under the brief, with `run_id`. The page has no chart and no aggregate spend. | PRD §6; MP-004 | Read the populated brief. |
| UX-010 | Submit with an empty account. The account value’s neighbors remain, the account error is specific, and focus is on that field. | states.md validation | Submit the empty form; inspect values. |
| UX-011 | On a recoverable failure with no brief, copy says prep did not finish and nothing was sent, and Retry prep is available with intake values intact. | SAD error handling; PRD §6 | Force a timeout or 5xx fixture. |
| UX-012 | A completed run with search failure shows the banner, **Edit intake** inside that banner, and the cited rows under the title. It does not use the dead-error panel, and it does not render an Overview block. | Production Shape fallback | Fixture: brief plus search-failure flag. |
| UX-013 | These three screens contain no chat transcript, no queue, no approve/reject bar, no “send” or “post” button, and no metrics dashboard. | Operator scope; F-HITL (excluded here); SAD Work Ownership | Walk intake, running, and results. |
| UX-014 | While prep is in flight, refresh or tab close raises a browser leave confirm. After done or error, leaving does not. | SAD §1 non-streaming; EC-007 | Start a delayed run and trigger reload. Reload again on the finished brief. |

### 8. Prototype (when the surface is new)

- **Hardest screen.** Results, done, with the search-failure banner. Intake is a short form. Running is one status. The brief has to put cited rows first, keep suggestions and unverified text labelled, show the omitted gap, and put Edit intake on the failure.
- **Path:** `project-context/1.define/prototypes/prep-brief.html`
- **Fixture.** Fictional account “Northwind Analytical”, one attendee, two `example.com` source URIs that open in a new tab, one suggestion, one unverified sentence, counts 2 of 4, telemetry `$0.03` and `18.2 s`. No Overview block and no “Fact” kickers. The banner is part of this specimen only; a normal successful search does not show it. The leave-page confirm is specified for the running screen and is not in this specimen.
- **Not the application.** “Edit intake” only moves to the specimen note. Build does not copy this file into the Vite app as the implementation.

## Assumptions and approval

**Approval status**: `approved`

Operator approved this contract as written on 2026-11-19. No changes recorded. `@frontend.eng` may implement this slice.

- This `ux.md` covers Sprint 3 only. SAD §3’s queue, packet, and artifact routes remain defined for a later UX increment. They are not silently included.
- `aamad.config.yml` has no `ui` block. This contract adopts example `theme: system` and `visual_style: minimal` because the operator asked for that and the SAD said UX may adopt it.
- `design_system_mode` resolves to `create`.
- Work email, title, and company may be blank. Account, objective, and one attendee name may not. SAD lists the allowlist; it does not mark each attendee field mandatory.
- A second Run prep on the same `meeting_id` replaces what this screen shows. No version history.
- Suggestions are a separate list of strings with no URI rendered. Unverified items are claims with `claim_text` and no `source_uri`. Omitted claims have no row; only the count gap shows they existed.
- The API `brief` string is kept on the response and not shown. Sprint 3 reads account, objective, and `claims[]`.
- Source links use `target="_blank"` and `rel="noopener noreferrer"`. The visible or accessible name includes “opens in a new tab.”
- `beforeunload` while running uses the browser dialog. Custom leave-copy is not required.
- The wait’s medium-low sentiment is a UX reading of EC-007. PRD did not score that moment.
- Journey figure uses the shipped Diagram Design light tokens and system fonts, same choice the architecture figure recorded. Five stages required the type’s 1200-wide grid, not the 960 `doc-inline` preset. Post-meeting stages, the error branch, and the manager persona are not on the figure (they are in this matrix or out of slice).
- Streaming is rejected for this slice. See §2.
- No user-story IDs exist. Acceptance criteria cite F-PREP and SAD sections instead.
- Skip rationale: not applicable. The slice has a material new surface.

## Sources

- `project-context/1.define/prd.md` — F-PREP, MD-001, MN-002, MN-004, MP-004, §2 persona and journey, §6 UX
- `project-context/1.define/sad.md` — Work Ownership, Pattern Decision, Control Register CR-009 and CR-010, Production Shape, §1 Streaming, §3 Frontend, `POST /meetings` and `POST /meetings/{id}/prep`, EC-007
- `aamad.config.yml` — `project.mode: greenfield`, `runtime.target: crewai`; no `ui` keys
- `aamad.config.example.yml` — `ui.theme: system`, `ui.visual_style: minimal`, `ui.design_system_mode: create` (adopted here, not copied into config)
- `.cursor/templates/ux-template.md`
- `.cursor/skills/product-design/SKILL.md`, `reference.md`, `states.md`, `accessibility.md`
- Operator instruction 2026-11-19: Sprint 3 Inputs → Run → Results; five-line journey; approval left pending. Follow-up the same day: apply the reading-order, empty-region, banner recovery, new-tab citation, and leave-while-running changes.
- Diagram: `project-context/diagrams/ux-designer/prep-journey.html` and `.svg`
- Prototype: `project-context/1.define/prototypes/prep-brief.html`

## Open Questions

- SAD returns `brief` and `claims[]` but does not name a JSON enum for suggestion vs unverified vs omitted. §2 is the display contract until Build fixes the schema. If the names differ, hand back to `@ux.designer` rather than merging the regions.
- Whether a second `POST /meetings/{id}/prep` replaces the stored brief is assumed, not specified.
- Prep error `error_code` values are not listed in the SAD envelope (`error_code`, `message`, `run_id?`, `recoverable`). UX keys off “brief present” vs “recoverable and no brief,” not off invented codes.
- No design-system source was provided. `create` stands until the operator names a local file.
- `libraries.approved` is empty. Adding a component library is a Build choice and a hand-back if it changes these components.

## Audit

- Timestamp: 2026-11-19T20:40:00-05:00
- Persona id: `ux-designer`
- Action: `design-ux`
- Resolved `project.mode`: `greenfield`
- Resolved `ui.design_system_mode`: `create`
- Resolved `AAMAD_TARGET_RUNTIME`: not set in this session; `aamad.config.yml` `runtime.target` is `crewai`. This action does not generate runtime code.
- Approval: `pending`
- Prompt Trace: Operator asked `@ux.designer *design-ux` for Meeting Enablement Assistant, Sprint 3 only (intake → run → results), five-line journey, system/minimal visuals, no application code, no Build personas, approval left pending. Inputs were SAD, PRD, the UX template, and the product-design skill.
- Tools: Read persona, template, skill, SAD, PRD, config; Write `ux.md`, prototype HTML, journey HTML; Shell diagram export and self-check. Temperature and max_tokens: IDE default, not exposed. No secret values.
- Model: Cursor Grok 4.7
- Diagrams: `project-context/diagrams/ux-designer/prep-journey.html` and `.svg`; type **journey**; no semantic pattern (sentiment is the journey type; a state machine was not drawn); size follows the journey stage grid (viewBox `0 0 1200 560`); font source **system**; `diagram-design` commit `0b9b10cab3dbf695642fa1a6c4b4f60df9083689`
- Timestamp: 2026-11-19T20:45:00-05:00
- Persona id: `ux-designer`
- Action: `design-ux` (revision)
- Approval remains `pending`
- Prompt Trace: Operator asked to apply the five reading and recovery improvements from the prior turn. No new screens. Journey figure unchanged because the five stages are the same.
- Tools: Edit `ux.md` and `prototypes/prep-brief.html`. Temperature and max_tokens: IDE default, not exposed. No secret values.
- Model: Cursor Grok 4.7
- Timestamp: 2026-11-19T20:44:00-05:00
- Persona id: `ux-designer`
- Action: `design-ux` (operator approval)
- Approval: `approved`
- Prompt Trace: Operator said “Approve the UX.” Status set to `approved` with no edits to screens, copy, or the prototype.
- Tools: Edit `ux.md` approval and audit only. Temperature and max_tokens: IDE default, not exposed. No secret values.
- Model: Cursor Grok 4.7
