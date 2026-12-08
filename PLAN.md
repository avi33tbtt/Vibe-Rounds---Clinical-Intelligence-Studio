# Vibe Rounds: Clinical Intelligence Knowledge System, Master Plan

> Place this file at the root of the Studio repo (`docs/` or root, keep the path `PLAN.md`).
> **To work:** open a new Claude chat, attach/paste this file (or just say "read PLAN.md from the Studio repo"), then say **"do next"**.
> Last revised: 2026-12-07. Source: architecture discussion plus a static review of the four repos (not independently re-run; verify claims at the start of each task).

## 0. Tracker pointer (Claude updates this after every session)

| Field | Value |
|-------|-------|
| **Next task** | **L1a** (= T2 part 1): approve `plan-chunks/chunk-L1a-relationship-set-schema.md` and amendment A-021, then say "do next" |
| **Currently in progress** | none |
| **Last completed** | R0-A reconciliation (2026-12-07); T0.1 before it |
| **Last session date** | 2026-12-07 |
| **Chunk state** | n/a |

**Where status lives:** `STUDIO_TASK_TRACKER.md` (Phase L). This file does not hold task status any more; the Now list below only points to it.

## 0.2 Relationship to `STUDIO_TASK_TRACKER.md` (decided 2026-12-07, R0-A, D-387)

`PLAN.md` is the strategy layer. Build rows live in `STUDIO_TASK_TRACKER.md` Phase L (L1a to L9) and follow that tracker's protocol (chunk file first, one row per "do next", free-tier budget, zip `eco-<id>-<date>.zip`, mirror rule). Mapping: T2 = L1a-c, T3 = L2, T4 = L3-L4, T5 = L5a-c, T6 = L6a-c, T8 = L7, T18 = L8-L9. Later tasks (T1, T7, T9 to T17, T19 to T28) get rows only when you pull them forward.

## 0.1 GitHub repositories (source of truth for where everything lives)

| Short name | Role | URL | Default clone dir |
|-----------|------|-----|-------------------|
| **Studio** (this repo, holds PLAN.md) | Authoring workbench | https://github.com/avi33tbtt/Vibe-Rounds---Clinical-Intelligence-Studio | `studio` |
| **CCIS** | Standard, schemas, validators, deterministic engine, SDK, CLI | https://github.com/avi33tbtt/Vibe-Rounds---CCIS | `ccis` |
| **Marketplace** | Versioned artefact registry and encyclopedia; CCIS and FHIR tracks | https://github.com/avi33tbtt/Vibe-Rounds---Marketplace | `marketplace` |
| **EMR** | Clinical runtime, pathway execution, synthetic data generator | https://github.com/avi33tbtt/Vibe-Rounds---EMR-Enhancer-App | `emr` |
| **Analytics** (new, created in T13) | Case and cohort analytics app | https://github.com/avi33tbtt/Vibe-Rounds---Analytics _(does not exist yet; confirm the name when T13 starts)_ | `analytics` |

| **CIP** (later) | Contextual Interaction Platform, scaffold only | https://github.com/avi33tbtt/Vibe-Rounds-Contextual-Interaction-Platform | n/a |
| **PHR** (later) | Empty (LICENSE only) | https://github.com/avi33tbtt/Vibe-Rounds---PHR | n/a |
| Legacy FHIR case app | Referenced by Marketplace | https://github.com/avi33tbtt/VibeRounds-Case-Based-Clinical-Analytics-App | n/a |
| Legacy FHIR cohort app | Referenced by Marketplace | https://github.com/avi33tbtt/VibeRounds-Clinical-Analytics-App | n/a |

Clone command pattern: `git clone https://github.com/avi33tbtt/<repo-name>.git <dir>`
Default branch is `main` in all four repos (verified 2026-12-07). Cloning works from the sandbox without credentials.

---

## 1. Vision (one paragraph)

Vibe Rounds is a **Clinical Intelligence Knowledge Infrastructure**: people author clinical knowledge once (elements, pathways, analytics, relationships), publish it as versioned artefacts, and every application consumes the same version-pinned knowledge. Apps are interfaces and execution environments, not separate knowledge silos.

