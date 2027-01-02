# CRM

![CRM — Today command page: verdict, money at risk and ranked actions (fictional demo data)](assets/thumbnail.png)

**Live demo:** https://suryakushal-ganti.github.io/crm-kanban-dashboard/
**Repo:** https://github.com/suryakushal-ganti/crm-kanban-dashboard
**Portfolio:** https://suryakushal.com

A clean-room CRM built as a personal portfolio project — a revenue operating
system, not just a record-keeper. It tells you which deals are lying (a
transparent Deal Risk Score with evidence per deal), which owners are
overloaded, and what to do today (a ranked action queue by money at risk).
Plus deals Kanban with drag-and-drop and stage gates, commit / weighted /
risk-adjusted / best-case forecasting with win-rates derived from stage
history, a RevOps Hygiene score (field completeness, duplicates, stale and
missing-next-step deals, ranked fix queue), duplicate detection with merge
preview, import dry-run, role-scoped view-as with audit log, and a
Method & Rules page that defends every number.
Vanilla HTML/CSS/JS, zero dependencies, no build step.

> **All data in this project is fictional demo data.** Every company, person,
> email (`.example` domain) and amount was invented for this demo. Nothing here
> is copied from any employer system.

## For recruiters — 30-second snapshot

- **What I built:** a working CRM decision system, not a static mockup —
  Today command page (verdict + money at risk + ranked actions), Deal Risk
  Score 0–100 with published weights and evidence, forecast page, data
  integrity (dedupe/merge, stage gates, import dry-run), RevOps Hygiene
  score with ranked fix queue, view-as permissions
  with audit, Method & Rules — plus Kanban, companies/contacts/tasks, funnel
  reports and Ctrl+K global search.
- **Why it matters:** most CRMs record the past. This one enforces stage
  gates, scores deal risk transparently, derives win-rates from stage
  history instead of guessing, and ranks today's work by expected value at
  risk. Honest positioning: built by an analyst with 1.5 years of
  experience; the judgement is published so it can be challenged.
- **Proof it works:** `node scripts/verify.mjs` (47 checks: seeded
  assertions + reconciliation + clean-room scan) and `node scripts/test.mjs`
  (51 unit tests). Every number on screen is computed by the same pure functions
  under test (`js/decision.js`, `js/metrics.js`).
- **Skills shown:** JavaScript, decision analytics (risk scoring, forecast
  calibration, fuzzy matching), data modelling (Postgres schema + RLS
  design), UX for sales workflows, testing/verification.
- **Try it in 1 minute:** `python3 -m http.server 8000`, open
  http://localhost:8000 — no install, no build step, works offline.

## Screenshots

The thumbnail at the top shows the Today page. Fresh 1280×720 captures
(Today, RevOps Hygiene, Deals Kanban) are pending regeneration — run
`bash scripts/screenshots.sh` locally with headless Chrome; it writes
`assets/screenshots/today.png`, `assets/screenshots/hygiene.png`,
`assets/screenshots/deals.png` and refreshes `assets/thumbnail.png`.

## Results (fictional demo data)

Demo dataset only — 16 fictional companies (including 2 deliberate
near-duplicates for the integrity demo), 22 contacts, 24 deals, 12 tasks,
72 stage-history events. Headline numbers, reconciled by
`scripts/verify.mjs` so site, README and Method page cannot drift:

- 18 open deals · $1,049,000 open pipeline · $480,300 weighted forecast
- Commit $201,000 (3 deals) · Risk-adjusted $496,847 · Best case $612,000 (9)
- 3 high-risk deals (risk 60+) worth $202,000 · 7 overdue/no-next-step deals
- 4 stage-age SLA breaches · 3 stage-gate violations · 2 duplicate pairs
- RevOps Hygiene 83/100 (Watch): field completeness 313/316 required fields
  (99.1%), but next-step discipline loses 9.7 points (3 missing + 4 overdue
  of 18 open deals), freshness 5 (6 stale), duplicates 2.1 (4 pairs) —
  12 ranked fixes in the hygiene queue

These numbers demonstrate the calculations; they are not business results
from any company.

## Problem

Sales teams drown in spreadsheets: pipeline value is stale, forecasts are
gut-feel, and nobody can answer "what will we actually close this quarter?"
This project explores the core of a modern CRM — a visual pipeline where every
deal carries a stage probability, so the forecast is arithmetic, not optimism.

## Features

- **Today (landing page)** — verdict first: money at risk, named problem,
  ranked action queue (expected value at risk = value × stage probability ×
  risk ÷ 100), overdue/no-next-step deals, stage-age SLA breaches, due-today
  tasks and owner load vs capacity
- **Deal Risk Score 0–100** — published weights (stage age 25, next step 25,
  close pushes 15, single-threaded 15, amount outlier 10, owner overload 10),
  evidence string per deal, bands Healthy/Watch/High; shown on Today,
  Forecast, Kanban cards and the deal drawer. Never a black box
