# Market Research Document — Meeting Enablement Assistant

## Context & Instructions

Research supporting a greenfield MVP: a sales enablement and meeting automation assistant with pre-meeting cited briefs, post-meeting notes-to-tasks, mock CRM proposals, and mandatory human approval. Selected runtime is an implementation choice for the generated MVP, not the AAMAD methodology.

**Primary Focus**: Sales enablement and meeting automation assistant for B2B account executives (pre-meeting research briefs, post-meeting notes → tasks and follow-up, human-in-the-loop CRM/email drafts).  
**Selected Runtime** (optional for research; required later in Build): crewai

## Executive Summary

The adjacent commercial market is large and contested. Analyst firms place **sales enablement software / platforms** in the mid-single-digit billions of USD in 2025, with published 2026 estimates from about **USD 5.0B to USD 7.8B** depending on category definition, and multi-year CAGRs commonly cited in the **11–20%** range (360iResearch/GII; Mordor Intelligence; Fortune Business Insights; Precedence Research). Conversation intelligence and AI notetaking sit beside that category: enterprise revenue-AI platforms (Gong and peers) sell on quote with median contracts in the tens of thousands of USD per year, while self-serve notetakers (Fireflies and peers) publish **USD 10–39 per seat per month**. Category lines are moving: enablement suites are merging (Highspot/Seismic reported as a ~USD 6B combination in 2026 coverage), and notetakers are racing from capture into CRM write-back.

The **problem this MVP addresses is not “another notetaker.”** Salesforce’s State of Sales still shows sellers spending a majority of the week on non-selling work (70% in the 2024 sixth edition; 40% selling / 60% non-selling in the 2025 seventh edition), with manual data entry a large slice and **only 35% of sales professionals completely trusting organizational data accuracy**. Independent workflow write-ups put manual call prep at **35–45 minutes** and memory-based CRM notes at **18–22 minutes**, and they warn that **auto-sync without review** is how CRM quality gets worse. RAG and “cited” generation do not eliminate confabulation: NIST’s Generative AI Profile treats confident false content as a core risk, and a preregistered study of legal RAG tools still found **17–33%** hallucination rates. Citation enforcement and human approval are therefore market-differentiating controls, not polish.

**Recommended approach for this capstone:** do not compete with Gong on coaching or Fireflies on org-wide capture. Build a **narrow, evaluable, draft-only assistant** that (1) produces a one-page public-source brief with claim-level citations, (2) turns synthetic transcripts into summary, action items, email draft, and mock-CRM proposals, and (3) blocks every send/post/write until an explicit human decision. Use CrewAI as the Build-time runtime because the named examples already demonstrate research crews, post-meeting flows, and HITL review — with the critical product inversion that **Meeting Assistant Flow’s live Trello/Slack writes are out of policy**. Keep the whole build inside about **USD 20** of model credits and **under USD 0.50 / 2 minutes** per meeting by constraining tools, turns, and model tier. Treat eval golden sets and observability as launch criteria.

## Detailed Findings by Dimension

### 1. Market Analysis & Opportunity Assessment

**Key Insights**

- Enablement spend is growing, but published TAM figures **conflict by billions of dollars** because “software” vs “platform” and AI attach rates differ. Use ranges, not a single TAM, for business case.
- Buyer pressure is shifting from content libraries to **workflow-embedded intelligence** (prep, call notes, next-best action) with **governance** (brand, privacy, auditability) as a procurement filter (360iResearch summary).
- AE time-tax is well attested: Salesforce (non-selling majority), Outreach (30–60 minutes account research), Gangly 2026 benchmarks (prep 35–45 min; post-call notes 18–22 min). A 2024 AE anecdotal sample (~2 hours/day on prep + follow-up + CRM) is **not** a survey; treat as qualitative.
- Willingness to pay in-market: Fireflies publishes a low-friction ladder; Gong is quote-only (Vendr median contract cited around **USD 55,333/year**, **USD 1,200–2,400 per seat per year** before add-ons). This MVP is not priced; those figures bound later commercial analogs.
- Gap this product occupies: **citation-complete prep + HITL CRM/email** at demo scale. Incumbents optimize capture and auto-write; they under-emphasize claim-level provenance and hard approval gates.

**Data Points**

