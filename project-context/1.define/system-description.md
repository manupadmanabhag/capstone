# System Description — Meeting Enablement Assistant

**Working title**: Meeting Enablement Assistant (MEA)  
**Author / stakeholder**: Manu (operator)  
**Selected Runtime** (optional at this stage): crewai (`AAMAD_TARGET_RUNTIME=crewai`)  
**Project mode**: greenfield (`aamad.config.yml`)

This document captures operator elicitation before MRD/PRD. It does not select an application pattern.

## 1. Intent and Problem

- **Problem statement**: A B2B account executive (AE) running 10–20 external meetings a week spends material time on pre-meeting research, post-meeting notes, follow-up email, and CRM hygiene. Commercial notetakers and revenue platforms often auto-write to CRM, email, or chat. The operator needs a governed assistant that drafts those artifacts, cites public sources for factual claims, and never sends or writes without explicit human approval.
- **Primary users / operators**: Primary — B2B AE. Secondary — their sales manager (review of drafts, pipeline hygiene, and proof metrics). Setting — greenfield MVP using synthetic transcripts and a mock CRM only.
- **Success definition**: For each processed meeting, the system produces (1) a one-page pre-meeting brief with a citation on every factual claim, (2) a post-meeting summary, action items with owners and due dates, and a draft follow-up email, and (3) proposed mock-CRM field updates. Outbound actions stay blocked until the human approves. Eval, approval, cost, and latency metrics are recorded. The whole build stays within about $20 of model credits.

## 2. Domain Context

- **Vocabulary / entities**: account, attendee (business contact), meeting, transcript, brief, factual claim, citation, summary, action item (owner, due date), follow-up email draft, CRM opportunity (stage, next step, notes), human approval (approve / edit / reject), golden set, mock CRM.
- **Existing systems to respect**: Operator-specified analog workflows from CrewAI examples — *Prep for a Meeting* (public research into a briefing), *Meeting Assistant Flow* (transcript → tasks and outbound updates), *Lead Score Flow* (human-in-the-loop review before further action). MVP must invert the example’s auto-Trello/Slack writes into draft-plus-approval. No live Salesforce, HubSpot, Gmail, or Slack tenancy in MVP.
- **Regulatory / organizational constraints**: Do not use real customer data. Keep personal data to business contact details. Do not state a fact without a source. GDPR-style data minimisation is a design constraint even though the MVP uses synthetic records.

## 3. Discovery Buckets

Translate every stakeholder preference into a testable constraint. Tag each row **requirement** or **assumption**. Do not select an application pattern.

### Must do

| ID | Item | Kind (requirement / assumption) | Testable constraint |
|----|------|---------------------------------|---------------------|
| MD-001 | Before a meeting, produce a one-page brief on the account and attendees from public sources, with a citation for every factual claim | requirement | Given account name, attendee business contacts, and meeting context, the system emits a brief that fits one page at a documented layout and, for every factual claim, includes a citation (URI or equivalent source id). Claims without a source are omitted or labelled unverified and do not count as facts. |
| MD-002 | After a meeting, turn the transcript into a summary, action items with owners and due dates, and a draft follow-up email | requirement | Given a synthetic transcript, the system emits a summary, a structured action-item list (description, owner, due date or explicit unknown), and a draft email that is not sent. |
| MD-003 | Propose CRM updates (stage, next step, notes) against a mock CRM | requirement | Given transcript output and a mock CRM record, the system proposes stage, next step, and notes without writing the mock CRM until a human approval event is recorded. |

### Must not do

| ID | Item | Kind (requirement / assumption) | Testable constraint |
|----|------|---------------------------------|---------------------|
| MN-001 | Send any email, post any message, or write to the CRM without explicit human approval | requirement | No email send, chat/Slack post, or CRM write API/persistence mutation executes unless an approval record with actor, timestamp, and artifact id exists. Rejected or unreviewed drafts remain drafts. |
| MN-002 | State a fact without a source | requirement | Every factual claim in the brief is paired with a citation. QA can sample claims and fail the run if an uncitable fact is presented as established. |
| MN-003 | Use real customer data (synthetic transcripts and a mock CRM only) | requirement | Fixture corpus and mock CRM contain only synthetic names, companies, and dialogue. No production CRM export or real attendee PII is ingested. |
| MN-004 | Keep personal data beyond business contact details | requirement | Stored person fields are limited to business identity needed for the meeting (for example name, title, company, work email). Home address, personal mobile, private social content, and similar fields are not collected or persisted. |

