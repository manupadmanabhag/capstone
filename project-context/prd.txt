# Product Requirements Document — Meeting Enablement Assistant

**Deep Research Report / MRD**: `project-context/1.define/mrd.md`  
**System Description**: `project-context/1.define/system-description.md`  
**System Concept**: Meeting Enablement Assistant (MEA) — a governed sales meeting assistant that drafts a cited pre-meeting brief, post-meeting notes and follow-up, and mock-CRM updates, and that never sends mail, posts a message, or writes CRM without explicit human approval.  
**Selected Runtime**: crewai (`AAMAD_TARGET_RUNTIME=crewai`)

This PRD does not prescribe an agent roster or an application pattern. `@system.arch` records Work Ownership and Pattern Decision in `sad.md`.

---

## 1. Executive Summary

**Problem Statement**

- B2B account executives running 10–20 external meetings a week lose selling time to pre-meeting research, post-meeting notes, follow-up email, and CRM hygiene. Salesforce *State of Sales* 6th edition (2024) found reps spent **30%** of the week selling and **70%** on non-selling work, including research and manual data entry; the 7th edition extract shows **40% / 60%**. Only **35%** of sales professionals completely trusted organizational data accuracy.
- Auto-sync notetakers and example automations (including CrewAI Meeting Assistant Flow’s Trello/Slack writes) optimize speed by writing outward without a hard approval record. That conflicts with CRM integrity and with this operator’s must-not list.
- Target population for MVP: one AE plus their sales manager in a **synthetic-data demo**, analog to a B2B AE workflow. Not a multi-tenant commercial launch.

**Solution Overview**

- Produce a **one-page pre-meeting brief** on account and attendees from **public sources**, with a **citation on every factual claim**.
- After the meeting, turn a **synthetic transcript** into a **summary**, **action items (owner, due date)**, and a **draft follow-up email**.
- **Propose** mock-CRM updates (stage, next step, notes). **Never** send email, post a message, or persist CRM writes without an **explicit human approval** event.
- Differentiate from Gong-class CI and Fireflies-class notetakers by shipping **provenance + default-deny outbound + published evals**, not recording or coaching.
- Success metrics (all P0): citation-support rate; action-item precision and recall on 10–15 labelled synthetic transcripts; human approval rate of drafts; cost and latency per meeting.

**Strategic Rationale**

- Right response: compress prep/admin while **raising** trust relative to unattended write-back (MRD §1, §3; Gangly 2026: auto-sync without review is not a quality benchmark).
- Business case for MVP is operational: fit the AAMAD capstone, ~USD 20 model-credit envelope, and proof metrics. Commercial TAM (enablement platforms ~USD 5–8B in 2026 estimates) is context only.
- Timing: capture is commoditized; **governed drafting** is the open gap this MVP is allowed to occupy.

---

## 2. Market Context & User Analysis

**Target Market / Users**

- **Primary persona — B2B Account Executive**: 10–20 external meetings per week; needs a readable brief before the call and a complete, editable after-call packet; will not tolerate silent sends.
- **Secondary persona — Sales Manager**: consumes CRM hygiene and proof (approval rate, evals, cost/latency); does not need a separate coaching suite in MVP.
- **Segment size**: N/A as a revenue target. Adjacent category sizing is in `mrd.md` (conflicting analyst TAMs; use as range only).
- **Geography**: unspecified; MVP is language-English synthetic fixtures. Expansion N/A.

**User Needs Analysis**

| Pain | Need | MEA response |
|------|------|----------------|
| 30–60 min / 35–45 min prep across tabs | One-page cited brief | MD-001 |
| Memory notes 18–22 min, low fidelity | Transcript → summary + actions | MD-002 |
| CRM stages/notes lag or auto-wrong | Proposed patch + approval | MD-003, MN-001 |
| Hallucinated “facts” | No fact without a source; measure support | MN-002, MP-001 |
| Real customer data in a capstone | Synthetic transcripts + mock CRM | MN-003, MN-004 |

**Journey (primary AE)** — stages as a table (no diagram in this repo yet):