## 2. The five knowledge layers

| # | Layer | What it is | Authored in | Lives in | Consumed by |
|---|-------|-----------|-------------|----------|-------------|
| 1 | Contextual Elements | Atomic clinical items (symptoms, vitals, labs, diagnoses, actions) with `LOC-*` local codes | Studio | Marketplace | All apps |
| 2 | Pathways | Workflows built from Layer 1 elements | Studio | Marketplace | EMR (run), Analytics (analyse) |
| 3 | Case Analytics | Declarative single-patient specs over elements and a pathway | Studio | Marketplace (spec), Analytics App (run) | Analytics App, EMR panel |
| 4 | Cohort Analytics | Declarative multi-patient aggregation specs | Studio | Marketplace (spec), Analytics App (run) | Analytics App |
| 5 | Universal Connectome | Typed, weighted, contextual relationships connecting layers 1–4 | Studio (auto-derived plus human-curated) | Marketplace (encyclopedia) | Studio, EMR suggestions, Analytics |

Layer 5 is **relationship infrastructure**, not a fifth independent collection.

## 3. Application roles

| App | Role | Must NOT do |
|-----|------|-------------|
| **Studio** | Single authoring workbench for all five layers; AI-assisted drafting; validation; publish | Execute production analytics |
| **Marketplace** | Versioned registry and distribution; encyclopedia browsing; two tracks: CCIS and FHIR | Author content |
| **CCIS** | The standard: schemas, validators, deterministic execution engine. The authority on what is a valid artefact | Own UI authoring flows |
| **EMR Enhancer** | Clinical capture, pathway runtime, synthetic data generator, point-of-care suggestions, package import/review, read-only code registry, narrative-only LLM | Be a second authoring system (no create/generate, code authoring or FHIR mapping: these move to Studio per D8); host heavy cohort analytics |
| **Analytics App** (new) | Runs case and cohort analytics (separate modules) and visualises results | Maintain its own copy of knowledge |

## 4. Architectural decisions (fixed unless explicitly reopened)

- **D1: Native CCIS is the internal format.** SNOMED CT, LOINC and FHIR are *governed bindings and external projections*, not the core. This follows Studio's ED-20. The Marketplace Encyclopedia Plan's FHIR-first framing is reconciled to this (task T0.2).
- **D2: Deterministic first.** All counts, durations, flags and filters are computed by CCIS/SQL/Python. The LLM only selects pathways, validates parameters and writes narrative from computed output. It never computes metrics or invents codes.
- **D3: AI authoring UI lives in Studio**, but draft validation and acceptance rules stay in CCIS (existing governed-drafting pipeline is reused, not rewritten).
- **D4: Analytics execution is a separate Analytics App**, not inside EMR. Case and cohort are separate pipelines sharing the same element and pathway registries. It must also be able to read non-EMR datasets later.
- **D5: Do not co-occurrence-infer clinical meaning.** Auto-derived edges are *structural* (e.g. "pathway X uses element Y") and are marked unreviewed. Clinical relationships need human authoring or review.
- **D6: Local `LOC-*` codes are canonical identifiers** in the CCIS track; external terminology is a binding layer on top.
- **D8: Authoring components move out of EMR into Studio.** Anything in EMR whose job is to *create or generate knowledge* (LLM create/generate setup, element/pathway/analytics drafting, `LOC-*` code authoring, FHIR/terminology mapping and projection, package building) belongs in Studio. EMR keeps only what runs at the point of care: capture, pathway execution, package import/review, a read-only code registry fed from Marketplace, narrative-only LLM use, point-of-care suggestions, and the **synthetic data generator** (which stays in EMR). Studio may host the moved code, or call CCIS for validation. Nothing moves until the inventory (T25) classifies it.
- **D9: Easy for users first.** Authors and clinicians never need a CLI or JSON. Every user-facing action is a plain-language screen with sensible defaults; advanced fields are hidden behind "Advanced". CLI and raw JSON exist for developers and CI only. See Section 7.0 (simplicity rules), which every UI task must meet.
- **D7: Do not build a fifth authoring tool, rewrite CCIS or rewrite Marketplace.** Evolve existing repos.

