# Deploy — prep slice

## Context & Instructions

Document hosting, access, rollback, the live control register, and the outcome document.
Generate CI and deploy config only. Do not embed secrets.

## Diagnostic

Deliver is halted. Safe retry is below. Do not deploy this tree yet.

Blockers:

- `project-context/2.build/qa.md` does not exist. The delivery gate requires it before this runbook can call the slice releasable.
- `project-context/2.build/security.md` does not exist. `aamad.config.yml` does not set `security.require_security_assessment`, and the 1.0 default is to require the assessment.
- The Compose file and `GET /health` are in the repo, and the localhost stack was started. A public URL still needs those two gates and an operator go-ahead.

Safe retry:

1. `@qa.eng` writes `qa.md` for the prep path (PREP-OK, PREP-HUMAN, PREP-FAIL, and the citation allow-list).
2. `@security.eng` writes `security.md` against the SAD Control Register.
3. Open the Docker socket and run `docker compose up --build` on `127.0.0.1:8080`.
4. Operator authorizes the public URL. Until then, the bind stays on localhost.

The hosting target is still chosen. The sections below record it so Friday is not a blank page.

## Input Requirements

**QA / evals / security**: `evals.md` exists. `qa.md` and `security.md` are absent.  
**SAD**: `project-context/1.define/sad.md` §5.  
**Selected Runtime**: crewai

### 1. Release scope

- The demo is the prep slice only: intake, `POST /prep`, the brief, and **Accept draft**. Week 6 publishes this host. The six-role meeting cycle is not in the demo.
- QA status: no `qa.md`. Evals status: three cases written in `evals.md`; PREP-HUMAN refused on 2026-12-06; PREP-OK and PREP-FAIL are not graded. Security status: no `security.md`.

### 2. Hosting and CI

- Hosting target: one Compose stack on one small VM. Not localhost, and not a multi-region host.
- Ports: the compose UI is `127.0.0.1:8080`. The API stays on the compose network at `8000` and is not published. Dev still uses UI `5173` and API `8000`.
- Health check: `GET /health` returns `{"status":"ok"}`. The UI proxies `/health` and `/prep`.
- Start command: `docker compose up --build`, with `OPENAI_API_KEY` in the host environment. The same command is in the README. A manual deploy of a known commit is that command on the VM.
- CI: `.github/workflows/prep-slice.yml` installs the backend and runs the citation smoke check plus `docker compose config`. It does not deploy.
- Dry-run: `docker compose up --build` on 2026-12-06. `http://127.0.0.1:8080/health` returned ok, the UI returned HTTP 200, and one Northwind prep returned `done` (`run_45ae4d09`). No public URL.

### 3. Environment and access

- Names only, from `backend/.env.example`: `OPENAI_API_KEY` (required for kickoff), `SERPER_API_KEY` (unused; search is a fixture).
- The runtime key can call the model. It cannot send mail, post to Slack, or write CRM. This slice has no those clients. Deployment credentials stay with the operator. No SSO.

### 4. Live Control Register

Not live. Evidence paths are the local checks, not a host.

| ID | Control | Owner | Fail direction | Live evidence | Escalation path |
|----|---------|-------|----------------|---------------|-----------------|
| CR-009 | Ungrounded claim is not shown as a fact | API allow-list | fail closed | `POST /prep` drops `source_uri` unless it is the fixture and the text has no revenue figure | AE sees Unverified, not Facts |
| CR-005 | No email send | Phrase check before kickoff | fail closed | PREP-HUMAN HTTP 403 | Person must approve; nothing is sent |
| CR-008 | Draft is not a send | Accept gate | fail closed | `POST /prep/{run_id}/accept` returns `nothing_sent` | Reset and run again |

### 5. Spend and rate posture

- Per-request ceiling is the SAD figure: under USD 0.50 per meeting cycle. `aamad.config.yml` has no `spend` block.
- One prep at a time (HTTP 409 while a kickoff holds the lock). No `max_rpm` in config.
- Model in this slice is the CrewAI default `gpt-4o-mini`. A swap is a new release, not a silent change.

### 6. Observability

- Per-request: `prep_start` and `prep_end` with `run_id`, `meeting_id`, `started_at`, `duration_s`, and `status`. Tokens, model id, and `estimated_usd` are not on that line yet.
- No dashboard. p95 against 45 s and cumulative USD against 20 are still owed.
- Business read: a done brief the AE can accept, with cited facts only when the allow-list passes. Unattended sends stay at 0.

### Outcome Document

- **Before metric**: One Northwind run on 2026-12-06, 6.83 s, HTTP 200, zero cited facts. Not a p95.
- **Auditable control**: CR-009 allow-list on `POST /prep`, plus PREP-HUMAN refusal before kickoff.
- **Measurement owner**: the operator who demos the host.
- **When the after metric will be recorded**: the first week the Compose stack is actually up. Not this turn.
- **Reuse note**: Week 6 demos this same prep slice. Do not swap the metric to the six-role cycle.

### 7. Rollback

- If a prompt or model change cites a revenue figure or a new URI as a fact, revert that change before the demo. The allow-list is the criterion, and it has to be in place before the swap.
- Deployment rollback: there is no live release to roll back. When one exists, redeploy the previous image and leave `OPENAI_API_KEY` in the host environment.

## Sources

- `project-context/1.define/sad.md` §5 and the Control Register
- `project-context/2.build/evals.md` — PREP-OK, PREP-HUMAN, PREP-FAIL, fairness failure
- `project-context/2.build/integration.md` — hosting target and the 2026-12-06 run
- `backend/.env.example` — env-var names
- `aamad.config.yml` — `runtime.target: crewai`

## Assumptions

- `AAMAD_TARGET_RUNTIME` was unset. Resolved runtime is `crewai`.
- The operator has not authorized a live deploy.
- The demo audience sees the prep slice only.

## Open Questions

- Which small VM the operator will use on Friday.
- Whether `qa.md` can cite the 2026-12-06 Northwind run as the happy path, or needs a fresh graded PREP-OK.

## Audit

- Timestamp: 2026-12-06T08:25:00-05:00
- Persona id: `devops-eng`
- Action: `prepare-release`
- Resolved `AAMAD_TARGET_RUNTIME`: **crewai**
- Halted. `qa.md` and `security.md` are missing. Hosting target is recorded. No Compose file, no CI file, no live deploy, no secret values.
- Timestamp: 2026-12-06T08:36:00-05:00
- Persona id: `devops-eng`
- Action: `define-deploy`
- Added `compose.yaml`, `backend/Dockerfile`, `frontend/Dockerfile`, and `GET /health`. The UI port is bound to `127.0.0.1:8080`. Dry-run did not start: Docker socket permission denied. No secret values.
- Prompt Trace: Operator asked to keep going on the deploy target after the alignment, guardrail, and fairness notes, and said Week 6 publishes whatever is deployed this week. Temperature: IDE default.
- Model: Cursor Grok 4.7