| Stage | AE action | System | Sentiment (research) |
|-------|-----------|--------|----------------------|
| 1. Select meeting | Provide account, attendees (business contact), objective | Intake | Neutral |
| 2. Read brief | Skim one page, open citations | Prep output | Med-high if cited; low if invented |
| 3. Hold meeting | Out of product | — | — |
| 4. Submit transcript | Provide synthetic transcript | Post intake | Neutral |
| 5. Review drafts | Edit summary, actions, email, CRM proposal | Review surface | **Trough risk**: pressure to “just send” |
| 6. Approve gates | Approve / edit / reject per artifact | Approval log; mock CRM write only if approved | Recover if fast and reversible |

**Competitive Landscape**

- Direct: Gong, Chorus/ZoomInfo, Clari/Salesloft, Fireflies, Fathom, Avoma — capture, CI, CRM sync (MRD §1).
- Indirect: manual LinkedIn+CRM prep; CrewAI example projects used as **implementation analogs**, not products.
- Gap: claim-level citations + hard HITL + eval golden set + sub-USD 0.50 inference. MVP does not match enterprise CI depth and must not pretend to.

---

## 3. Technical Requirements & Architecture

Constraints only. Pattern verdict is SAD.

### Discovery constraints

From `system-description.md`. Kind: **requirement** unless noted.

**Must do**

| ID | Constraint |
|----|------------|
| MD-001 | One-page pre-meeting brief; public sources; citation per factual claim |
| MD-002 | Transcript → summary, action items with owners and due dates, draft follow-up email (unsent) |
| MD-003 | Propose mock-CRM stage, next step, notes |

**Must not**

| ID | Constraint |
|----|------------|
| MN-001 | No email send, message post, or CRM write without explicit human approval |
| MN-002 | No fact stated without a source |
| MN-003 | No real customer data |
| MN-004 | No personal data beyond business contact details |

**Must cost**

| ID | Constraint |
|----|------------|
| MC-001 | Whole build (dev + evals + demo runs) ≤ ~USD 20 model credits |
| MC-002 | Per meeting processed: < USD 0.50 model cost and < 120 s (p95), excluding human review time |

**Must prove**

| ID | Evidence |
|----|----------|
| MP-001 | Share of brief factual claims supported by the *cited* source |
| MP-002 | Action-item precision and recall on 10–15 hand-labelled synthetic transcripts |
| MP-003 | Human approval rate of drafts (logged approve / edit / reject) |
| MP-004 | Cost and latency per meeting (per-run telemetry) |

**Feasibility notes for the architect (not a pattern verdict)**

- CrewAI examples prove research-brief, transcript-to-tasks, and HITL review as *possible* runtime shapes.
- Meeting Assistant Flow’s live Trello/Slack side effects **violate MN-001** if copied.
- Unbounded research loops can breach MC-002 on mid-tier prices (MRD token arithmetic). Cap tools, iterations, and search calls.
- Citation support needs structured claims (text + URI + optional quote), not a bibliography appendix alone.

### Runtime constraints (crewai)

- Adapter: YAML `config/agents.yaml` and `config/tasks.yaml`; secrets from env; record llm, temperature, max tokens in Build Audit.
- Least-privilege tools per task. Web search only on the prep path. No mail/Slack/Trello tools on MVP happy path.
- After Pattern Decision, consider `max_iter <= 12` unless justified, `max_retry_limit >= 2`, crew-level `max_rpm`, `memory=False` unless SAD justifies otherwise, optional `human_input` or equivalent pause for MN-001.
- Identity: local operator identity is enough; no SSO.
- Data minimisation: persist business-contact fields only; redact secrets from traces under `project-context/2.build/logs`.
- Model swap requires eval (`quality.require_evals` framework default).

### Integration Requirements

| Integration | MVP | Deferred |
|-------------|-----|----------|
| Public web search | Yes (env-keyed API) | Licensed sales-intel |
| Mock CRM | Yes (stage, next step, notes, account id) | Salesforce/HubSpot |
| Email | Draft only | SMTP/Gmail send |
| Chat/Slack | Optional **draft** of an internal update; **no post** | Slack API |
| Transcript source | File/fixture paste | Zoom/Meet bot |
| Auth | Local/.env | SSO |
| Storage | Local files or lightweight store for drafts, approvals, telemetry | Hosted DB |

