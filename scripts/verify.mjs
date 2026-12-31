#!/usr/bin/env node
/* Sanity-checks the demo data + metric math, and scans the project for
   forbidden company references. Run: node scripts/verify.mjs */
import { createRequire } from "node:module";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const data = require(join(root, "js/data.js"));
const { computeMetrics } = require(join(root, "js/metrics.js"));
const D = require(join(root, "js/decision.js"));

let failures = 0;
const check = (name, cond, detail = "") => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail ? " — " + detail : ""}`);
  if (!cond) failures++;
};
const near = (a, b) => Math.abs(a - b) < 0.01;

/* Dataset size + referential integrity */
check("companies = 16 (incl. 2 seeded near-duplicates)", data.companies.length === 16, `${data.companies.length}`);
check("contacts = 22 (incl. 2 seeded near-duplicates)", data.contacts.length === 22, `${data.contacts.length}`);
check("deals >= 20", data.deals.length >= 20, `${data.deals.length}`);
check("tasks >= 10", data.tasks.length >= 10, `${data.tasks.length}`);
const companyIds = new Set(data.companies.map(c => c.id));
const contactIds = new Set(data.contacts.map(c => c.id));
const stageIds = new Set(data.stages.map(s => s.id));
check("all deal company/contact/stage refs valid",
  data.deals.every(d => companyIds.has(d.companyId) && contactIds.has(d.contactId) && stageIds.has(d.stage)));
check("all contact company refs valid", data.contacts.every(c => companyIds.has(c.companyId)));
check("all emails use .example domain", data.contacts.every(c => c.email.endsWith(".example")));

/* Independent recomputation of the headline metrics */
const prob = Object.fromEntries(data.stages.map(s => [s.id, s.probability]));
const open = data.deals.filter(d => d.stage !== "won" && d.stage !== "lost");
const won = data.deals.filter(d => d.stage === "won");
const lost = data.deals.filter(d => d.stage === "lost");
const expectedPipeline = open.reduce((s, d) => s + d.value, 0);
const expectedWeighted = open.reduce((s, d) => s + d.value * prob[d.stage], 0);
const expectedWinRate = won.length / (won.length + lost.length);

const m = computeMetrics(data);
check("open pipeline math", near(m.openPipeline, expectedPipeline), `$${m.openPipeline.toLocaleString()}`);
check("weighted forecast math", near(m.weightedForecast, expectedWeighted), `$${Math.round(m.weightedForecast).toLocaleString()}`);
check("win rate math", near(m.winRate, expectedWinRate), `${(m.winRate * 100).toFixed(1)}% (${won.length}W/${lost.length}L)`);
check("stage counts sum to total deals",
  m.byStage.reduce((s, x) => s + x.count, 0) === data.deals.length);
check("funnel is non-increasing",
  m.funnel.every((f, i) => i === 0 || f.reached <= m.funnel[i - 1].reached),
  m.funnel.map(f => `${f.label}:${f.reached}`).join(" → "));
check("funnel start = non-lost deals", m.funnel[0].reached === data.deals.length - lost.length);
check("funnel end = won deals", m.funnel[m.funnel.length - 1].reached === won.length);
check("leaderboard covers all owners, sorted by weighted desc",
  m.leaderboard.length === data.owners.length &&
  m.leaderboard.every((r, i) => i === 0 || m.leaderboard[i - 1].weighted >= r.weighted));
check("leaderboard weighted sums to forecast",
  near(m.leaderboard.reduce((s, r) => s + r.weighted, 0), m.weightedForecast));

/* Drag-and-drop simulation: moving a deal must move the forecast predictably */
const clone = JSON.parse(JSON.stringify(data));
const target = clone.deals.find(d => d.stage === "prospecting");
const before = computeMetrics(clone).weightedForecast;
target.stage = "negotiation";
const after = computeMetrics(clone).weightedForecast;
check("stage move updates weighted forecast",
  near(after - before, target.value * (prob.negotiation - prob.prospecting)),
  `Δ $${Math.round(after - before).toLocaleString()}`);

/* Decision layer: seeded assertions — headline numbers must reconcile
   everywhere (site, README, Method page) or this fails. */
const f = D.forecast(data);
const queue = D.actionQueue(data);
check("seeded: 18 open deals", m.openDeals === 18, `${m.openDeals}`);
check("seeded: open pipeline $1,049,000", m.openPipeline === 1049000);
check("seeded: weighted forecast $480,300", near(m.weightedForecast, 480300));
check("seeded: commit $201,000 (3 deals)", f.commit === 201000 && f.commitDeals === 3);
check("seeded: best case $612,000 (9 deals)", f.best === 612000 && f.bestDeals === 9);
check("seeded: risk-adjusted $496,847", Math.round(f.riskAdjusted) === 496847,
  `$${Math.round(f.riskAdjusted).toLocaleString()}`);
check("seeded: 3 high-risk deals worth $202,000", f.atRiskDeals === 3 && f.atRiskValue === 202000);
check("forecast ordering commit <= risk-adjusted <= best",
  f.commit <= f.riskAdjusted && f.riskAdjusted <= f.best);
check("seeded: top action is Patient flow dashboard (d07)", queue[0].deal.id === "d07",
  `risk ${queue[0].risk}, $${Math.round(queue[0].expectedAtRisk).toLocaleString()} at risk`);
check("action queue sorted by expected value at risk",
  queue.every((x, i) => i === 0 || queue[i - 1].expectedAtRisk >= x.expectedAtRisk));
check("risk weights sum to 100",
  Object.values(D.RISK_WEIGHTS).reduce((s2, v) => s2 + v, 0) === 100);
check("all open-deal risk scores in 0-100 with evidence",
  Object.values(D.scoreAll(data).byId).every(r => r.score >= 0 && r.score <= 100 && r.evidence.length > 3));
check("seeded: 7 overdue/no-next-step, 4 stage-age breaches",
  data.deals.filter(d => D.isOpen(d) && (!d.nextStep || d.nextStepDueOffset < 0)).length === 7 &&
  data.deals.filter(d => D.isOpen(d) && d.stageAgeDays > D.STAGE_SLA_DAYS[d.stage]).length === 4);
check("seeded: 3 stage-gate violations", D.gateViolations(data).length === 3,
  D.gateViolations(data).map(x => x.deal.id).join(","));
check("seeded: 2 duplicate company pairs, 2 contact pairs",
  D.findDuplicates(data.companies, c => c.name).length === 2 &&
  D.findDuplicates(data.contacts, p2 => p2.name).length === 2);
check("stage history covers every deal", data.stageHistory.length === 72 &&
  data.deals.every(d => data.stageHistory.some(h => h.dealId === d.id)));
check("derived negotiation win-rate: raw 75%, smoothed 67% (n=4)", (() => {
  const neg = D.derivedWinRates(data).find(r => r.stage === "negotiation");
  return neg.closedReached === 4 && near(neg.raw, 0.75) && near(neg.smoothed, 2 / 3, 0.001);
})());
check("sample import dry-run covers create/skip/review/error", (() => {
  const ds = D.validateImport(D.parseCsv(D.SAMPLE_IMPORT_CSV).rows, data).map(r => r.decision);
  return ["create", "skip-duplicate", "review", "error"].every(x => ds.includes(x));
})());
const hyg = D.hygiene(data);
check("seeded: hygiene score 83 (Watch), completeness 313/316 (99.1%)",
  hyg.score === 83 && hyg.band === "Watch" && hyg.filledTotal === 313 && hyg.requiredTotal === 316,
  `${hyg.score} ${hyg.band}`);
check("seeded: hygiene leaks next-step 9.7 > freshness 5 > duplicates 2.1 > completeness 0.4",
  hyg.components.map(c => c.lost).join(",") === "0.4,2.1,9.7,5",
  hyg.components.map(c => `${c.key} -${c.lost}`).join(", "));
check("seeded: hygiene queue 12 fixes, Northwind merge first ($85,500 expected affected)",
  hyg.queue.length === 12 && hyg.queue[0].type === "merge-duplicate" &&
  near(hyg.queue[0].valueAtStake, 85500));
check("hygiene weights sum to 100; every component explains itself",
  Object.values(D.HYGIENE_WEIGHTS).reduce((s2, v) => s2 + v, 0) === 100 &&
  hyg.components.every(c => c.evidence.length > 10));
check("rep scope is own deals only; marketing cannot edit",
  D.visibleDeals(data, "rep", "Ava Chen").every(d => d.owner === "Ava Chen") &&
  !D.can("marketing", "editDeals"));

/* Standalone build must match source (run scripts/build-standalone.mjs) */
const standalone = readFileSync(join(root, "index-standalone.html"), "utf8");
const indexHtml = readFileSync(join(root, "index.html"), "utf8");
check("index has Today/Forecast/Integrity/Hygiene/Method pages",
  ["today", "forecast", "integrity", "hygiene", "method"].every(v =>
    indexHtml.includes(`data-view="${v}"`) && indexHtml.includes(`id="view-${v}"`)));
check("standalone inlines decision layer, no local css/js refs",
  standalone.includes("CRM_DECISION") && standalone.includes('data-view="today"') &&
  !standalone.includes('src="js/') && !standalone.includes('href="css/'));
check("standalone contains current decision.js + app.js verbatim",
  standalone.includes(readFileSync(join(root, "js/decision.js"), "utf8")) &&
  standalone.includes(readFileSync(join(root, "js/app.js"), "utf8")) &&
  standalone.includes(readFileSync(join(root, "css/styles.css"), "utf8")));

/* Layout regression checks (live-check findings, 31 Dec 2026) */
const cssText = readFileSync(join(root, "css/styles.css"), "utf8");
const appText = readFileSync(join(root, "js/app.js"), "utf8");
check("kanban card footer wraps with gaps (no PartnerWeighted run-together)",
  /\.deal-meta\{[^}]*flex-wrap:wrap[^}]*gap:/.test(cssText) &&
  appText.includes("deal-meta-weighted"));
check("dashboard panels size to content (no stretched Deals-by-stage card)",
  cssText.includes(".dashboard-grid{align-items:start}") &&
  appText.includes("grid-2 dashboard-grid"));
check("reports funnel label stacks above bar at narrow widths (no overlap)",
  /@media\(max-width:560px\)\{\s*\.funnel-row\{grid-template-columns:minmax\(0,1fr\)/.test(cssText));

/* No company references anywhere in the project */
const forbidden = [/\.internal\b/i, /supabase\.co/i, /api[_-]?key\s*[:=]\s*['\"][^'\"]+/i];
const skipDirs = new Set([".git", "node_modules"]);
function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    if (skipDirs.has(name)) return [];
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const selfPath = fileURLToPath(import.meta.url);
const offenders = [];
for (const file of walk(root)) {
  if (file === selfPath) continue;               // this script names the patterns
  if (!/\.(html|css|js|mjs|md|sql|txt)$/.test(file) && !file.endsWith("LICENSE")) continue;
  const text = readFileSync(file, "utf8");
  for (const re of forbidden) if (re.test(text)) offenders.push(`${file} matches ${re}`);
}
check("no company references in project files", offenders.length === 0, offenders.join("; "));

console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll checks passed.");
process.exit(failures ? 1 : 0);