| Source (year) | Figure |
|---------------|--------|
| 360iResearch / GII (2025 base) | Sales enablement software USD **5.62B** (2025), **6.22B** (2026), CAGR **10.73%** to USD 11.48B (2032) |
| Mordor Intelligence | USD **4.21B** (2025) → **5.04B** (2026) → 12.35B (2031), CAGR **19.65%** (2026–2031) |
| Fortune Business Insights | USD **6.13B** (2025), **7.20B** (2026), CAGR **17.20%** to 2034 |
| Precedence Research | USD **6.58B** (2025), **7.79B** (2026), CAGR **18.42%** to 2035 |
| Salesforce State of Sales 6th ed. (survey Mar–Apr 2024) | Reps spend **30%** of week selling, **70%** non-selling; **9%** researching prospects; **9%** manually entering information; **35%** completely trust data accuracy; **81%** of teams investing in AI; **70%** of pros concerned genAI creates security risks |
| Salesforce State of Sales 7th ed. (2025) | **40%** selling / **60%** not selling (APAC PDF extract) |
| Gangly B2B Sales Call Benchmark (2026) | Manual prep **35–45 min**; AI brief read **3–5 min**; memory notes **18–22 min**; transcript-draft + review **~90 s**; warns auto-sync without review is not a quality benchmark |
| Outreach (vendor blog) | Meeting prep typically **30–60 min**; claimed AI reduction ~50%; CRM/summary save **15–21 min/day** |
| Fireflies published ladder (verified in 2026 roundups) | Free / **USD 10** / **19** (Business annual) / **39** Enterprise per seat-month |
| Gong (2026 roundups) | Quote; per-user + platform fee; Vendr median **~$55k/year** |

**Source Citations**

- https://www.giiresearch.com/report/ires1914417-sales-enablement-software-market-by-component.html (retrieved 2026-11-03)
- https://www.mordorintelligence.com/industry-reports/sales-enablement-platform-market (IT locale mirror retrieved 2026-11-03)
- https://www.fortunebusinessinsights.com/sales-enablement-platform-market-114208 (retrieved 2026-11-03)
- https://www.precedenceresearch.com/sales-enablement-platform-market (retrieved 2026-11-03)
- https://www.salesforce.com/content/dam/web/en_us/www/documents/research/salesforce-state-of-sales-report-6-ed.pdf (6th ed., 2024)
- https://www.salesforce.com/news/stories/sales-ai-statistics-2024/
- https://www.salesforce.com/en-ap/wp-content/uploads/sites/14/documents/pdf/sales/state-of-sales-report-7-ap.pdf (7th ed. extract)
- https://getgangly.com/blog/b2b-sales-call-benchmark-report (2026)
- https://www.outreach.ai/resources/blog/ai-sales-productivity-statistics
- https://www.datadab.com/research/gong-vs-chorus-vs-clari-vs-fireflies-vs-fathom (pricing verified 2026-10-21 per that page)
- https://www.spotsaas.com/blog/best-conversation-intelligence-software
- https://intel.42agency.com/conversation-intelligence-sentiment/ (Feb 2026 intel)

**Implications**

- Market size supports a product category; it does **not** require this capstone to be a commercial GTM.
- Differentiation must be **trust controls** (citations, HITL, synthetic-data MVP) because capture-and-summarize is commoditized.
- Cost target **< USD 0.50/meeting** is far below seat software; it is an **inference budget**, not a substitute for Gong TCO.

### 2. Technical Feasibility & Requirements Analysis

**Key Insights**

- CrewAI already publishes three relevant examples: **Prep for a Meeting** (research + industry + strategy + briefing from participants/context/objective; historically Exa/search tools), **Meeting Assistant Flow** (load notes → extract tasks → **add Trello cards, write CSV, send Slack**), **Lead Score Flow** (**human review** of top candidates before email generation). Feasibility of the *shape* is high; feasibility of the *policy* requires replacing auto-outbound with an approval record.
- Claim-level citation is technically harder than “paste URLs in a bibliography.” EY’s 2026 hallucination-risk note recommends **every claim linked to a URI or abstain**; Stanford/Yale legal RAG evaluation found vendor RAG still hallucinated **17–33%**. NIST AI 600-1 names **confabulation** including fabricated citations that increase misplaced trust.
- LLM unit economics can meet **< USD 0.50/meeting** if turn count and context stay bounded. Illustrative: 200k input + 20k output tokens on a ~USD 2 / USD 10 per million-token mid-tier model is about **USD 0.40 + USD 0.20 = USD 0.60** (over the cap). The same tokens on a ~USD 0.15 / USD 0.60 mini-tier model is about **USD 0.04**. **Unbounded multi-agent research loops are the main cost risk**, not summarization of a single transcript.
- Integrations for MVP: web search API (env-keyed), local/mock CRM store, no live mail/chat. Search APIs and model keys are the only likely paid dependencies besides the model.
- Scalability: 10–20 meetings/week/AE is trivial concurrency. Bottlenecks are sequential agent iterations and live web search latency, not throughput.