**Authentication and security**: no committed secrets; `.env.example` names only (`OPENAI_API_KEY` or org equivalent, search-API key if used). Do not list Trello/Slack tokens as required. Assessment by `@security.eng` before Deliver (framework default).

**Performance**: see NFR; 10–20 meetings/week/AE; single-operator concurrency is enough.

### Infrastructure Specifications

- Hosting MVP: local or single-container demo aligned with CrewAI start command (SAD DevOps). No multi-region.
- Compute: developer laptop / small VM; memory sized for one crew run.
- Network: egress to model provider and search API only.
- **Monitoring and logging (P0 — not optional)**  
  - **Per-request**: `run_id`, meeting_id, path (prep|post|crm_proposal), start/end timestamps, wall latency_ms, model id(s), input/output tokens, estimated_usd, tool_call_count, search_call_count, factual_claim_count, cited_claim_count, approval_state per artifact.  
  - **Aggregate / dashboard-equivalent**: cumulative_usd vs USD 20, p50/p95 latency, approval/edit/reject rates by artifact type, last eval scores (citation-support, action-item P/R).  
  - Redact secrets and transcript PII beyond business contacts.

---

## 4. Functional Requirements

### Core Features (Priority P0)

**F-PREP — Cited one-page brief**

- Story: As an AE, I want a one-page account-and-attendee brief with a source on every factual claim, so that I can walk into the meeting without uncited invention.
- Acceptance:
  - Input: account identifier, attendee business contacts, meeting context/objective.
  - Output: single-page brief (account, attendees, relevant public facts, optional talking-point suggestions clearly labelled as suggestions not facts).
  - Every factual claim object has `claim_text` + `source_uri` (or equivalent id). Missing source → claim omitted or marked `unverified` and not presented as fact.
  - No live email/CRM writes.

**F-POST — Transcript package**

- Story: As an AE, I want summary, action items, and a follow-up email draft from the transcript, so that I do not reconstruct the call from memory.
- Acceptance:
  - Input: synthetic transcript (+ meeting id).
  - Output: summary; action items each with description, owner, due date or explicit `due_date_unknown`; email draft with to/subject/body **unsent**.
  - Action items evaluated against the golden set (F-EVAL).

**F-CRM — Mock CRM proposal**

- Story: As an AE, I want proposed stage, next step, and notes, so that CRM hygiene is a review task not a blank page.
- Acceptance:
  - Read mock CRM record; emit a **proposal** diff (before/after for stage, next step, notes).
  - Mock store unchanged until F-HITL approval for CRM.

**F-HITL — Human approval points (P0, explicit)**

Required independent gates. A single “OK” that sends everything is **not** acceptable.

| Gate ID | Artifact | Human decisions | Effect of Approve | Effect of Reject / no decision |
|---------|----------|-----------------|-------------------|--------------------------------|
| HITL-EMAIL | Follow-up email draft | Approve / Edit-then-approve / Reject | Marked `send_ready` only. MVP **does not transmit**. | Remains draft; no send |
| HITL-MSG | Any chat/Slack-style message draft (if produced) | same | `post_ready` only; **no post** | No post |
| HITL-CRM | CRM proposal (stage, next step, notes) | same | Apply to **mock** CRM; log actor, timestamp, payload | Mock CRM unchanged |
| HITL-ACTIONS | Action-item list | Approve / Edit / Reject | Frozen list for eval and display | Not treated as committed |

- Approval record fields (minimum): `gate_id`, `artifact_id`, `actor`, `timestamp`, `decision`, `edited_payload` (if edit).
- Automated tests must attempt send/post/write **without** a record and **fail the product** if mutation occurs.
- Sales manager may view records; they do not bypass AE rejection in MVP unless SAD later defines manager override (out of scope).

**F-EVAL — Eval golden set (P0, explicit)**

- Versioned corpus under the repo (path for `@qa.eng`): **10–15 synthetic transcripts**, each with hand-labelled action items (description, owner, due date or unknown).
- Additional labelled **brief-claim samples** (synthetic accounts/attendees + expected citable facts or an abstain list) sufficient to compute MP-001.
- Mock CRM fixtures aligned to those meetings.
- Pipeline reports:
  - Citation-support rate = supported claims / factual claims presented as facts.
  - Action-item precision and recall vs labels (matching rule documented in evals.md; do not invent fuzzy matching in production code without SAD).
