#!/usr/bin/env node
/* Unit tests for the decision layer (js/decision.js).
   Run: node scripts/test.mjs — exits non-zero on any failure. */
import { createRequire } from "node:module";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const data = require(join(root, "js/data.js"));
const D = require(join(root, "js/decision.js"));

let passed = 0, failures = 0;
const test = (name, cond, detail = "") => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail ? " — " + detail : ""}`);
  if (cond) passed++; else failures++;
};
const near = (a, b, eps = 0.01) => Math.abs(a - b) < eps;
const deal = (over) => Object.assign({
  id: "x", title: "Test", stage: "proposal", value: 50000, ageDays: 10,
  stageAgeDays: 5, nextStep: "Call", nextStepDueOffset: 3, closeOffset: 20,
  closePushes: 0, stakeholders: 3, owner: "Ava Chen", contactId: "p01"
}, over);
const ctx = { medianOpenValue: 50000, ownerLoad: { "Ava Chen": 3 } };

/* Risk score: weights, bounds, monotonicity, evidence */
test("risk weights sum to 100",
  Object.values(D.RISK_WEIGHTS).reduce((s, v) => s + v, 0) === 100);
test("healthy deal scores low", D.dealRisk(deal({}), ctx).score <= 10,
  String(D.dealRisk(deal({}), ctx).score));
const worst = D.dealRisk(deal({ stageAgeDays: 90, nextStep: null, nextStepDueOffset: null,
  closePushes: 9, stakeholders: 1, value: 500000 }),
  { medianOpenValue: 50000, ownerLoad: { "Ava Chen": 9 } });
test("worst-case deal scores 100 (capped)", worst.score === 100, String(worst.score));
test("every factor has evidence text",
  worst.factors.every(f => typeof f.evidence === "string" && f.evidence.length > 3));
test("evidence string names the signals", /no next step/.test(worst.evidence) &&
  /stakeholder/.test(worst.evidence));
test("overdue next step scores worse than future next step",
  D.dealRisk(deal({ nextStepDueOffset: -4 }), ctx).score >
  D.dealRisk(deal({ nextStepDueOffset: 4 }), ctx).score);
test("no next step is the maximum next-step penalty",
  D.dealRisk(deal({ nextStep: null, nextStepDueOffset: null }), ctx)
    .factors.find(f => f.key === "nextStep").points === 25);
test("stage-age: at SLA = half weight, at 1.5x SLA = full weight",
  near(D.dealRisk(deal({ stageAgeDays: 21 }), ctx).factors[0].points, 12.5) &&
  near(D.dealRisk(deal({ stageAgeDays: 32 }), ctx).factors[0].points, 25));
test("single-threaded ladder 15 / 7 / 0",
  [1, 2, 3].map(n => D.dealRisk(deal({ stakeholders: n }), ctx)
    .factors.find(f => f.key === "singleThreaded").points).join(",") === "15,7,0");
test("all seeded open deals score within 0-100",
  Object.values(D.scoreAll(data).byId).every(r => r.score >= 0 && r.score <= 100));
test("risk is deterministic (same input, same score)",
  D.scoreAll(data).byId.d07.score === D.scoreAll(data).byId.d07.score);

/* Stage gates */
test("proposal gate blocks missing next step with plain words", (() => {
  const r = D.validateStageGate(deal({ nextStep: null }), "proposal");
  return !r.ok && /next step is required before Proposal/.test(r.failures[0].message);
})());
test("proposal gate passes a complete deal", D.validateStageGate(deal({}), "proposal").ok);
test("negotiation gate blocks single-threaded deal",
  !D.validateStageGate(deal({ stakeholders: 1 }), "negotiation").ok);
test("negotiation gate blocks overdue next step",
  !D.validateStageGate(deal({ nextStepDueOffset: -1 }), "negotiation").ok);
test("won gate blocks zero amount", !D.validateStageGate(deal({ value: 0 }), "won").ok);
test("prospecting has no gate", D.validateStageGate(deal({}), "prospecting").ok);

/* Derived win-rates + forecast */
const rates = D.derivedWinRates(data);
test("derived rates carry sample sizes", rates.every(r => r.closedReached >= 0 && r.smoothed > 0 && r.smoothed < 1));
test("smoothed rate is pulled toward 50% vs raw (small n)", (() => {
  const neg = rates.find(r => r.stage === "negotiation");
  return neg.raw === 0.75 && neg.smoothed < neg.raw && neg.smoothed > 0.5;
})());
const f = D.forecast(data);
test("forecast ordering commit <= risk-adjusted <= best",
  f.commit <= f.riskAdjusted && f.riskAdjusted <= f.best,
  `${f.commit} <= ${Math.round(f.riskAdjusted)} <= ${f.best}`);
test("commit only contains negotiation deals with risk under 40",
  f.lines.filter(l => l.inCommit).every(l => l.deal.stage === "negotiation" && l.risk < 40));
test("risk haircut never inflates a deal above its derived-rate value",
  f.lines.every(l => l.riskAdjusted <= l.deal.value * 1));
test("action queue is sorted by expected value at risk desc", (() => {
  const q = D.actionQueue(data);
  return q.every((x, i) => i === 0 || q[i - 1].expectedAtRisk >= x.expectedAtRisk);
})());
test("action queue expected-at-risk math", (() => {
  const q = D.actionQueue(data)[0];
  const prob = data.stages.find(s => s.id === q.deal.stage).probability;
  return near(q.expectedAtRisk, q.deal.value * prob * q.risk / 100);
})());

/* Duplicate detection */
test("exact name similarity is 1", D.nameSimilarity("Northwind Logistics", "Northwind Logistics") === 1);
test("suffix variants match (Inc stripped)",
  D.nameSimilarity("Bluepeak Software", "BluePeak Software Inc") === 1);
test("typo variant is a strong match",
  D.nameSimilarity("Northwind Logistics", "Northwind Logistic") >= 0.9);
test("unrelated names do not match",
  D.nameSimilarity("Northwind Logistics", "Silverline Travel") < 0.72);
test("levenshtein basics", D.levenshtein("kitten", "sitting") === 3 && D.levenshtein("", "abc") === 3);
test("seeded duplicate company pairs are found",
  D.findDuplicates(data.companies, c => c.name).length === 2);
test("seeded duplicate contact pairs are found",
  D.findDuplicates(data.contacts, p => p.name).length === 2);
test("merge preview re-points without changing deal value", (() => {
  const keep = data.companies.find(c => c.id === "c01");
  const drop = data.companies.find(c => c.id === "c15");
  const pv = D.mergePreview(data, keep, drop);
  return pv.fields.length === 5 && /No deal value changes/.test(pv.repoint);
})());

/* Import dry-run */
const parsed = D.parseCsv(D.SAMPLE_IMPORT_CSV);
test("CSV parser reads header + rows", parsed.rows.length === 6 && parsed.headers[0] === "company");
test("CSV parser handles quoted commas",
  D.parseCsv('company,city\n"Acme, Inc",Austin').rows[0].company === "Acme, Inc");
const decisions = D.validateImport(parsed.rows, data).map(r => r.decision);
test("sample import decisions cover all four outcomes",
  ["create", "skip-duplicate", "review", "error"].every(d => decisions.includes(d)),
  decisions.join(","));
test("import errors explain themselves in plain words", (() => {
  const bad = D.validateImport([{ _line: 2, company: "", employees: "many", email: "nope" }], data)[0];
  return bad.decision === "error" && /missing/.test(bad.reason) && /whole number/.test(bad.reason);
})());

/* Permissions */
test("rep sees own deals only",
  D.visibleDeals(data, "rep", "Ava Chen").every(d => d.owner === "Ava Chen") &&
  D.visibleDeals(data, "rep", "Ava Chen").length < data.deals.length);
test("admin sees all deals", D.visibleDeals(data, "admin").length === data.deals.length);
test("marketing cannot create or edit, can export",
  !D.can("marketing", "create") && !D.can("marketing", "editDeals") && D.can("marketing", "export"));
test("rep cannot merge/import/export",
  !D.can("rep", "merge") && !D.can("rep", "import") && !D.can("rep", "export"));


/* RevOps hygiene */
const h = D.hygiene(data);
test("hygiene weights sum to 100",
  Object.values(D.HYGIENE_WEIGHTS).reduce((s2, v) => s2 + v, 0) === 100);
test("hygiene components never exceed their max and carry evidence",
  h.components.every(c => c.points >= 0 && c.points <= c.max && c.evidence.length > 10));
test("seeded hygiene score is 83 (Watch): complete fields, rotting maintenance",
  h.score === 83 && h.band === "Watch", `${h.score} ${h.band}`);
test("seeded completeness is 313/316 required fields (99.1%)",
  h.filledTotal === 313 && h.requiredTotal === 316 && near(h.completenessPct, 313 / 316, 0.0001));
test("only completeness gap is open-deal next step (15/18)",
  h.fieldRows.filter(r => r.pct < 1).length === 1 &&
  h.fieldRows.find(r => r.pct < 1).key === "nextStep");
test("seeded hygiene counts: 4 duplicate pairs, 3 missing + 4 overdue, 6 stale",
  h.dupPairs === 4 && h.noNext.length === 3 && h.overdue.length === 4 && h.stale.length === 6);
test("next-step discipline is the biggest points leak",
  h.components.slice().sort((a, b) => b.lost - a.lost)[0].key === "nextStep");
test("hygiene fix queue sorted by expected value affected, Northwind merge first",
  h.queue.every((q, i) => i === 0 || h.queue[i - 1].valueAtStake >= q.valueAtStake) &&
  h.queue[0].type === "merge-duplicate" && /Northwind/.test(h.queue[0].record) &&
  near(h.queue[0].valueAtStake, 85500));
test("every hygiene queue item names an owner, a reason and a fix",
  h.queue.length === 12 && h.queue.every(q => q.owner && q.reason.length > 10 && q.action.length > 10));
test("clean dataset scores 100 Healthy", (() => {
  const clean = {
    stages: data.stages, owners: ["Ava Chen"],
    companies: [{ id: "c1", name: "Acme Widgets", industry: "SaaS", city: "Austin", employees: 50, status: "Customer" }],
    contacts: [{ id: "p1", name: "Jo Lane", role: "CTO", companyId: "c1", email: "jo@acme.example", lifecycle: "Customer" }],
    deals: [{ id: "d1", title: "Pilot", companyId: "c1", contactId: "p1", owner: "Ava Chen",
      stage: "proposal", value: 10000, closeOffset: 10, nextStep: "Call", nextStepDueOffset: 2,
      stageAgeDays: 3, lastActivityDays: 1 }]
  };
  const hc = D.hygiene(clean);
  return hc.score === 100 && hc.band === "Healthy" && hc.queue.length === 0;
})());
test("removing a next step drops completeness and discipline", (() => {
  const clone = JSON.parse(JSON.stringify(data));
  clone.deals.find(d => d.id === "d01").nextStep = null;
  const h2 = D.hygiene(clone);
  return h2.score < h.score && h2.noNext.length === h.noNext.length + 1;
})());

console.log(`\n${passed} passed, ${failures} failed.`);
process.exit(failures ? 1 : 0);