**Data Points**

- Prep-for-a-meeting agent roles documented in independent write-ups of the CrewAI example: Research Specialist, Industry Analyst, Meeting Strategy Advisor, Briefing Coordinator (Medium, 2024 crash-course mirrors). Official tree: `crewAIInc/crewAI-examples/crews/prep-for-a-meeting`.
- Meeting Assistant Flow README: load `meeting_notes.txt` → generate tasks → Trello → `new_tasks.csv` → Slack (crewAI 0.130.0 in that README).
- Lead Score Flow README: load CSV → score → **human in the loop for top 3** → write emails.
- OpenAI list price snapshot 2026-11-03: e.g. `gpt-4o-mini` **USD 0.15 / 0.60** per 1M input/output; higher-capability GPT-5-class rows **USD 1.25 / 10** (developers.openai.com/api/docs/pricing). Anthropic Haiku 5.5 **USD 0.10 / 0.50**; Sonnet 5.5 **USD 2 / 10** (third-party 2026 indexes — confirm on vendor pages at Build).
- USD 20 build ceiling ≈ **40 meetings** at the USD 0.50 cap, or hundreds of meetings on mini-tier — evals + failed loops consume the rest.

**Source Citations**

- https://github.com/crewAIInc/crewAI-examples/tree/main/crews/prep-for-a-meeting
- https://github.com/crewAIInc/crewAI-examples/tree/main/flows/meeting_assistant_flow
- https://github.com/crewAIInc/crewAI-examples/tree/main/flows/lead-score-flow
- https://github.com/crewAIInc/crewAI-examples/blob/main/flows/README.md
- https://mer.vin/2024/03/crewai-meeting-prep/
- https://alejandro-ao.com/crew-ai-crash-course-step-by-step/
- https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf (NIST AI 600-1, 2024)
- https://dho.stanford.edu/wp-content/uploads/Legal_RAG_Hallucinations.pdf
- https://www.ey.com/content/dam/ey-unified-site/ey-com/en-gl/technical/documents/ey-gl-managing-hallucination-risk-in-llm-deployments-01-26.pdf (Jan 2026)
- https://developers.openai.com/api/docs/pricing (retrieved 2026-11-03)
- `.cursor/rules/adapter-crewai.mdc` (max_iter, max_rpm, YAML config, human_input)

**Implications**

- Architect must pick a pattern that supports **pause-for-approval** and **structured outputs** (brief claims, action items, CRM patch). Do not copy Meeting Assistant Flow’s side effects.
- Eval of **citation entailment** (claim supported by *that* source) is mandatory; URL presence is insufficient.
- Cost NFRs force explicit `max_iter`, search-call caps, and model-tier policy in SAD/Control Register.

### 3. User Experience & Workflow Analysis

**Key Insights**

- Primary persona: B2B AE, 10–20 external meetings/week. Secondary: sales manager who inherits CRM quality and wants proof metrics, not another dashboard for its own sake.
- Journey (today): calendar → tab explosion (LinkedIn, news, CRM) → meeting → memory notes hours later → delayed email → batch stage updates. Pain trough is **post-meeting admin under time pressure**, where auto-write tools are tempting and dangerous.
- Target journey: AE supplies/selects meeting + synthetic context → reads cited one-page brief → runs meeting (out of product) → pastes/selects transcript → reviews summary/actions/email/CRM **as drafts** → approve/edit/reject each gate → manager can inspect artifacts and rates.
- Full automation is suitable for **retrieval and drafting**. Partial automation (HITL) is mandatory for **email, messages, CRM writes**. Prep briefs may be shown without a send-gate (they are inward-facing) but still must not invent facts.
- Adoption barriers: extra review clicks; distrust of citations; latency >2 minutes before a call. Enablers: one-page format, visible sources, undoable mock CRM, eval scores published next to the demo.