- Eval run is a **Build gate** when a model or prompt changes (`model.swap_requires_eval` / `quality.require_evals`).
- Working numeric assumptions (operator did not set thresholds): citation-support ≥ 0.90; P ≥ 0.80; R ≥ 0.80. Official numbers live in `evals.md`; until then these are planning targets, not silent product claims.

**F-OBS — Observability (P0, explicit)**

- Every crew/flow run emits the per-request schema in §3.
- Operator can read aggregate spend, latency percentiles, approval rates, and last eval scores without scraping raw LLM logs.
- Traces stored under `project-context/2.build/logs` for Build; runtime analog in SAD. Secrets redacted.

**F-DATA — Synthetic & minimised data**

- Fixtures only. Person fields: name, title, company, work email (as needed). No home address, personal mobile, private social dumps, health/finance identifiers.

### Enhanced Features (Priority P1)

- Internal Slack-style **draft** of “new tasks” (Meeting Assistant analog) still gated by HITL-MSG.
- Manager read-only digest of weekly approval rate and cost.

### Future Features (Priority P2)

- Live CRM, live email send, live Slack, calendar auto-join, call recording, coaching, forecasting, lead scoring as a product, SSO, multi-tenant SaaS, in-meeting real-time prompts.

---

## 5. Non-Functional Requirements

**Performance**

- NFR-LAT: p95 < 120 s per meeting processed (definition: Open Question if prep+post share one budget).
- NFR-TPUT: support serial processing of the golden set in one eval job; no multi-tenant SLA.
- NFR-AVAIL: demo/local; no 99.9% target.

**Security & Compliance**

- NFR-PII: MN-003, MN-004.
- NFR-SECRETS: env only; forbid committed secrets.
- NFR-OUTBOUND: default deny.
- NFR-MIN: ICO-style minimisation as design policy on fixtures.
- Regulatory certification (SOC2, HIPAA) out of scope.

**Scalability & Reliability**

- Scaling triggers deferred.
- On model/tool failure: no outbound; surface a recoverable error to the AE; record Diagnostic-quality logs.
- Retry policy: adapter `max_retry_limit`; must not double-apply CRM on retry (idempotent approval ids).

---

## 6. User Experience Design

**Interface Requirements**

- A review surface is **in scope** (web, notebook, or structured CLI). Exact visual system is `@ux.designer` after SAD. `aamad.config.yml` does not set UI keys; example defaults (minimal, system theme) apply only if UX adopts them.
- Accessibility baseline when a GUI exists (keyboard for approve/reject, visible decision state).
- Responsive: desktop-first AE review; mobile not required for MVP.

**Human–system interaction**

- Show citations next to claims (not a footer-only list).
- Label suggestions vs facts.
- Errors: timeout, search failure, missing transcript — recoverable, no partial CRM write.
- Explainability: each CRM proposed field shows why (quote from transcript or “insufficient evidence”).
- Transparency: display estimated_usd and latency on the run.

---

## 7. Success Metrics & KPIs

All items below are **requirements to measure**. Numeric gates marked assumption where the operator did not specify a number.

**Business / Operational**

| Metric | Target | Source |
|--------|--------|--------|
| Meetings the AE can process in demo | Golden set + at least one scripted prep+post happy path | Operator |
| Unattended outbound incidents | **0** | MN-001 |
| Cumulative model spend (build+eval+demo) | ≤ USD 20 | MC-001 |

**Technical**

| Metric | Target | Source |
|--------|--------|--------|
| Citation-support rate | Measure always; planning ≥ 0.90 | MP-001, assumption |
| Action-item precision | Measure always; planning ≥ 0.80 | MP-002, assumption |
| Action-item recall | Measure always; planning ≥ 0.80 | MP-002, assumption |
| USD / meeting | < 0.50 | MC-002 |
| Latency p95 / meeting | < 120 s | MC-002 |

**User Experience**

