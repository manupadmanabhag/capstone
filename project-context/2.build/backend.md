# Backend — prep Flow (research, then brief)

CrewAI adapter. Pattern Decision is **workflow**: a Flow orders the steps. `research` calls the fixture `web_search` in code, and `compose_brief` is one sequential crew. This slice is the prep path only: `research` then `compose_brief`. Live search, HITL, and the post-meeting packet are still absent. `POST /prep` lives in `backend/src/mea_prep/api.py`.

**Resolved runtime**: `crewai` (`AAMAD_TARGET_RUNTIME` unset in this shell; `aamad.config.yml` `runtime.target: crewai`). Installed library in the local `backend/.venv` was CrewAI **0.203.2** (satisfies `crewai>=0.80.0,<1`).

## What exists

| Path | Role |
|------|------|
| `backend/src/mea_prep/config/agents.yaml` | `public_researcher`, `brief_composer`. `allow_delegation: false`. Composer has no tools. |
| `backend/src/mea_prep/config/tasks.yaml` | `research` and `compose_brief`. Each has a description, explicit `{inputs}`, and an `expected_output` that says what done is. |
| `backend/src/mea_prep/tools/web_search.py` | One tool, `web_search`. Fixture notes only. Cap is 6 calls. No HTTP. |
| `backend/src/mea_prep/crew.py` | `research_crew` (researcher + `research`) and `brief_crew` (composer + `compose_brief`). Both `Process.sequential`, `memory=False`. No manager. |
| `backend/src/mea_prep/flow.py` | `PrepFlow`: `@start` research, `@listen` compose_brief. Handoff is `research_notes` on Flow state. Invalid brief JSON stops the chain. |
| `backend/src/mea_prep/main.py` | Fixture kickoff for one meeting. Loads `backend/.env` then the repo `.env`. |
| `backend/.env.example` | `OPENAI_API_KEY`, `SERPER_API_KEY` (names only). |
| `backend/pyproject.toml` | `mea-prep`, Python `>=3.10`, `crewai>=0.80.0,<1`. |

**Who reasons vs who orders.** The Flow orders `research` then `compose_brief`. The model does not pick the next role. `research` does not kick a crew: it runs the fixture tool and stores `research_notes`. `compose_brief` is one sequential crew with one task, so there is no hierarchical manager. `allow_delegation` stays false. The composer has no tools and cannot call anyone. The one handoff is the research text passed in as `{research_notes}`.

**Done.** Research is done when the text contains the tool's `source_uri=` lines or a `search_failure` / empty-search line. The brief is done when `parse_brief` accepts one JSON object with the keys in `tasks.yaml`. Prose is not a brief.

**How to run.** From `backend/`, on Python 3.10+: `python -m venv .venv && .venv/bin/pip install -e .`, copy `.env.example` to `.env`, set `OPENAI_API_KEY`, then `.venv/bin/python -m mea_prep.main`.

**This session's run.** Tool checks passed: an empty query returns `empty search`; six queries return `https://example.com/stub-search`; the next call returns `search_failure=true` and `cap hit`. Crew assembly: research crew tools are `['web_search']`, brief crew tools are `[]`, both processes are sequential, both `allow_delegation` values are false. `PrepFlow` start is `research` and `compose_brief` listens to it. `python -m mea_prep.main` entered `research` with account, objective, and attendees filled in, then stopped: no `OPENAI_API_KEY` (or admin key). `compose_brief` did not run. `search_call_count` stayed 0 on that kickoff because the model call never started.

## LLM mapping (from SAD)

- **Context.** `research` receives `{account, objective, attendees}`. `compose_brief` receives those plus `{research_notes}`. No transcript, CRM, or identity-from-prompt.
- **Prompting.** Task YAML is the contract. The Flow copies research output into `research_notes`. It does not use `Task.context`, because the two tasks do not share a crew.
- **Knowledge.** No private corpus. No RAG. `web_search` returns fixture lines. `SERPER_API_KEY` is reserved for a later live client behind the same tool name.