**Data Points**

- Salesforce 6th ed. time split: 9% preparation/planning, 9% research, 9% manual entry, 9% admin (among non-selling buckets).
- Gangly: top-team post-call target **≤ 2 minutes including review**; explicitly not auto-sync.
- Floral sales-meeting checklist (vendor content): structured 5–15 minute prep stages — confirms the brief’s job is **compression**, not a research thesis.
- ICO data minimisation: personal data must be adequate, relevant, and limited; B2B contact records should not accumulate private social/home/mobile “just in case.”

**Source Citations**

- Salesforce 6th/7th eds. (links in §1)
- https://getgangly.com/blog/b2b-sales-call-benchmark-report
- https://floral.so/insights/sales-meeting-preparation-checklist
- https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-protection-principles/a-guide-to-the-data-protection-principles/data-minimisation/
- Operator elicitation 2026-11-03 (users, volume, HITL)

**Implications**

- UI is in scope for **review and approval**, not for a full revenue OS. Visual direction belongs to `@ux.designer` after SAD.
- Success metrics in product (not just research): citation-support rate, action-item P/R, approval rate, USD and seconds per meeting.

### 4. Production & Operations Requirements

**Key Insights**

- MVP hosting is a **single local/demo process** (CrewAI project), not a multi-region SaaS. Deploy.md comes later; research only needs to flag health, logs, and spend.
- Observability must be designed now: **per-request** (latency, tokens, USD estimate, model id, tool-call counts, citation coverage, approval state) and **dashboard/aggregate** (approval rate, eval gates, cumulative spend vs USD 20, p50/p95 latency).
- Security: synthetic data only; secrets in env; no committed keys; data minimisation even on fixtures. Live web search still pulls public pages — treat retrieved text as untrusted.
- Maintenance: model swap requires an eval gate (`quality.require_evals` framework default; `model.swap_requires_eval` in the example config).
- Cost structure: near-zero infra for MVP; variable cost is tokens + optional search API. USD 20 is a **hard build envelope**.
- Operational risk: silent auto-send if a connector is copied from examples; mitigation is default-deny outbound and tests that prove the block.

**Data Points**

- Meeting Assistant Flow `.env` surface (README): `OPENAI_API_KEY`, `SERPER_API_KEY`, Trello and Slack tokens — those Trello/Slack secrets must **not** be required for MVP if transport is disabled.
- Salesforce 6th ed.: ~one-third of ops using AI worry about insufficient human oversight; 7 in 10 sellers worry genAI security.
- Validity 2025 (secondary citation via industry roundup): 76% of CRM users say less than half of CRM data is accurate and complete — underscores why unattended writes are unacceptable.

**Source Citations**

- Meeting Assistant Flow README (GitHub)
- NIST AI RMF / AI 600-1
- Salesforce 6th ed. oversight/security items
- https://outsales.ai/blog/crm-statistics (secondary; Validity 2025 — treat as unverified primary until Validity report is pulled)
- `aamad.config.example.yml` quality/security defaults

**Implications**

- PRD must make observability and human-approval **P0**.
- Control Register (SAD) should include default-deny outbound, PII field allowlist, spend cap, eval-before-model-swap.

### 5. Innovation & Differentiation Analysis

**Key Insights**

- Unique MVP value: **claim-cited prep + blocked outbound + mock CRM + published evals** in one thin loop. Competitors ship capture; this ships **provable drafts**.
- Emerging tech: citation verification / NLI entailment, usage-based “credits” (Gong Credits, 2026 intel), MCP/tool gating. Useful as future work, not MVP scope.
- Patent landscape: **no FTO search performed**. Do not claim novelty of meeting summarization or CRM drafting.
- Future: live CRM/email after the approval primitive is proven; manager digest; calendar ingest. Do not add them until evals pass.
- Partnerships: search API (Serper/Exa analog), later CRM AppExchange-style connectors — deferred.
- Monetization: N/A for capstone. If productized later, price below enterprise CI and charge for **governed automation**, not minutes of recording.

**Data Points**

- 42 Agency Conversation Intelligence Intel (Feb 2026): Gong Enable + usage-based credits; Highspot+Seismic combination coverage; Granola notetaker funding — capture is crowded.
- Lead Score Flow remains the closest **HITL** reference implementation in the CrewAI example set.

**Source Citations**

