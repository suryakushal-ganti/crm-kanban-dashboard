# Feature Checklist — Generic CRM

Purpose: map any incoming product spec against this clean-room MVP, mark gaps,
and build them in a second pass. Only generic CRM concepts belong here — no
company-specific names, data, credentials, or internal URLs.

Status key: ✅ Implemented in MVP · 🟡 Partial / design only · ⬜ Planned

| # | Feature area | Status | Notes |
|---|--------------|--------|-------|
| 1 | Dashboard (KPIs, stage chart, activity) | ✅ | Open pipeline, weighted forecast, win rate, avg deal age; deals-by-stage bars; recent activity feed |
| 2 | Deals Kanban (stages, probabilities, drag-and-drop) | ✅ | 6 stages, HTML5 drag-and-drop, live weighted forecast, search + owner filter |
| 3 | Companies (list, search, filters) | ✅ | Industry/status filters, contacts + open pipeline rollups |
| 4 | Contacts (list, search, lifecycle) | ✅ | Lifecycle filter (Lead/MQL/SQL/Customer), company link, deal count |
| 5 | Quotes | ✅ | Quote list from proposal-stage deals; schema in `docs/schema.sql` |
| 6 | Tasks (grouping, toggle complete) | ✅ | Overdue / Today / Upcoming / Done, priority + owner, deal link |
| 7 | Reports (funnel conversion, leaderboard) | ✅ | Stage funnel with step + overall conversion; owner leaderboard by weighted forecast |
| 8 | Global search (Ctrl+K) | ✅ | Companies, contacts, deals; keyboard open/close |
| 9 | Automations (trigger → condition → action) | ✅ | Settings → Automations: rules, run history, enable toggles (demo) |
| 10 | Roles & permissions (RBAC, record visibility) | ✅ | Settings → Roles & Permissions matrix; own/team/all visibility in Teams & Users |
| 11 | Custom fields | ✅ | Settings → Custom Fields list per record type (demo) |
| 12 | Email templates (merge fields) | ✅ | Settings → Email Templates with merge-field previews |
| 13 | Import / export (CSV) | ✅ | Companies CSV export downloads; import parses CSV + mapping preview |
| 14 | API keys & webhooks | ✅ | Settings → API Keys & Webhooks: scoped masked keys, signed endpoints (demo) |
| 15 | Audit log | ✅ | Settings → Audit Log table + dashboard activity feed |
| 16 | Notifications | ✅ | Topbar bell + notifications panel, mark-read, click-through |
| 17 | Saved views & advanced filters | ✅ | Deals saved views (pipeline/owner/mode), persisted |
| 18 | Products catalog (for quotes) | ✅ | Settings → Products catalog table |
| 19 | Teams & user management | ✅ | Settings → Teams & Users with roles + visibility |
| 20 | Auth (sign-in, 2FA) | 🟡 | TOTP/session toggles in Privacy & Security; real auth planned |
| 21 | Persistence (database backend) | 🟡 | Demo mutations persist in localStorage (Reset demo data in sidebar); Postgres schema in `docs/schema.sql` |
| 22 | Privacy/compliance tooling | ✅ | Privacy & Security view: consent, data requests, retention toggles |

## How to use with an incoming spec
1. Sanitise the spec first: strip company names, real data, credentials, internal URLs.
2. Map each spec item to a row above (add rows for genuinely new generic features).
3. Mark gaps ⬜ → build in priority order: persistence/auth → quotes → import/export →
   automations → notifications → custom fields/templates → API/webhooks UI.
4. Update status + notes in the same commit as the feature.

| 23 | Multiple pipelines + Kanban/List | ✅ | Core/Enterprise/SMB/Partner pipelines, pipeline switcher, Kanban + list table |
| 24 | Record detail drawer | ✅ | Click deal/company/contact: Overview, Activity timeline, Notes, Files, Email tabs |
| 25 | Lead Inbox | ✅ | Scored inbound leads, status filter, convert-to-contact |
| 26 | Newsletter | ✅ | Subscribers, lists, consent, subscribe/unsubscribe |
| 27 | Careers | ✅ | Applications inbox, hiring stages, advance candidate |
| 28 | Custom report builder | ✅ | Metric × grouping chart, saved reports |
| 29 | Create records | ✅ | + New: deal/company/contact/task modal |
| 30 | Today / Command page | ✅ | Verdict, money at risk, ranked action queue, overdue/no-next-step, SLA breaches, owner load |
| 31 | Deal Risk Score 0–100 | ✅ | Published weights + evidence per deal (`js/decision.js`), bands, on Today/Forecast/Kanban/drawer |
| 32 | Forecast commit/best/risk-adjusted | ✅ | Derived stage win-rates from stage history (Laplace-smoothed, n shown), snapshot audit log |
| 33 | Stage gates | ✅ | Required fields per stage enforced on drag-and-drop, plain-words blocks, violations listed |
| 34 | Duplicate detection + merge | ✅ | Fuzzy name match (Jaccard + edit distance), field-level merge preview, merge re-points links |
| 35 | Import dry-run | ✅ | Per-row create/skip-duplicate/review/error decisions before commit; commit creates only |
| 36 | View-as roles enforced + audit | ✅ | Rep own-records scope, role-gated merge/import/export/create/edit, audit log appends live |
| 37 | Method & Rules page | ✅ | Formulas, weights, assumptions, caveats, reproduce steps, two-minute defence |
| 38 | Unit tests + seeded assertions | ✅ | `scripts/test.mjs` (51 tests), `scripts/verify.mjs` (47 checks) reconciliation, standalone build check |
| 39 | RevOps Hygiene score + fix queue | ✅ | Completeness 40 / duplicate-free 20 / next-step 25 / freshness 15, per-field %, reasons per lost point, queue ranked by expected value affected, hygiene by owner |