## 5. Relationship schema (draft, finalised in T2)

```json
{
  "id": "REL-000123",
  "type": "suggests",
  "from": { "kind": "element", "id": "LOC-SYM-FEVER", "version": "1.0.0" },
  "to":   { "kind": "pathway", "id": "PW-MALARIA-WORKUP", "version": "1.0.0" },
  "direction": "directed",
  "priority": 70,
  "confidence": "moderate",
  "origin": "human",
  "review_status": "reviewed",
  "context": {
    "conditions": [{ "element": "LOC-ENV-ENDEMIC-AREA", "op": "eq", "value": true }]
  },
  "evidence": [{ "source": "author note or reference", "note": "" }],
  "rationale": "Why this link exists",
  "version": "1.0.0"
}
```

- **Node kinds:** `element`, `pathway`, `element_group`, `case_analytic`, `cohort_analytic`.
- **Relationship types (initial set):** `requires`, `suggests`, `measures`, `associated_with`, `precedes`, `contraindicates`, `part_of`, `uses` (structural), `reports_on` (analytics).
- **Origins:** `derived` (structural, auto-generated, always `unreviewed`) or `human`.
- Illustrative knowledge graph only, **not** a diagnostic decision rule.

## 6. Current state (verified in T0.1, 2026-12-07; details in `docs/BASELINE.md`)

| Area | State |
|------|-------|
| CCIS | 2221/2256 tests pass, 0 fail. Schemas incl. element, pathway, element-group, analytics, rule-pack, envelope, run-record, terminology. Has a **cohort eligibility evaluator** (`ccis-cohort.js`); aggregations not yet found. Element schema has intra-element `relationships` (derived-from, part-of, refines, requires) |
| Studio | 738/754 pass, **2 fail** (a missing-path test and an `ORDER_NOTE` export mismatch). Has its own tracker, plan-chunks and DECISIONS. Element editor, catalogue, pathway composer, composition, analytics attach, rule builder exist |
| Marketplace | Tests and `check-market` pass. 26 artefacts = 28 index entries (two have two versions); catalogue 61 = 26 CCIS + 35 FHIR. Encyclopedia plan: 0 of 11 items done |
| EMR | Tests **not run** (needs PostgreSQL). Browser-side LLM module `91-llm.js`; FHIR export files; **synthetic generator is only a plan (S1-S8 unticked), not built** |
| Gaps | Cross-artefact connectome (none), relationship authoring (none), cohort aggregations (to confirm), Analytics App (none), synthetic generator (not built) |

## 7. Task list

### 7.0 Simplicity rules (apply to every task that touches a user-facing screen)

| Rule | Meaning |
|------|---------|
| **No CLI, no JSON for users** | If an author must open a terminal or edit JSON to do it, the task is not done. CLI stays as a developer/CI tool. |
| **Plain-language forms** | Relationships read as sentences: *"When **Fever** is recorded, suggest **Temperature**"*, with pickers instead of typed IDs. |
| **Sensible defaults, hidden advanced** | Type, priority, confidence and conditions are prefilled; show 3 fields by default, rest under "Advanced". |
| **Start from something** | Every editor offers templates, "copy from existing" and "Draft with AI" (human accepts or rejects). |
| **One button to ship** | Validate and Publish is one button with a human-readable checklist, not a command sequence. |
| **Errors in plain words** | "Dengue pathway needs a Platelet count element" instead of a schema path. |
| **3-click rule** | Common jobs (add a relation, preview a case, publish) take at most 3 clicks from the home screen. |
| **Each app has a real front page** | The Render URL opens a screen with "what do you want to do?" buttons, not a placeholder. |
| **Acceptance for UI tasks** | Includes a 5-minute "first-time user" walkthrough written in the Task log, done without the CLI. |

### 7.1 Now vs Later

**NOW (core path, do in this order):** T0.1 (done) → T2 (L1a-c) → T3 (L2) → T4 (L3, L4) → T5 (L5a-c) → T6 (L6a-c) → T8 (L7) → T18 (L8, L9)
Result: an author creates a relationship in Studio with no CLI, publishes it, and EMR suggests it at the point of care (the fever example).

