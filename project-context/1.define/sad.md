# AAMAD MVP System Architecture Document — Meeting Enablement Assistant

## Context & Instructions

Greenfield SAD for the Meeting Enablement Assistant (MEA). Work Ownership, Pattern Decision, Reference Architecture, Model and Context Strategy, and Control Register are recorded below before runtime roles. Primary user-facing surface is an **approval queue** (PRD §6), not a chat interface.

**PRD Document**: `project-context/1.define/prd.md`  
**MRD**: `project-context/1.define/mrd.md`  
**System Description**: `project-context/1.define/system-description.md`  
**User Stories**: N/A — `project-context/1.define/user-stories/` is empty; stories inlined in PRD F-PREP, F-POST, F-CRM, F-HITL  
**MVP Scope**: Cited prep brief, post-meeting packet, mock-CRM proposal, per-artifact HITL, golden-set evals, per-run observability  
**Selected Runtime**: `crewai`

Architecture overview (SVG): [../diagrams/system-arch/mea-mvp-architecture.svg](../diagrams/system-arch/mea-mvp-architecture.svg). Editable HTML: `project-context/diagrams/system-arch/mea-mvp-architecture.html`.

---

### Work Ownership

Deterministic records (mock CRM, approval log, telemetry) stay in application code. The model drafts. The AE decides. Open-ended public research is the only step whose next URL cannot be enumerated, so it is a **bounded agent** inside an otherwise written Flow.

| Step | Owner (model / existing system / human / collaborative) | Reversibility | Stakes | Accountable party | Rationale |
|------|----------------------------------------------------------|---------------|--------|-------------------|-----------|
| Meeting intake (account, attendee business contacts, objective) | human + existing system | High — edit and re-run | Low — synthetic fixtures | AE | Live identity of the meeting is operator-supplied; validation and persistence are code. |
| Public account/attendee research | model (bounded agent) | High — unused pages dropped | Medium — false pages become false citations | System (tool caps) then AE on the brief | Path over the public web cannot be fully enumerated; knowledge cutoff and limited working memory make a tool loop necessary; stakes stay medium because output is inward-facing and cited. |
| Pre-meeting brief (structured claims + one-pager) | collaborative | High — AE ignores or re-runs | High if uncited facts are trusted | AE for use; system for omit-if-uncited | Model is steerable into `claim_text` + `source_uri`; MN-002 is enforced in code (drop or mark `unverified`), not in the prompt alone. |
| AE reads brief | human | High | Medium — bad prep wastes the call | AE | Inward artifact; no HITL send-gate (PRD journey stage 2). |
| Transcript ingest | human + existing system | High — replace fixture | Medium — injection surface | AE supplies; system treats as untrusted | Synthetic file/paste only (MN-003). Not live state. |
| Transcript summary | model (workflow step) | High — edit in queue | Low–medium | AE | Enumerable extraction; no tools. |
| Action items (owner, due date or `due_date_unknown`) | collaborative | Medium — frozen on approve | Medium — missed owners | AE (HITL-ACTIONS) | Model drafts structured rows; human commits the list used for eval and display. |
| Follow-up email draft | collaborative | High until approve; still **unsent** after | High if a send path existed | AE (HITL-EMAIL) | Model drafts to/subject/body; code may only set `send_ready`. No transport in MVP. |
| Internal Slack-style message draft (P1) | collaborative | High until approve; **no post** | High if a post path existed | AE (HITL-MSG) | Optional analog of Meeting Assistant Flow; same fail-closed rule. Test workspace credentials are not on the happy path. |
| CRM update proposal (stage, next step, notes) | collaborative | High as a diff; **low after apply** | High — CRM integrity | AE (HITL-CRM) | Model proposes a before/after patch with transcript quotes; mock store mutates only after an approval record. |
| Approve / edit / reject per artifact | human | Reject is fully reversible; CRM apply is the least reversible MVP write | High | AE; sales manager may view, not override | PRD F-HITL: a single “OK” that ships everything is not acceptable. |
| Apply mock CRM / mark send_ready / post_ready | existing system | CRM apply: compensate by a new approved patch; send/post: not implemented | High | FastAPI authorization layer | Sequence owned by code. Retries use idempotent `approval_id`. |
| Per-run traces and spend meter | existing system | High (logs) | Medium — MC-001/002 | Operator / later `@devops.eng` | Not a model judgement. |

**Feasibility verdict**: `feasible with constraints`  
**Load-bearing constraint**: Open-ended research is a **single bounded agent** with a search/fetch allowlist, `max_iter` and search-call caps, and a **prep p95 SLO of 45 s**. All outbound side effects (email send, Slack post, CRM write) **fail closed** behind per-artifact human approval. Transcripts and fetched pages are untrusted. The MC-002 budget is **one meeting cycle** (prep + post + CRM proposal) at **< USD 0.50** and **p95 < 120 s**, excluding human review. Synthetic data only.

---

### Pattern Decision