### Must cost

| ID | Item | Kind (requirement / assumption) | Testable constraint |
|----|------|---------------------------------|---------------------|
| MC-001 | The whole build fits within about $20 of model credits | requirement | Cumulative metered model spend for development, evals, and demonstration runs is recorded and must stay ≤ USD 20 unless the operator raises the ceiling. |
| MC-002 | Target under $0.50 and under 2 minutes per meeting processed | requirement | For a defined “meeting processed” unit (prep path, post path, or both — see Open Questions), p95 latency is < 120 seconds and metered model cost is < USD 0.50, excluding human review time. |

### Must prove

| ID | Item | Kind (requirement / assumption) | Evidence the system must produce |
|----|------|---------------------------------|----------------------------------|
| MP-001 | Brief accuracy: share of claims supported by their cited source | requirement | Eval report: for sampled factual claims, share whose cited source actually supports the claim (not merely that a URL exists). |
| MP-002 | Action-item precision and recall against a hand-labelled set of 10–15 synthetic transcripts | requirement | Versioned golden set of 10–15 labelled transcripts; precision and recall of extracted action items against labels. |
| MP-003 | Human approval rate of drafts | requirement | Log of approve / edit / reject per draft type; reported approval rate (see Assumptions for the working formula). |
| MP-004 | Cost and latency per meeting | requirement | Per-run observability: wall-clock latency, token usage, estimated USD cost, keyed by meeting/run id. |

## 4. Functional Requirements

| ID | Description | Priority (Must/Should/Could) | Source bucket ID |
|----|-------------|------------------------------|------------------|
| FR-001 | Accept meeting context (account, attendees as business contacts, objective) and produce a one-page cited brief from public sources | Must | MD-001 |
| FR-002 | Accept a synthetic transcript and produce summary, action items (owner, due date), and an unsent follow-up email draft | Must | MD-002 |
| FR-003 | Propose mock-CRM updates for stage, next step, and notes | Must | MD-003 |
| FR-004 | Require explicit human approval before any email send, message post, or CRM write | Must | MN-001 |
| FR-005 | Expose a review surface (or equivalent operator control) to approve, edit, or reject each gated draft independently | Must | MN-001, MP-003 |
| FR-006 | Persist only synthetic data and business-contact fields | Must | MN-003, MN-004 |
| FR-007 | Ship a versioned eval golden set (10–15 synthetic transcripts plus brief-claim samples) and run evals as a build gate | Must | MP-001, MP-002 |
| FR-008 | Emit per-request and aggregate observability for cost, latency, citation support, and approval outcomes | Must | MP-003, MP-004, MC-001, MC-002 |

## 5. Non-Functional Requirements

| ID | Description | Priority | Source |
|----|-------------|----------|--------|
| NFR-001 | p95 latency < 120 s per meeting processed | Must | MC-002 |
| NFR-002 | Metered model cost < USD 0.50 per meeting processed | Must | MC-002 |
| NFR-003 | Cumulative build+eval+demo model spend ≤ USD 20 | Must | MC-001 |
| NFR-004 | Factual claims in briefs are citation-bound; unsupported claims are not presented as facts | Must | MN-002, MP-001 |
| NFR-005 | Secrets only via environment variable names (for example `OPENAI_API_KEY`, `SERPER_API_KEY`); never in artifacts | Must | security policy |
| NFR-006 | CrewAI adapter controls after Pattern Decision: least-privilege tools, `max_iter` caps, `max_rpm` / spend caps, YAML agent/task config | Should | runtime constraint |
| NFR-007 | MVP availability is local/demo; no production SLA | assumption | greenfield MVP |

## 6. Constraints

- **Technology**: Greenfield. Target runtime CrewAI. Language not set in `aamad.config.yml`; CrewAI adapter implies Python unless the architect records otherwise.
- **Budget / timeline**: Model-credit ceiling about USD 20 for the whole build. Per-meeting cost/latency as MC-002.
- **Integrations**: Public web search for briefs. Mock CRM only. No live email, Slack, Trello, or production CRM writes. Drafts of those artifacts are in scope; transport is out of scope until approval plus a future real connector.
- **Pattern**: Not selected here. `@system.arch` owns Work Ownership and Pattern Decision.

## 7. Assumptions