**LATER (parked until the core path works):** T0.2, T0.3, T1, T7, T9–T17, T19–T28.
Exception: **T25** (inventory only, read-only) can be done any time. Pull a Later task forward only if a Now task is blocked by it.


Conventions: each task lists **Repo**, **Deliverable**, **Acceptance**. Status: `[ ]` todo, `[~]` in progress, `[x]` done.
Order matters; do not skip ahead unless a task says it is independent.

### Phase 0: Ground truth and decisions

- [x] **T0.1 Baseline audit.** _(done 2026-12-07, see `docs/BASELINE.md`)_ Repo: all four. Run each repo's tests/validators, record results in `docs/BASELINE.md`, confirm Section 6 against real code. *Acceptance:* a pass/fail table, and corrections to Section 6 if wrong.
- [ ] **T0.2 Record decisions.** Repo: Studio (`docs/DECISIONS.md`), Marketplace. Write D1–D7 as ADRs; amend Marketplace `ENCYCLOPEDIA_PLAN.md` so it is native-CCIS-first with FHIR/SNOMED as bindings. *Acceptance:* no document in any repo contradicts D1.
- [ ] **T0.3 Label catalogue counts.** Repo: Marketplace. Not a bug (26 artefacts = 28 index entries, two have 2 versions). Make README and catalogue say "artefacts" vs "entries" and fix stale README numbers. *Acceptance:* README, index and catalogue wording agree.

### Phase 1: Canonical knowledge model (Layers 1, 2, 5 schemas)

- [ ] **T1 Canonical element registry.** Repos: CCIS, Marketplace. Define one canonical element identity (id, definition, datatype, units, `LOC-*` code, terminology bindings, provenance, version) and migrate the 12 existing elements. *Acceptance:* all elements pass the schema; a single `elements` index is generated; existing pathways still validate.
- [ ] **T2 Relationship schema and validator.** Repo: CCIS. Add `relationship.schema.json` (Section 5), validator layer (endpoints resolve, types allowed, versions pinned, derived edges forced `unreviewed`), and fixtures. *Acceptance:* valid/invalid fixture suite passes; schema documented.
- [ ] **T3 Structural edge deriver.** Repo: CCIS (library) plus Studio (call site). Generate `derived` edges from existing artefacts: pathway→element (`uses`), group→element (`part_of`), analytics→element/pathway (`reports_on`). *Acceptance:* running it on current Marketplace content yields a deterministic `connectome.derived.json`; re-running gives identical output.
- [ ] **T4 Marketplace connectome artefact type.** Repo: Marketplace. Add `relationships` as a versioned, checksummed, signable artefact type with dependency references and index entry. *Acceptance:* publish and verify a relationships package through the existing workflow.

### Phase 1B: Move authoring components from EMR to Studio (D8)

_Order is by phase, not task number: do these after Phase 1 and before or alongside Phase 2. Independent of connectome work once T25 is done._

- [ ] **T25 EMR authoring inventory and migration map.** Repos: EMR, Studio, CCIS. Classify every EMR module as **stays**, **moves to Studio**, **moves to CCIS**, or **split**. Cover at least: LLM module (create/generate setup, prompts, provider config), local code registry and `LOC-*` authoring, FHIR mapping/projection code, element-set and pathway creation/editing, package building/export, rule authoring. Output `docs/MIGRATION_MAP.md` (in Studio) with file paths, dependencies, and a safe move order. *Acceptance:* every EMR source file touching authoring is listed with a verdict and reason; nothing in the "stays" list depends on code slated to move without a stated replacement.
- [ ] **T26 Move LLM create/generate into Studio.** Repos: Studio, CCIS, EMR. Relocate the LLM authoring setup (provider config, prompts, generation flows) to Studio, routed through CCIS governed drafting and validation (see T20). EMR keeps only narrative/presentation LLM calls over computed output. *Acceptance:* Studio can generate an element and a pathway draft that pass CCIS validation; EMR has no authoring-time prompts or generation endpoints.
- [ ] **T27 Move code and FHIR authoring into Studio.** Repos: Studio, Marketplace, EMR. Move `LOC-*` code authoring and any FHIR/terminology mapping and projection to Studio (and Marketplace FHIR track for publishing). EMR's code registry becomes **read-only**, populated from Marketplace packages. *Acceptance:* a new local code is created in Studio, published, imported by EMR, and used in a record without any EMR-side code editing.
- [ ] **T28 Slim EMR and re-verify.** Repo: EMR. Remove the migrated code and dead routes/UI per `MIGRATION_MAP.md`, keep a short deprecation note. *Acceptance:* the existing end-to-end acceptance (Studio → Marketplace → EMR → CCIS → EMR, 15/15) still passes; EMR test suite passes; no references to removed modules remain.

