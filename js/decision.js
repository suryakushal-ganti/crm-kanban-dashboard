/* Decision layer — pure functions shared by the UI, unit tests and verify
   script, so every score on screen is exactly the score under test.
   No black box: every formula and weight below is published on the
   Method & Rules page and in README.md. All data is fictional. */
(function (root) {
  "use strict";

  /* ---------- Deal Risk Score: published weights, sum = 100 ---------- */
  var RISK_WEIGHTS = {
    stageAge: 25,      // days in current stage vs stage SLA
    nextStep: 25,      // no next step, or next step overdue
    closePushes: 15,   // close date pushed, 5 pts each, capped
    singleThreaded: 15,// only one stakeholder engaged
    amountOutlier: 10, // deal size vs median open deal
    ownerOverload: 10  // owner open-deal count vs capacity
  };
  var STAGE_SLA_DAYS = { prospecting: 14, qualification: 21, proposal: 21, negotiation: 30 };
  var OWNER_CAPACITY = 4; // open deals an owner can work well (assumption, see Method)

  function isOpen(d) { return d.stage !== "won" && d.stage !== "lost"; }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function median(nums) {
    if (!nums.length) return 0;
    var s = nums.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  /* Context computed once per dataset: median open value + owner load. */
  function riskContext(data) {
    var open = data.deals.filter(isOpen);
    var load = {};
    open.forEach(function (d) { load[d.owner] = (load[d.owner] || 0) + 1; });
    return { medianOpenValue: median(open.map(function (d) { return d.value; })), ownerLoad: load };
  }

  /* Score one open deal 0-100 (higher = riskier). Returns the total plus a
     per-factor breakdown with a plain-words evidence string for each factor,
     so a manager can see WHY, not just the number. */
  function dealRisk(deal, ctx) {
    var factors = [];
    function add(key, points, evidence) {
      factors.push({ key: key, label: FACTOR_LABELS[key], max: RISK_WEIGHTS[key],
        points: Math.round(clamp(points, 0, RISK_WEIGHTS[key]) * 10) / 10, evidence: evidence });
    }
    // 1. Stage age vs SLA: 0 pts at half the SLA, half weight at the SLA,
    //    full weight at 1.5x SLA. Age risk builds before the breach, not after.
    var sla = STAGE_SLA_DAYS[deal.stage] || 21;
    var age = deal.stageAgeDays == null ? deal.ageDays : deal.stageAgeDays;
    var ratio = sla ? age / sla : 0;
    add("stageAge", RISK_WEIGHTS.stageAge * clamp(ratio - 0.5, 0, 1),
      age + "d in stage vs " + sla + "d SLA (" + ratio.toFixed(2) + "x)");
    // 2. Next step: none = full weight; overdue scales 12 + 3/day capped;
    //    due today = 6 (act now); future = 0.
    if (!deal.nextStep) {
      add("nextStep", RISK_WEIGHTS.nextStep, "no next step recorded");
    } else if (deal.nextStepDueOffset < 0) {
      add("nextStep", Math.min(RISK_WEIGHTS.nextStep, 15 + 3 * Math.abs(deal.nextStepDueOffset)),
        "next step \"" + deal.nextStep + "\" is " + Math.abs(deal.nextStepDueOffset) + "d overdue");
    } else if (deal.nextStepDueOffset === 0) {
      add("nextStep", 6, "next step \"" + deal.nextStep + "\" due today");
    } else {
      add("nextStep", 0, "next step \"" + deal.nextStep + "\" in " + deal.nextStepDueOffset + "d");
    }
    // 3. Close-date pushes: 5 pts each.
    var pushes = deal.closePushes || 0;
    add("closePushes", 5 * pushes, pushes + " close-date push" + (pushes === 1 ? "" : "es"));
    // 4. Single-threaded: 1 stakeholder = full, 2 = 7, 3+ = 0.
    var sh = deal.stakeholders == null ? 1 : deal.stakeholders;
    add("singleThreaded", sh <= 1 ? RISK_WEIGHTS.singleThreaded : sh === 2 ? 7 : 0,
      sh + " stakeholder" + (sh === 1 ? "" : "s") + " engaged");
    // 5. Amount outlier: 0 at/below 1.5x median, linear to full at 3x median.
    var med = ctx.medianOpenValue || deal.value;
    var mult = med ? deal.value / med : 1;
    add("amountOutlier", RISK_WEIGHTS.amountOutlier * clamp((mult - 1.5) / 1.5, 0, 1),
      "value is " + mult.toFixed(2) + "x the median open deal");
    // 6. Owner overload: 0 at/below capacity, 5 pts per deal above, capped.
    var load = ctx.ownerLoad[deal.owner] || 0;
    add("ownerOverload", 5 * Math.max(0, load - OWNER_CAPACITY),
      deal.owner + " carries " + load + " open deals (capacity " + OWNER_CAPACITY + ")");

    var total = Math.round(factors.reduce(function (s, f) { return s + f.points; }, 0));
    total = clamp(total, 0, 100);
    var top = factors.slice().sort(function (a, b) { return b.points - a.points; })[0];
    return {
      dealId: deal.id, score: total,
      band: total >= 60 ? "High" : total >= 35 ? "Watch" : "Healthy",
      factors: factors,
      evidence: factors.filter(function (f) { return f.points > 0; })
        .map(function (f) { return f.evidence + " (+" + f.points + ")"; }).join("; ") || "no risk signals",
      topFactor: top
    };
  }
  var FACTOR_LABELS = {
    stageAge: "Stage age vs SLA", nextStep: "Next step", closePushes: "Close-date pushes",
    singleThreaded: "Single-threaded", amountOutlier: "Amount outlier", ownerOverload: "Owner overload"
  };

  function scoreAll(data, ctxData) {
    var ctx = riskContext(ctxData || data);
    var byId = {};
    data.deals.filter(isOpen).forEach(function (d) { byId[d.id] = dealRisk(d, ctx); });
    return { ctx: ctx, byId: byId };
  }

  /* ---------- Stage gates: required fields per target stage ---------- */
  /* Rules are plain-words checkable. Moving INTO a stage must satisfy them;
     existing deals that violate their own stage gate are flagged, not hidden. */
  var STAGE_GATES = {
    qualification: [
      { key: "contact", test: function (d) { return !!d.contactId; },
        message: "a named contact is required before Qualification" },
      { key: "nextStep", test: function (d) { return !!d.nextStep; },
        message: "a next step is required before Qualification — qualified with no follow-up means nobody is actually working it" }
    ],
    proposal: [
      { key: "value", test: function (d) { return d.value > 0; },
        message: "an amount above $0 is required before Proposal" },
      { key: "closeDate", test: function (d) { return d.closeOffset != null; },
        message: "a close date is required before Proposal" },
      { key: "nextStep", test: function (d) { return !!d.nextStep; },
        message: "a next step is required before Proposal — a proposal with no follow-up date is a hope, not a plan" }
    ],
    negotiation: [
      { key: "nextStep", test: function (d) { return !!d.nextStep && d.nextStepDueOffset >= 0; },
        message: "a current (not overdue) next step is required before Negotiation" },
      { key: "stakeholders", test: function (d) { return (d.stakeholders || 1) >= 2; },
        message: "at least 2 stakeholders must be engaged before Negotiation — single-threaded deals die when one person goes quiet" },
      { key: "value", test: function (d) { return d.value > 0; },
        message: "an amount above $0 is required before Negotiation" }
    ],
    won: [
      { key: "value", test: function (d) { return d.value > 0; },
        message: "an amount above $0 is required to mark Won" }
    ]
  };
  function validateStageGate(deal, targetStage) {
    var rules = STAGE_GATES[targetStage] || [];
    var failures = rules.filter(function (r) { return !r.test(deal); })
      .map(function (r) { return { key: r.key, message: r.message }; });
    return { ok: failures.length === 0, targetStage: targetStage, failures: failures };
  }
  function gateViolations(data) {
    return data.deals.filter(isOpen).map(function (d) {
      return { deal: d, result: validateStageGate(d, d.stage) };
    }).filter(function (x) { return !x.result.ok; });
  }

  /* ---------- Forecast: derived win-rates, commit / best / risk-adjusted ---------- */
  /* Stage win-rate is DERIVED from stage_history, never guessed:
     raw = won deals that reached the stage / closed deals that reached it.
     With few closed deals the raw rate is noisy, so the forecast uses a
     Laplace-smoothed rate (won+1)/(closed+2) and always shows n. */
  function derivedWinRates(data) {
    var order = data.stages.filter(function (s) { return s.id !== "lost"; }).map(function (s) { return s.id; });
    var reached = {}; // dealId -> set of stages reached
    (data.stageHistory || []).forEach(function (h) {
      reached[h.dealId] = reached[h.dealId] || {};
      reached[h.dealId][h.stage] = true;
    });
    return order.map(function (stageId) {
      var closedReached = data.deals.filter(function (d) {
        return !isOpen(d) && reached[d.id] && reached[d.id][stageId];
      });
      var wonReached = closedReached.filter(function (d) { return d.stage === "won"; }).length;
      var n = closedReached.length;
      return {
        stage: stageId, closedReached: n, wonReached: wonReached,
        raw: n ? wonReached / n : null,
        smoothed: (wonReached + 1) / (n + 2)
      };
    });
  }

  /* ctxData (optional): full dataset for global context (median, owner load,
     derived win-rates) when `data` is a role-scoped subset. */
  function forecast(data, ctxData) {
    var scored = scoreAll(data, ctxData);
    var rates = {};
    derivedWinRates(ctxData || data).forEach(function (r) { rates[r.stage] = r; });
    var prob = {};
    data.stages.forEach(function (s) { prob[s.id] = s.probability; });
    var open = data.deals.filter(isOpen);
    var lines = open.map(function (d) {
      var risk = scored.byId[d.id].score;
      return {
        deal: d, risk: risk,
        weighted: d.value * prob[d.stage],
        // Risk-adjusted: derived stage win-rate, haircut by deal risk.
        // haircut factor = 1 - 0.5 * risk/100 (a 100-risk deal keeps half
        // its stage-rate value; it is discounted, not deleted).
        riskAdjusted: d.value * rates[d.stage].smoothed * (1 - 0.5 * risk / 100),
        inCommit: d.stage === "negotiation" && risk < 40,
        inBest: d.stage === "proposal" || d.stage === "negotiation"
      };
    });
    function sum(key, filter) {
      return lines.filter(filter || function () { return true; })
        .reduce(function (s, l) { return s + l[key]; }, 0);
    }
    var sorted = open.slice().sort(function (a, b) { return b.value - a.value; });
    var pipeline = open.reduce(function (s, d) { return s + d.value; }, 0);
    return {
      lines: lines, rates: derivedWinRates(ctxData || data), scored: scored,
      openPipeline: pipeline,
      weighted: sum("weighted"),
      commit: lines.filter(function (l) { return l.inCommit; }).reduce(function (s, l) { return s + l.deal.value; }, 0),
      commitDeals: lines.filter(function (l) { return l.inCommit; }).length,
      best: lines.filter(function (l) { return l.inBest; }).reduce(function (s, l) { return s + l.deal.value; }, 0),
      bestDeals: lines.filter(function (l) { return l.inBest; }).length,
      riskAdjusted: sum("riskAdjusted"),
      top3Share: pipeline ? sorted.slice(0, 3).reduce(function (s, d) { return s + d.value; }, 0) / pipeline : 0,
      atRiskValue: lines.filter(function (l) { return l.risk >= 60; })
        .reduce(function (s, l) { return s + l.deal.value; }, 0),
      atRiskDeals: lines.filter(function (l) { return l.risk >= 60; }).length
    };
  }

  /* ---------- Today: ranked action queue ---------- */
  /* Rank by expected value at risk = value x stage probability x risk/100.
     That is the forecast money this deal puts in danger if nobody acts. */
  var ACTION_BY_FACTOR = {
    stageAge: "Unstick it: book the decision meeting or downgrade the stage honestly",
    nextStep: "Set a dated next step with the contact today",
    closePushes: "Re-commit the close date in writing, or move it out of this quarter",
    singleThreaded: "Multi-thread: get a second stakeholder into the next call",
    amountOutlier: "Executive review: large deal, verify budget and approver",
    ownerOverload: "Rebalance: manager to reassign or co-own this deal"
  };
  function actionQueue(data, ctxData) {
    var prob = {};
    data.stages.forEach(function (s) { prob[s.id] = s.probability; });
    var scored = scoreAll(data, ctxData);
    return data.deals.filter(isOpen).map(function (d) {
      var r = scored.byId[d.id];
      return {
        deal: d, risk: r.score, band: r.band, evidence: r.evidence,
        expectedAtRisk: d.value * prob[d.stage] * r.score / 100,
        expectedValue: d.value * prob[d.stage],
        action: ACTION_BY_FACTOR[r.topFactor.key],
        topFactor: r.topFactor
      };
    }).sort(function (a, b) { return b.expectedAtRisk - a.expectedAtRisk; });
  }

  /* ---------- Duplicate detection: fuzzy name match ---------- */
  var STOP_TOKENS = { inc: 1, llc: 1, ltd: 1, co: 1, company: 1, corp: 1, the: 1, group: 1 };
  function normalizeName(name) {
    return String(name || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ")
      .split(/\s+/).filter(function (t) { return t && !STOP_TOKENS[t]; }).join(" ");
  }
  function levenshtein(a, b) {
    var m = a.length, n = b.length, dp = [], i, j;
    for (i = 0; i <= m; i++) { dp.push([i]); }
    for (j = 1; j <= n; j++) dp[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    return dp[m][n];
  }
  /* Similarity 0-1: max of token Jaccard and normalised edit similarity.
     Edit similarity catches typos ("Logistic" vs "Logistics"); Jaccard
     catches word-order / suffix differences ("BluePeak Software Inc"). */
  function nameSimilarity(a, b) {
    var na = normalizeName(a), nb = normalizeName(b);
    if (!na || !nb) return 0;
    if (na === nb) return 1;
    var ta = na.split(" "), tb = nb.split(" ");
    var inter = ta.filter(function (t) { return tb.indexOf(t) !== -1; }).length;
    var jaccard = inter / (ta.length + tb.length - inter);
    var edit = 1 - levenshtein(na, nb) / Math.max(na.length, nb.length);
    return Math.max(jaccard, edit);
  }
  function findDuplicates(records, nameOf, threshold) {
    var pairs = [];
    for (var i = 0; i < records.length; i++) for (var j = i + 1; j < records.length; j++) {
      var sim = nameSimilarity(nameOf(records[i]), nameOf(records[j]));
      if (sim >= (threshold == null ? 0.72 : threshold)) {
        pairs.push({ a: records[i], b: records[j], similarity: Math.round(sim * 100) / 100 });
      }
    }
    return pairs.sort(function (x, y) { return y.similarity - x.similarity; });
  }
  /* Merge preview: which record survives (more linked records wins), which
     fields survive, and what gets re-pointed. Nothing changes until commit. */
  function mergePreview(data, keep, drop) {
    function links(c) {
      return {
        contacts: data.contacts.filter(function (p) { return p.companyId === c.id; }).length,
        deals: data.deals.filter(function (d) { return d.companyId === c.id; }).length
      };
    }
    var lk = links(keep), ld = links(drop);
    return {
      keep: keep, drop: drop,
      keepLinks: lk, dropLinks: ld,
      survivorReason: (lk.contacts + lk.deals) >= (ld.contacts + ld.deals)
        ? keep.name + " has more linked records (" + (lk.contacts + lk.deals) + " vs " + (ld.contacts + ld.deals) + ")"
        : drop.name + " has more linked records — consider keeping it instead",
      fields: ["name", "industry", "city", "employees", "status"].map(function (f) {
        return { field: f, keepValue: keep[f], dropValue: drop[f], survives: keep[f] };
      }),
      repoint: ld.contacts + " contact(s) and " + ld.deals + " deal(s) move to " + keep.name +
        "; " + drop.name + " is then deleted. No deal value changes."
    };
  }

  /* ---------- Import dry-run: parse + validate before any commit ---------- */
  function parseCsv(text) {
    var lines = String(text || "").trim().split(/\r?\n/).filter(function (l) { return l.trim(); });
    if (!lines.length) return { headers: [], rows: [] };
    function split(line) {
      var out = [], cur = "", inQ = false;
      for (var i = 0; i < line.length; i++) {
        var ch = line[i];
        if (ch === '"') { if (inQ && line[i + 1] === '"') { cur += '"'; i++; } else inQ = !inQ; }
        else if (ch === "," && !inQ) { out.push(cur.trim()); cur = ""; }
        else cur += ch;
      }
      out.push(cur.trim());
      return out;
    }
    var headers = split(lines[0]).map(function (h) { return h.toLowerCase(); });
    var rows = lines.slice(1).map(function (line, i) {
      var cells = split(line), row = { _line: i + 2 };
      headers.forEach(function (h, j) { row[h] = cells[j] == null ? "" : cells[j]; });
      return row;
    });
    return { headers: headers, rows: rows };
  }
  /* Each row gets a decision BEFORE commit: create / skip-duplicate /
     review (fuzzy match) / error (plain-words reason). */
  function validateImport(rows, data) {
    return rows.map(function (row) {
      var errors = [];
      if (!row.company) errors.push("company name is missing");
      if (row.employees && !/^\d+$/.test(row.employees)) errors.push("employees \"" + row.employees + "\" is not a whole number");
      if (row.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email)) errors.push("email \"" + row.email + "\" does not look like an email address");
      if (errors.length) return { row: row, decision: "error", reason: errors.join("; ") };
      var best = null;
      data.companies.forEach(function (c) {
        var sim = nameSimilarity(row.company, c.name);
        if (!best || sim > best.similarity) best = { company: c, similarity: sim };
      });
      if (best && best.similarity >= 0.95) {
        return { row: row, decision: "skip-duplicate",
          reason: "matches existing " + best.company.name + " (" + Math.round(best.similarity * 100) + "% similar)" };
      }
      if (best && best.similarity >= 0.72) {
        return { row: row, decision: "review",
          reason: "close to existing " + best.company.name + " (" + Math.round(best.similarity * 100) + "%) — a human decides" };
      }
      return { row: row, decision: "create", reason: "no close match in existing companies" };
    });
  }
  var SAMPLE_IMPORT_CSV = [
    "company,industry,city,employees,email",
    "Northwind Logistics,Logistics,Austin,420,ops@northwind.example",
    "Northwind Logistcs,Logistics,Austin,415,ops@northwind-logistcs.example",
    "Kitework Labs,SaaS,Remote,64,hello@kitework.example",
    ",Retail,Denver,120,",
    "Dune Retail Group,Retail,Phoenix,many,not-an-email",
    "Sakura Mobility,Transport,San Jose,210,team@sakura.example"
  ].join("\n");

  /* ---------- RevOps hygiene: can this CRM data be trusted? ---------- */
  /* Published weights, sum = 100. Completeness asks "are the required
     fields filled?"; the other three ask "is anyone actually maintaining
     the records?" — a CRM can be 99% complete and still untrustworthy if
     next steps rot and duplicates split history. Every component carries
     its evidence, so the score can be argued with, not just quoted. */
  var HYGIENE_WEIGHTS = {
    completeness: 40,   // required fields filled / required fields total
    duplicateFree: 20,  // 1 - duplicate pairs / (companies + contacts)
    nextStep: 25,       // open deals with a current (not overdue) next step
    freshness: 15       // open deals neither stale nor past stage-age SLA
  };
  var STALE_ACTIVITY_DAYS = 8; // no logged activity for 8+ days = stale
  /* Required fields per record type. A field counts as filled only when it
     holds a usable value (amount above $0, valid-looking email, ...). */
  var REQUIRED_FIELDS = {
    companies: [
      { key: "name", label: "Name", filled: function (c) { return !!c.name; } },
      { key: "industry", label: "Industry", filled: function (c) { return !!c.industry; } },
      { key: "city", label: "City", filled: function (c) { return !!c.city; } },
      { key: "employees", label: "Employees", filled: function (c) { return c.employees > 0; } },
      { key: "status", label: "Status", filled: function (c) { return !!c.status; } }
    ],
    contacts: [
      { key: "name", label: "Name", filled: function (p) { return !!p.name; } },
      { key: "role", label: "Role", filled: function (p) { return !!p.role; } },
      { key: "companyId", label: "Company link", filled: function (p) { return !!p.companyId; } },
      { key: "email", label: "Email", filled: function (p) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email || ""); } },
      { key: "lifecycle", label: "Lifecycle", filled: function (p) { return !!p.lifecycle; } }
    ],
    deals: [ /* open deals only — closed deals no longer need hygiene */
      { key: "title", label: "Title", filled: function (d) { return !!d.title; } },
      { key: "companyId", label: "Company link", filled: function (d) { return !!d.companyId; } },
      { key: "contactId", label: "Contact link", filled: function (d) { return !!d.contactId; } },
      { key: "owner", label: "Owner", filled: function (d) { return !!d.owner; } },
      { key: "value", label: "Amount", filled: function (d) { return d.value > 0; } },
      { key: "closeOffset", label: "Close date", filled: function (d) { return d.closeOffset != null; } },
      { key: "nextStep", label: "Next step", filled: function (d) { return !!d.nextStep; } }
    ]
  };
  function isStaleDeal(d) {
    return (d.lastActivityDays || 0) >= STALE_ACTIVITY_DAYS ||
      (d.stageAgeDays != null && STAGE_SLA_DAYS[d.stage] != null &&
        d.stageAgeDays > STAGE_SLA_DAYS[d.stage]);
  }
  function hygiene(data) {
    var open = data.deals.filter(isOpen);
    var prob = {};
    data.stages.forEach(function (s) { prob[s.id] = s.probability; });

    /* 1. Field completeness, per field and overall. */
    var fieldRows = [], filledTotal = 0, requiredTotal = 0;
    [["companies", data.companies], ["contacts", data.contacts], ["deals", open]]
      .forEach(function (pair) {
        REQUIRED_FIELDS[pair[0]].forEach(function (f) {
          var filled = pair[1].filter(f.filled).length;
          fieldRows.push({ entity: pair[0], key: f.key, label: f.label,
            filled: filled, total: pair[1].length,
            pct: pair[1].length ? filled / pair[1].length : 1 });
          filledTotal += filled; requiredTotal += pair[1].length;
        });
      });
    var completenessPct = requiredTotal ? filledTotal / requiredTotal : 1;
    var gaps = fieldRows.filter(function (r) { return r.filled < r.total; });

    /* 2. Duplicates (same fuzzy matcher as Data Integrity). */
    var dupCompanies = findDuplicates(data.companies, function (c) { return c.name; });
    var dupContacts = findDuplicates(data.contacts, function (p) { return p.name; });
    var dupPairs = dupCompanies.length + dupContacts.length;
    var recordCount = data.companies.length + data.contacts.length;

    /* 3 + 4. Next-step discipline and freshness on open deals. */
    var noNext = open.filter(function (d) { return !d.nextStep; });
    var overdue = open.filter(function (d) { return d.nextStep && d.nextStepDueOffset < 0; });
    var currentNext = open.length - noNext.length - overdue.length;
    var stale = open.filter(isStaleDeal);

    function component(key, label, ratio, evidence) {
      var max = HYGIENE_WEIGHTS[key];
      var points = Math.round(clamp(ratio, 0, 1) * max * 10) / 10;
      return { key: key, label: label, max: max, points: points,
        lost: Math.round((max - points) * 10) / 10, evidence: evidence };
    }
    var components = [
      component("completeness", "Field completeness", completenessPct,
        filledTotal + " of " + requiredTotal + " required fields filled (" +
          Math.round(completenessPct * 1000) / 10 + "%)" +
          (gaps.length ? "; gaps: " + gaps.map(function (g) {
            return g.entity + " " + g.label.toLowerCase() + " " + g.filled + "/" + g.total;
          }).join(", ") : "; no gaps")),
      component("duplicateFree", "Duplicate-free records",
        recordCount ? 1 - dupPairs / recordCount : 1,
        dupPairs + " duplicate pair(s) across " + recordCount +
          " company/contact records (" + dupCompanies.length + " company, " +
          dupContacts.length + " contact) — history split across two records"),
      component("nextStep", "Next-step discipline",
        open.length ? currentNext / open.length : 1,
        currentNext + " of " + open.length + " open deals have a current next step; " +
          noNext.length + " missing, " + overdue.length + " overdue"),
      component("freshness", "Freshness (activity + stage age)",
        open.length ? 1 - stale.length / open.length : 1,
        stale.length + " of " + open.length + " open deals are stale (no activity " +
          STALE_ACTIVITY_DAYS + "+ days, or past stage-age SLA)")
    ];
    var score = Math.round(components.reduce(function (s, c) { return s + c.points; }, 0));
    score = clamp(score, 0, 100);

    /* Next-action queue: one fix per problem record, ranked by expected
       pipeline value affected (deal value x stage probability; for a
       duplicate company, the open pipeline whose history is split). */
    var queue = [];
    dupCompanies.forEach(function (pair) {
      var affected = open.filter(function (d) {
        return d.companyId === pair.a.id || d.companyId === pair.b.id;
      }).reduce(function (s, d) { return s + d.value * prob[d.stage]; }, 0);
      queue.push({ type: "merge-duplicate", record: pair.a.name + " ≈ " + pair.b.name,
        owner: "RevOps", valueAtStake: affected,
        reason: Math.round(pair.similarity * 100) + "% similar names; pipeline history is split across two records",
        action: "Merge with preview on Data Integrity, then delete the duplicate" });
    });
    dupContacts.forEach(function (pair) {
      queue.push({ type: "merge-duplicate", record: pair.a.name + " ≈ " + pair.b.name,
        owner: "RevOps", valueAtStake: 0,
        reason: Math.round(pair.similarity * 100) + "% similar names (" + pair.a.email + " vs " + pair.b.email + ")",
        action: "Confirm it is one person, keep one contact, delete the duplicate" });
    });
    noNext.concat(overdue).forEach(function (d) {
      queue.push({ type: d.nextStep ? "overdue-next-step" : "missing-next-step",
        record: d.title, owner: d.owner, valueAtStake: d.value * prob[d.stage],
        reason: d.nextStep
          ? "next step \"" + d.nextStep + "\" is " + Math.abs(d.nextStepDueOffset) + "d overdue"
          : "no next step recorded — nobody can tell if this deal is being worked",
        action: "Set a dated next step with the contact today" });
    });
    stale.filter(function (d) { return d.nextStep && d.nextStepDueOffset >= 0; })
      .forEach(function (d) {
        queue.push({ type: "stale-deal", record: d.title, owner: d.owner,
          valueAtStake: d.value * prob[d.stage],
          reason: (d.lastActivityDays || 0) + "d since last activity; " +
            d.stageAgeDays + "d in stage vs " + STAGE_SLA_DAYS[d.stage] + "d SLA",
          action: "Log real activity or downgrade the stage honestly" });
      });
    queue.sort(function (a, b) { return b.valueAtStake - a.valueAtStake; });

    /* Per-owner breakdown so hygiene has a name on it, not just a score. */
    var owners = (data.owners || []).map(function (o) {
      var mine = open.filter(function (d) { return d.owner === o; });
      return { owner: o, open: mine.length,
        missingOrOverdue: mine.filter(function (d) {
          return !d.nextStep || d.nextStepDueOffset < 0; }).length,
        stale: mine.filter(isStaleDeal).length,
        pipeline: mine.reduce(function (s, d) { return s + d.value; }, 0) };
    }).filter(function (r) { return r.open > 0; });

    return {
      score: score,
      band: score >= 85 ? "Healthy" : score >= 70 ? "Watch" : "At risk",
      components: components, fieldRows: fieldRows,
      completenessPct: completenessPct, filledTotal: filledTotal, requiredTotal: requiredTotal,
      dupCompanies: dupCompanies, dupContacts: dupContacts, dupPairs: dupPairs,
      openDeals: open.length, noNext: noNext, overdue: overdue, stale: stale,
      currentNext: currentNext, queue: queue, owners: owners
    };
  }

  /* ---------- Permissions: view-as role, enforced in the demo ---------- */
  var ROLES = {
    admin:   { label: "Admin",         scope: "all",  can: { viewAll: 1, create: 1, editDeals: 1, merge: 1, import: 1, export: 1, manageUsers: 1 } },
    manager: { label: "Sales Manager", scope: "all",  can: { viewAll: 1, create: 1, editDeals: 1, merge: 1, import: 1, export: 1, manageUsers: 0 } },
    rep:     { label: "Sales Rep",     scope: "own",  can: { viewAll: 0, create: 1, editDeals: 1, merge: 0, import: 0, export: 0, manageUsers: 0 } },
    marketing:{ label: "Marketing",    scope: "all",  can: { viewAll: 1, create: 0, editDeals: 0, merge: 0, import: 0, export: 1, manageUsers: 0 } }
  };
  function can(role, action) { return !!(ROLES[role] && ROLES[role].can[action]); }
  function visibleDeals(data, role, asOwner) {
    if (ROLES[role] && ROLES[role].scope === "own") {
      return data.deals.filter(function (d) { return d.owner === asOwner; });
    }
    return data.deals.slice();
  }

  var api = {
    RISK_WEIGHTS: RISK_WEIGHTS, STAGE_SLA_DAYS: STAGE_SLA_DAYS, OWNER_CAPACITY: OWNER_CAPACITY,
    FACTOR_LABELS: FACTOR_LABELS, ACTION_BY_FACTOR: ACTION_BY_FACTOR,
    isOpen: isOpen, median: median, riskContext: riskContext, dealRisk: dealRisk, scoreAll: scoreAll,
    STAGE_GATES: STAGE_GATES, validateStageGate: validateStageGate, gateViolations: gateViolations,
    derivedWinRates: derivedWinRates, forecast: forecast, actionQueue: actionQueue,
    normalizeName: normalizeName, levenshtein: levenshtein, nameSimilarity: nameSimilarity,
    findDuplicates: findDuplicates, mergePreview: mergePreview,
    parseCsv: parseCsv, validateImport: validateImport, SAMPLE_IMPORT_CSV: SAMPLE_IMPORT_CSV,
    HYGIENE_WEIGHTS: HYGIENE_WEIGHTS, REQUIRED_FIELDS: REQUIRED_FIELDS,
    STALE_ACTIVITY_DAYS: STALE_ACTIVITY_DAYS, isStaleDeal: isStaleDeal, hygiene: hygiene,
    ROLES: ROLES, can: can, visibleDeals: visibleDeals
  };
  root.CRM_DECISION = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