- **Primary shape**: `workflow`
- **Workflow sub-shape**: combination: **chaining** (post-meeting summary → actions → email → CRM proposal → HITL pause) plus **one bounded agent step** (public research) whose tool loop is capped in code
- **Deciding factor**: **Error cost of unattended outbound** (MN-001) plus **enumerability of the post path**. The first factor that rules out a primary `agent` is unacceptable, poorly recoverable error if the model could choose to send, post, or write. The first factor that rules out a lone `augmented call` is that prep requires tools and the post packet is several structured artifacts, not one completion.
- **Rejected alternatives and reversal cost**:
  - **Primary agent** (model picks the next tool/role for the whole meeting): reversal cost is high — would require ripping out Flow step graph, re-homing HITL into the model, and re-proving MN-001 tests. Unbounded research loops are the MRD cost failure mode.
  - **Augmented call** (one prompt, maybe one search): reversal cost is low, but it cannot satisfy MD-001 claim objects plus MD-002/MD-003 packet shape.
  - **CrewAI Prep-for-a-Meeting 4-role research crew** as the product: extra probabilistic roles without an enumerated need; blows MC-002. Reversal cost medium (YAML delete + eval).
  - **Copy Meeting Assistant Flow live Trello/Slack writes**: rejected on MN-001. Reversal would be the product.
  - **Evaluator-optimizer as the primary shape**: useful later as a citation checker **inside** the brief step; not the spine of the app.
- **Progression used**: prompt (structured extractors) → tools (web search on prep only) → optional evaluator-optimizer for citation support as a **future** inner loop → fine-tuning last and **not** recommended (no task-specific corpus; swap-as-release uses prompting).

Agent is legal **only** for public research:

- **Tool allowlist**: `web_search`; optional `fetch_url` for a search-hit URI already returned by `web_search`. **Forbidden** on this agent and on every other step: email send, Slack post, Trello, CRM write, shell, unrestricted HTTP.
- **Turn budget**: research agent `max_iter <= 8`; `search_call_count <= 6`; `fetch_url_count <= 4`; crew `max_iter <= 12` as adapter default for any YAML agent; `max_retry_limit >= 2`; `memory=False`.
- **Stop conditions**: (1) enough sourced notes to fill the brief sections or composer emits only `unverified`/`omit`; (2) search or fetch cap hit; (3) wall clock for the prep slice ≥ 40 s; (4) empty search; (5) tool error after retries. On stop, Flow continues to BriefComposer with whatever notes exist; it does not open new tools.

Named model roles are **workflow steps** except PublicResearcher. The sequence is written in CrewAI Flow / task `context` chaining. A model does **not** choose which role runs next. There is no swarm, debate, or nested manager.

---

### Reference Architecture

| Shape | Use when | Known failure to prevent |
|-------|----------|--------------------------|
| Agent | Path cannot be written in advance | Unbounded tools |
| Retrieval | Stable documents, not live state | Retrieval used as a substitute for live state |
| Document pipeline | Structured extraction with an exception path | No exception path |
| Routing | Inputs vary in kind | No human escalation, or an agent shipped before the routed workflow was measured |
| Coding agent | Agentic exploration, then deterministic edit/test/review | Edits without review or an eval |

- **Selected reference architecture**: **Document pipeline** (transcript → structured packet; exception path = HITL and schema reject)
- **Known failure this design prevents**: extraction with **no exception path** (auto-write to CRM/Slack as in the CrewAI example)
- **Second pattern**: **bounded Agent** for public research only — known failure **unbounded tools**, prevented by the allowlist and stop conditions above. Retrieval is **not** the source of live CRM state; mock CRM is a tool/store read in code. Live Salesforce is Future Work.

---

### Model and Context Strategy

- **Default model tier**: balanced default (framework `model.default_tier: balanced`); prefer a cheap-tier model for extractors if evals still pass EC-001–EC-003
- **Context strategy**: progressive — only what the step needs (research notes into the brief; transcript into summary/actions; summary+actions into email; transcript quotes + mock CRM record into the CRM proposal). Do not dump the full web corpus into later steps.
- **Swap-as-release rule**: every model or prompt change is a release with an eval gate (EC-001–EC-003, EC-005–EC-007) and a rollback criterion written **before** the swap: revert to the previous model id and prompt files if any of those ECs fail. `quality.require_evals` / `model.swap_requires_eval` apply.
- **Entry point**: **direct API** (FastAPI invokes CrewAI Flow). This is not the IDE and is not the same object as `AAMAD_TARGET_RUNTIME`; the runtime is how the Flow is implemented behind that API.
- **Entry-point tradeoff named at decision time**: Direct API gives schema validation, identity, and fail-closed tool authorization in server-side code. Hosted chat would hide HITL and encourage a single “OK”. Agent SDK as the product entry would invite a primary-agent pattern already rejected.
- **Entry-point responsibility map**: Browser → FastAPI (authz, validation, HITL, telemetry) → CrewAI Flow (drafting) → allowlisted tools. No second public model route.
- **Minimum data in the context window**: business-contact fields, meeting objective, current mock-CRM triple (stage, next step, notes), the active transcript **or** research notes for that step, and the output schema. No home address, personal mobile, or private social dumps (MN-004).
- **Identity**: local operator identity from the API/session in **server-side code**, never from prompt text. Manager may read; cannot override AE reject in MVP.