### Phase 2: Connectome in Studio (Layer 5)

- [ ] **T5 Connectome viewer (read-only).** Repo: Studio. Graph/list explorer: pick a node, see inbound/outbound edges, filter by type, origin, review status. *Acceptance:* shows derived edges for all current pathways; works on keyboard and mobile widths; reads in plain sentences with a simple list view first and the graph view optional; meets 7.0.
- [ ] **T6 Relationship editor.** Repo: Studio. Create/edit/delete human edges; set type, priority, confidence, context conditions, evidence, rationale; review-status workflow (`draft → reviewed`). *Acceptance:* schema-valid output only; derived edges cannot be silently overwritten (fork to human edge instead); a new relation is added via a sentence-style form with pickers, defaults prefilled and Advanced collapsed, in 3 clicks or fewer; no JSON or CLI; meets 7.0.
- [ ] **T7 Authoring-time relation hints.** Repo: Studio. When adding an element or pathway, show suggested related nodes from the connectome. *Acceptance:* hints appear and never auto-create edges without author action.
- [ ] **T8 Publish connectome.** Repo: Studio → Marketplace. Export reviewed relationships as a Marketplace package. *Acceptance:* end-to-end publish and import works; unreviewed edges are excluded or flagged by default; publishing from Studio is one button with a plain-language checklist (meets 7.0).

### Phase 3: Analytics authoring (Layers 3 and 4)

- [ ] **T9 Case analytics editor.** Repo: Studio. Visual authoring of case specs using the CCIS SDK (inputs, parameters, conversions, expression trees), with validation and a live preview against a small JSON test case. *Acceptance:* authored spec validates in CCIS and reproduces a hand-calculated result.
- [ ] **T10 Native CCIS cohort analytics contract.** Repo: CCIS. _Start from the existing `ccis-cohort.js` eligibility evaluator; add aggregation only._ Define cohort schema (inclusion/exclusion, stratification, aggregations: counts, rates, funnel, median/IQR time-to-stage, flag prevalence, synthetic-vs-real tagging), plus an executor and golden tests. *Acceptance:* executor reproduces hand-calculated cohort numbers on a fixture dataset.
- [ ] **T11 Cohort analytics editor.** Repo: Studio. Authoring UI for the T10 contract with preview. *Acceptance:* same as T9 for cohorts.
- [ ] **T12 Analytics ↔ connectome linkage.** Repos: Studio, CCIS. Analytics specs generate `reports_on` edges automatically; relationship-based checks ("expected linked elements captured?") available as a case rule. *Acceptance:* a worked example flags a missing linked element deterministically.

### Phase 4: Analytics App (new repo: `Vibe-Rounds---Analytics`)

- [ ] **T13 Scaffold and data contract.** Pull version-pinned packages from Marketplace; read a dataset (EMR DB export or CCIS context envelopes); healthcheck; deployment config. *Acceptance:* loads packages and data, no UI beyond status.
- [ ] **T14 Case module (`/case`).** Select a case + pathway, run CCIS deterministically, show stage, dwell times, flags, missing checkpoints, provenance; optional LLM narrative from the computed summary only. *Acceptance:* matches CCIS CLI output exactly.
- [ ] **T15 Cohort module (`/cohort`).** Filter cohort, run cohort spec, show tables/charts, cohort snapshot saved with provenance; optional narrative. *Acceptance:* matches T10 golden numbers.
- [ ] **T16 Studio sandbox link.** Studio previews can run on the same engine as the Analytics App. *Acceptance:* same input gives identical output in both.