## Out of scope this increment

- FastAPI (`POST /meetings`, `POST /meetings/{id}/prep`)
- Live `web_search` / `fetch_url` (Serper or any HTTP client)
- Transcript, actions, email, Slack, CRM proposal, HITL
- Spend meter / `estimated_usd`
- The 40 s research wall clock (`Crew` in 0.203.2 has no `max_execution_time`)
- `setup.md` (missing; `@project.mgr` still owns env/layout docs)

## Sources

- `project-context/1.define/sad.md` — Pattern Decision (Flow orchestrator, sequential crews, `allow_delegation=false`), PublicResearcher tool allowlist, first-increment note
- `project-context/1.define/ux.md` — Sprint 3 prep journey
- `project-context/2.build/frontend.md` / `frontend/src/stub.ts` — brief JSON keys
- `.cursor/rules/adapter-crewai.mdc`
- `aamad.config.yml` (`runtime.target: crewai`)

## Assumptions

- `project-context/2.build/setup.md` is absent. This tree is the runtime, not a substitute for `@project.mgr`.
- The operator asked for the CrewAI lesson sequence on this adapter. The SAD already chose a Flow, so the prep path is a Flow. Hierarchical process was not added: the SAD has no manager.
- One tool is enough. `fetch_url` stays unbound. The stub is not a live index and its only URI is `https://example.com/stub-search`.
- Collaboration for this workflow is the Flow handoff. Delegation stays off so the agents are not a mesh.
- `CREWAI_TESTING=true` is set by `main.py` so CrewAI does not prompt to upload traces or write `CREWAI_TRACING_ENABLED` into `.env`.
- Repo `.venv` at the root is Python 3.9. Kickoff used `backend/.venv` (Python 3.10). That directory is gitignored.
- The intake screen calls `POST /prep`. `frontend/src/stub.ts` is unused by that screen.

## Open Questions

- Live Serper behind `web_search` vs keeping the fixture until evals exist.
- Where to enforce the 40 s research stop on CrewAI 0.203.2, which has no crew `max_execution_time`.
- Provider key for a full kickoff. This session had no `OPENAI_API_KEY`.

## Audit

- Timestamp: 2026-11-20T00:14:00-05:00
- Persona id: `backend-eng`
- Actions: `define-runtime`, `document-backend`
- Resolved `AAMAD_TARGET_RUNTIME`: **crewai**
- Prompt Trace: Operator asked to work the CrewAI lessons in order (YAML task, one tool, crew assembly, process, Flow if the SAD chose it, collaboration for the one workflow). Skip a piece only if it was already in the repo. YAML `compose_brief` and a single sequential crew already existed. This change added `research`, stub `web_search`, two sequential crews, and `PrepFlow`. No secret values.
- Tools: Read SAD, existing crew YAML, CrewAI 0.203.2 Flow/Crew/tool sources in `backend/.venv`; Write the prep modules and this file; Shell for tool cap, crew assembly, and `python -m mea_prep.main`. Temperature: IDE default. The kickoff failed closed on missing credentials before any tool call.
- Model: Cursor Grok 4.7
- Doc sync: no descriptive updates (2026-11-20T00:14:00-05:00, `backend-eng`, `sync-docs`). No allowlisted descriptive doc stated a backend path, start command, or env key that this change made false. `setup.md` does not exist. The frontend client still does not call this runtime. Spec drift against the SAD first-increment sentence is reported to the operator and was not patched.
- Timestamp: 2026-11-28T11:29:00-05:00
- Persona id: `integration-eng`
- Action: `sync-docs`
- Operator approved all descriptive updates. The intro now records `POST /prep` in `backend/src/mea_prep/api.py`. The intake screen calls that route. SAD and `ux.md` were not edited.
- Timestamp: 2026-12-06T08:37:00-05:00
- Persona id: `integration-eng`
- Action: `sync-docs`
- Operator approved the descriptive update. `research` is the fixture tool in code. `compose_brief` is the model call. SAD and `ux.md` were not edited.