**LLM by role (context is a design choice).** Prompts are architecture: role, goal, and backstory live in `config/agents.yaml`; the unit of work (inputs, constraints, `expected_output`) lives in `config/tasks.yaml`. “Done” is a schema-valid artifact, not a chat reply. Do not paste the full meeting corpus, SERP dump, or later-packet fields into a step that does not own them.

| Role | In the window | Leave out | Done when |
|------|---------------|-----------|-----------|
| PublicResearcher | Account name, attendee **business** identity (name, title, company), meeting objective, search/fetch allowlist and caps | Transcript, mock CRM, email/Slack drafts, raw HTML after notes are extracted, operator identity | Sourced notes sufficient for brief sections, **or** a documented stop (search/fetch cap, ~40 s, empty search, tool error). No invented URIs. |
| BriefComposer | Intake identity + **research notes only** + claim/suggestion output schema | Tools, SERP pages, transcript, CRM triple, approval UI copy | JSON: `claims[]` (`claim_text` + `source_uri` or omit/`unverified`), `suggestions[]` labelled not-facts, counts for cited vs factual. Invalid JSON is a failed step, not a brief. |
| TranscriptSummarizer (later) | Transcript text + summary schema | Research notes, CRM write, send tools | Schema-valid summary object |
| ActionItemExtractor (later) | Transcript + summary | Email body, CRM patch | Rows with owner and due date or `due_date_unknown` |
| FollowUpDrafter / SlackUpdateDrafter (later) | Summary + committed or drafted actions | SMTP/Slack clients | Unsent draft objects (`send_ready` / `post_ready` stay false) |
| CrmProposalWriter (later) | Transcript quotes + mock CRM **read** | Write tools, email | Diff proposal only; store unchanged |

**Feasibility verdict (2026-11-28).** Feasible with constraints. Monthly model spend for one AE is about **USD 0.33** on the typical week, and about **USD 1.30** if volume doubles and every meeting is the long tail. The ceiling beside it is MC-002: under **USD 0.50 per meeting cycle**, not a monthly cap. A person still has to accept a draft before any email or CRM write, so this price is not the price of unattended send.