### Phase 5: EMR integration

- [ ] **T17 Synthetic generator (S1–S8 are all still unbuilt, not just S5–S7).** Repo: EMR. Batch management, permission-controlled UI, batch archive, `source="synthetic"` and `batch_id` tagging on every record. *Acceptance:* batches can be generated, listed, archived and excluded or compared in analytics.
- [ ] **T18 Connectome-driven suggestions in EMR.** Repo: EMR. Recording an element surfaces linked elements and candidate pathways, ranked by priority and filtered by context. Presented as suggestions, never as diagnoses. *Acceptance:* fever example works from published relationships only; clinicians see simple one-tap suggestions with no setup (meets 7.0).
- [ ] **T19 Insights panel handoff.** Repo: EMR. Link from EMR case to Analytics App case view. *Acceptance:* one click, same case, same pinned package versions.

### Phase 6: AI-assisted authoring

- [ ] **T20 Studio AI workbench.** Repos: Studio (UI), CCIS (drafting and validation). Expose governed drafting for elements, pathways, analytics and *candidate relationships* in Studio, with source tracing, human review and no auto-publish. *Acceptance:* every AI draft passes CCIS validation before it can be accepted; rejected drafts are logged.
- [ ] **T21 Confirm no duplicate LLM paths remain.** Repo: EMR. Final check after T26/T28 that EMR has only narrative/presentation LLM use. *Acceptance:* EMR has no authoring-time LLM code.

### Phase 7: Hardening and deployment

- [ ] **T22 Render deployment clarity.** All repos. For each service document: Static Site vs Web Service, persistence (DB/disk), routes (`/`, `/author`, `/api/...`), env vars. Make each front page lead to the real workbench. *Acceptance:* a README table per repo; Studio "Save / Publish" persists or exports in a defined way.
- [ ] **T23 Full end-to-end acceptance.** Studio authors elements + pathway + relationships + case and cohort analytics → Marketplace → EMR generates synthetic cohort → Analytics runs both → results match a hand-calculated file. *Acceptance:* single scripted run, documented, repeatable.
- [ ] **T24 Safety and labelling.** Every artefact and screen keeps the "synthetic / not clinically validated" label; relationship suggestions carry a "not a diagnostic rule" label. *Acceptance:* checked in the T23 run.

## 8. Working protocol (how Claude runs each session)

> **Superseded for task execution by `STUDIO_TASK_TRACKER.md` PROTOCOL (D-387).** The text below is kept as background; where it differs (chunk file first, zip name `eco-<id>-<date>.zip`, tracker location), the tracker wins.

### 8.1 Commands you can say
| You say | Claude does |
|---------|-------------|
| **"do next"** | Run the task in **Tracker pointer → Next task** (or continue the in-progress chunk) |
| **"do T7"** | Run that specific task (warn if its prerequisites are not ticked) |
| **"status"** | Summarise the tracker, no code changes |
| **"continue"** | Resume the in-progress chunk exactly where the tracker says |
| **"smaller"** | Re-split the current task into smaller chunks |

### 8.2 Session steps (every time)
1. **Load the plan.** Read this `PLAN.md` first (from the attached file, or from the cloned Studio repo). Trust the Tracker pointer over memory; Claude has no memory between chats.
2. **Clone only what the task needs.** Use the URLs in 0.1 (`git clone --depth 1` is fine unless history is needed). Network access to github.com is available in Claude's sandbox; if a clone fails (private repo, denied domain, rate limit), Claude says so and asks you to upload the repo as a zip instead. Claude cannot push to GitHub, so output is always a zip (8.4).
3. **Orient before changing.** Read the relevant code, state in 3–6 lines what exists, what will change and any assumption. If something contradicts this plan, flag it and ask before building.
4. **Implement with proof.** Add or run tests/fixtures that demonstrate the task's **Acceptance** line. Report real results; never claim a test passed unless it was run. Say plainly if something could not be run.
5. **Update this file** (8.5) and **package the output** (8.4).
6. **End with a short handoff**: what was done, what is verified vs unverified, and the exact next command ("say *do next* for T3").