- **Forecast** — commit (Negotiation + risk under 40) / weighted /
  risk-adjusted (derived stage win-rate × risk haircut) / best case;
  win-rates derived from stage history with Laplace smoothing and sample
  sizes shown; forecast-snapshot audit log; top-3 concentration flagged
- **RevOps Hygiene** — hygiene score 0–100 with published weights
  (completeness 40, duplicate-free 20, next-step discipline 25, freshness
  15), per-field completeness %, duplicate/stale/missing-next-step counts,
  a reason for every lost point, a next-action fix queue ranked by expected
  pipeline value affected, and hygiene by owner. The lesson it teaches:
  records can be 99% complete and still untrustworthy
- **Data Integrity** — fuzzy duplicate detection (token Jaccard + edit
  distance, 72% threshold) for companies/contacts with field-level merge
  preview and one-click merge; stage-gate violations in plain words;
  CSV import dry-run (create / skip-duplicate / review / error per row,
  commit creates only); permissions matrix; audit log
- **Stage gates enforced** — drag-and-drop into Qualification/Proposal/
  Negotiation/Won validates required fields and explains blocks in plain
  words (e.g. Negotiation needs a current next step + 2 stakeholders)
- **View-as roles, enforced** — Admin / Sales Manager / Sales Rep (own
  records only on Today, Forecast, Deals) / Marketing (no create/edit);
  merge/import/export gated by role; every move, block, merge and import
  appends to the audit log
- **Method & Rules** — detailed formulas, weights, assumptions, caveats,
  how-to-read, reproduce steps and a two-minute defence
- **Dashboard** — open pipeline, weighted forecast, win rate, average deal age,
  deals-by-stage chart, recent activity feed
- **Deals Kanban** — six stages (Prospecting → Won/Lost) with probabilities,
  drag-and-drop between stages, live weighted-forecast updates, search + owner filter
- **Companies** — searchable/filterable accounts with contact counts and open-pipeline rollups
- **Contacts** — lifecycle stages (Lead / MQL / SQL / Customer), role and company
- **Tasks** — Overdue / Today / Upcoming / Done grouping, priority, toggle complete
- **Reports** — stage funnel conversion (step + overall) and an owner leaderboard
  ranked by weighted forecast
- **Global search** — `Ctrl+K` command palette across companies, contacts, deals and modules
- **Multiple pipelines** — Core / Enterprise / SMB / Partner switcher, Kanban + list
  view, saved views
- **Record detail drawer** — click any deal/company/contact for Overview, activity
  timeline, Notes, Files and Email tabs
- **Lead Inbox** — scored inbound leads, qualify and convert to contact
- **Newsletter** — subscribers, lists and consent status
- **Careers** — applications inbox with hiring-stage pipeline
- **Quotes, Settings, Privacy & Security** — teams/users, roles & permissions,
  products, custom fields, email templates, automations, import/export, API keys,
  webhooks, audit log, consent/data-requests/TOTP
- **Custom report builder** — metric × grouping chart with saved reports;
  notifications panel; collapsible independently-scrolling sidebar; create-record modal
- Demo mutations persist in `localStorage` (Reset demo data in the sidebar)
- Dark, responsive UI; works fully offline (no CDNs, charts are hand-rolled)

Demo dataset: 16 companies · 22 contacts · 24 deals · 12 tasks · 72
stage-history events, with task/deal dates as offsets from today so the demo
always shows the same risk picture. Hash-routed pages (`#today`, `#forecast`,
`#integrity`, `#hygiene`, `#method`, …) — every nav item is its own page,
deep links work.
Slim pinned header flush at `top: 0`; Poppins throughout.

## Run locally

No build step, no dependencies. Any static server works:

```bash
cd crm-kanban-dashboard
python3 -m http.server 8000
# open http://localhost:8000
```

Or simply open `index.html` in a browser.

Verify the metric math, seeded numbers and data integrity, and run the
decision-layer unit tests:

```bash
node scripts/verify.mjs   # reconciliation + seeded assertions + clean-room scan
node scripts/test.mjs     # 51 unit tests: risk, gates, dedupe, forecast, hygiene, import, roles
node scripts/build-standalone.mjs  # rebuild index-standalone.html (one-file offline demo)
```

## Architecture

```
index.html          Shell: sidebar, slim pinned topbar, view containers, search modal
index-standalone.html  One-file offline build (CSS/JS inlined by build script)
css/styles.css      Dark theme, Kanban, tables, verdict/decision UI, responsive
js/data.js          Fictional seed data (+ deal risk signals, stage history,
                    forecast snapshots, audit seed, 2 near-duplicate pairs)
js/metrics.js       Pure pipeline metrics shared by UI + tests
js/decision.js      Pure decision layer: risk score, stage gates, derived
                    win-rates, forecast, action queue, fuzzy dedupe, merge
                    preview, import dry-run, RevOps hygiene, role permissions
js/app.js           Rendering (17 hash-routed pages), drag-and-drop with
                    gate enforcement, view-as roles, filters, global search
scripts/verify.mjs  Reconciliation + seeded assertions + clean-room scan
scripts/test.mjs    Unit tests for the decision layer
scripts/build-standalone.mjs  Inlines CSS/JS into index-standalone.html
scripts/screenshots.sh  Regenerates 1280x720 screenshots + thumbnail locally
docs/schema.sql     Postgres/Supabase schema design for a real backend
docs/FEATURE_CHECKLIST.md  Implemented vs planned generic CRM features
```