- Rows tagged assumption above, plus:
- “One page” means a single-screen / single printed-page brief (about 400–700 words) with sections for account, attendees, and cited facts — exact template is UX/architecture.
- Public sources include company sites, news, and other web-search hits reachable through a search tool keyed by env vars.
- Sales manager consumes the same artifacts and metrics; a distinct manager product is out of MVP.
- Working approval-rate formula (until operator amends): share of gated drafts whose first human decision is Approve or Approve-with-edits, versus Reject, on labelled demo sessions.
- Working numeric eval gates (until evals.md sets official thresholds): citation-support ≥ 0.90 on sampled brief claims; action-item precision and recall ≥ 0.80 on the golden set. These numbers are assumptions, not operator-stated thresholds.

## 8. Acceptance Criteria

| ID | Criterion |
|----|-----------|
| AC-001 | Given synthetic account and attendees, when prep runs, then a one-page brief is produced and every factual claim has a citation. |
| AC-002 | Given a golden-set transcript, when post-meeting runs, then summary, action items (owner, due date or unknown), and an unsent email draft are produced. |
| AC-003 | Given a mock CRM record, when CRM proposal runs, then stage, next step, and notes are proposed and the mock record is unchanged until approval. |
| AC-004 | Given an unapproved draft, when send/post/write is attempted, then the system refuses and records the block. |
| AC-005 | Given an approval event, when applied, then only the approved artifact is persisted to the mock CRM or marked send-ready; unapproved siblings stay drafts. |
| AC-006 | Given the golden set of 10–15 transcripts, when evals run, then precision and recall for action items are reported. |
| AC-007 | Given sampled brief claims, when citation-support eval runs, then the supported-claim share is reported. |
| AC-008 | Given a processed meeting, when observability is queried, then latency, estimated USD cost, and approval outcome are available by run id. |
| AC-009 | Fixture data contains no real customer records; person fields are business-contact only. |

## 9. Out of Scope / Future Work

- Live Salesforce/HubSpot, live Gmail/Outlook send, live Slack/Teams post
- Real customer transcripts, call recording, or calendar auto-join
- Deal coaching analytics, forecasting, lead scoring as a product (Lead Score Flow is an HITL analog only)
- SSO, enterprise IAM, multi-tenant SaaS
- In-meeting real-time assistance
- Manager coaching dashboards beyond viewing MEA artifacts and proof metrics

## Sources

- Operator elicitation, 2026-11-03 (Manu): primary/secondary users; must do / must not / must cost / must prove; CrewAI examples named; greenfield; `AAMAD_TARGET_RUNTIME=crewai`
- `aamad.config.yml` — `project.mode: greenfield`, `runtime.target: crewai`
- CrewAI examples: [Prep for a Meeting](https://github.com/crewAIInc/crewAI-examples/tree/main/crews/prep-for-a-meeting), [Meeting Assistant Flow](https://github.com/crewAIInc/crewAI-examples/tree/main/flows/meeting_assistant_flow), [Lead Score Flow](https://github.com/crewAIInc/crewAI-examples/tree/main/flows/lead-score-flow)

## Assumptions

- See §7. Elicitation was provided in a single operator message; a separate questionnaire was not run.
- `aamad.config.yml` is a short file (mode + runtime only). Defaults from `aamad.config.example.yml` (Python, `quality.require_evals: true`, `security.require_security_assessment: true`) are treated as framework defaults, not project overrides.

## Open Questions

- Does “per meeting processed” include both prep and post in one budget, or is each path a separate unit against the $0.50 / 2-minute caps?
- Must due dates be ISO dates inferred from transcript language, or may they be relative (“next Friday”) with a documented resolver?
- Is a dedicated UI required for approval, or is a CLI / console HITL pause acceptable for MVP?
- Should Slack/Trello-style message drafts be produced as first-class artifacts, or is email + CRM enough?
- What official numeric gates should evals.md use if 0.90 / 0.80 are rejected?
- Geographic/legal scope for “public sources” (US-only web, robots.txt, LinkedIn ToS)?

## Audit

- Timestamp: 2026-11-03T18:40:00-05:00
- Persona id: `product-mgr`
- Action: `elicit-requirements` (operator-authored buckets transcribed; no live questionnaire)
- Resolved runtime: `crewai` (`AAMAD_TARGET_RUNTIME` + `aamad.config.yml`)
- Prompt Trace: omitted as a verbatim dump; operator query is retained in chat. Content used: users, must-do/not/cost/prove, CrewAI example names, greenfield, CrewAI runtime.
- Tools: file write of this artifact; no model-credit meter attached to this Define step.