### 8.3 Big tasks: chunking (to protect your free-session limit)
- Before coding, Claude estimates size. If a task likely needs more than roughly **one focused session** (many files, a new schema plus engine plus UI, or multiple repos), Claude **splits it into chunks** named `T10.1, T10.2, ...`, each independently useful and testable, and writes the chunk list into the Task log **first**.
- Claude completes **one chunk per session by default**, and stops cleanly at a chunk boundary, never mid-file. A chunk must leave all repos in a working state (tests that passed before still pass).
- Rule of thumb for splitting: **schema → validator/fixtures → engine/logic → UI → integration → docs**. Cross-repo tasks are split per repo.
- If Claude sees the session running low, it finishes the current file, saves the zip and tracker update, and states the exact resume point. Say **"continue"** in a new chat.
- You can always say **"smaller"** to force finer chunks.

### 8.4 Output format: changed files as a zip
- Claude works on cloned copies and delivers **only changed and new files**, preserving repo paths, in one zip per session:
  `vibe-rounds-<task-id>-<YYYYMMDD>.zip` containing a top-level folder per repo, e.g.
  ```
  studio/PLAN.md
  studio/src/connectome-viewer.js
  ccis/schemas/relationship.schema.json
  marketplace/ccis/...
  ```
- The zip also includes `CHANGES.md` listing every file added/modified/deleted, with a one-line reason each, plus how to run the tests.
- **You apply it** by unzipping over your local clones, reviewing the diff, committing and pushing. **Always commit the updated `PLAN.md` too**, otherwise the next session starts from a stale tracker.
- Claude never deletes files silently; deletions are listed in `CHANGES.md` and only done when the task requires it.

### 8.5 How Claude updates this tracker
At the end of every session Claude edits **this file** (it is part of every zip):
1. Update **Tracker pointer** (next task, in-progress, last completed, date, chunk state).
2. Tick the task `[x]`, or mark `[~]` with chunk progress, e.g. `[~] T10 (2/4 chunks)`.
3. Append a **Task log** entry: date, task/chunk, repos touched, files changed (count), tests run and result, known issues, decisions made.
4. Move any new ideas to the **Parking lot**; record any plan change under **Plan changes** with the reason.

### 8.6 Guardrails
- Respect decisions **D1–D7**; do not reopen them silently.
- Deterministic first: no metric is ever computed by an LLM.
- Keep the "synthetic / not clinically validated" label (T24) on all demo content.
- Prefer extending existing modules over new ones (D7). Match each repo's existing style, tooling and test runner.
- Never invent clinical content as if validated; example relationships are illustrative and labelled so.
- Do not commit secrets or API keys; use environment variables and say which ones are needed.

## 9. Parking lot

- FHIR track: SNOMED/LOINC bindings and FHIR projection of connectome (after Phase 2)
- Analytics reading external FHIR datasets
- Marketplace encyclopedia browsing UI (public-facing)
- Author contribution and review roles

## 10. Task log

_(append entries: date, task, what changed, repos/commits, open issues)_

## 11. Plan changes

_(append: date, change, reason)_
- 2026-12-07: Added D8 and Phase 1B (T25–T28) to move create/generate, code authoring and FHIR mapping from EMR to Studio. Reason: omitted from first draft; previously only a partial LLM item (T21) existed.
- 2026-12-07: Added D9 and Section 7.0 simplicity rules; added Now/Later split (7.1) and pointed the tracker at the core path. Reason: keep the plan small and the user experience CLI-free and simple.
- 2026-12-07 (T0.1): corrected Section 6 and repo table; T0.3 reworded (not a bug); T10 starts from existing `ccis-cohort.js`; T17 now covers S1-S8; added 0.2 on the overlap with `STUDIO_TASK_TRACKER.md`. Reason: baseline audit contradicted parts of the earlier pasted review.
- 2026-12-07 (R0-A): task status and protocol moved to the existing tracker; PLAN.md keeps strategy. Reason: avoid two trackers.

---

## FHIR EMR plan (added 2026-12-08)
A FHIR R4 EMR is planned beside this work. See [`FHIR_EMR_INTEGRATION.md`](FHIR_EMR_INTEGRATION.md). It does not change the task order in this file.