State is in-memory for the demo; every render recomputes metrics from the
single `data` object, so a drag-and-drop stage change flows through the KPI
cards, charts, funnel and leaderboard consistently.

## Data model

`companies 1—n contacts`, `companies 1—n deals`, `contacts 1—n deals`,
`deals 1—n tasks`, plus `pipeline_stages` (label + probability + order) and an
`activities` feed. The full relational design — including quotes/products,
automation rules, API keys, webhooks, email templates, custom fields, teams
and roles — is in [`docs/schema.sql`](docs/schema.sql), with Row Level Security
policy examples (admin/manager see all; members see own + team records).

## Design decisions

- **Probabilities live on stages, not deals.** One source of truth; the weighted
  forecast is `SUM(value × stage_probability)` — in SQL that's a join + aggregate
  (see the `deal_forecast` view in the schema), in JS it's one `reduce`.
- **Money as integer cents in the schema** (`value_cents bigint`) to avoid
  floating-point drift; the demo seed uses whole dollars for readability.
- **Derived, not guessed, win-rates:** lost deals record the stage they died
  in (`stageHistory` in the seed, `deal_stage_history` in the schema), so
  stage win-rates are computed from history. With only 6 closed deals the
  raw rate is noisy, so the forecast uses Laplace smoothing
  `(won + 1) / (closed + 2)` and always shows n — a calibration check, not
  pretend certainty.
- **Hygiene weights are published judgement too:** completeness 40,
  duplicate-free 20, next-step discipline 25, freshness 15. Completeness
  only proves fields are filled, never that they are true — which is why
  maintenance (next steps, freshness, duplicates) carries 60 of the 100.
- **Risk weights are published judgement,** not fitted coefficients: stage
  age 25, next step 25, close pushes 15, single-threaded 15, amount outlier
  10, owner overload 10. Every deal shows its evidence string so a manager
  can argue with a factor. A real team recalibrates against its own history.
- **Four forecast numbers, four meanings:** commit is a promise, best case a
  ceiling, weighted uses assumed stage probabilities, risk-adjusted uses
  derived rates with a risk haircut `1 − 0.5 × risk/100`. Quoting one
  without the others is how forecasts lie.
- **Metrics as pure functions** (`js/metrics.js`) shared between the UI and the
  verification script — the numbers on screen are the numbers under test.
- **Zero dependencies** for the MVP: instant load, works offline, nothing to
  break. The roadmap swaps the data layer, not the product thinking.

## Tech stack

Vanilla HTML/CSS/JavaScript (this MVP) · Node (verification script) ·
Postgres/Supabase schema design (`docs/schema.sql`)

## Roadmap / Suggestions

1. **Connect the backend to Supabase (Postgres) for data integrity.**
   The demo currently keeps state in the browser (`localStorage`), which is
   fine for a portfolio demo but not for a real team: data can diverge
   between users, be lost when browser storage is cleared, and has no
   server-side validation. The suggested production step is to connect this
   frontend to a Supabase backend using `docs/schema.sql`, so the database —
   not the browser — becomes the single source of truth:
   - **Referential integrity:** foreign keys between companies, contacts,
     deals and tasks, so records cannot point at deleted or missing parents
   - **Constraints and validation:** stage probabilities, money as integer
     cents, required owners/dates enforced in Postgres, not only in the UI
   - **Auth + Row Level Security:** Supabase Auth with RLS policies
     (admin/manager see all; members see own + team records), so access
     control is enforced server-side
   - **Consistency:** transactions for multi-record changes (e.g. converting
     a lead to a contact + deal), plus `deal_stage_history` and an audit log
     for a trustworthy funnel and forecast
   - **Realtime + backups:** realtime stage updates across users, with
     managed backups instead of per-browser storage
   (Supabase above is an example only — any Postgres backend with auth,
   row-level security and transactions satisfies the same design.)
2. **Quotes UI:** quote builder from a deal, product catalog, PDF export
3. **Import/export:** CSV import with column mapping, per-module export
4. **Automations:** trigger → condition → action rules with run history
5. **Notifications & audit log:** stage-change/task-due events, before/after history
6. **Custom fields & email templates** with merge fields
7. **API keys & webhooks** management UI
8. React + TypeScript frontend once the data layer is live

See [`docs/FEATURE_CHECKLIST.md`](docs/FEATURE_CHECKLIST.md) for the full
implemented-vs-planned map.

## License

Custom Portfolio License — see [LICENSE](LICENSE). You may view and use this
project with clear credit to Surya Kushal Ganti, you must inform him of
upgrades/modified public versions, and you may not sell it or use it
commercially without his prior written permission. All selling rights are
reserved by Surya Kushal Ganti.