| Metric | Target | Source |
|--------|--------|--------|
| Draft approval rate | Measure always: (approve + approve-with-edit) / decided drafts | MP-003 |
| Time-to-value | Brief available before meeting clock; post packet before AE leaves the review surface | Journey |
| Task completion | AE can finish HITL-EMAIL and HITL-CRM on the happy path | F-HITL |

---

## 8. Implementation Strategy

**Development Phases**

- Phase 1 (Define): this MRD, PRD, then `@system.arch` SAD (five decisions), `@ux.designer` ux.md because a review surface is in scope, `@product-mgr` stories if requested.
- Phase 2 (Build): `@project.mgr` setup → FE/BE per SAD → `@integration.eng` → `@qa.eng` (qa.md + **evals.md**) → `@security.eng`.
- Phase 3 (Deliver): `@devops.eng` deploy.md / user-guide; **no live deploy** without operator authorization.

**Resource Requirements**

- Model credits ≤ USD 20. Search API optional. Human labelling of 10–15 transcripts.

**Risk Mitigation**

| Risk | Mitigation |
|------|------------|
| Example Slack/Trello copy-paste | Tests for default-deny; do not require those env vars |
| Hallucinated citations | Structured claims + MP-001 eval |
| Cost blowup | max_iter, search caps, cheap-tier default, halt on MC-001 |
| PII in fixtures | Synthetic generator + field allowlist |

---

## 9. Launch & Go-to-Market Strategy

N/A for commercial launch. MVP “launch” is a local/demo run with synthetic data, eval report, and approval log. GTM deferred to Future Work.

---

## Quality Assurance Checklist

- [x] Requirements traceable to MRD, system description, or recorded Assumptions
- [x] Technical specifications feasible with CrewAI adapter (pattern still open)
- [x] Success metrics aligned with must-prove
- [x] MVP vs Future Work explicit
- [x] Market sections not N/A (MRD produced)

---

## Sources

- `project-context/1.define/system-description.md`
- `project-context/1.define/mrd.md` (sources 1–23 therein)
- Operator elicitation 2026-11-03
- `aamad.config.yml` (greenfield, crewai)
- `aamad.config.example.yml` (framework defaults: evals, security assessment)
- `.cursor/rules/adapter-crewai.mdc`
- CrewAI example trees cited in the MRD

## Assumptions

- Working eval thresholds 0.90 / 0.80 until `evals.md` supersedes them.
- Approval-rate formula: decided drafts only; pending excluded from the denominator.
- “One page” ≈ 400–700 words or one print page; UX may refine.
- Python is the likely implementation language (CrewAI adapter); not set in the short `aamad.config.yml`.
- UI is in scope for approval/review; visual design is not specified here.
- Optional Slack-style **draft** is P1; email + CRM gates are P0.
- Diagram style guide is still default in this repo; journey is a table, not an SVG.
- MRD vendor sources (Gangly, Outreach, Floral) used only as directional time-tax, not as contractual SLAs.

## Open Questions

- Does one “meeting processed” budget include prep **and** post, or each path separately? (Blocks NFR-LAT/NFR-COST accounting.)
- CLI HITL vs GUI: operator should confirm before UX if a GUI is mandatory for the course.
- Due date resolver: ISO vs relative language.
- Are talking points in the brief facts (must cite) or labelled suggestions?
- Count search-API USD inside the USD 20 ceiling?
- Manager override of AE reject: out of scope unless operator adds it.
- Official eval thresholds if 0.90/0.80 are wrong.

## Audit

- Timestamp: 2026-11-03T18:50:00-05:00
- Persona id: `product-mgr`
- Action: `create-prd` (as part of `create-context`)
- Resolved runtime: `crewai` (`AAMAD_TARGET_RUNTIME` + `aamad.config.yml`)
- Prompt Trace: Operator asked for MRD then PRD for a sales enablement and meeting automation assistant based on CrewAI Prep for a Meeting, Meeting Assistant Flow, and Lead Score Flow; greenfield; crewai; tagged users and must-do/not/cost/prove; **HITL, eval golden set, and observability required as PRD requirements**. No verbatim dump of chat. Secrets: none.
- Tools: web research during MRD; file writes for system-description, mrd, prd, context-summary. No application code. Temperature: IDE default.
- Model: Cursor Grok 4.6
- Diagrams: none (style-guide gate not completed; table used for journey)
