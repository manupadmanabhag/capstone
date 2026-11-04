# Context Summary — Meeting Enablement Assistant

Handoff from `@product-mgr` (`*create-context`) to `@system.arch` (greenfield SAD). This file is a pointer, not a second PRD.

## Product

Governed meeting assistant for a B2B AE (secondary: sales manager). Prep: one-page **cited** brief from public sources. Post: transcript → summary, action items (owner, due date), unsent follow-up email, **proposed** mock-CRM updates (stage, next step, notes). **Default-deny** email send, message post, and CRM write until explicit per-artifact human approval.

## Mode and runtime

- `project.mode`: greenfield  
- `AAMAD_TARGET_RUNTIME`: **crewai** (do not treat CrewAI as the product; it constrains Build)

## Analog examples (behavior, not architecture verdict)

- Prep for a Meeting — research brief  
- Meeting Assistant Flow — transcript → tasks; **do not copy live Trello/Slack writes**  
- Lead Score Flow — **HITL pause** analog  

Pattern Decision remains SAD.

## P0 that architecture must satisfy

- HITL gates: email, CRM, action list; optional message draft  
- Eval golden set: 10–15 labelled synthetic transcripts; citation-support metric  
- Observability: per-run cost/latency/tokens + aggregate spend vs USD 20, approval rates, last eval scores  
- Data: synthetic only; business-contact fields only  
- Cost: ≤ ~USD 20 build envelope; < USD 0.50 and < 2 minutes per meeting processed  

## Do not decide here

Agent roster, sequential vs flow vs hybrid, UI chrome, live connectors.

## Artifact map

| File | Role |
|------|------|
| `project-context/1.define/system-description.md` | Tagged must-do/not/cost/prove |
| `project-context/1.define/mrd.md` | Market, competitors, feasibility |
| `project-context/1.define/prd.md` | Binding requirements |
| This file | Handoff |

## Next

1. Operator may request `*create-stories`.  
2. `@system.arch` — five SAD decisions.  
3. `@ux.designer` — review/approval surface is in scope.

## Sources

- `prd.md`, `mrd.md`, `system-description.md`, `aamad.config.yml`, operator elicitation 2026-11-03

## Assumptions

- UI in scope for HITL; CLI-only is an Open Question in the PRD.  
- Working eval numbers 0.90 / 0.80 are assumptions until `evals.md`.

## Open Questions

- Carry forward from PRD: meeting-processed unit (prep+post vs separate), GUI vs CLI, due dates, search-API vs USD 20 ceiling.

## Audit

- Timestamp: 2026-11-03T18:52:00-05:00  
- Persona id: `product-mgr`  
- Action: `create-context`  
- Resolved runtime: `crewai`  
- Prompt Trace: omitted (same operator query as PRD Audit).  
- Model: Cursor Grok 4.6  