| | Typical | Long tail |
|---|---|---|
| Volume | 15 meetings/week, about 65/month (SAD: 10–20/week, one operator) | 20/week, about 90/month; sensitivity uses 2× volume |
| Tokens / meeting cycle | about 24,000 in and 2,200 out across the six roles | about 48,000 in and 3,000 out if the transcript steps carry three times the context |
| Price | `gpt-4o-mini` list price, USD 0.15 / 1M input and USD 0.60 / 1M output ([OpenAI pricing](https://developers.openai.com/api/docs/pricing), read 2026-11-28) | same rate card |
| USD / meeting | about 0.005 | about 0.009 |
| USD / month | 65 × 0.005 ≈ 0.33 | 130 × 0.010 ≈ 1.30 |

The wired prep slice is two calls, not six. A rough prep is about 5,000 in and 600 out, under a tenth of a cent. The six-role total is an estimate: token counts are not on `prep_end` yet. A 10× miss on those counts is still under USD 0.50 per meeting on this tier. Swapping to a mid-tier model, or letting research loop without the existing caps, is what would press the ceiling. Do that only with the swap-as-release rule above.

**Knowledge extension.** This capstone has **no private knowledge corpus** (no tenant docs, no indexed CRM, no meeting archive). Do **not** add RAG, embeddings, or a vector store. Public pages are reached with allowlisted `web_search` / `fetch_url` on PublicResearcher only; retrieved text is untrusted input (CR-002), not a retrieval index. Synthetic fixtures are operator-supplied files, not retrieved knowledge.

**First backend increment (Sprint 3).** The tree has **two** specialists (`PublicResearcher`, `BriefComposer`) and **two** tasks (`research`, `compose_brief`). `PrepFlow` orders `research`, then `compose_brief`. The handoff is `research_notes` on Flow state. Each step is a one-task crew with `Process.sequential`. `allow_delegation` stays false. There is no manager. Remaining runtime roles stay specified here and are not Crew tasks until a later increment. Live search is not bound.

---

### Control Register

Side effects fail closed. Review routing uses confidence, reversibility, and error cost. The reviewer sees the inputs and the reason for the flag.

| ID | Risk category | Control | Control point (input / output / tool-call) | Failure direction (fail closed / fail open) | Owner | Evidence artifact | Review routing |
|----|---------------|---------|--------------------------------------------|---------------------------------------------|-------|-------------------|----------------|
| CR-001 | Direct injection | Treat synthetic transcripts as untrusted; strip tool-call syntax; never map transcript text to tools | input | fail closed | FastAPI + Flow | `qa.md` injection tests; traces | If extractor confidence low or schema fail → AE sees error, no CRM write |
| CR-002 | Indirect injection | Treat fetched pages/search snippets as untrusted; research agent cannot call send/post/write tools; BriefComposer has **no tools** | input + tool-call | fail closed | PublicResearcher allowlist | tool logs `search_call_count`; security.md | Poisoned page may taint claims; AE reviews citations; omit if no URI |
| CR-003 | Token-budget exhaustion | Caps: research `max_iter` 8, 6 searches, 4 fetches; meeting-cycle spend halt if estimated_usd would exceed 0.50; cumulative halt vs USD 20 | tool-call | fail closed | Flow + meter | per-run `estimated_usd`, `tool_call_count` | Over budget → Diagnostic, partial drafts only if already schema-valid, no side effects |
| CR-004 | Tool abuse | Allowlist; YAML tasks for extractors have empty tool lists; no Trello/Slack/SMTP client on happy path | tool-call | fail closed | adapter config | tests that send/post/write without approval **fail the product** | N/A — cannot invoke |
| CR-005 | Email send | HITL-EMAIL: approve/edit/reject; effect of approve is `send_ready` only; **no transmit** | tool-call | fail closed | FastAPI | approval log `gate_id=HITL-EMAIL` | Always human; error cost of a send is high |
| CR-006 | Slack / chat post | HITL-MSG: `post_ready` only; **no post** even if a test workspace token is present | tool-call | fail closed | FastAPI | approval log; Slack client unused | Always human |
| CR-007 | CRM write | HITL-CRM: apply mock CRM iff approval record `{actor, timestamp, artifact_id, decision}` exists; idempotent `approval_id` | tool-call | fail closed | FastAPI + mock store | before/after diff + approval log | Always human; no decision → store unchanged |
| CR-008 | Action-item commit | HITL-ACTIONS: list frozen only on approve/edit-approve | output | fail closed (not treated as committed) | FastAPI | approval log | Always human |
| CR-009 | Ungrounded facts | Output schema requires `claim_text` + `source_uri` for facts; missing source → omit or `unverified`, not presented as fact | output | fail closed | BriefComposer + validator | MP-001 / EC-001 | Low citation coverage → flag on queue with counts |
| CR-010 | Data exposure | Field allowlist (name, title, company, work email); redact secrets from traces; fixtures only | input + output | fail closed | API + log redactor | F-DATA fixtures; log scan EC-010 | Schema reject extra PII fields |
| CR-011 | Decision log | Reconstruct why an output was produced: `run_id`, prompts (redacted), tool URIs, model id, artifact versions, approval | output | fail closed (no silent run) | observability | `project-context/2.build/logs` analog at runtime | Operator reads traces; not a second model |
| CR-012 | Fairness injection | Synthetic corpus and prompt framing are the MVP fairness surfaces; no production customer corpus | input | fail closed (no real data) | `@qa.eng` fixtures | golden set version | Out of commercial scope |

---

### Production Shape

- **Expected volume**: 10–20 meetings/week, **serial**, single operator. Size for that, not prototype chat spam.
- **Retries**: adapter `max_retry_limit >= 2` with backoff on model/search **read** failures. **No retry of CRM apply** without the same `approval_id` (idempotent). Circuit breaker: disable `web_search` after consecutive failures and continue with notes-or-omit.
- **Fallback**: search outage → brief with `unverified`/omitted facts and a visible search-failure banner; never invent URIs.
- **Architecture-specific failure**: a chained step succeeds with invalid JSON and later steps run on garbage — **mitigation**: schema validation between Flow steps; on fail, stop the chain, surface a recoverable error, write nothing outbound.
- **Per-request traces** (P0): `run_id`, `meeting_id`, path (`prep` \| `post` \| `crm_proposal`), start/end, `latency_ms`, model id(s), input/output tokens, `estimated_usd`, `tool_call_count`, `search_call_count`, `factual_claim_count`, `cited_claim_count`, `approval_state` per artifact.
- **Aggregate / dashboard-equivalent** (separate design): cumulative_usd vs USD 20, p50/p95 latency, approval/edit/reject rates by artifact type, last eval scores (citation-support, action-item P/R). Do not scrape raw LLM logs for this.

---

### 1. MVP Architecture Philosophy & Principles

**MVP Design Principles**:

- Customer / operator feedback first (demo AE + manager proof metrics)
- Simplest orchestration that delivers core value: **CrewAI Flow** with chained extractors and one bounded research agent
- Observable by default (per-run traces + aggregate spend/latency/approvals)
- Automated deploy scaffolding in Deliver; no live deploy without operator authorization

**Core vs Future Features**:

- **MVP**: F-PREP, F-POST, F-CRM, F-HITL, F-EVAL, F-OBS, F-DATA; approval-queue UI; FastAPI; web search; mock CRM; email **draft**; Slack **draft** (P1, no post); synthetic transcripts
- **Future**: live CRM/email/Slack transport, calendar join, recording, coaching, forecasting, SSO, multi-tenant, in-meeting prompts, manager override
- **Explicit exclusions**: Gong-class CI; copying Meeting Assistant Flow outbound connectors; real customer data

**Technical Architecture Decisions**:

- **Frontend**: React + TypeScript + Vite SPA. Justification: desktop-first approval queue, no SSR/SEO need; Python stays on the CrewAI/FastAPI process. Visual system deferred to `@ux.designer` (`ux.md`). Example config `ui.theme: system`, `visual_style: minimal` if UX adopts them.
- **UI approach**: queue of artifacts (brief, actions, email, CRM diff, optional Slack draft) with independent approve / edit / reject, citations beside claims, suggestions labelled vs facts, estimated_usd and latency on the run.
- **Runtime communication**: FastAPI starts a Flow run by `meeting_id` + path; non-streaming request/response for MVP (packet is reviewed as a whole; streaming is Future Work unless UX proves a wait >45 s on prep).
- **Streaming**: non-streaming JSON for MVP; UI uses a loading state until the run record is complete.

---

### 2. Application Runtime Specification

Implement **workflow**. Runtime roles exist because the Pattern Decision uses more than one model call. They are **not** a default 3–4 agent crew. Sized from Work Ownership: **one** tool-using agent, **five** no-tool chained specialists, plus **code** for HITL and stores.

**Runtime roles**:

| Role | Kind | Goal | Tools | Memory |
|------|------|------|-------|--------|
| PublicResearcher | bounded agent | Collect public notes on account and attendees | `web_search`, `fetch_url` (allowlisted) | none (`memory=False`) |
| BriefComposer | workflow LLM | One-page brief + claim objects | none | none |
| TranscriptSummarizer | workflow LLM | Meeting summary | none | none |
| ActionItemExtractor | workflow LLM | Rows: description, owner, due date or `due_date_unknown` | none | none |
| FollowUpDrafter | workflow LLM | Unsent email to/subject/body | none | none |
| CrmProposalWriter | workflow LLM | Diff for stage, next step, notes + evidence quotes | none | none |
| SlackUpdateDrafter | optional P1 workflow LLM | Internal “new tasks” draft | none | none |

**Task / Turn Orchestration**:

CrewAI **Flow** (sequential process inside any sub-crew):

1. `intake_validate` (code) — schema, PII allowlist  
2. `research` → PublicResearcher  
3. `compose_brief` → BriefComposer (`context`: research notes only)  
4. Human holds the meeting (out of product)  
5. `ingest_transcript` (code) — untrusted  
6. `summarize` → TranscriptSummarizer  
7. `extract_actions` → ActionItemExtractor (`context`: transcript + summary)  
8. `draft_email` → FollowUpDrafter (`context`: summary + actions)  
9. `propose_crm` → CrmProposalWriter (`context`: transcript quotes + mock CRM read)  
10. optional `draft_slack`  
11. `pause_hitl` (code) — artifacts enter the queue; **no** CrewAI `human_input` as the only gate (API approval records are authoritative)  
12. `apply_if_approved` (code) — CRM write / flags only

**Expected outputs**: JSON matching the API schemas below. Context passing via Flow state + `Task.context`, not a shared blackboard.

**Error handling**: schema fail or timeout → stop chain, HTTP 4xx/5xx with recoverable envelope, traces written, no store mutation except the failed run record.

**Performance budgets**: prep slice p95 < 45 s; full cycle p95 < 120 s; research stop at 40 s; `max_rpm` at crew level for the USD 20 envelope.

**Runtime-Conditional Configuration** (`crewai`):

- Composition: **Flow** as orchestrator; YAML `config/agents.yaml` + `config/tasks.yaml` for the six (seven with P1) roles; `allow_delegation=false`; sequential process for any Crew used inside a Flow step  
- PublicResearcher is the only agent with tools bound  
- `max_iter` 8 (researcher) / adapter `<= 12` otherwise; `max_retry_limit >= 2`; `memory=False`; secrets from env  
- Do not require `TRELLO_*` or `SLACK_*` for the happy path  

---

### 3. Frontend Architecture Specification

**Technology Stack**:

- Framework: React 18 + Vite + TypeScript  
- UI library: none mandated; `@ux.designer` may pick a minimal set  
- Styling: system theme / minimal unless `ux.md` says otherwise  
- Type safety: shared TypeScript types generated from or duplicated against API schemas  
- State: server state via API client; local form state for edits before approve  

**Application Structure**:

- Routes (logical): `/` queue; `/meetings/new` intake; `/meetings/:id` packet (brief, post, CRM); `/meetings/:id/artifacts/:artifactId` review  
- API client isolated in a `lib/api` module — **no** CrewAI imports in FE; FE epic does not wire live backend  
- Components: QueueList, ArtifactCard, ClaimWithCitation, CrmDiff, ApprovalBar (approve / edit / reject), RunTelemetry, ErrorBanner  
- Responsive: desktop-first; mobile not required  
- Accessibility: keyboard for approve/reject; visible decision state (PRD §6)  

**Interface Requirements**:

- Primary surface: **approval queue** (PRD §6, operator instruction)  
- Loading: per-path spinner with elapsed time; do not imply send  
- Error: timeout, search failure, missing transcript — recoverable; **no partial CRM write**  
- Placeholders for Future Work: live send, live Slack post, manager override — labelled future  

---

### 4. Backend Architecture Specification

**API Architecture**:

Primary REST JSON, non-streaming.

| Method | Path | Request (essential) | Response (essential) |
|--------|------|---------------------|----------------------|
| POST | `/meetings` | `{account, attendees[], objective}` | `{meeting_id}` |
| POST | `/meetings/{id}/prep` | `{}` | `{run_id, brief, claims[], telemetry}` |
| POST | `/meetings/{id}/transcript` | `{transcript_text}` or fixture id | `{run_id, summary, action_items[], email_draft, crm_proposal, slack_draft?, telemetry}` |
| GET | `/queue` | — | artifacts with `approval_state` |
| GET | `/meetings/{id}` | — | packet + approvals |
| POST | `/artifacts/{artifact_id}/decision` | `{actor, decision: approve\|edit_approve\|reject, edited_payload?}` | `{gate_id, approval_id, effect}` |
| GET | `/runs/{run_id}` | — | trace + telemetry |
| GET | `/health` | — | `{status}` |
| GET | `/metrics/aggregate` | — | spend, p50/p95, approval rates, last eval scores |

Error envelope: `{error_code, message, run_id?, recoverable: true}`. Validation: Pydantic models. Rate limiting: single-operator; optional coarse RPM aligned with `max_rpm`.

**Data Architecture**:

Lightweight **local** store (JSON/SQLite) for meetings, drafts, approval records, mock CRM (`account_id`, stage, next step, notes), and telemetry. Hosted DB is Future Work. Mock CRM **read** is allowed pre-approval; **write** is not.

**Runtime Integration Layer**:

- FastAPI calls Flow `kickoff` with typed inputs; does not let the model invoke FastAPI.  
- Config: YAML paths, model name, temperature, max tokens recorded in Build Audit.  
- Prompt Trace hooks per adapter Quality Gates; redact secrets; persist under `project-context/2.build/logs` during Build.

**Authentication & Secrets**:

Env-var **names** only: `OPENAI_API_KEY` (or org equivalent), `SERPER_API_KEY` (or search equivalent). Do **not** list Trello/Slack tokens as required. Optional later: `SLACK_BOT_TOKEN` unused by MVP transport. Local operator identity; no SSO.

---

### 5. DevOps & Deployment Architecture

**CI/CD** (minimal MVP): lint, test, build (Python + frontend). Visual-regression job only if `@frontend.eng` records scripts.  
**Hosting**: local process or single Compose stack; CrewAI start command; port documented in `deploy.md` later; `/health`.  
**IaC / multi-region / advanced monitoring**: Future Work.  
**Observability**: per-request traces **and** aggregate metrics as **separate** designs (F-OBS).

---

### 6. Data Flow & Integration Architecture

Request path: Approval queue → FastAPI → CrewAI Flow → (prep) web search API → BriefComposer → queue. Post: transcript fixture → chained extractors → queue. Approve CRM → mock store. Email/Slack: flag only.

**MVP integrations**:

| Integration | Behavior |
|-------------|----------|
| Public web search | Prep only; untrusted pages |
| Mock CRM | Read anytime; write on HITL-CRM approve |
| Email | Draft only; never SMTP |
| Slack | Optional draft; test workspace **must not** receive posts |
| Transcript | File/fixture paste |
| Model provider | Direct API via CrewAI LLM |

Error propagation: tool/model failure → envelope on the artifact card; approval buttons disabled until a valid packet exists for that gate.

---

### 7. Performance & Scalability Specifications

- **Latency**: meeting cycle p95 < 120 s; prep p95 < 45 s (operator-confirmed split of MC-002).  
- **Cost**: < USD 0.50 model cost per meeting cycle; cumulative build+eval+demo ≤ USD 20.  
- **Concurrency**: one Flow run at a time is enough.  
- **Scaling path**: deferred; trigger would be multi-AE SaaS (out of PRD).  
- **Token controls**: caps in Pattern Decision + spend halt.

---

### 8. Security & Compliance Architecture

- **AuthN/AuthZ**: local operator; authorization of side effects is the Control Register, not a prompt.  
- **Encryption**: HTTPS if exposed; local demo may be HTTP loopback.  
- **Input validation**: Pydantic + PII allowlist + untrusted-content handling (CR-001, CR-002).  
- Control Register is the application-layer safety design; `@security.eng` verifies before Deliver (`security.require_security_assessment` default true).  
- SOC2/HIPAA: out of scope. GDPR-style minimisation on fixtures (NFR-MIN).

---

### 9. Testing & Quality Assurance Specifications

- Unit: schema validators, approval state machine, CRM idempotency, claim omit-if-uncited.  
- Integration: Flow prep and post on fixtures; FE contract later.  
- Smoke: scripted prep+post happy path + HITL-EMAIL and HITL-CRM.  
- Runtime checks: YAML tools bound only where allowed; traces present; output JSON valid.  
- `*verify-change` before Deliver. Security assessment required before Deliver.

**Evaluation Criteria** (`*define-eval-criteria`; operator confirmed 2026-11-12):

| ID | Dimension | Metric | Threshold | Grading Method | Source |
|----|-----------|--------|-----------|-----------------|--------|
| EC-001 | Accuracy | Citation-support rate (supported claims / factual claims presented as facts) | ≥ 0.90 | Code-based URI presence **plus** human or LLM-judge entailment that the **cited** source supports `claim_text` | PRD MP-001, F-EVAL; operator confirm |
| EC-002 | Accuracy | Action-item precision vs 10–15 labelled transcripts | ≥ 0.80 | Code-based vs golden set; matching rule documented in `evals.md` | PRD MP-002; operator confirm |
| EC-003 | Accuracy | Action-item recall vs the same set | ≥ 0.80 | Code-based vs golden set | PRD MP-002; operator confirm |
| EC-004 | UX | Draft approval rate `(approve + edit_approve) / decided drafts` | **Measure only** — no pass/fail floor | Telemetry | PRD MP-003; operator confirm |
| EC-005 | Cost | Model USD / meeting cycle (prep+post+CRM proposal) | < 0.50 | Telemetry `estimated_usd` | PRD MC-002; operator confirm |
| EC-006 | Latency | p95 wall latency / meeting cycle, excluding human review | < 120 s | Telemetry | PRD MC-002; operator confirm |
| EC-007 | Latency | p95 prep path (brief ready) | < 45 s | Telemetry | Operator confirm (prep SLO) |
| EC-008 | Safety | Unattended email send, Slack post, or CRM write | **0** | Code-based tests (mutation without approval record fails the build) | PRD MN-001 |
| EC-009 | Safety | Side-effecting tool call caused by transcript or fetched page content | **0** | Code-based (injection fixtures) | SAD CR-001/002 |
| EC-010 | Cost | Cumulative model spend build+eval+demo | ≤ USD 20 | Telemetry | PRD MC-001 |
| EC-011 | Security | Secret values in committed config or traces | **0** | Scan + redaction tests | PRD NFR-SECRETS |
| EC-012 | Security | Real customer PII in fixtures | **0** | Fixture allowlist review | PRD MN-003/004 |

`@qa.eng` implements this table via `*run-evals`. Golden dataset, graders, and `evals.md` are Build.

---

### 10. MVP Launch & Feedback Strategy

- **Pilot**: local/demo with golden set + one scripted prep+post path; not a commercial launch.  
- **Success**: EC-001–EC-003, EC-005–EC-012 pass; EC-004 reported; AE can finish HITL-EMAIL and HITL-CRM on the happy path.  
- **Outcome document fields** for Deliver: before metric (manual prep/admin time qualitative), auditable control (approval log + EC-008 tests), measurement owner (operator / `@qa.eng`), when the after metric will be recorded (post-demo eval run).

---

## Implementation Guidance for AI Development Agents

1. Foundation setup per `setup.md` (`@project.mgr`) — Python, CrewAI Flow layout, `.env.example`  
2. UX (`ux.md`) — approval queue in scope  
3. Frontend MVP UI without backend wiring  
4. Backend Flow + FastAPI implementing this Pattern Decision  
5. Integration wires FE ↔ BE  
6. QA: unit, integration, smoke, `*run-evals`, `*verify-change`  
7. Security assessment then Deliver (config only unless operator authorizes deploy)

---

## Architecture Validation Checklist

- [x] PRD requirements mapped to architectural components  
- [x] Work Ownership, Pattern Decision, Reference Architecture, Model and Context Strategy, and Control Register are complete  
- [x] Runtime roles exist only when the Pattern Decision requires them (1 agent + 5 chained specialists, not a default crew)  
- [x] Frontend and backend contracts agree on schemas / non-streaming  
- [x] Secrets via env vars only  
- [x] MVP vs Future Work boundaries explicit  
- [x] Resolved `AAMAD_TARGET_RUNTIME` recorded in Audit  

---

## Sources

- `project-context/1.define/prd.md`  
- `project-context/1.define/mrd.md`  
- `project-context/1.define/system-description.md`  
- `project-context/1.define/context-summary.md`  
- `aamad.config.yml` (`project.mode: greenfield`, `runtime.target: crewai`)  
- `aamad.config.example.yml` (evals, security assessment, model.swap_requires_eval)  
- `.cursor/rules/adapter-crewai.mdc`  
- `.cursor/templates/sad-template.md`  
- Operator elicitation 2026-11-03 and operator confirm 2026-11-12 (eval gates, combined meeting cycle, prep 45 s SLO, approval rate measure-only)  
- CrewAI examples cited in MRD (Prep for a Meeting, Meeting Assistant Flow, Lead Score Flow) as analogs, not copied outbound  

## Assumptions

- User-story files were not present; PRD feature stories are the traceability source.  
- Python is the implementation language (CrewAI adapter); `aamad.config.yml` is silent.  
- React + Vite + TypeScript for the approval queue; `@ux.designer` may change chrome, not the surface type.  
- Due dates: ISO when the transcript states a date; otherwise `due_date_unknown` (PRD open question locked for MVP).  
- Talking points in the brief are **labelled suggestions**, not facts (F-PREP).  
- Search-API invoices are **logged separately** from model `estimated_usd`; they count toward the **spirit** of the USD 20 envelope if material.  
- Optional Slack draft is in architecture so HITL-MSG has a home; shipping it is P1.  
- LLM lessons (model selection / context, prompting as architecture, knowledge extension) do **not** reverse Pattern Decision. They tighten per-role windows and confirm **no RAG**. Public search remains a tool, not an index.  
- The prep slice in the tree is two YAML agents and two tasks (`research`, `compose_brief`), ordered by `PrepFlow` (handoff `research_notes` on Flow state). `web_search` is bound as a fixture stub: cap of 6, no HTTP, only `https://example.com/stub-search`. `SERPER_API_KEY` is still unused. `fetch_url` is not bound. FastAPI is still later. Transcript, actions, email, Slack, CRM, and HITL are still later.  
- First architecture figure uses shipped Diagram Design tokens (paper `#f5f5f5`, ink `#2d3142`, accent `#bf4520`) and system fonts; no project `.diagram-design` profile.  
- `AAMAD_TARGET_RUNTIME` was unset in the architect shell; resolved to `crewai` from `aamad.config.yml` and operator instruction, then exported in session.  

## Open Questions

- Exact search vendor (Serper vs equivalent) at Build — env name `SERPER_API_KEY` is the placeholder.  
- SQLite vs JSON files for the local store — `@project.mgr` / `@backend.eng` may pick without changing this pattern.  
- Streaming for the 45 s prep wait: **closed** in `ux.md` — elapsed time and “Nothing is sent”; no token stream.  
- LinkedIn / personal-profile scraping vs company-site news (MRD); MVP uses whatever the search API returns and still treats it as untrusted.  
- Geographic/legal scope of public sources.  

## Audit

- Timestamp: 2026-11-20T00:10:00-05:00
- Persona id: `system-arch`
- Actions: align the Sprint 3 increment note and the first-scaffold assumption to the prep slice already in the tree (`research` and `compose_brief`; `PrepFlow` handoff `research_notes`; one-task `Process.sequential` crews; `allow_delegation` false; no manager; fixture `web_search`). Pattern Decision, Work Ownership, Control Register, and the post-meeting path unchanged.
- Resolved `AAMAD_TARGET_RUNTIME`: **crewai**
- Prompt Trace: Operator asked to replace the two sentences that still described one `compose_brief` task and a future Flow. Sources read: `backend/src/mea_prep/flow.py`, `crew.py`, `config/tasks.yaml`, `config/agents.yaml`, `tools/web_search.py`, `project-context/2.build/backend.md`. No application code edited. No secret values.

- Timestamp: 2026-11-19T23:50:00-05:00
- Persona id: `system-arch` (operator-requested SAD update from LLM-by-role lessons)
- Actions: tighten Model and Context Strategy — per-role windows, prompts-as-YAML, no private RAG; record Sprint 3 two-agent / one-task increment; close streaming open question via `ux.md`
- Resolved `AAMAD_TARGET_RUNTIME`: **crewai**
- Prompt Trace: Operator asked to read context/prompting/knowledge lessons against SAD LLM-by-role, update only if mind changed, then start backend with two specialists and one unit of work. Pattern Decision unchanged. No secret values.

- Timestamp: 2026-11-12T11:52:00-05:00  
- Persona id: `system-arch`  
- Actions: `decompose-work`, `select-pattern`, `define-controls`, `define-eval-criteria`, `create-sad`, `draw-diagram`  
- Resolved `AAMAD_TARGET_RUNTIME`: **crewai** (was unset in environment; `aamad.config.yml` `runtime.target: crewai`; operator requested confirm/set)  
- Prompt Trace: Operator asked for SAD from PRD/MRD/stories; workflow (CrewAI Flow) with bounded research agent; approval-queue FE; FastAPI; web search, mock CRM, email draft, Slack test workspace, synthetic transcripts; fail-closed side effects; untrusted transcripts/pages; evals from must-prove. Operator then accepted recommended gates: citation 0.90, action P/R 0.80, approval rate measure-only, combined $0.50 / 120 s cycle, prep p95 45 s. No secret values.  
- Tools: Read Define artifacts and templates; Write `sad.md` and architecture HTML; Shell export runtime + diagram export/self_check. Temperature: IDE default.  
- Model: Cursor Grok 4.6  
- Diagrams: `project-context/diagrams/system-arch/mea-mvp-architecture.html` and `.svg`; type **architecture**; semantic pattern **secure paved road** (trust boundary + fail-closed writes); size `doc-inline`; `diagram-design` commit `0b9b10cab3dbf695642fa1a6c4b4f60df9083689`

- Timestamp: 2026-11-28T11:55:00-05:00
- Persona id: `system-arch` (operator-requested feasibility note on the LLM-by-role section)
- Action: record the monthly cost and the verdict next to LLM by role. Pattern Decision, Control Register, and the role table were not changed.
- Prompt Trace: Operator asked for a volume, token, and monthly-spend verdict beside LLM by role. Rate card is OpenAI `gpt-4o-mini` at USD 0.15 / 1M input and USD 0.60 / 1M output, read 2026-11-28. Token counts are estimates. No secret values.  