- https://intel.42agency.com/conversation-intelligence-sentiment/
- CrewAI Lead Score Flow README
- Operator must-not list (no unattended send)

**Implications**

- Positioning statement: “Drafted, cited, and approved — never silently shipped.”
- Copying example outbound connectors would erase the differentiator.

## Critical Decision Points

### Go/No-Go Factors

- **Go** if MVP can run on synthetic transcripts + mock CRM, with tests that fail on unattended write, with a 10–15 item golden set, inside ~USD 20 model spend.
- **No-go** if success is defined as live Gong/Salesforce replacement, real customer data, or auto-Slack in v1.
- **No-go** if citation-support cannot be measured (no claim segmentation).

### Technical Architecture Choices

- Runtime **crewai** is operator-selected for Build. Pattern Decision (sequential crew vs flow vs hybrid HITL) is **@system.arch**, not this document.
- Feasibility note only: a flow-like pause (Lead Score analog) plus YAML tasks (CrewAI adapter) is consistent with the examples; auto-Trello/Slack is not.

### Market Positioning

- Target: individual AE + manager in a **demo/capstone** setting, analog to mid-market B2B sales ops.
- Value: time compression with **higher CRM integrity** than auto-sync notetakers.
- Not competing on recording, coaching, or forecast.

### Resource Requirements

- Single development crew through AAMAD phases; Python/CrewAI likely; eval labelling of 10–15 transcripts is a human cost (operator/QA).
- Budget: USD 20 model credits for build+eval+demo; search API if used must fit the same spirit (record separately if billed).

## Risk Assessment Matrix

**High Risk**

- Confabulated facts or fake citations in briefs (NIST; Stanford RAG).
- Accidental live outbound if example connectors are reused.
- Cost overrun from open-ended web-research agent loops (can exceed USD 0.50/meeting and the USD 20 envelope).
- Real PII leaking into fixtures.

**Medium Risk**

- Conflicting market TAM confusing stakeholders (mitigate with ranges).
- Latency >2 minutes when search tools are slow.
- Action-item due dates underspecified in transcripts.
- Secondary manager user underserved if only AE CLI exists.

**Low Risk**

- MVP scale (10–20 meetings/week) exceeding compute.
- Commercial GTM execution (out of scope).

## Actionable Recommendations

**Immediate next steps (48 hours)**

- Freeze discovery buckets into PRD P0 (HITL, golden set, observability).
- Hand off to `@system.arch` after PRD (and stories, if operator requests them).
- Do not add live Slack/Trello/CRM credentials to `.env.example` as required.

**Short-term (30 days / Build)**

- Implement prep + post + mock CRM + approval log.
- Label 10–15 synthetic transcripts; run citation-support and action-item P/R.
- Meter USD and seconds per run; halt paths that breach caps.

**Long-term (6–12 months)**

- Only after evals pass: real CRM behind the same approval primitive; optional calendar ingest; manager digest.
- Revisit commercial packaging only if the operator expands vision.

## Research Quality Notes

- Fifteen-plus sources listed below; several market-size houses **disagree**. Salesforce 6th vs 7th editions **disagree on selling-time %** (30 vs 40); both kept.
- Gangly, Floral, Outreach, and 42 Agency are **vendor or boutique** sources — labelled as such.
- Validity 2025 CRM statistic is **secondary**; flagged.
- No patent search. No primary AE interviews beyond operator elicitation.

## Sources

1. 360iResearch via GII — Sales Enablement Software Market, 2025–2032. https://www.giiresearch.com/report/ires1914417-sales-enablement-software-market-by-component.html (retrieved 2026-11-03)
2. Mordor Intelligence — Sales Enablement Platform Market. https://www.mordorintelligence.it/industry-reports/sales-enablement-platform-market (retrieved 2026-11-03)
3. Fortune Business Insights — Sales Enablement Platform Market. https://www.fortunebusinessinsights.com/sales-enablement-platform-market-114208 (retrieved 2026-11-03)
4. Precedence Research — Sales Enablement Platform Market. https://www.precedenceresearch.com/sales-enablement-platform-market (retrieved 2026-11-03)
5. Salesforce, *State of Sales* 6th edition PDF (survey 8 Mar–18 Apr 2024). https://www.salesforce.com/content/dam/web/en_us/www/documents/research/salesforce-state-of-sales-report-6-ed.pdf
6. Salesforce News, “Sales Teams Using AI 1.3x More Likely to See Revenue Increase” (2024). https://www.salesforce.com/news/stories/sales-ai-statistics-2024/
7. Salesforce, *State of Sales* 7th edition APAC PDF. https://www.salesforce.com/en-ap/wp-content/uploads/sites/14/documents/pdf/sales/state-of-sales-report-7-ap.pdf
8. Gangly, B2B Sales Call Benchmark Report 2026. https://getgangly.com/blog/b2b-sales-call-benchmark-report
9. Outreach, “How sales reps save 4–7 hours per week with AI.” https://www.outreach.ai/resources/blog/ai-sales-productivity-statistics
10. Floral, sales meeting preparation checklist. https://floral.so/insights/sales-meeting-preparation-checklist
11. DataDab, conversation intelligence pricing (Gong vs Fireflies et al.), pricing verified 2026-10-21. https://www.datadab.com/research/gong-vs-chorus-vs-clari-vs-fireflies-vs-fathom
12. Spotsaas, Best Conversation Intelligence Software 2026. https://www.spotsaas.com/blog/best-conversation-intelligence-software
13. 42 Agency, Conversation Intelligence Intel Report 2026. https://intel.42agency.com/conversation-intelligence-sentiment/
14. CrewAI examples: Prep for a Meeting. https://github.com/crewAIInc/crewAI-examples/tree/main/crews/prep-for-a-meeting
15. CrewAI examples: Meeting Assistant Flow. https://github.com/crewAIInc/crewAI-examples/tree/main/flows/meeting_assistant_flow
16. CrewAI examples: Lead Score Flow. https://github.com/crewAIInc/crewAI-examples/tree/main/flows/lead-score-flow
17. Mervin Praison, CrewAI Meeting Prep (2024-03). https://mer.vin/2024/03/crewai-meeting-prep/
18. NIST AI 600-1 Generative AI Profile. https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf
19. Magesh et al., “Hallucination-Free? Assessing the Reliability of Leading AI Legal Research Tools.” https://dho.stanford.edu/wp-content/uploads/Legal_RAG_Hallucinations.pdf
20. EY, Managing hallucination risk in LLM deployments (Jan 2026). https://www.ey.com/content/dam/ey-unified-site/ey-com/en-gl/technical/documents/ey-gl-managing-hallucination-risk-in-llm-deployments-01-26.pdf
21. ICO, Data minimisation. https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-protection-principles/a-guide-to-the-data-protection-principles/data-minimisation/
22. OpenAI API pricing. https://developers.openai.com/api/docs/pricing (retrieved 2026-11-03)
23. Operator elicitation, Manu, 2026-11-03

## Assumptions

- This MRD is for a **capstone/greenfield MVP**, not a funded startup GTM. Commercial TAM informs positioning, not revenue targets.
- Vendor blogs (Outreach, Gangly, Floral, 42 Agency) are directional on workflow times; they are not equivalent to Salesforce’s double-anonymous survey.
- “Public sources” means web-searchable pages via an API, not licensed sales-intel feeds (ZoomInfo, etc.).
- Search-API spend is assumed small vs model spend; if not, it must be counted toward the spirit of the USD 20 envelope (Open Question).
- Style-guide onboarding for diagrams was not completed in this repo; no journey figure is attached (table in PRD instead).

## Open Questions

- Confirm whether search-API invoices count inside the USD 20 model-credit ceiling.
- Confirm geographic market for any future productization (North America vs global) — MRD used global TAM.
- Primary FTO / patent review: not done; needed only if commercializing.
- Validity 2025 primary report not retrieved; do not treat 76% CRM-accuracy stat as first-party.
- LinkedIn / personal-profile scraping vs company-site news: which public sources are permitted?

## Audit

- Timestamp: 2026-11-03T18:45:00-05:00
- Persona id: `product-mgr`
- Action: `create-mrd`
- Resolved runtime: `crewai`
- Tools: web search and page fetch for market, Salesforce PDFs, CrewAI examples, NIST/EY/Stanford, pricing; no application code.
- Prompt Trace: operator requested MRD+PRD for sales enablement meeting assistant grounded in three CrewAI examples, with tagged requirement/assumption context. Research query = that product concept. Temperature/token controls: IDE default (not independently metered).
- Model: Cursor Grok 4.6 (product-mgr session)
