/* CRM — clean-room portfolio demo. Vanilla JS, no dependencies.
   All data is fictional (see js/data.js). State is in-memory only. */
(function () {
  "use strict";
  var data = JSON.parse(JSON.stringify(window.CRM_DATA));
  /* Persistence (demo): mutations survive reload via localStorage. */
  var LS_KEY = "pipeline-crm-demo-v3";
  try {
    var saved = JSON.parse(localStorage.getItem(LS_KEY) || "null");
    if (saved && saved.deals && saved.companies) data = saved;
  } catch (e) {}
  function persist() { try { localStorage.setItem(LS_KEY, JSON.stringify(data)); } catch (e) {} }
  data.notes = data.notes || {}; data.files = data.files || {}; data.emails = data.emails || {};
  var seed = window.CRM_DATA;
  data.stageHistory = data.stageHistory || seed.stageHistory;
  data.forecastSnapshots = data.forecastSnapshots || seed.forecastSnapshots;
  data.auditLog = data.auditLog || seed.auditLog;
  data.deals.forEach(function (d) {
    if (d.stageAgeDays == null) {
      var sd = seed.deals.filter(function (x) { return x.id === d.id; })[0];
      d.stageAgeDays = sd ? sd.stageAgeDays : d.ageDays;
      d.nextStep = sd ? sd.nextStep : null;
      d.nextStepDueOffset = sd ? sd.nextStepDueOffset : null;
      d.closePushes = sd ? sd.closePushes : 0;
      d.stakeholders = sd ? sd.stakeholders : 1;
      d.lastActivityDays = sd ? sd.lastActivityDays : 0;
    }
  });
  data.savedViews = data.savedViews || []; data.savedReports = data.savedReports || [];
  data.notifications = data.notifications || [
    { id:"n1", text:"2 tasks due today", when:"9:00 AM", read:false, view:"tasks" },
    { id:"n2", text:"Fleet tracking rollout moved to Negotiation", when:"2h ago", read:false, view:"deals" },
    { id:"n3", text:"New lead scored 92 — Maya Singh, Kitework Labs", when:"3h ago", read:false, view:"leads" }
  ];
  var compute = window.CRM_METRICS.computeMetrics;

  var state = {
    view: "today", role: "admin", asOwner: "Ava Chen",
    importText: "", importResult: null,
    dealSearch: "", dealOwner: "all",
    companySearch: "", companyIndustry: "all", companyStatus: "all",
    contactSearch: "", contactLifecycle: "all", settingsTab: "teams",
    pipeline: "all", dealMode: "kanban",
    leadSearch: "", leadStatus: "all", subSearch: "", subStatus: "all",
    appSearch: "", appStage: "all",
    reportMetric: "weighted", reportGroup: "stage",
    drawer: null, drawerTab: "overview"
  };

  var TITLES = {
    today: ["Today", "What needs action now, ranked by money at risk"],
    forecast: ["Forecast", "Commit, weighted, risk-adjusted and best case — and why they differ"],
    integrity: ["Data Integrity", "Duplicates, stage gates, import dry-run, permissions and audit"],
    hygiene: ["RevOps Hygiene", "Completeness, duplicates, stale deals and the fix queue — can this data be trusted?"],
    method: ["Method & Rules", "Formulas, assumptions, caveats — defend every number"],
    dashboard: ["Dashboard", "Pipeline health at a glance"],
    deals: ["Deals", "Drag cards between stages — forecast updates live"],
    companies: ["Companies", "Accounts, industries and relationship status"],
    contacts: ["Contacts", "People, roles and lifecycle stages"],
    tasks: ["Tasks", "Today, overdue and upcoming work"],
    quotes: ["Quotes", "Proposal, negotiation and won deals"],
    reports: ["Reports", "Funnel, leaderboard and custom report builder"],
    leads: ["Lead Inbox", "Inbound leads — score, qualify and convert"],
    newsletter: ["Newsletter", "Subscribers, lists and consent status"],
    careers: ["Careers", "Applications inbox and hiring pipeline"],
    settings: ["Settings", "Teams, roles, products, automations and integrations"],
    privacy: ["Privacy & Security", "Consent, data requests, retention and account security"]
  };

  function $(sel, el) { return (el || document).querySelector(sel); }
  function $all(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function money(n) {
    if (Math.abs(n) >= 1000) return "$" + Math.round(n).toLocaleString("en-US");
    return "$" + Math.round(n);
  }
  function moneyShort(n) {
    if (Math.abs(n) >= 1000000) return "$" + (n / 1000000).toFixed(2) + "M";
    if (Math.abs(n) >= 1000) { var k = Math.round((n / 1000) * 10) / 10; return "$" + String(k).replace(/\.0$/, "") + "k"; }
    return money(n);
  }
  function pct(n) { return Math.round(n * 100) + "%"; }
  function company(id) { return data.companies.filter(function (c) { return c.id === id; })[0] || {}; }
  function contact(id) { return data.contacts.filter(function (c) { return c.id === id; })[0] || {}; }
  function stage(id) { return data.stages.filter(function (s) { return s.id === id; })[0] || {}; }
  function initials(name) { return name.split(" ").map(function (w) { return w[0]; }).join("").slice(0, 2).toUpperCase(); }
  var OWNER_COLORS = { "Ava Chen": "#6366f1", "Marco Ruiz": "#f59e0b", "Priya Nair": "#ec4899", "Jordan Lee": "#14b8a6", "Surya Ganti": "#0d2a5c" };
  function ownerPill(owner) {
    return '<span class="owner-pill"><span class="mini-avatar" style="background:' +
      (OWNER_COLORS[owner] || "#64748b") + '">' + initials(owner) + "</span>" + esc(owner) + "</span>";
  }
  function dueLabel(offset, done) {
    if (done) return '<span class="due">Done</span>';
    if (offset < 0) return '<span class="due overdue">' + Math.abs(offset) + "d overdue</span>";
    if (offset === 0) return '<span class="due today">Due today</span>';
    if (offset === 1) return '<span class="due">Tomorrow</span>';
    return '<span class="due">In ' + offset + " days</span>";
  }
  function toast(msg) {
    var t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(t._h); t._h = setTimeout(function () { t.hidden = true; }, 2600);
  }

  /* ---------- Dashboard ---------- */
  function renderDashboard() {
    var m = compute(data);
    var maxStageValue = Math.max.apply(null, m.byStage.map(function (s) { return s.value; }).concat([1]));
    var icons = { stage: "▥", call: "☎", task: "✓", email: "✉", won: "★", contact: "◎", import: "⇪", meeting: "◷" };
    $("#view-dashboard").innerHTML =
      '<div class="kpi-grid">' +
        kpi("Open pipeline", money(m.openPipeline), m.openDeals + " open deals · avg " + moneyShort(m.openDeals ? m.openPipeline / m.openDeals : 0), "#6366f1") +
        kpi("Weighted forecast", money(m.weightedForecast), (m.openPipeline ? (m.weightedForecast / m.openPipeline * 100).toFixed(1) : "0.0") + "% of open pipeline", "#8b5cf6") +
        kpi("Win rate", pct(m.winRate), "<b>" + m.wonDeals + " won</b> · " + m.lostDeals + " lost · " + (m.wonDeals + m.lostDeals) + " closed", "#34d399") +
        kpi("Avg deal age", Math.round(m.avgDealAge) + " days", "across " + m.openDeals + " open deals", "#38bdf8") +
      "</div>" +
      '<div class="grid-2 dashboard-grid">' +
        '<div class="panel"><h2>Deals by stage</h2><p class="panel-sub">Value of all ' + m.totalDeals + ' deals by current stage — drag deals on the board and this updates.</p>' +
          m.byStage.map(function (s) {
            return '<div class="chart-row"><div class="chart-label"><span class="dot" style="background:' + s.color + '"></span>' +
              esc(s.label) + '</div><div class="bar-track"><div class="bar-fill" style="width:' +
              Math.max(2, (s.value / maxStageValue) * 100) + "%;background:" + s.color + '"></div></div>' +
              '<div class="chart-val">' + moneyShort(s.value) + " <span>(" + s.count + ")</span></div></div>";
          }).join("") +
        "</div>" +
        '<div class="panel"><h2>Recent activity</h2><p class="panel-sub">Latest moves across the pipeline.</p><div class="activity">' +
          data.activities.map(function (a) {
            return '<div class="activity-item"><div class="activity-icon">' + (icons[a.kind] || "•") +
              '</div><div><div class="activity-text">' + esc(a.text) +
              '</div><div class="activity-when">' + esc(a.when) + "</div></div></div>";
          }).join("") +
        "</div></div>" +
      "</div>" +
      '<div class="grid-3">' +
        '<div class="panel"><h2>Pipeline by pipeline</h2><p class="panel-sub">Open value across every pipeline.</p>' +
          data.pipelines.map(function (pl) {
            var ds = data.deals.filter(function (d) { return d.pipeline === pl.id && window.CRM_METRICS.isOpen(d); });
            var v = ds.reduce(function (s, d) { return s + d.value; }, 0);
            return '<div class="mini-row"><span>' + esc(pl.label) + '</span><b>' + moneyShort(v) + '</b><span class="cell-sub">' + ds.length + ' deals</span></div>';
          }).join("") + "</div>" +
        '<div class="panel"><h2>Due now</h2><p class="panel-sub">Overdue and due-today tasks.</p>' +
          data.tasks.filter(function (x) { return !x.done && x.dueOffset <= 0; }).slice(0, 5).map(function (x) {
            return '<div class="mini-row"><span>' + esc(x.title) + '</span>' + dueLabel(x.dueOffset, false) + "</div>";
          }).join("") + "</div>" +
        '<div class="panel"><h2>Top leads</h2><p class="panel-sub">Highest-scored inbound leads.</p>' +
          data.leads.slice().sort(function (a, b) { return b.score - a.score; }).slice(0, 5).map(function (l) {
            return '<div class="mini-row"><span>' + esc(l.name) + ' · ' + esc(l.company) + '</span><b>' + l.score + "</b></div>";
          }).join("") + "</div>" +
      "</div>";
  }
  function kpi(label, value, sub, accent) {
    return '<div class="kpi" style="--accent:' + accent + '"><div class="kpi-label">' + label +
      '</div><div class="kpi-value">' + value + '</div><div class="kpi-sub">' + sub + "</div></div>";
  }

  /* ---------- Deals Kanban ---------- */
  function pipelineLabel(id) { var p = data.pipelines.filter(function (x) { return x.id === id; })[0]; return p ? p.label : id; }
  function filteredDeals() {
    var q = state.dealSearch.trim().toLowerCase();
    return data.deals.filter(function (d) {
      if (state.role === "rep" && d.owner !== state.asOwner) return false;
      if (state.pipeline !== "all" && d.pipeline !== state.pipeline) return false;
      if (state.dealOwner !== "all" && d.owner !== state.dealOwner) return false;
      if (!q) return true;
      return (d.title + " " + company(d.companyId).name + " " + contact(d.contactId).name)
        .toLowerCase().indexOf(q) !== -1;
    });
  }
  function renderDeals() {
    var visible = filteredDeals();
    var visOpen = visible.filter(function (d) { return window.CRM_METRICS.isOpen(d); });
    var visPipeline = visOpen.reduce(function (s, d) { return s + d.value; }, 0);
    var visWeighted = visOpen.reduce(function (s, d) { return s + d.value * stage(d.stage).probability; }, 0);
    var visWon = visible.filter(function (d) { return d.stage === "won"; }).length;
    var visLost = visible.filter(function (d) { return d.stage === "lost"; }).length;
    var board = state.dealMode === "list"
      ? '<div class="table-wrap"><table><thead><tr><th>Deal</th><th>Company</th><th>Pipeline</th><th>Stage</th><th>Owner</th><th>Value</th><th>Weighted</th><th>Close</th></tr></thead><tbody>' +
        (visible.length ? visible.map(function (d) { var s = stage(d.stage);
          return '<tr class="clickable" data-open-deal="' + d.id + '"><td><div class="cell-main">' + esc(d.title) + '</div></td><td>' + esc(company(d.companyId).name) +
          '</td><td>' + esc(pipelineLabel(d.pipeline)) + '</td><td>' + badge(s.label, "blue") + '</td><td>' + ownerPill(d.owner) +
          '</td><td><b>' + money(d.value) + '</b></td><td>' + moneyShort(d.value * s.probability) + '</td><td>' +
          (d.closeOffset < 0 ? "Closed" : "In " + d.closeOffset + "d") + "</td></tr>"; }).join("")
          : '<tr><td colspan="8" class="no-results">No deals match.</td></tr>') + "</tbody></table></div>"
      : '<div class="kanban">' + data.stages.map(function (s) {
        var cards = visible.filter(function (d) { return d.stage === s.id; });
        var total = cards.reduce(function (sum, d) { return sum + d.value; }, 0);
        return '<div class="column" data-stage="' + s.id + '">' +
          '<div class="column-head"><span class="dot" style="background:' + s.color + '"></span><h3>' + esc(s.label) +
          '</h3><span class="column-count">' + cards.length + "</span></div>" +
          '<div class="column-meta">' + moneyShort(total) + " · " + pct(s.probability) + " probability</div>" +
          (cards.length ? cards.map(dealCard).join("") : '<div class="empty-col">Drop deals here</div>') +
        "</div>";
      }).join("") + "</div>";
    $("#view-deals").innerHTML =
      '<div class="toolbar">' +
        '<select class="select" id="pipelineSelect"><option value="all">All pipelines</option>' +
          data.pipelines.map(function (pl) { return '<option value="' + pl.id + '"' + (state.pipeline === pl.id ? " selected" : "") + ">" + esc(pl.label) + " pipeline</option>"; }).join("") + "</select>" +
        '<div class="segmented" role="group" aria-label="Deals view mode">' +
          '<button data-mode="kanban" class="' + (state.dealMode === "kanban" ? "active" : "") + '">Kanban</button>' +
          '<button data-mode="list" class="' + (state.dealMode === "list" ? "active" : "") + '">List</button></div>' +
        '<input class="input" id="dealSearch" type="search" placeholder="Search deals, companies, contacts…" value="' + esc(state.dealSearch) + '">' +
        '<select class="select" id="dealOwner"><option value="all">All owners</option>' +
          data.owners.map(function (o) {
            return '<option value="' + esc(o) + '"' + (state.dealOwner === o ? " selected" : "") + ">" + esc(o) + "</option>";
          }).join("") + "</select>" +
        '<div class="spacer"></div><div class="summary-strip">' +
          '<span class="chip">Showing <b>' + visible.length + " of " + data.deals.length + ' deals</b></span>' +
          '<span class="chip">Open pipeline <b>' + moneyShort(visPipeline) + "</b></span>" +
          '<span class="chip">Weighted <b>' + moneyShort(visWeighted) + "</b></span>" +
          '<span class="chip">Win rate <b>' + ((visWon + visLost) ? pct(visWon / (visWon + visLost)) : "—") + "</b></span>" +
        "</div></div>" +
      '<div class="toolbar saved-views"><span class="cell-sub">Saved views:</span>' +
        '<button class="chip-btn" data-saved-view="all">All deals</button>' +
        data.savedViews.map(function (v, i) { return '<button class="chip-btn" data-saved-view="' + i + '">' + esc(v.name) + "</button>"; }).join("") +
        '<button class="chip-btn" id="saveViewBtn">+ Save current view</button></div>' + board;

    $("#dealSearch").addEventListener("input", function (e) {
      state.dealSearch = e.target.value; renderDealsKeepFocus("#dealSearch");
    });
    $("#dealOwner").addEventListener("change", function (e) { state.dealOwner = e.target.value; renderDeals(); });
    $("#pipelineSelect").addEventListener("change", function (e) { state.pipeline = e.target.value; renderDeals(); });
    $all("[data-mode]").forEach(function (b) { b.addEventListener("click", function () { state.dealMode = b.getAttribute("data-mode"); renderDeals(); }); });
    $all("[data-saved-view]").forEach(function (b) { b.addEventListener("click", function () {
      var v = b.getAttribute("data-saved-view");
      if (v === "all") { state.pipeline = "all"; state.dealOwner = "all"; state.dealSearch = ""; }
      else { var sv = data.savedViews[+v]; state.pipeline = sv.pipeline; state.dealOwner = sv.owner; state.dealMode = sv.mode; }
      renderDeals(); toast("View applied");
    }); });
    $("#saveViewBtn").addEventListener("click", function () {
      data.savedViews.push({ name: (state.pipeline === "all" ? "All pipelines" : pipelineLabel(state.pipeline)) +
        (state.dealOwner !== "all" ? " · " + state.dealOwner : "") + " · " + state.dealMode,
        pipeline: state.pipeline, owner: state.dealOwner, mode: state.dealMode });
      persist(); renderDeals(); toast("View saved");
    });
    $all("[data-open-deal]").forEach(function (r) { r.addEventListener("click", function () { openDrawer("deal", r.getAttribute("data-open-deal")); }); });
    wireDragAndDrop();
  }
  function renderDealsKeepFocus(sel) {
    var val = $(sel).value, pos = $(sel).selectionStart;
    renderDeals();
    var el = $(sel); el.focus(); el.setSelectionRange(pos, pos); el.value = val;
  }
  function dealCard(d) {
    var s = stage(d.stage);
    var close = d.closeOffset < 0 ? "Closed " + Math.abs(d.closeOffset) + "d ago"
      : d.closeOffset === 0 ? "Closes today" : "Closes in " + d.closeOffset + "d";
    return '<article class="deal-card" draggable="true" data-deal="' + d.id + '" tabindex="0" aria-label="' + esc(d.title) + '">' +
      '<div class="deal-title">' + esc(d.title) + "</div>" +
      '<div class="deal-company">' + esc(company(d.companyId).name) + " · " + esc(contact(d.contactId).name) + "</div>" +
      '<div class="deal-foot"><span class="deal-value">' + money(d.value) + "</span>" + ownerPill(d.owner) + "</div>" +
      '<div class="deal-meta"><span>' + close + '</span><span class="deal-meta-pipe" aria-hidden="true">·</span><span>' + esc(pipelineLabel(d.pipeline)) + '</span><span class="deal-meta-weighted">Weighted ' + moneyShort(d.value * s.probability) + "</span></div>" +
      (window.CRM_DECISION.isOpen(d) ? '<div class="deal-risk">' + riskBadge(dealRiskOf(d).score, dealRiskOf(d).band) +
        (d.nextStep ? '<span class="cell-sub">' + esc(d.nextStep) + (d.nextStepDueOffset < 0 ? " · " + Math.abs(d.nextStepDueOffset) + "d overdue" : d.nextStepDueOffset === 0 ? " · today" : " · in " + d.nextStepDueOffset + "d") + "</span>"
          : '<span class="cell-sub">No next step</span>') + "</div>" : "") +
    "</article>";
  }
  function wireDragAndDrop() {
    var dragId = null;
    $all(".deal-card").forEach(function (card) {
      card.addEventListener("click", function () { openDrawer("deal", card.getAttribute("data-deal")); });
      card.addEventListener("dragstart", function (e) {
        dragId = card.getAttribute("data-deal");
        card.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        try { e.dataTransfer.setData("text/plain", dragId); } catch (err) {}
      });
      card.addEventListener("dragend", function () { card.classList.remove("dragging"); });
    });
    $all(".column").forEach(function (col) {
      col.addEventListener("dragover", function (e) { e.preventDefault(); col.classList.add("drag-over"); });
      col.addEventListener("dragleave", function () { col.classList.remove("drag-over"); });
      col.addEventListener("drop", function (e) {
        e.preventDefault(); col.classList.remove("drag-over");
        var id = dragId || (e.dataTransfer && e.dataTransfer.getData("text/plain"));
        moveDeal(id, col.getAttribute("data-stage"));
      });
    });
  }
  function moveDeal(id, newStage) {
    var deal = data.deals.filter(function (d) { return d.id === id; })[0];
    if (!deal || deal.stage === newStage) return;
    if (!D.can(state.role, "editDeals")) {
      toast("View-as " + D.ROLES[state.role].label + " cannot move deals. Switch role to Admin, Manager or Rep.");
      renderAll(); return;
    }
    var gate = D.validateStageGate(deal, newStage);
    if (!gate.ok) {
      audit("gate.blocked", deal.title, "Move to " + stage(newStage).label + " blocked: " +
        gate.failures.map(function (fl) { return fl.message; }).join("; "));
      persist(); renderAll();
      toast("Stage gate blocked " + deal.title + " → " + stage(newStage).label + ": " + gate.failures[0].message);
      return;
    }
    var from = stage(deal.stage).label;
    deal.stage = newStage;
    deal.stageAgeDays = 0;
    data.stageHistory.push({ dealId: deal.id, stage: newStage, enteredDaysAgo: 0, outcome: "current" });
    audit("deal.stage_changed", deal.title, from + " -> " + stage(newStage).label);
    data.activities.unshift({
      id: "a" + Date.now(), kind: newStage === "won" ? "won" : "stage", when: "Just now",
      text: deal.owner + " moved " + deal.title + " from " + from + " to " + stage(newStage).label
    });
    persist(); renderAll();
    toast(deal.title + " → " + stage(newStage).label + " · Weighted forecast " + moneyShort(compute(data).weightedForecast));
  }

  /* ---------- Companies / Contacts ---------- */
  function badge(text, cls) { return '<span class="badge ' + cls + '">' + esc(text) + "</span>"; }
  function renderCompanies() {
    var industries = unique(data.companies.map(function (c) { return c.industry; }));
    var q = state.companySearch.trim().toLowerCase();
    var rows = data.companies.filter(function (c) {
      if (state.companyIndustry !== "all" && c.industry !== state.companyIndustry) return false;
      if (state.companyStatus !== "all" && c.status !== state.companyStatus) return false;
      return !q || (c.name + " " + c.city + " " + c.industry).toLowerCase().indexOf(q) !== -1;
    });
    $("#view-companies").innerHTML =
      '<div class="toolbar"><input class="input" id="companySearch" type="search" placeholder="Search companies…" value="' + esc(state.companySearch) + '">' +
      selectHtml("companyIndustry", ["all"].concat(industries), state.companyIndustry, "All industries") +
      selectHtml("companyStatus", ["all", "Customer", "Prospect"], state.companyStatus, "All statuses") +
      '<div class="spacer"></div><span class="chip"><b>' + rows.length + " of " + data.companies.length + "</b> companies</span></div>" +
      '<div class="table-wrap"><table><thead><tr><th>Company</th><th>Industry</th><th>City</th><th>Employees</th><th>Status</th><th>Contacts</th><th>Open deals</th><th>Open pipeline</th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (c) {
        var contacts = data.contacts.filter(function (p) { return p.companyId === c.id; }).length;
        var open = data.deals.filter(function (d) { return d.companyId === c.id && window.CRM_METRICS.isOpen(d); });
        var pipe = open.reduce(function (s, d) { return s + d.value; }, 0);
        return "<tr class=\"clickable\" data-open-company=\"" + c.id + "\"><td><div class=\"cell-main\">" + esc(c.name) + '</div></td><td>' + esc(c.industry) + "</td><td>" +
          esc(c.city) + "</td><td>" + c.employees.toLocaleString("en-US") + "</td><td>" +
          badge(c.status, c.status === "Customer" ? "green" : "blue") + "</td><td>" + contacts + "</td><td>" +
          open.length + "</td><td>" + (pipe ? money(pipe) : "—") + "</td></tr>";
      }).join("") : '<tr><td colspan="8" class="no-results">No companies match your filters.</td></tr>') +
      "</tbody></table></div>";
    bindTableFilters("company", renderCompanies);
    $all("[data-open-company]").forEach(function (r) { r.addEventListener("click", function () { openDrawer("company", r.getAttribute("data-open-company")); }); });
  }
  function renderContacts() {
    var stages = unique(data.contacts.map(function (c) { return c.lifecycle; }));
    var q = state.contactSearch.trim().toLowerCase();
    var rows = data.contacts.filter(function (p) {
      if (state.contactLifecycle !== "all" && p.lifecycle !== state.contactLifecycle) return false;
      return !q || (p.name + " " + p.role + " " + company(p.companyId).name + " " + p.email)
        .toLowerCase().indexOf(q) !== -1;
    });
    var cls = { Customer: "green", SQL: "violet", MQL: "amber", Lead: "grey" };
    $("#view-contacts").innerHTML =
      '<div class="toolbar"><input class="input" id="contactSearch" type="search" placeholder="Search contacts…" value="' + esc(state.contactSearch) + '">' +
      selectHtml("contactLifecycle", ["all"].concat(stages), state.contactLifecycle, "All lifecycle stages") +
      '<div class="spacer"></div><span class="chip"><b>' + rows.length + " of " + data.contacts.length + "</b> contacts</span></div>" +
      '<div class="table-wrap"><table><thead><tr><th>Contact</th><th>Role</th><th>Company</th><th>Email</th><th>Lifecycle</th><th>Deals</th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (p) {
        var deals = data.deals.filter(function (d) { return d.contactId === p.id; }).length;
        return '<tr class="clickable" data-open-contact="' + p.id + '"><td><div class="cell-main">' + esc(p.name) + '</div></td><td>' + esc(p.role) + "</td><td>" +
          esc(company(p.companyId).name) + '</td><td><span class="cell-sub">' + esc(p.email) + "</span></td><td>" +
          badge(p.lifecycle, cls[p.lifecycle] || "grey") + "</td><td>" + deals + "</td></tr>";
      }).join("") : '<tr><td colspan="6" class="no-results">No contacts match your filters.</td></tr>') +
      "</tbody></table></div>";
    bindTableFilters("contact", renderContacts);
    $all("[data-open-contact]").forEach(function (r) { r.addEventListener("click", function () { openDrawer("contact", r.getAttribute("data-open-contact")); }); });
  }
  function unique(arr) { return arr.filter(function (v, i) { return arr.indexOf(v) === i; }).sort(); }
  function selectHtml(id, values, current, allLabel) {
    return '<select class="select" id="' + id + '">' + values.map(function (v) {
      return '<option value="' + esc(v) + '"' + (current === v ? " selected" : "") + ">" +
        (v === "all" ? allLabel : esc(v)) + "</option>";
    }).join("") + "</select>";
  }
  function bindTableFilters(prefix, rerender) {
    var search = $("#" + prefix + "Search");
    if (search) search.addEventListener("input", function (e) {
      state[prefix + "Search"] = e.target.value;
      var pos = e.target.selectionStart; rerender();
      var el = $("#" + prefix + "Search"); el.focus(); el.setSelectionRange(pos, pos);
    });
    ["Industry", "Status", "Lifecycle"].forEach(function (suffix) {
      var el = $("#" + prefix + suffix);
      if (el) el.addEventListener("change", function (e) { state[prefix + suffix] = e.target.value; rerender(); });
    });
  }

  /* ---------- Tasks ---------- */
  function renderTasks() {
    var groups = [
      { label: "Overdue",  test: function (t) { return !t.done && t.dueOffset < 0; } },
      { label: "Today",    test: function (t) { return !t.done && t.dueOffset === 0; } },
      { label: "Upcoming", test: function (t) { return !t.done && t.dueOffset > 0; } },
      { label: "Done",     test: function (t) { return t.done; } }
    ];
    var prioCls = { High: "rose", Medium: "amber", Low: "grey" };
    $("#view-tasks").innerHTML = groups.map(function (g) {
      var items = data.tasks.filter(g.test).sort(function (a, b) { return a.dueOffset - b.dueOffset; });
      if (!items.length) return "";
      return '<div class="task-group"><h2>' + g.label + ' <span class="column-count">' + items.length + '</span></h2><div class="task-list">' +
        items.map(function (t) {
          var deal = t.dealId ? data.deals.filter(function (d) { return d.id === t.dealId; })[0] : null;
          return '<div class="task' + (t.done ? " done" : "") + '">' +
            '<button class="task-check" data-task="' + t.id + '" aria-label="Toggle task complete">' + (t.done ? "✓" : "") + "</button>" +
            '<div><div class="task-title">' + esc(t.title) + '</div><div class="task-sub">' +
              (deal ? esc(deal.title) + " · " + esc(company(deal.companyId).name) : "General") + "</div></div>" +
            '<div class="task-right">' + badge(t.priority, prioCls[t.priority]) + ownerPill(t.owner) + dueLabel(t.dueOffset, t.done) + "</div>" +
          "</div>";
        }).join("") + "</div></div>";
    }).join("") || '<div class="panel no-results">All clear — no tasks.</div>';

    $all(".task-check").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var t = data.tasks.filter(function (x) { return x.id === btn.getAttribute("data-task"); })[0];
        t.done = !t.done; persist(); renderAll();
        toast(t.done ? "Task completed ✓" : "Task reopened");
      });
    });
  }

  /* ---------- Reports ---------- */
  function renderReports() {
    var m = compute(data);
    var maxReached = Math.max.apply(null, m.funnel.map(function (f) { return f.reached; }).concat([1]));
    $("#view-reports").innerHTML =
      '<div class="grid-2" style="grid-template-columns:1fr">' +
      '<div class="panel"><h2>Deal funnel conversion</h2><p class="panel-sub">Deals reaching each stage (lost deals excluded — stage at loss is not recorded in this demo). Conversion shows step-to-step and overall rates.</p>' +
        m.funnel.map(function (f, i) {
          return '<div class="funnel-row"><div class="chart-label"><span class="dot" style="background:' + f.color + '"></span>' + esc(f.label) + "</div>" +
            '<div class="funnel-bar-wrap"><div class="funnel-bar" style="width:' + Math.max(7, (f.reached / maxReached) * 100) +
              "%;background:" + f.color + '">' + f.reached + " deals</div></div>" +
            '<div class="funnel-conv">' + (i === 0 ? "Entry stage" :
              "<b>" + pct(f.conversionFromPrev) + "</b> from previous · <b>" + pct(f.conversionFromStart) + "</b> overall") + "</div></div>";
        }).join("") +
      "</div>" +
      '<div class="panel"><h2>Owner leaderboard</h2><p class="panel-sub">Ranked by weighted forecast. Win rate = won ÷ (won + lost).</p>' +
      '<div class="table-wrap" style="box-shadow:none"><table style="min-width:640px"><thead><tr><th>#</th><th>Owner</th><th>Open deals</th><th>Open pipeline</th><th>Weighted</th><th>Won</th><th>Win rate</th><th>Tasks done</th></tr></thead><tbody>' +
        m.leaderboard.map(function (r, i) {
          return '<tr><td><span class="rank">' + (i + 1) + "</span></td><td>" + ownerPill(r.owner) + "</td><td>" + r.openDeals +
            "</td><td>" + money(r.openPipeline) + "</td><td><b>" + money(r.weighted) + "</b></td><td>" + r.wonCount +
            " (" + moneyShort(r.wonValue) + ")</td><td>" + pct(r.winRate) + "</td><td>" + r.tasksDone + "</td></tr>";
        }).join("") +
      "</tbody></table></div></div></div>" + reportBuilderHtml();
    wireReportBuilder();
  }
  function reportRows() {
    var groups = {};
    data.deals.forEach(function (d) {
      var key = state.reportGroup === "stage" ? stage(d.stage).label
        : state.reportGroup === "owner" ? d.owner
        : state.reportGroup === "pipeline" ? pipelineLabel(d.pipeline)
        : company(d.companyId).industry;
      var g = groups[key] = groups[key] || { key: key, count: 0, pipeline: 0, weighted: 0, won: 0 };
      g.count++;
      if (window.CRM_METRICS.isOpen(d)) { g.pipeline += d.value; g.weighted += d.value * stage(d.stage).probability; }
      if (d.stage === "won") g.won += d.value;
    });
    return Object.keys(groups).map(function (k) { return groups[k]; })
      .sort(function (a, b) { return b[state.reportMetric === "count" ? "count" : state.reportMetric] - a[state.reportMetric === "count" ? "count" : state.reportMetric]; });
  }
  function reportBuilderHtml() {
    var rows = reportRows();
    var metric = state.reportMetric;
    var max = Math.max.apply(null, rows.map(function (r) { return r[metric]; }).concat([1]));
    var fmt = function (v) { return metric === "count" ? v + " deals" : money(v); };
    return '<div class="panel" style="margin-top:16px"><h2>Custom report builder</h2>' +
      '<p class="panel-sub">Pick a metric and grouping — chart and table update live. Save reports to reuse them.</p>' +
      '<div class="toolbar"><select class="select" id="reportMetric">' +
        [["pipeline","Open pipeline"],["weighted","Weighted forecast"],["won","Won value"],["count","Deal count"]].map(function (o) {
          return '<option value="' + o[0] + '"' + (metric === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>" +
      '<select class="select" id="reportGroup">' +
        [["stage","by stage"],["owner","by owner"],["pipeline","by pipeline"],["industry","by industry"]].map(function (o) {
          return '<option value="' + o[0] + '"' + (state.reportGroup === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>" +
      '<button class="btn" id="saveReportBtn">Save report</button><div class="spacer"></div>' +
      data.savedReports.map(function (r, i) { return '<button class="chip-btn" data-saved-report="' + i + '">' + esc(r.name) + "</button>"; }).join("") + "</div>" +
      rows.map(function (r) {
        return '<div class="chart-row"><div class="chart-label">' + esc(r.key) + '</div><div class="bar-track"><div class="bar-fill" style="width:' +
          Math.max(2, (r[metric] / max) * 100) + '%;background:var(--cyan)"></div></div><div class="chart-val">' + fmt(r[metric]) + "</div></div>";
      }).join("") + "</div>";
  }
  function wireReportBuilder() {
    var m = $("#reportMetric"), g = $("#reportGroup");
    if (m) m.addEventListener("change", function (e) { state.reportMetric = e.target.value; renderReports(); });
    if (g) g.addEventListener("change", function (e) { state.reportGroup = e.target.value; renderReports(); });
    var s = $("#saveReportBtn");
    if (s) s.addEventListener("click", function () {
      data.savedReports.push({ name: state.reportMetric + " by " + state.reportGroup, metric: state.reportMetric, group: state.reportGroup });
      persist(); renderReports(); toast("Report saved");
    });
    $all("[data-saved-report]").forEach(function (b) { b.addEventListener("click", function () {
      var r = data.savedReports[+b.getAttribute("data-saved-report")];
      state.reportMetric = r.metric; state.reportGroup = r.group; renderReports();
    }); });
  }


  /* ---------- Quotes ---------- */
  function renderQuotes() {
    var rows = data.deals.filter(function(d){return ["proposal","negotiation","won"].indexOf(d.stage)!==-1;});
    var quoteTotal = rows.reduce(function(s,d){return s+d.value;},0);
    $("#view-quotes").innerHTML =
      '<div class="toolbar"><span class="chip"><b>'+rows.length+'</b> quotes</span><span class="chip">Proposal, negotiation &amp; won deals</span><span class="chip">Total <b>'+money(quoteTotal)+'</b></span><div class="spacer"></div><button class="btn" data-toast="Quote builder is a demo action">+ New quote</button></div>'+
      '<div class="table-wrap"><table><thead><tr><th>Quote</th><th>Company</th><th>Deal</th><th>Owner</th><th>Amount</th><th>Status</th></tr></thead><tbody>'+
      rows.map(function(d,i){var st=d.stage==="won"?"Accepted":d.stage==="negotiation"?"Sent":"Draft";
        return '<tr><td><div class="cell-main">Q-10'+(24+i)+'</div><div class="cell-sub">v'+(1+i%3)+'</div></td><td>'+esc(company(d.companyId).name)+'</td><td>'+esc(d.title)+'</td><td>'+ownerPill(d.owner)+'</td><td><b>'+money(d.value)+'</b></td><td>'+badge(st,st==="Accepted"?"green":st==="Sent"?"amber":"grey")+'</td></tr>';}).join("")+
      '</tbody></table></div>';
    wireToasts("#view-quotes");
  }
  function wireToasts(scope){ $all("[data-toast]", $(scope)).forEach(function(b){ b.addEventListener("click",function(){toast(b.getAttribute("data-toast"));}); }); }
  function toggleRow(title, sub, on){
    return '<div class="setting-row"><div class="grow"><div class="setting-title">'+title+'</div><div class="setting-sub">'+sub+'</div></div><button class="toggle'+(on?" on":"")+'" aria-label="Toggle '+title+'"></button></div>';
  }
  function panel(title, sub, body){ return '<div class="panel"><h2>'+title+'</h2><p class="panel-sub">'+sub+'</p>'+body+'</div>'; }
  function simpleTable(head, rows){
    return '<div class="table-wrap" style="box-shadow:none"><table><thead><tr>'+head.map(function(h){return "<th>"+h+"</th>";}).join("")+'</tr></thead><tbody>'+rows.join("")+'</tbody></table></div>';
  }

  /* ---------- Settings (Teams / Users / Roles / Products / Fields /
       Templates / Automations / Import-Export / API / Webhooks / Audit) ---------- */
  var SETTINGS_TABS = [["teams","Teams & Users"],["roles","Roles & Permissions"],["products","Products"],["fields","Custom Fields"],["templates","Email Templates"],["automations","Automations"],["data","Import / Export"],["integrations","API Keys & Webhooks"],["audit","Audit Log"]];
  function renderSettings() {
    var tab = state.settingsTab, body = "";
    if (tab === "teams") {
      var users = [["Surya Ganti","Super Admin","All records"],["Ava Chen","Sales Manager","Team records"],["Marco Ruiz","Sales Rep","Own records"],["Priya Nair","Sales Rep","Own records"],["Jordan Lee","Marketing","Team records"]];
      body = panel("Teams & Users","Invite teammates, assign teams and control record visibility (own / team / all).",
        simpleTable(["User","Role","Visibility","Status"], users.map(function(u){
          return '<tr><td>'+ownerPill(u[0])+'</td><td>'+badge(u[1],"violet")+'</td><td>'+esc(u[2])+'</td><td>'+badge("Active","green")+'</td></tr>';})) +
        '<div class="toolbar" style="margin-top:14px"><button class="btn" data-toast="Invite flow is a demo action">+ Invite user</button><button class="btn secondary" data-toast="Team builder is a demo action">+ New team</button></div>');
    } else if (tab === "roles") {
      var perms = ["View deals","Create / edit deals","Delete deals","View companies","Edit companies","Manage quotes","View reports","Export data","Manage users","Manage settings"];
      var matrix = [[1,1,1,1,1,1,1,1,1,1],[1,1,0,1,1,1,1,1,0,0],[1,1,0,1,0,1,0,0,0,0],[1,0,0,1,0,0,1,0,0,0]];
      body = panel("Roles & Permissions","Custom roles with granular permissions. Visibility scope: own, team, or all records.",
        '<div class="table-wrap" style="box-shadow:none"><table class="perm-table"><thead><tr><th>Permission</th><th>Super Admin</th><th>Sales Manager</th><th>Sales Rep</th><th>Marketing</th></tr></thead><tbody>'+
        perms.map(function(pm,i){ return '<tr><td>'+pm+'</td>'+matrix.map(function(r){return '<td><input type="checkbox" '+(r[i]?"checked":"")+' aria-label="'+pm+'"></td>';}).join("")+'</tr>'; }).join("")+
        '</tbody></table></div><div class="toolbar" style="margin-top:14px"><button class="btn" data-toast="Role saved (demo)">Save roles</button><button class="btn secondary" data-toast="Custom role builder is a demo action">+ Custom role</button></div>');
    } else if (tab === "products") {
      var products = [["Platform License — Annual","Subscription",12000],["Onboarding Package","One-time",3500],["Premium Support","Subscription",4800],["Data Migration","One-time",2200],["Training Workshop","One-time",1500]];
      body = panel("Products Catalog","Products and pricing used to build quote line items.",
        simpleTable(["Product","Type","Price","Status"], products.map(function(pr){return '<tr><td><div class="cell-main">'+pr[0]+'</div></td><td>'+pr[1]+'</td><td>'+money(pr[2])+'</td><td>'+badge("Active","green")+'</td></tr>';})) +
        '<div class="toolbar" style="margin-top:14px"><button class="btn" data-toast="Product form is a demo action">+ Add product</button></div>');
    } else if (tab === "fields") {
      var fields = [["Deal","Renewal date","Date"],["Deal","Competitor","Dropdown"],["Company","Territory","Dropdown"],["Contact","Preferred channel","Dropdown"],["Company","Annual revenue band","Dropdown"]];
      body = panel("Custom Fields","Extra fields per record type, without changing the core schema.",
        simpleTable(["Record type","Field","Type","Required"], fields.map(function(f){return '<tr><td>'+f[0]+'</td><td><div class="cell-main">'+f[1]+'</div></td><td>'+badge(f[2],"blue")+'</td><td>No</td></tr>';})) +
        '<div class="toolbar" style="margin-top:14px"><button class="btn" data-toast="Field builder is a demo action">+ Add field</button></div>');
    } else if (tab === "templates") {
      var tpls = [["Intro outreach","Hi {{first_name}}, noticed {{company}} is…"],["Quote follow-up","Sharing quote {{quote_id}} for {{deal}}…"],["Meeting recap","Thanks for your time today, {{first_name}}…"],["Renewal reminder","Your plan renews on {{renewal_date}}…"]];
      body = panel("Email Templates","Reusable templates with merge fields, previewed against a sample contact.",
        simpleTable(["Template","Preview",""], tpls.map(function(t){return '<tr><td><div class="cell-main">'+t[0]+'</div></td><td><span class="cell-sub">'+esc(t[1])+'</span></td><td><button class="btn secondary" data-toast="Template preview (demo)">Preview</button></td></tr>';})) +
        '<div class="toolbar" style="margin-top:14px"><button class="btn" data-toast="Template editor is a demo action">+ New template</button></div>');
    } else if (tab === "automations") {
      var rules = [["Deal moves to Negotiation","Owner = any","Create task: Send quote follow-up","142 runs"],["New MQL contact created","Lifecycle = MQL","Assign owner by territory","318 runs"],["Task overdue by 2 days","Priority = High","Notify manager","57 runs"],["Deal won","Value above $50k","Post to team channel","23 runs"]];
      body = panel("Automations","Trigger → condition → action rules, with run history for every execution.",
        simpleTable(["Trigger","Condition","Action","History","Enabled"], rules.map(function(r){return '<tr><td><div class="cell-main">'+r[0]+'</div></td><td>'+r[1]+'</td><td>'+r[2]+'</td><td><span class="cell-sub">'+r[3]+'</span></td><td><button class="toggle on" aria-label="Toggle automation"></button></td></tr>';})) +
        '<div class="toolbar" style="margin-top:14px"><button class="btn" data-toast="Rule builder is a demo action">+ New automation</button></div>');
    } else if (tab === "data") {
      body = panel("Import / Export","CSV import with column mapping and duplicate checks; export any module to CSV.",
        toggleRow("Duplicate check on import","Match companies and contacts before creating new records.",true)+
        toggleRow("Require owner on imported deals","Rows without an owner are held for review.",true)+
        '<div class="toolbar" style="margin-top:14px"><label class="btn" for="importFile">⇪ Import CSV</label><input type="file" id="importFile" accept=".csv" hidden><button class="btn secondary" id="exportCsv">⇩ Export companies CSV</button></div><div id="importPreview" class="cell-sub"></div>');
    } else if (tab === "integrations") {
      body = panel("API Keys","Scoped keys for integrations. Secrets are shown once at creation and stored hashed.",
        simpleTable(["Key","Scope","Last used","Status"], [
          '<tr><td><div class="cell-main">Reporting sync</div><div class="mono">crm_live_••••••••4f2a</div></td><td>'+badge("read:deals","blue")+' '+badge("read:companies","blue")+'</td><td>2h ago</td><td>'+badge("Active","green")+'</td></tr>',
          '<tr><td><div class="cell-main">Lead intake</div><div class="mono">crm_live_••••••••91bc</div></td><td>'+badge("write:contacts","amber")+'</td><td>Yesterday</td><td>'+badge("Active","green")+'</td></tr>']) +
        '<div class="toolbar" style="margin-top:14px"><button class="btn" data-toast="Key creation is a demo action">+ Create key</button></div>') +
      panel("Webhooks","Signed event deliveries with retry and delivery history.",
        simpleTable(["Event","Endpoint","Last delivery","Status"], [
          '<tr><td>deal.stage_changed</td><td><span class="mono">https://hooks.example.com/crm</span></td><td>12m ago · 200</td><td>'+badge("Healthy","green")+'</td></tr>',
          '<tr><td>contact.created</td><td><span class="mono">https://hooks.example.com/leads</span></td><td>1h ago · 200</td><td>'+badge("Healthy","green")+'</td></tr>']) +
        '<div class="toolbar" style="margin-top:14px"><button class="btn" data-toast="Webhook form is a demo action">+ Add webhook</button></div>');
    } else {
      body = panel("Audit Log","Before/after record of who changed what, across every module.",
        simpleTable(["When","User","Action","Record"], data.activities.slice(0,8).map(function(a){
          return '<tr><td><span class="cell-sub">'+esc(a.when)+'</span></td><td>'+esc(a.text.split(" ")[0])+'</td><td>'+esc(a.kind)+'</td><td><span class="cell-sub">'+esc(a.text)+'</span></td></tr>';})));
    }
    $("#view-settings").innerHTML =
      '<div class="settings-grid"><div class="panel settings-tabs" role="tablist" aria-label="Settings sections">'+
      SETTINGS_TABS.map(function(t){return '<button class="settings-tab'+(tab===t[0]?" active":"")+'" data-settings-tab="'+t[0]+'">'+t[1]+'</button>';}).join("")+
      '</div><div class="settings-stack">'+body+'</div></div>';
    $all("[data-settings-tab]").forEach(function(b){ b.addEventListener("click",function(){ state.settingsTab=b.getAttribute("data-settings-tab"); renderSettings(); }); });
    wireToggles("#view-settings"); wireToasts("#view-settings");
    var ex = $("#exportCsv");
    if (ex) ex.addEventListener("click", exportCompaniesCsv);
    var imp = $("#importFile");
    if (imp) imp.addEventListener("change", function () {
      var f = imp.files[0]; if (!f) return;
      f.text().then(function (txt) {
        var lines = txt.trim().split(/\r?\n/);
        $("#importPreview").textContent = "Parsed " + Math.max(0, lines.length - 1) + " rows · columns: " + (lines[0] || "") + " — mapping preview only, nothing imported in demo.";
        toast("CSV parsed: " + Math.max(0, lines.length - 1) + " rows");
      });
    });
  }
  function wireToggles(scope){ $all(".toggle", $(scope)).forEach(function(t){ t.addEventListener("click",function(){ t.classList.toggle("on"); toast("Setting updated (demo)"); }); }); }
  function exportCompaniesCsv(){
    if (!D.can(state.role, "export")) { toast("Your role cannot export data."); return; }
    var csv = "Company,Industry,City,Employees,Status\n" + data.companies.map(function(c){
      return [c.name,c.industry,c.city,c.employees,c.status].map(function(v){return '"'+String(v).replace(/"/g,'""')+'"';}).join(","); }).join("\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv],{type:"text/csv"})); a.download = "companies-demo.csv"; a.click();
    URL.revokeObjectURL(a.href); toast("Companies CSV exported (fictional data)");
  }

  /* ---------- Privacy & Security ---------- */
  function renderPrivacy() {
    var requests = [["Export my data","Contact · Elena Brooks","In progress","amber"],["Delete my data","Contact · Sam Whitaker","Completed","green"],["Correct my email","Contact · Nora Fields","Pending review","grey"]];
    $("#view-privacy").innerHTML = '<div class="settings-stack">' +
      panel("Privacy & Consent","Consent records, data-subject requests and retention — designed for DPDP-style compliance workflows.",
        toggleRow("Track marketing consent per contact","Store source, timestamp and purpose for every opt-in.",true)+
        toggleRow("Honour opt-outs across templates","Unsubscribed contacts are excluded from sends automatically.",true)+
        toggleRow("Auto-archive lost deals after 24 months","Retention rule for stale pipeline records.",false)) +
      panel("Data Requests","Export, correction and deletion requests with an audit trail.",
        simpleTable(["Request","Subject","Status"], requests.map(function(r){return '<tr><td><div class="cell-main">'+r[0]+'</div></td><td>'+r[1]+'</td><td>'+badge(r[2],r[3])+'</td></tr>';})) +
        '<div class="toolbar" style="margin-top:14px"><button class="btn" data-toast="Request logged (demo)">+ Log request</button></div>') +
      panel("Account Security","Sign-in protection for the workspace.",
        toggleRow("Two-factor authentication (TOTP)","Require an authenticator code at sign-in for admins.",true)+
        toggleRow("Session timeout after 12 hours","Idle sessions are signed out automatically.",true)+
        toggleRow("Notify on new sign-in","Email the account owner when a new device signs in.",false)) +
      '</div>';
    wireToggles("#view-privacy"); wireToasts("#view-privacy");
  }


  /* ---------- Growth: Lead Inbox / Newsletter / Careers ---------- */
  function scoreBadge(n) { return badge("Score " + n, n >= 85 ? "green" : n >= 70 ? "amber" : "grey"); }
  function renderLeads() {
    var q = state.leadSearch.trim().toLowerCase();
    var rows = data.leads.filter(function (l) {
      if (state.leadStatus !== "all" && l.status !== state.leadStatus) return false;
      return !q || (l.name + " " + l.company + " " + l.source).toLowerCase().indexOf(q) !== -1;
    });
    $("#view-leads").innerHTML =
      '<div class="kpi-grid">' +
        kpi("New leads", data.leads.filter(function(l){return l.status==="New";}).length, "awaiting first touch", "#38bdf8") +
        kpi("Qualified", data.leads.filter(function(l){return l.status==="Qualified";}).length, "ready to convert", "#34d399") +
        kpi("Avg score", Math.round(data.leads.reduce(function(s,l){return s+l.score;},0)/Math.max(1,data.leads.length)), "0–100 fit score · " + data.leads.length + " leads", "#8b5cf6") +
        kpi("Converted", data.leads.filter(function(l){return l.status==="Converted";}).length, "became contacts", "#fbbf24") +
      "</div>" +
      '<div class="toolbar"><input class="input" id="leadSearch" type="search" placeholder="Search leads…" value="' + esc(state.leadSearch) + '">' +
      selectHtml("leadStatus", ["all","New","Working","Qualified","Converted"], state.leadStatus, "All statuses") +
      '<div class="spacer"></div><span class="chip"><b>' + rows.length + ' of ' + data.leads.length + '</b> leads</span></div>' +
      '<div class="table-wrap"><table><thead><tr><th>Lead</th><th>Company</th><th>Source</th><th>Score</th><th>Status</th><th>Owner</th><th></th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (l) {
        return '<tr><td><div class="cell-main">' + esc(l.name) + '</div><div class="cell-sub">' + esc(l.email) + '</div></td><td>' + esc(l.company) +
          '</td><td>' + esc(l.source) + '</td><td>' + scoreBadge(l.score) + '</td><td>' +
          badge(l.status, l.status === "Qualified" ? "green" : l.status === "Converted" ? "violet" : l.status === "Working" ? "amber" : "blue") +
          '</td><td>' + ownerPill(l.owner) + '</td><td>' +
          (l.status === "Converted" ? '<span class="cell-sub">Contact created</span>'
            : '<button class="btn secondary" data-convert-lead="' + l.id + '">Convert</button>') + "</td></tr>";
      }).join("") : '<tr><td colspan="7" class="no-results">No leads match.</td></tr>') +
      "</tbody></table></div>";
    var s = $("#leadSearch");
    s.addEventListener("input", function (e) { state.leadSearch = e.target.value; var pos = e.target.selectionStart; renderLeads(); var el = $("#leadSearch"); el.focus(); el.setSelectionRange(pos, pos); });
    $("#leadStatus").addEventListener("change", function (e) { state.leadStatus = e.target.value; renderLeads(); });
    $all("[data-convert-lead]").forEach(function (b) { b.addEventListener("click", function () {
      var l = data.leads.filter(function (x) { return x.id === b.getAttribute("data-convert-lead"); })[0];
      l.status = "Converted";
      var comp = data.companies.filter(function (c) { return c.name === l.company; })[0];
      if (!comp) { comp = { id: "c" + Date.now(), name: l.company, industry: "—", city: "—", employees: 0, status: "Prospect" }; data.companies.push(comp); }
      data.contacts.push({ id: "p" + Date.now(), name: l.name, role: "Lead", companyId: comp.id, email: l.email, lifecycle: "MQL" });
      data.activities.unshift({ id: "a" + Date.now(), kind: "contact", when: "Just now", text: l.owner + " converted lead " + l.name + " (" + l.company + ") to a contact" });
      persist(); renderAll(); toast(l.name + " converted to contact");
    }); });
  }
  function renderNewsletter() {
    var q = state.subSearch.trim().toLowerCase();
    var rows = data.subscribers.filter(function (s) {
      if (state.subStatus !== "all" && s.status !== state.subStatus) return false;
      return !q || (s.name + " " + s.email + " " + s.list).toLowerCase().indexOf(q) !== -1;
    });
    var active = data.subscribers.filter(function (s) { return s.status === "Subscribed"; }).length;
    $("#view-newsletter").innerHTML =
      '<div class="kpi-grid">' +
        kpi("Subscribers", active, "actively subscribed", "#38bdf8") +
        kpi("Lists", unique(data.subscribers.map(function(s){return s.list;})).length, "audience segments", "#8b5cf6") +
        kpi("Unsubscribed", data.subscribers.length - active, "opt-outs honoured", "#fb7185") +
        kpi("Consent tracked", (data.subscribers.length ? Math.round(data.subscribers.filter(function(s){return !!s.joined;}).length / data.subscribers.length * 100) : 0) + "%", "joined date stored · " + data.subscribers.length + " subscribers", "#34d399") +
      "</div>" +
      '<div class="toolbar"><input class="input" id="subSearch" type="search" placeholder="Search subscribers…" value="' + esc(state.subSearch) + '">' +
      selectHtml("subStatus", ["all","Subscribed","Unsubscribed"], state.subStatus, "All statuses") +
      '<div class="spacer"></div><button class="btn" data-toast="Campaign composer is a demo action">+ New campaign</button></div>' +
      '<div class="table-wrap"><table><thead><tr><th>Subscriber</th><th>List</th><th>Joined</th><th>Status</th><th></th></tr></thead><tbody>' +
      rows.map(function (s) {
        return '<tr><td><div class="cell-main">' + esc(s.name) + '</div><div class="cell-sub">' + esc(s.email) + '</div></td><td>' + esc(s.list) +
          '</td><td>' + esc(s.joined) + '</td><td>' + badge(s.status, s.status === "Subscribed" ? "green" : "grey") + '</td>' +
          '<td><button class="btn secondary" data-toggle-sub="' + s.id + '">' + (s.status === "Subscribed" ? "Unsubscribe" : "Resubscribe") + "</button></td></tr>";
      }).join("") + "</tbody></table></div>";
    var inp = $("#subSearch");
    inp.addEventListener("input", function (e) { state.subSearch = e.target.value; var pos = e.target.selectionStart; renderNewsletter(); var el = $("#subSearch"); el.focus(); el.setSelectionRange(pos, pos); });
    $("#subStatus").addEventListener("change", function (e) { state.subStatus = e.target.value; renderNewsletter(); });
    wireToasts("#view-newsletter");
    $all("[data-toggle-sub]").forEach(function (b) { b.addEventListener("click", function () {
      var s = data.subscribers.filter(function (x) { return x.id === b.getAttribute("data-toggle-sub"); })[0];
      s.status = s.status === "Subscribed" ? "Unsubscribed" : "Subscribed";
      persist(); renderNewsletter(); toast(s.name + " → " + s.status);
    }); });
  }
  function renderCareers() {
    var stages = ["Applied","Screening","Interview","Offer","Hired"];
    var q = state.appSearch.trim().toLowerCase();
    var rows = data.applications.filter(function (a) {
      if (state.appStage !== "all" && a.stage !== state.appStage) return false;
      return !q || (a.name + " " + a.role).toLowerCase().indexOf(q) !== -1;
    });
    $("#view-careers").innerHTML =
      '<div class="toolbar"><input class="input" id="appSearch" type="search" placeholder="Search candidates…" value="' + esc(state.appSearch) + '">' +
      selectHtml("appStage", ["all"].concat(stages), state.appStage, "All stages") +
      '<div class="spacer"></div><span class="chip"><b>' + rows.length + ' of ' + data.applications.length + '</b> applications</span></div>' +
      '<div class="table-wrap"><table><thead><tr><th>Candidate</th><th>Role</th><th>Stage</th><th>Match</th><th>Applied</th><th></th></tr></thead><tbody>' +
      rows.map(function (a) {
        return '<tr><td><div class="cell-main">' + esc(a.name) + '</div><div class="cell-sub">' + esc(a.email) + '</div></td><td>' + esc(a.role) +
          '</td><td>' + badge(a.stage, a.stage === "Offer" || a.stage === "Hired" ? "green" : a.stage === "Interview" ? "violet" : "blue") +
          '</td><td>' + scoreBadge(a.score) + '</td><td>' + esc(a.applied) + '</td>' +
          '<td>' + (a.stage === "Hired" ? '<span class="cell-sub">Hired ✓</span>'
            : '<button class="btn secondary" data-advance-app="' + a.id + '">Advance →</button>') + "</td></tr>";
      }).join("") + "</tbody></table></div>";
    var inp = $("#appSearch");
    inp.addEventListener("input", function (e) { state.appSearch = e.target.value; var pos = e.target.selectionStart; renderCareers(); var el = $("#appSearch"); el.focus(); el.setSelectionRange(pos, pos); });
    $("#appStage").addEventListener("change", function (e) { state.appStage = e.target.value; renderCareers(); });
    $all("[data-advance-app]").forEach(function (b) { b.addEventListener("click", function () {
      var a = data.applications.filter(function (x) { return x.id === b.getAttribute("data-advance-app"); })[0];
      a.stage = stages[Math.min(stages.length - 1, stages.indexOf(a.stage) + 1)];
      persist(); renderCareers(); toast(a.name + " → " + a.stage);
    }); });
  }

  /* ---------- Record detail drawer: timeline / notes / files / email ---------- */
  function recordOf(type, id) {
    if (type === "deal") { var d = data.deals.filter(function(x){return x.id===id;})[0];
      return d && { title: d.title, sub: company(d.companyId).name + " · " + pipelineLabel(d.pipeline) + " pipeline",
        fields: [["Stage", stage(d.stage).label + " (" + pct(stage(d.stage).probability) + ")"], ["Value", money(d.value)],
          ["Weighted", moneyShort(d.value * stage(d.stage).probability)], ["Owner", d.owner],
          ["Contact", contact(d.contactId).name], ["Close", d.closeOffset < 0 ? "Closed" : "In " + d.closeOffset + " days"], ["Age", d.ageDays + " days"],
          ["Risk score", D.isOpen(d) ? dealRiskOf(d).score + " · " + dealRiskOf(d).band : "Closed"],
          ["Risk evidence", D.isOpen(d) ? dealRiskOf(d).evidence : "—"],
          ["Next step", d.nextStep ? d.nextStep + (d.nextStepDueOffset < 0 ? " (" + Math.abs(d.nextStepDueOffset) + "d overdue)" : d.nextStepDueOffset === 0 ? " (today)" : " (in " + d.nextStepDueOffset + "d)") : "None recorded"],
          ["Stakeholders", String(d.stakeholders == null ? 1 : d.stakeholders)],
          ["Close pushes", String(d.closePushes || 0)],
          ["Stage gate", D.isOpen(d) ? (D.validateStageGate(d, d.stage).ok ? "Passes " + stage(d.stage).label + " gate" :
            D.validateStageGate(d, d.stage).failures.map(function (fl) { return fl.message; }).join("; ")) : "—"]] }; }
    if (type === "company") { var c = company(id);
      return c && c.id && { title: c.name, sub: c.industry + " · " + c.city,
        fields: [["Status", c.status], ["Employees", (c.employees||0).toLocaleString("en-US")],
          ["Contacts", data.contacts.filter(function(p){return p.companyId===id;}).length],
          ["Deals", data.deals.filter(function(x){return x.companyId===id;}).length]] }; }
    var p = contact(id);
    return p && p.id && { title: p.name, sub: p.role + " · " + company(p.companyId).name,
      fields: [["Email", p.email], ["Lifecycle", p.lifecycle],
        ["Deals", data.deals.filter(function(x){return x.contactId===id;}).length]] };
  }
  function openDrawer(type, id) { state.drawer = { type: type, id: id }; state.drawerTab = "overview"; renderDrawer(); }
  function closeDrawer() { state.drawer = null; $("#drawer").hidden = true; }
  function renderDrawer() {
    if (!state.drawer) return;
    var type = state.drawer.type, id = state.drawer.id, rec = recordOf(type, id);
    if (!rec) { closeDrawer(); return; }
    var key = type + ":" + id;
    var notes = data.notes[key] || [], files = data.files[key] || [], emails = data.emails[key] || [];
    var related = data.activities.filter(function (a) { return a.text.indexOf(rec.title) !== -1; });
    var tabs = [["overview","Overview"],["activity","Activity"],["notes","Notes (" + notes.length + ")"],
      ["files","Files (" + files.length + ")"],["email","Email (" + emails.length + ")"]];
    var body = "";
    if (state.drawerTab === "overview") {
      body = rec.fields.map(function (f) { return '<div class="mini-row"><span class="cell-sub">' + esc(f[0]) + '</span><b>' + esc(String(f[1])) + "</b></div>"; }).join("") +
        '<p class="panel-sub" style="margin-top:14px">Use the tabs for the activity timeline, notes, files and email thread on this record.</p>';
    } else if (state.drawerTab === "activity") {
      var items = related.length ? related : data.activities.slice(0, 4);
      body = '<div class="activity">' + items.map(function (a) {
        return '<div class="activity-item"><div class="activity-icon">•</div><div><div class="activity-text">' + esc(a.text) +
          '</div><div class="activity-when">' + esc(a.when) + "</div></div></div>"; }).join("") + "</div>";
    } else if (state.drawerTab === "notes") {
      body = notes.map(function (n) { return '<div class="note"><div>' + esc(n.text) + '</div><div class="cell-sub">' + esc(n.when) + "</div></div>"; }).join("") +
        '<textarea class="input drawer-input" id="noteText" rows="3" placeholder="Add a note…"></textarea>' +
        '<button class="btn" id="addNoteBtn">Add note</button>';
    } else if (state.drawerTab === "files") {
      body = files.map(function (f) { return '<div class="mini-row"><span>▧ ' + esc(f.name) + '</span><span class="cell-sub">' + esc(f.when) + "</span></div>"; }).join("") +
        '<div class="toolbar" style="margin-top:12px"><input class="input" id="fileName" placeholder="File name, e.g. Proposal.pdf">' +
        '<button class="btn" id="addFileBtn">Attach</button></div>';
    } else {
      body = emails.map(function (e) { return '<div class="note"><div class="cell-main">' + esc(e.subject) + '</div><div>' + esc(e.body) +
          '</div><div class="cell-sub">' + esc(e.when) + "</div></div>"; }).join("") +
        '<input class="input drawer-input" id="emailSubject" placeholder="Subject">' +
        '<textarea class="input drawer-input" id="emailBody" rows="4" placeholder="Write email… (demo — nothing is sent)"></textarea>' +
        '<button class="btn" id="sendEmailBtn">Log email</button>';
    }
    var el = $("#drawer");
    el.innerHTML = '<div class="drawer-head"><div><div class="drawer-title">' + esc(rec.title) + '</div>' +
      '<div class="cell-sub">' + esc(rec.sub) + '</div></div><button class="icon-btn-x" id="drawerClose" aria-label="Close">✕</button></div>' +
      '<div class="drawer-tabs">' + tabs.map(function (t) {
        return '<button data-drawer-tab="' + t[0] + '" class="' + (state.drawerTab === t[0] ? "active" : "") + '">' + t[1] + "</button>"; }).join("") + "</div>" +
      '<div class="drawer-body">' + body + "</div>";
    el.hidden = false;
    $("#drawerClose").addEventListener("click", closeDrawer);
    $all("[data-drawer-tab]").forEach(function (b) { b.addEventListener("click", function () { state.drawerTab = b.getAttribute("data-drawer-tab"); renderDrawer(); }); });
    var nb = $("#addNoteBtn");
    if (nb) nb.addEventListener("click", function () { var v = $("#noteText").value.trim(); if (!v) return;
      (data.notes[key] = data.notes[key] || []).unshift({ text: v, when: "Just now" }); persist(); renderDrawer(); toast("Note added"); });
    var fb = $("#addFileBtn");
    if (fb) fb.addEventListener("click", function () { var v = $("#fileName").value.trim(); if (!v) return;
      (data.files[key] = data.files[key] || []).unshift({ name: v, when: "Just now" }); persist(); renderDrawer(); toast("File attached (demo)"); });
    var eb = $("#sendEmailBtn");
    if (eb) eb.addEventListener("click", function () { var s = $("#emailSubject").value.trim(), v = $("#emailBody").value.trim(); if (!s && !v) return;
      (data.emails[key] = data.emails[key] || []).unshift({ subject: s || "(no subject)", body: v, when: "Just now" });
      persist(); renderDrawer(); toast("Email logged to timeline (demo)"); });
  }

  /* ---------- Notifications panel ---------- */
  function renderNotifications() {
    var unread = data.notifications.filter(function (n) { return !n.read; }).length;
    var dot = $("#bellDot"); dot.textContent = unread; dot.style.display = unread ? "" : "none";
    $("#bellBtn").setAttribute("aria-label", unread ? "Notifications, " + unread + " unread" : "Notifications, none unread");
    $("#notifPanel").innerHTML = '<div class="notif-head"><b>Notifications</b>' +
      '<button class="link-btn" id="markReadBtn">Mark all read</button></div>' +
      data.notifications.map(function (n) {
        return '<button class="notif-item' + (n.read ? " read" : "") + '" data-notif="' + n.id + '">' +
          '<span>' + esc(n.text) + '</span><span class="cell-sub">' + esc(n.when) + "</span></button>"; }).join("");
    var mr = $("#markReadBtn");
    if (mr) mr.addEventListener("click", function () { data.notifications.forEach(function (n) { n.read = true; }); persist(); renderNotifications(); });
    $all("[data-notif]").forEach(function (b) { b.addEventListener("click", function () {
      var n = data.notifications.filter(function (x) { return x.id === b.getAttribute("data-notif"); })[0];
      n.read = true; persist(); $("#notifPanel").hidden = true; renderNotifications(); switchView(n.view || "dashboard");
    }); });
  }

  /* ---------- Create record modal ---------- */
  function openCreate() {
    if (!D.can(state.role, "create")) {
      toast("View-as " + D.ROLES[state.role].label + " cannot create records.");
      return;
    }
    $("#createBackdrop").hidden = false;
    $("#createBody").innerHTML =
      '<div class="segmented create-types">' + ["deal","company","contact","task"].map(function (t, i) {
        return '<button data-create-type="' + t + '" class="' + (i === 0 ? "active" : "") + '">' + t[0].toUpperCase() + t.slice(1) + "</button>"; }).join("") + "</div>" +
      '<input class="input drawer-input" id="createName" placeholder="Title / name">' +
      '<input class="input drawer-input" id="createExtra" placeholder="Value (deal) · Industry (company) · Role (contact) · Priority (task)">' +
      '<button class="btn" id="createSubmit">Create</button>';
    var type = "deal";
    $all("[data-create-type]").forEach(function (b) { b.addEventListener("click", function () {
      type = b.getAttribute("data-create-type");
      $all("[data-create-type]").forEach(function (x) { x.classList.toggle("active", x === b); });
    }); });
    $("#createSubmit").addEventListener("click", function () {
      var name = $("#createName").value.trim(), extra = $("#createExtra").value.trim();
      if (!name) { toast("Name is required"); return; }
      var id = type[0] + Date.now();
      if (type === "deal") data.deals.unshift({ id: id, title: name, companyId: data.companies[0].id, contactId: data.contacts[0].id,
        owner: "Ava Chen", stage: "prospecting", value: Math.max(0, parseInt(extra.replace(/[^0-9]/g, ""), 10) || 10000),
        ageDays: 0, closeOffset: 30, pipeline: state.pipeline === "all" ? "core" : state.pipeline });
      else if (type === "company") data.companies.unshift({ id: id, name: name, industry: extra || "—", city: "—", employees: 0, status: "Prospect" });
      else if (type === "contact") data.contacts.unshift({ id: id, name: name, role: extra || "—", companyId: data.companies[0].id,
        email: name.toLowerCase().replace(/[^a-z]+/g, ".") + "@new.example", lifecycle: "Lead" });
      else data.tasks.unshift({ id: id, title: name, owner: "Ava Chen", dueOffset: 0,
        priority: ["High","Medium","Low"].indexOf(extra) !== -1 ? extra : "Medium", done: false, dealId: null });
      data.activities.unshift({ id: "a" + Date.now(), kind: "task", when: "Just now", text: "Created " + type + ": " + name });
      persist(); $("#createBackdrop").hidden = true; renderAll(); toast(name + " created");
    });
    setTimeout(function () { $("#createName").focus(); }, 30);
  }

  /* ---------- Global search ---------- */
  function openSearch() {
    $("#searchBackdrop").hidden = false;
    $("#globalSearchInput").value = "";
    renderSearchResults("");
    setTimeout(function () { $("#globalSearchInput").focus(); }, 30);
  }
  function closeSearch() { $("#searchBackdrop").hidden = true; }
  function renderSearchResults(q) {
    q = q.trim().toLowerCase();
    function match(text) { return !q || text.toLowerCase().indexOf(q) !== -1; }
    var companies = data.companies.filter(function (c) { return match(c.name + " " + c.industry + " " + c.city); }).slice(0, 5);
    var contacts = data.contacts.filter(function (p) { return match(p.name + " " + p.role + " " + company(p.companyId).name); }).slice(0, 5);
    var deals = data.deals.filter(function (d) { return match(d.title + " " + company(d.companyId).name); }).slice(0, 6);
    function group(label, items, render) {
      if (!items.length) return "";
      return '<div class="search-group-label">' + label + "</div>" + items.map(render).join("");
    }
    var html =
      group("Companies", companies, function (c) {
        return hit("companies", "▤", c.name, c.industry + " · " + c.city + " · " + c.status);
      }) +
      group("Contacts", contacts, function (p) {
        return hit("contacts", "◎", p.name, p.role + " · " + company(p.companyId).name);
      }) +
      group("Workspace", ["Today","Forecast","Data Integrity","RevOps Hygiene","Method & Rules","Settings","Privacy & Security","Quotes","Roles & Permissions","Automations","Lead Inbox","Newsletter","Careers","Reports"].filter(function(x){return match(x);}),
        function (x) { var v = x==="Today"?"today":x==="Forecast"?"forecast":x==="Data Integrity"?"integrity":x==="RevOps Hygiene"?"hygiene":x==="Method & Rules"?"method":x==="Quotes"?"quotes":x==="Lead Inbox"?"leads":x==="Newsletter"?"newsletter":x==="Careers"?"careers":x==="Reports"?"reports":x.indexOf("Privacy")===0?"privacy":"settings";
          return hit(v,"⚙",x,"Workspace"); }) +
      group("Leads", data.leads.filter(function (l) { return match(l.name + " " + l.company); }).slice(0, 4),
        function (l) { return hit("leads", "◎", l.name, l.company + " · score " + l.score); }) +
      group("Deals", deals, function (d) {
        return hit("deals", "▥", d.title, company(d.companyId).name + " · " + stage(d.stage).label + " · " + money(d.value));
      });
    $("#searchResults").innerHTML = html || '<div class="search-empty">No matches for “' + esc(q) + "”.</div>";
    $all(".search-hit").forEach(function (el) {
      el.addEventListener("click", function () { closeSearch(); switchView(el.getAttribute("data-goto")); });
    });
  }
  function hit(view, icon, main, sub) {
    return '<button class="search-hit" data-goto="' + view + '"><span class="activity-icon">' + icon +
      '</span><span><span class="hit-main">' + esc(main) + '</span><br><span class="hit-sub">' + esc(sub) + "</span></span></button>";
  }

  /* ---------- Decision layer: Today / Forecast / Integrity / Method ---------- */
  var D = window.CRM_DECISION;
  function scopedData() {
    var copy = {};
    Object.keys(data).forEach(function (k) { copy[k] = data[k]; });
    copy.deals = D.visibleDeals(data, state.role, state.asOwner);
    return copy;
  }
  function audit(action, record, detail) {
    data.auditLog = data.auditLog || [];
    data.auditLog.unshift({ when: "Just now", actor: state.role === "rep" ? state.asOwner : D.ROLES[state.role].label,
      action: action, record: record, detail: detail });
  }
  function riskBadge(score, band) {
    return badge("Risk " + score + " · " + band, score >= 60 ? "rose" : score >= 35 ? "amber" : "green");
  }
  function dealRiskOf(d) { return D.scoreAll(data).byId[d.id]; }
  function openDealRow(x, rank) {
    var d = x.deal;
    return '<tr><td><b>' + rank + '</b></td>' +
      '<td><div class="cell-main">' + esc(d.title) + '</div><div class="cell-sub">' +
        esc(company(d.companyId).name) + " · " + esc(stage(d.stage).label) + " · closes in " + d.closeOffset + 'd</div></td>' +
      '<td>' + ownerPill(d.owner) + '</td>' +
      '<td>' + riskBadge(x.risk, x.band) + '<div class="cell-sub evidence">' + esc(x.evidence) + '</div></td>' +
      '<td><b>' + money(d.value) + '</b><div class="cell-sub">expected ' + money(x.expectedValue) + '</div></td>' +
      '<td><b class="money-risk">' + money(x.expectedAtRisk) + '</b></td>' +
      '<td class="action-cell">' + esc(x.action) + '</td></tr>';
  }

  function renderToday() {
    var scoped = scopedData();
    var f = D.forecast(scoped, data);
    var queue = D.actionQueue(scoped, data);
    var open = scoped.deals.filter(D.isOpen);
    var noNext = open.filter(function (d) { return !d.nextStep; });
    var overdue = open.filter(function (d) { return d.nextStep && d.nextStepDueOffset < 0; });
    var breaches = open.filter(function (d) { return d.stageAgeDays > D.STAGE_SLA_DAYS[d.stage]; });
    var dueToday = data.tasks.filter(function (t) { return !t.done && t.dueOffset === 0 &&
      (state.role !== "rep" || t.owner === state.asOwner); });
    var top = queue[0];
    var load = D.riskContext(data).ownerLoad;
    var overloaded = data.owners.filter(function (o) { return (load[o] || 0) > D.OWNER_CAPACITY; });
    var scopeNote = state.role === "rep"
      ? "Scoped to " + state.asOwner + " (Sales Rep view — own records only). Risk context and win-rates stay global."
      : "All owners. Switch View as (top right) to see role-scoped enforcement.";
    $("#view-today").innerHTML =
      '<div class="verdict"><div class="verdict-kicker">Verdict — read this first</div>' +
        '<div class="verdict-main">' + money(f.atRiskValue) + ' sits in ' + f.atRiskDeals +
          ' high-risk deal' + (f.atRiskDeals === 1 ? "" : "s") + ' (risk 60+). ' +
          (overdue.length + noNext.length) + ' of ' + open.length + ' open deals have an overdue or missing next step, and ' +
          breaches.length + ' have breached their stage-age SLA.</div>' +
        (top ? '<div class="verdict-sub">Named problem: <b>' + esc(top.deal.title) + "</b> (" +
          esc(company(top.deal.companyId).name) + ", " + money(top.deal.value) + ", risk " + top.risk +
          ") puts <b>" + money(top.expectedAtRisk) + "</b> of expected value at risk — " + esc(top.evidence) +
          ".<br>Do first: <b>" + esc(top.action) + "</b> (" + esc(top.deal.owner) + ").</div>" : "") +
        '<div class="cell-sub">' + scopeNote + ' Fictional demo data. Formulas: Method &amp; Rules.</div></div>' +
      '<div class="kpi-grid">' +
        kpi("Open pipeline", money(f.openPipeline), open.length + " open deals", "#6366f1") +
        kpi("Commit forecast", money(f.commit), f.commitDeals + " negotiation deals, risk under 40", "#34d399") +
        kpi("Risk-adjusted", money(f.riskAdjusted), "derived win-rates, risk haircut applied", "#8b5cf6") +
        kpi("Money at risk", money(f.atRiskValue), f.atRiskDeals + " deals scoring 60+", "#fb7185") +
      "</div>" +
      '<div class="panel"><h2>Ranked action queue</h2><p class="panel-sub">Ranked by expected value at risk = deal value × stage probability × risk ÷ 100. ' +
        'That is the forecast money each deal endangers if nobody acts today. Evidence shows exactly why each score is what it is.</p>' +
        '<div class="table-wrap" style="box-shadow:none"><table><thead><tr><th>#</th><th>Deal</th><th>Owner</th>' +
        '<th>Risk + evidence</th><th>Value</th><th>Expected at risk</th><th>Action</th></tr></thead><tbody>' +
        queue.slice(0, 10).map(function (x, i) { return openDealRow(x, i + 1); }).join("") +
        "</tbody></table></div></div>" +
      '<div class="grid-3" style="margin-top:16px">' +
        '<div class="panel"><h2>Overdue / no next step (' + (overdue.length + noNext.length) + ')</h2>' +
          '<p class="panel-sub">A deal without a dated next step is not being worked.</p>' +
          overdue.concat(noNext).map(function (d) {
            return '<div class="mini-row"><span>' + esc(d.title) + '<div class="cell-sub">' + esc(d.owner) + " · " + money(d.value) + '</div></span>' +
              (d.nextStep ? badge(Math.abs(d.nextStepDueOffset) + "d overdue", "rose") : badge("No next step", "rose")) + "</div>";
          }).join("") + "</div>" +
        '<div class="panel"><h2>Stage-age breaches (' + breaches.length + ')</h2>' +
          '<p class="panel-sub">Days in stage vs SLA (Prospecting 14 · Qualification 21 · Proposal 21 · Negotiation 30).</p>' +
          breaches.map(function (d) {
            return '<div class="mini-row"><span>' + esc(d.title) + '<div class="cell-sub">' + esc(stage(d.stage).label) +
              " · " + esc(d.owner) + '</div></span><b>' + d.stageAgeDays + "d / " + D.STAGE_SLA_DAYS[d.stage] + "d</b></div>";
          }).join("") + "</div>" +
        '<div class="panel"><h2>Due today + owner load</h2><p class="panel-sub">Capacity assumption: ' +
          D.OWNER_CAPACITY + ' open deals per owner.</p>' +
          dueToday.map(function (t) {
            return '<div class="mini-row"><span>' + esc(t.title) + '</span>' + badge("Today", "amber") + "</div>";
          }).join("") +
          data.owners.map(function (o) {
            var n = load[o] || 0;
            return '<div class="mini-row"><span>' + esc(o) + '</span>' +
              (n > D.OWNER_CAPACITY ? badge(n + " open · overloaded", "amber") : badge(n + " open", "green")) + "</div>";
          }).join("") +
          (overloaded.length ? '<p class="panel-sub" style="margin-top:10px">Overloaded: ' + overloaded.join(", ") +
            ". Their deals carry +5 risk each — rebalance before adding pipeline.</p>" : "") +
        "</div></div>";
  }

  function renderForecast() {
    var scoped = scopedData();
    var f = D.forecast(scoped, data);
    var snaps = data.forecastSnapshots || [];
    var last = snaps[snaps.length - 1];
    function delta(now, before) {
      var d = now - before;
      return (d >= 0 ? "+" : "−") + money(Math.abs(d)) + " vs last week";
    }
    var rateRows = f.rates.filter(function (r) { return r.stage !== "won"; }).map(function (r) {
      var st = stage(r.stage);
      return "<tr><td>" + esc(st.label) + "</td><td>" + pct(st.probability) + "</td><td>" +
        (r.raw == null ? "—" : pct(r.raw)) + "</td><td><b>" + pct(r.smoothed) + "</b></td><td>n=" +
        r.closedReached + " closed reached (" + r.wonReached + " won)</td></tr>";
    }).join("");
    var lineRows = f.lines.slice().sort(function (a, b) { return b.riskAdjusted - a.riskAdjusted; }).map(function (l) {
      return "<tr><td><div class='cell-main'>" + esc(l.deal.title) + "</div><div class='cell-sub'>" +
        esc(company(l.deal.companyId).name) + " · " + esc(stage(l.deal.stage).label) + "</div></td><td>" +
        money(l.deal.value) + "</td><td>" + riskBadge(l.risk, l.risk >= 60 ? "High" : l.risk >= 35 ? "Watch" : "Healthy") +
        "</td><td>" + money(l.weighted) + "</td><td><b>" + money(l.riskAdjusted) + "</b></td><td>" +
        (l.inCommit ? badge("Commit", "green") : l.inBest ? badge("Best case", "blue") : badge("Pipeline", "grey")) +
        "</td></tr>";
    }).join("");
    $("#view-forecast").innerHTML =
      '<div class="verdict"><div class="verdict-kicker">Forecast verdict</div>' +
        '<div class="verdict-main">Commit ' + money(f.commit) + " · Risk-adjusted " + money(f.riskAdjusted) +
          " · Best case " + money(f.best) + ".</div>" +
        '<div class="verdict-sub">The gap between commit and best case is ' + money(f.best - f.commit) +
          " — that gap is the argument. Top 3 deals are " + Math.round(f.top3Share * 100) +
          "% of open pipeline, so this forecast is concentrated, not diversified. " +
          "Stage probabilities understate derived history at Qualification (25% assumed vs " +
          pct(f.rates[1].smoothed) + " smoothed from n=" + f.rates[1].closedReached +
          " closed) — small sample, shown openly, not hidden.</div></div>" +
      '<div class="kpi-grid">' +
        kpi("Commit", money(f.commit), f.commitDeals + " deals · Negotiation + risk under 40" + (last ? "<br>" + delta(f.commit, last.commit) : ""), "#34d399") +
        kpi("Weighted (stage prob.)", money(f.weighted), "SUM(value × stage probability)", "#6366f1") +
        kpi("Risk-adjusted", money(f.riskAdjusted), "derived rate × risk haircut" + (last ? "<br>" + delta(f.riskAdjusted, last.riskAdjusted) : ""), "#8b5cf6") +
        kpi("Best case", money(f.best), f.bestDeals + " deals · Proposal + Negotiation at full value", "#38bdf8") +
      "</div>" +
      '<div class="grid-2"><div class="panel"><h2>Stage win-rates: assumed vs derived</h2>' +
        '<p class="panel-sub">Derived from stage history: won ÷ closed that reached the stage. ' +
        'Forecast uses Laplace smoothing (won+1) ÷ (closed+2) because n is small. ' +
        'If n were 200, raw and smoothed would nearly agree.</p>' +
        '<div class="table-wrap" style="box-shadow:none"><table><thead><tr><th>Stage</th><th>Assumed</th>' +
        '<th>Derived raw</th><th>Smoothed (used)</th><th>Evidence</th></tr></thead><tbody>' + rateRows +
        "</tbody></table></div></div>" +
      '<div class="panel"><h2>Forecast-change audit log</h2><p class="panel-sub">Snapshots are seeded fictional history; ' +
        'new entries are appended live when deals move or gates block in this demo.</p>' +
        snaps.map(function (sn) {
          return '<div class="mini-row"><span>' + esc(sn.when) + '<div class="cell-sub">' + esc(sn.note) +
            '</div></span><span class="cell-sub">Commit ' + moneyShort(sn.commit) + " · Risk-adj " +
            moneyShort(sn.riskAdjusted) + " · Best " + moneyShort(sn.best) + "</span></div>";
        }).join("") +
        '<div class="mini-row"><span><b>Now</b><div class="cell-sub">Computed live from ' +
          f.lines.length + ' open deals</div></span><span class="cell-sub">Commit ' + moneyShort(f.commit) +
          " · Risk-adj " + moneyShort(f.riskAdjusted) + " · Best " + moneyShort(f.best) + "</span></div>" +
        '<h2 style="margin-top:18px">Recent audit entries</h2>' +
        (data.auditLog || []).slice(0, 6).map(function (a) {
          return '<div class="mini-row"><span>' + esc(a.record) + '<div class="cell-sub">' + esc(a.detail) +
            '</div></span><span class="cell-sub">' + esc(a.actor) + " · " + esc(a.when) + "</span></div>";
        }).join("") +
      "</div></div>" +
      '<div class="panel" style="margin-top:16px"><h2>Every open deal in the forecast</h2>' +
        '<p class="panel-sub">Risk-adjusted = value × smoothed derived stage rate × (1 − 0.5 × risk ÷ 100). ' +
        'A risk-100 deal keeps half its stage-rate value: discounted, not deleted.</p>' +
        '<div class="table-wrap" style="box-shadow:none"><table><thead><tr><th>Deal</th><th>Value</th><th>Risk</th>' +
        '<th>Weighted</th><th>Risk-adjusted</th><th>Forecast bucket</th></tr></thead><tbody>' + lineRows +
        "</tbody></table></div></div>";
  }

  function renderIntegrity() {
    var dupCompanies = D.findDuplicates(data.companies, function (c) { return c.name; });
    var dupContacts = D.findDuplicates(data.contacts, function (p) { return p.name; });
    var violations = D.gateViolations(data);
    var canMerge = D.can(state.role, "merge");
    var canImport = D.can(state.role, "import");
    function dupBlock(pair, kind) {
      var preview = kind === "company" ? D.mergePreview(data, pair.a, pair.b) : null;
      return '<div class="dup-card"><div class="dup-head"><b>' + esc(pair.a.name) + "</b> ≈ <b>" + esc(pair.b.name) +
        "</b> " + badge(Math.round(pair.similarity * 100) + "% similar", "amber") + "</div>" +
        (preview
          ? '<div class="cell-sub">' + esc(preview.survivorReason) + ". " + esc(preview.repoint) + "</div>" +
            '<div class="table-wrap" style="box-shadow:none;margin-top:8px"><table><thead><tr><th>Field</th><th>Keep: ' +
            esc(pair.a.name) + "</th><th>Drop: " + esc(pair.b.name) + "</th><th>Survives</th></tr></thead><tbody>" +
            preview.fields.map(function (fd) {
              return "<tr><td>" + fd.field + "</td><td>" + esc(String(fd.keepValue)) + "</td><td>" +
                esc(String(fd.dropValue)) + "</td><td><b>" + esc(String(fd.survives)) + "</b></td></tr>";
            }).join("") + "</tbody></table></div>" +
            '<button class="btn" data-merge="' + pair.a.id + ":" + pair.b.id + '"' + (canMerge ? "" : " disabled") +
            ">Merge into " + esc(pair.a.name) + "</button>" +
            (canMerge ? "" : ' <span class="cell-sub">Your role (' + D.ROLES[state.role].label + ") cannot merge — switch View as to Admin/Manager.</span>")
          : '<div class="cell-sub">' + esc(pair.a.email) + " vs " + esc(pair.b.email) +
            " — same person entered twice. Merge the companies first, then delete the duplicate contact.</div>") +
        "</div>";
    }
    var importHtml = "";
    if (state.importResult) {
      importHtml = '<div class="table-wrap" style="box-shadow:none;margin-top:12px"><table><thead><tr><th>Line</th>' +
        "<th>Company</th><th>Decision</th><th>Reason (plain words)</th></tr></thead><tbody>" +
        state.importResult.map(function (r) {
          var cls = r.decision === "create" ? "green" : r.decision === "error" ? "rose" :
            r.decision === "review" ? "amber" : "grey";
          return "<tr><td>" + r.row._line + "</td><td>" + esc(r.row.company || "(blank)") + "</td><td>" +
            badge(r.decision, cls) + "</td><td>" + esc(r.reason) + "</td></tr>";
        }).join("") + "</tbody></table></div>" +
        '<div class="toolbar" style="margin-top:12px"><button class="btn" id="importCommit"' +
        (canImport ? "" : " disabled") + ">Commit create rows only</button>" +
        '<span class="cell-sub">Dry-run changed nothing. Commit adds only “create” rows; duplicates, reviews and errors are never auto-committed.</span></div>';
    }
    var permRows = Object.keys(D.ROLES).map(function (key) {
      var r = D.ROLES[key];
      function yn(v) { return v ? badge("Yes", "green") : badge("No", "grey"); }
      return "<tr><td><b>" + r.label + "</b>" + (state.role === key ? " (viewing as)" : "") + "</td><td>" +
        (r.scope === "own" ? "Own records" : "All records") + "</td><td>" + yn(r.can.create) + "</td><td>" +
        yn(r.can.editDeals) + "</td><td>" + yn(r.can.merge) + "</td><td>" + yn(r.can.import) + "</td><td>" +
        yn(r.can.export) + "</td></tr>";
    }).join("");
    $("#view-integrity").innerHTML =
      '<div class="verdict"><div class="verdict-kicker">Data integrity verdict</div>' +
        '<div class="verdict-main">' + dupCompanies.length + " duplicate company pair(s), " + dupContacts.length +
          " duplicate contact pair(s), " + violations.length + " stage-gate violation(s).</div>" +
        '<div class="verdict-sub">Duplicates split pipeline history across two records and quietly corrupt every ' +
          "forecast. Gate violations are deals claiming a stage they have not earned. Both are fixed here with a preview before anything changes.</div></div>" +
      '<div class="panel"><h2>Duplicate companies — fuzzy match + merge preview</h2>' +
        '<p class="panel-sub">Similarity = max(token Jaccard, normalised edit distance) on normalised names ' +
        '(suffixes like Inc/Ltd stripped). Threshold 72%. Two pairs were seeded deliberately in this fictional dataset.</p>' +
        (dupCompanies.length ? dupCompanies.map(function (pr) { return dupBlock(pr, "company"); }).join("")
          : '<p class="panel-sub">No duplicate companies at the 72% threshold. Clean.</p>') + "</div>" +
      '<div class="grid-2" style="margin-top:16px"><div class="panel"><h2>Duplicate contacts</h2>' +
        '<p class="panel-sub">Same fuzzy matcher on person names.</p>' +
        (dupContacts.length ? dupContacts.map(function (pr) { return dupBlock(pr, "contact"); }).join("")
          : '<p class="panel-sub">No duplicate contacts. Clean.</p>') + "</div>" +
      '<div class="panel"><h2>Stage-gate violations (' + violations.length + ')</h2>' +
        '<p class="panel-sub">Deals sitting in a stage whose required fields they do not satisfy. ' +
        'Drag-and-drop into Proposal/Negotiation enforces the same rules live.</p>' +
        (violations.length ? violations.map(function (v) {
          return '<div class="mini-row"><span>' + esc(v.deal.title) + '<div class="cell-sub">' +
            esc(stage(v.deal.stage).label) + " · " + esc(v.deal.owner) + " · " +
            v.result.failures.map(function (fl) { return esc(fl.message); }).join("; ") +
            '</div></span>' + badge("Gate", "rose") + "</div>";
        }).join("") : '<p class="panel-sub">Every open deal satisfies its stage gate.</p>') + "</div></div>" +
      '<div class="panel" style="margin-top:16px"><h2>Import dry-run — decide before you commit</h2>' +
        '<p class="panel-sub">Paste CSV (company,industry,city,employees,email) or load the sample. Every row gets a ' +
        'decision first: create / skip-duplicate (95%+) / review (72–95%) / error with a plain-words reason.</p>' +
        '<textarea class="input import-box" id="importText" rows="7" placeholder="company,industry,city,employees,email">' +
        esc(state.importText || "") + "</textarea>" +
        '<div class="toolbar" style="margin-top:12px"><button class="btn secondary" id="importSample">Load sample CSV</button>' +
        '<button class="btn" id="importDryRun">Run dry-run</button></div>' + importHtml + "</div>" +
      '<div class="grid-2" style="margin-top:16px"><div class="panel"><h2>Permissions — view-as is enforced</h2>' +
        '<p class="panel-sub">Use View as (top right). Sales Rep sees own deals only on Today/Forecast/Deals and ' +
        'cannot merge, import or export. Marketing cannot create or move deals. Blocked actions explain themselves.</p>' +
        '<div class="table-wrap" style="box-shadow:none"><table><thead><tr><th>Role</th><th>Scope</th><th>Create</th>' +
        "<th>Edit deals</th><th>Merge</th><th>Import</th><th>Export</th></tr></thead><tbody>" + permRows +
        "</tbody></table></div></div>" +
      '<div class="panel"><h2>Audit log — who changed what</h2><p class="panel-sub">Seeded fictional history plus live demo entries.</p>' +
        (data.auditLog || []).slice(0, 10).map(function (a) {
          return '<div class="mini-row"><span>' + esc(a.record) + '<div class="cell-sub">' + esc(a.action) +
            " — " + esc(a.detail) + '</div></span><span class="cell-sub">' + esc(a.actor) + " · " + esc(a.when) + "</span></div>";
        }).join("") + "</div></div>";

    $all("[data-merge]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!D.can(state.role, "merge")) { toast("Your role cannot merge records."); return; }
        var parts = btn.getAttribute("data-merge").split(":");
        var keep = company(parts[0]), drop = company(parts[1]);
        data.contacts.forEach(function (p) { if (p.companyId === drop.id) p.companyId = keep.id; });
        data.deals.forEach(function (d) { if (d.companyId === drop.id) d.companyId = keep.id; });
        data.companies = data.companies.filter(function (c) { return c.id !== drop.id; });
        audit("company.merged", keep.name, drop.name + " merged into " + keep.name + "; contacts/deals re-pointed");
        persist(); renderAll();
        toast(drop.name + " merged into " + keep.name);
      });
    });
    var sampleBtn = $("#importSample");
    if (sampleBtn) sampleBtn.addEventListener("click", function () {
      state.importText = D.SAMPLE_IMPORT_CSV; renderIntegrity();
    });
    var dryBtn = $("#importDryRun");
    if (dryBtn) dryBtn.addEventListener("click", function () {
      state.importText = $("#importText").value;
      var parsed = D.parseCsv(state.importText);
      state.importResult = D.validateImport(parsed.rows, data);
      var counts = {};
      state.importResult.forEach(function (r) { counts[r.decision] = (counts[r.decision] || 0) + 1; });
      audit("import.dry_run", "CSV import", parsed.rows.length + " rows: " +
        Object.keys(counts).map(function (k) { return counts[k] + " " + k; }).join(", "));
      persist(); renderIntegrity();
      toast("Dry-run complete — nothing imported yet");
    });
    var commitBtn = $("#importCommit");
    if (commitBtn) commitBtn.addEventListener("click", function () {
      if (!D.can(state.role, "import")) { toast("Your role cannot import."); return; }
      var created = 0;
      (state.importResult || []).filter(function (r) { return r.decision === "create"; }).forEach(function (r) {
        data.companies.push({ id: "c" + Date.now() + created, name: r.row.company,
          industry: r.row.industry || "Unknown", city: r.row.city || "—",
          employees: parseInt(r.row.employees, 10) || 0, status: "Prospect" });
        created++;
      });
      audit("import.committed", "CSV import", created + " companies created; duplicates/reviews/errors skipped");
      state.importResult = null; state.importText = "";
      persist(); renderAll();
      toast(created + " companies imported (fictional demo)");
    });
  }


  function renderHygiene() {
    var scoped = scopedData();
    var h = D.hygiene(scoped);
    var worst = h.components.slice().sort(function (a, b) { return b.lost - a.lost; })[0];
    var scopeNote = state.role === "rep"
      ? "Deal hygiene is scoped to " + state.asOwner + " (Sales Rep view); company/contact completeness and duplicates stay global."
      : "All owners. Switch View as (top right) — a Sales Rep sees only their own deals here.";
    var compRows = h.components.map(function (c) {
      var barPct = Math.round(c.points / c.max * 100);
      return "<tr><td><div class='cell-main'>" + esc(c.label) + "</div>" +
        "<div class='hygiene-bar'><span style='width:" + barPct + "%'></span></div></td>" +
        "<td><b>" + c.points + "</b> / " + c.max + "</td>" +
        "<td>" + (c.lost > 0 ? badge("-" + c.lost + " pts", "amber") : badge("Full marks", "green")) + "</td>" +
        "<td class='evidence'>" + esc(c.evidence) + "</td></tr>";
    }).join("");
    var entityLabel = { companies: "Companies", contacts: "Contacts", deals: "Open deals" };
    var fieldRows = h.fieldRows.map(function (r) {
      return "<tr><td>" + entityLabel[r.entity] + "</td><td>" + esc(r.label) + "</td><td>" +
        r.filled + " / " + r.total + "</td><td>" +
        (r.pct === 1 ? badge("100%", "green") : badge(Math.round(r.pct * 100) + "%", "amber")) +
        "</td></tr>";
    }).join("");
    var typeLabel = { "merge-duplicate": "Merge duplicate", "missing-next-step": "Missing next step",
      "overdue-next-step": "Overdue next step", "stale-deal": "Stale deal" };
    var queueRows = h.queue.map(function (q, i) {
      return "<tr><td><b>" + (i + 1) + "</b></td>" +
        "<td><div class='cell-main'>" + esc(q.record) + "</div><div class='cell-sub'>" +
        esc(typeLabel[q.type] || q.type) + " · " + esc(q.reason) + "</div></td>" +
        "<td>" + (q.owner === "RevOps" ? badge("RevOps", "blue") : ownerPill(q.owner)) + "</td>" +
        "<td><b>" + (q.valueAtStake ? money(q.valueAtStake) : "—") + "</b></td>" +
        "<td class='action-cell'>" + esc(q.action) + "</td></tr>";
    }).join("");
    var ownerRows = h.owners.map(function (o) {
      return "<tr><td>" + ownerPill(o.owner) + "</td><td>" + o.open + "</td><td>" +
        (o.missingOrOverdue ? badge(o.missingOrOverdue + " to fix", "amber") : badge("0", "green")) +
        "</td><td>" + (o.stale ? badge(o.stale + " stale", "amber") : badge("0", "green")) +
        "</td><td>" + money(o.pipeline) + "</td></tr>";
    }).join("");
    $("#view-hygiene").innerHTML =
      '<div class="verdict"><div class="verdict-kicker">RevOps hygiene verdict</div>' +
        '<div class="verdict-main">Hygiene score ' + h.score + " / 100 (" + h.band + "). Records are " +
          Math.round(h.completenessPct * 1000) / 10 + "% complete — the problem is not missing fields, it is maintenance.</div>" +
        '<div class="verdict-sub">Biggest leak: <b>' + esc(worst.label) + "</b> loses " + worst.lost +
          " points — " + esc(worst.evidence) + ". No forecast or AI layer should be trusted until this queue is worked. " +
          "Weights are published below and on Method &amp; Rules; every component shows its evidence.</div>" +
        '<div class="cell-sub">' + scopeNote + ' Fictional demo data.</div></div>' +
      '<div class="kpi-grid">' +
        kpi("Hygiene score", h.score + " / 100", h.band + " · 85+ Healthy · 70–84 Watch · under 70 At risk", "#38bdf8") +
        kpi("Field completeness", Math.round(h.completenessPct * 1000) / 10 + "%",
          h.filledTotal + " of " + h.requiredTotal + " required fields filled", "#34d399") +
        kpi("Duplicate pairs", h.dupPairs, h.dupCompanies.length + " company · " + h.dupContacts.length + " contact", "#fbbf24") +
        kpi("Stale / no-next-step", h.stale.length + " / " + (h.noNext.length + h.overdue.length),
          "of " + h.openDeals + " open deals", "#8b5cf6") +
      "</div>" +
      '<div class="panel"><h2>Score breakdown — where the points went</h2>' +
        '<p class="panel-sub">Completeness 40 · Duplicate-free 20 · Next-step discipline 25 · Freshness 15. ' +
        'A CRM can be 99% complete and still untrustworthy if next steps rot and duplicates split history.</p>' +
        '<div class="table-wrap" style="box-shadow:none"><table><thead><tr><th>Component</th><th>Points</th>' +
        "<th>Lost</th><th>Evidence (the reason, in plain words)</th></tr></thead><tbody>" + compRows +
        "</tbody></table></div></div>" +
      '<div class="panel" style="margin-top:16px"><h2>Next-action queue — fix these first</h2>' +
        '<p class="panel-sub">One fix per problem record, ranked by expected pipeline value affected ' +
        '(deal value × stage probability; for a duplicate company, the open pipeline whose history is split). ' +
        "Merges happen on Data Integrity with a preview — nothing here deletes silently.</p>" +
        '<div class="table-wrap" style="box-shadow:none"><table><thead><tr><th>#</th><th>Record + reason</th>' +
        "<th>Owner</th><th>Expected value affected</th><th>Fix</th></tr></thead><tbody>" + queueRows +
        "</tbody></table></div></div>" +
      '<div class="grid-2" style="margin-top:16px"><div class="panel"><h2>Field completeness by field</h2>' +
        '<p class="panel-sub">Required fields only, published in Method &amp; Rules. Open deals only — closed deals no longer need hygiene.</p>' +
        '<div class="table-wrap" style="box-shadow:none"><table><thead><tr><th>Record</th><th>Field</th>' +
        "<th>Filled</th><th>%</th></tr></thead><tbody>" + fieldRows + "</tbody></table></div></div>" +
      '<div class="panel"><h2>Hygiene by owner</h2>' +
        '<p class="panel-sub">Hygiene with a name on it. Clean owners prove the standard is achievable, not theoretical.</p>' +
        '<div class="table-wrap" style="box-shadow:none"><table><thead><tr><th>Owner</th><th>Open</th>' +
        "<th>Missing/overdue next step</th><th>Stale</th><th>Pipeline</th></tr></thead><tbody>" + ownerRows +
        "</tbody></table></div></div></div>";
  }

  function renderMethod() {
    var f = D.forecast(data);
    var m = compute(data);
    var weights = Object.keys(D.RISK_WEIGHTS).map(function (k) {
      return "<tr><td>" + D.FACTOR_LABELS[k] + "</td><td><b>" + D.RISK_WEIGHTS[k] + "</b></td><td>" +
        { stageAge: "0 at half the stage SLA, half weight at SLA, full at 1.5× SLA. SLA: Prospecting 14d, Qualification 21d, Proposal 21d, Negotiation 30d.",
          nextStep: "No next step = 25. Overdue = 15 + 3 per day overdue (cap 25). Due today = 6. Future = 0.",
          closePushes: "5 points per close-date push, cap 15.",
          singleThreaded: "1 stakeholder = 15, 2 = 7, 3 or more = 0.",
          amountOutlier: "0 up to 1.5× median open deal, linear to 10 at 3× median.",
          ownerOverload: "5 points per open deal above capacity " + D.OWNER_CAPACITY + ", cap 10." }[k] + "</td></tr>";
    }).join("");
    $("#view-method").innerHTML =
      '<div class="verdict"><div class="verdict-kicker">Method &amp; Rules — defend every number</div>' +
        '<div class="verdict-main">Most CRMs record the past. This one scores deal risk with evidence, enforces ' +
          "stage gates, and ranks today's actions by money at risk.</div>" +
        '<div class="verdict-sub">Built by Surya Kushal Ganti (1.5 years of experience) as a clean-room portfolio ' +
          "project. All data is fictional. The judgement is the point: transparent formulas over black-box scores.</div></div>" +
      '<div class="settings-stack">' +
      panel("1 · The 30-second read", "How to read this CRM.",
        "<p class='method-p'><b>Today</b> is the landing page: verdict, money at risk, named problem, ranked action queue. " +
        "<b>Forecast</b> shows commit / weighted / risk-adjusted / best case and why they differ. " +
        "<b>Data Integrity</b> shows duplicates, gate violations, import decisions, permissions and audit. " +
        "<b>RevOps Hygiene</b> scores whether the data can be trusted at all, with a ranked fix queue. " +
        "Kanban, companies, contacts, tasks and reports remain for record-keeping.</p>") +
      panel("2 · Deal Risk Score (0–100, higher = riskier)", "Published weights. No black box, no “AI score”.",
        '<div class="table-wrap" style="box-shadow:none"><table><thead><tr><th>Factor</th><th>Max points</th><th>Rule</th></tr></thead><tbody>' +
        weights + "</tbody></table></div>" +
        "<p class='method-p'>Bands: <b>Healthy under 35 · Watch 35–59 · High 60+</b>. Every deal shows its evidence string " +
        "(for example: “next step 4d overdue (+24); 1 stakeholder engaged (+15)”), so a manager can disagree with a factor, not just a number. " +
        "Weights are judgement, stated openly — a real team would recalibrate them against its own win/loss history.</p>") +
      panel("3 · Ranked action queue", "What to do today, in order.",
        "<p class='method-p'><b>Expected value at risk = deal value × stage probability × risk ÷ 100.</b> " +
        "It ranks by forecast money endangered, not by deal size alone: a $48k deal at risk 74 outranks a healthy $61k deal. " +
        "The action text comes from the deal's largest risk factor.</p>") +
      panel("4 · Forecast — four numbers, four meanings", "Commit is a promise; best case is a ceiling; never quote one without the other.",
        "<p class='method-p'><b>Commit</b> = Negotiation deals with risk under 40, at full value (" + money(f.commit) + ", " + f.commitDeals + " deals).<br>" +
        "<b>Weighted</b> = SUM(value × stage probability) (" + money(f.weighted) + "). Stage probabilities: Prospecting 10%, Qualification 25%, Proposal 50%, Negotiation 75%.<br>" +
        "<b>Risk-adjusted</b> = SUM(value × smoothed derived stage win-rate × (1 − 0.5 × risk ÷ 100)) (" + money(f.riskAdjusted) + ").<br>" +
        "<b>Best case</b> = Proposal + Negotiation at full value (" + money(f.best) + ", " + f.bestDeals + " deals).<br>" +
        "Open pipeline is " + money(m.openPipeline) + " across " + m.openDeals + " deals. Top-3 concentration is " +
        Math.round(f.top3Share * 100) + "% — flagged because concentrated forecasts break on one slip.</p>") +
      panel("5 · Derived stage win-rates (not guessed)", "From stage history, with the sample size always shown.",
        "<p class='method-p'><b>Raw rate = won deals that reached the stage ÷ closed deals that reached it.</b> " +
        "Lost deals record the stage they died in, so the denominator is honest. With only " +
        f.rates[0].closedReached + " closed deals in this fictional dataset the raw rate is noisy, so the forecast uses " +
        "<b>Laplace smoothing: (won + 1) ÷ (closed + 2)</b>, which pulls small samples toward 50% instead of pretending certainty. " +
        "Caveat stated plainly: at this n, derived rates are a calibration check, not truth. A production version needs hundreds of closed deals per stage.</p>") +
      panel("6 · Stage gates", "A stage is earned, not claimed.",
        "<p class='method-p'><b>Qualification</b> requires a named contact and a next step. " +
        "<b>Proposal</b> requires amount above $0, a close date, and a next step. " +
        "<b>Negotiation</b> requires a current (not overdue) next step, at least 2 stakeholders, and an amount. " +
        "<b>Won</b> requires an amount. Drag-and-drop enforces these live and explains blocks in plain words; " +
        "existing violations are listed on Data Integrity instead of being hidden.</p>") +
      panel("7 · Duplicate detection &amp; merge", "Fuzzy matching with a preview, never silent deletion.",
        "<p class='method-p'>Names are normalised (lowercase, punctuation removed, Inc/Ltd/Co-type suffixes stripped). " +
        "<b>Similarity = max(token Jaccard, 1 − Levenshtein distance ÷ longer length)</b>, threshold 72%. " +
        "Jaccard catches word-order/suffix variants; edit distance catches typos. Merge preview shows field-by-field survivorship " +
        "and exactly which contacts/deals re-point before anything changes. Two duplicate pairs are seeded deliberately in the fictional data.</p>") +
      panel("8 · Import dry-run", "Decide every row before committing any row.",
        "<p class='method-p'>Each CSV row is validated (required company, whole-number employees, email shape) and matched against existing companies: " +
        "<b>95%+ = skip-duplicate, 72–95% = human review, below = create, invalid = error</b> with a plain-words reason. " +
        "Commit adds create rows only. Nothing is imported during the dry-run.</p>") +
      panel("9 · RevOps hygiene score", "No forecast or AI layer on dirty data.",
        "<p class='method-p'><b>Hygiene = completeness 40 + duplicate-free 20 + next-step discipline 25 + freshness 15.</b> " +
        "Completeness counts published required fields (companies: name/industry/city/employees/status; contacts: name/role/company/email/lifecycle; " +
        "open deals: title/company/contact/owner/amount/close date/next step) — " + D.hygiene(data).filledTotal + " of " +
        D.hygiene(data).requiredTotal + " filled here. Duplicate-free = 20 × (1 − duplicate pairs ÷ company+contact records). " +
        "Next-step discipline = share of open deals whose next step exists and is not overdue. Freshness = share of open deals neither " +
        "inactive " + D.STALE_ACTIVITY_DAYS + "+ days nor past stage-age SLA. Bands: <b>85+ Healthy · 70–84 Watch · under 70 At risk</b> " +
        "(this dataset: " + D.hygiene(data).score + ", " + D.hygiene(data).band + "). The fix queue ranks one action per problem record by " +
        "expected pipeline value affected, so RevOps works the expensive rot first. Caveat: weights are stated judgement, and completeness " +
        "only proves fields are filled — never that they are true.</p>") +
      panel("10 · Permissions &amp; audit", "View-as role is enforced in the demo, not just drawn.",
        "<p class='method-p'>Admin and Sales Manager see all records and can merge/import/export. Sales Rep sees own deals only " +
        "(Today, Forecast and Deals are scoped; risk context and win-rates stay global) and cannot merge, import or export. " +
        "Marketing can view and export but cannot create or move deals. Every stage move, blocked gate, merge and import appends to the audit log. " +
        "In production this must be enforced server-side (see Roadmap in README) — browser enforcement is a demo of the rules, not security.</p>") +
      panel("11 · Assumptions &amp; caveats", "What could be wrong, said out loud.",
        "<p class='method-p'>• All companies, people and amounts are fictional; dates are offsets from today so the demo always looks alive.<br>" +
        "• Risk weights, stage SLAs and owner capacity (" + D.OWNER_CAPACITY + ") are stated judgement, not fitted coefficients.<br>" +
        "• Derived win-rates rest on " + f.rates[0].closedReached + " closed deals — directionally useful, statistically thin.<br>" +
        "• Risk haircut (half the score) is a discount convention, not a probability.<br>" +
        "• Demo state lives in browser localStorage; users can diverge. The production step is a real backend (example in README Roadmap) with server-side validation, auth and row-level security.<br>" +
        "• Single-threaded counts stakeholders recorded on the deal; unrecorded relationships are invisible to any CRM.</p>") +
      panel("12 · Reproduce it", "Every number on screen is computed by tested pure functions.",
        "<p class='method-p'><span class='mono'>node scripts/verify.mjs</span> — data integrity, headline reconciliation " +
        "(" + m.openDeals + " open deals, " + money(m.openPipeline) + " pipeline, " + money(m.weightedForecast) + " weighted), " +
        "risk/forecast/gate/dedupe assertions and a clean-room scan.<br>" +
        "<span class='mono'>node scripts/test.mjs</span> — unit tests for risk bounds and weights, stage gates, fuzzy matching, " +
        "merge preview, import decisions, hygiene score/queue, permissions and forecast ordering.<br>" +
        "UI, tests and verify all call the same <span class='mono'>js/decision.js</span> and <span class='mono'>js/metrics.js</span> functions.</p>") +
      panel("13 · Two-minute defence", "If you cannot say this plainly, the feature does not ship.",
        "<p class='method-p'>“Most CRMs record the past. Mine tells you which deals are lying: a transparent risk score with evidence per deal, " +
        "stage gates so Proposal and Negotiation are earned, a forecast that separates commit from best case and derives win-rates from stage history " +
        "with the sample size shown, duplicate detection with merge preview, import dry-run, a RevOps hygiene score with a ranked fix queue, and role-scoped views with an audit log. " +
        "The schema shows how it becomes multi-user safely. All data is fictional; the formulas are published on this page.”</p>") +
      "</div>";
  }

  /* ---------- Shell ---------- */
  function viewMeta(view) {
    var m = compute(data);
    var dueNow = data.tasks.filter(function (x) { return !x.done && x.dueOffset <= 0; }).length;
    var quotes = data.deals.filter(function (d) { return ["proposal","negotiation","won"].indexOf(d.stage) !== -1; }).length;
    var fc = D.forecast(scopedData(), data);
    var meta = {
      today: money(fc.atRiskValue) + " at risk · commit " + money(fc.commit) + " · " + dueNow + " tasks due now",
      forecast: "Commit " + money(fc.commit) + " · risk-adjusted " + money(fc.riskAdjusted) + " · best " + money(fc.best),
      integrity: D.findDuplicates(data.companies, function (c) { return c.name; }).length + " duplicate pairs · " +
        D.gateViolations(data).length + " gate violations",
      hygiene: (function () { var hh = D.hygiene(scopedData());
        return "Score " + hh.score + "/100 (" + hh.band + ") · " + hh.queue.length + " fixes queued"; })(),
      method: "Risk weights, forecast formulas, gates, dedupe, hygiene, caveats, reproduce steps",
      dashboard: m.openDeals + " open deals · " + money(m.openPipeline) + " open pipeline · " + dueNow + " tasks due now",
      deals: data.deals.length + " deals · " + m.openDeals + " open · " + money(m.weightedForecast) + " weighted forecast",
      companies: data.companies.length + " companies · " + data.companies.filter(function(c){return c.status==="Customer";}).length + " customers",
      contacts: data.contacts.length + " contacts across " + data.companies.length + " companies",
      tasks: dueNow + " due now · " + data.tasks.filter(function(x){return !x.done;}).length + " open · " + data.tasks.filter(function(x){return x.done;}).length + " done",
      quotes: quotes + " quotes from proposal, negotiation and won deals",
      reports: m.totalDeals + " deals · " + pct(m.winRate) + " win rate · " + money(m.weightedForecast) + " weighted",
      leads: data.leads.length + " leads · " + data.leads.filter(function(l){return l.status==="New";}).length + " new",
      newsletter: data.subscribers.filter(function(s){return s.status==="Subscribed";}).length + " subscribed · " + data.subscribers.length + " total",
      careers: data.applications.length + " applications in pipeline",
      settings: data.owners.length + " owners · " + data.pipelines.length + " pipelines",
      privacy: "Consent, retention and sign-in security"
    };
    return meta[view] || "";
  }
  function syncTopbar() {
    $("#viewCrumb").textContent = TITLES[state.view][0];
    $("#viewTitle").textContent = TITLES[state.view][0];
    $("#viewSubtitle").textContent = TITLES[state.view][1];
    $("#viewMeta").textContent = viewMeta(state.view);
  }
  function closeMobileNav() {
    $("#sidebar").classList.remove("open");
    $("#sidebarScrim").hidden = true;
    $("#menuBtn").setAttribute("aria-expanded", "false");
    $("#menuBtn").setAttribute("aria-label", "Open navigation");
  }
  function switchView(view) {
    if (!TITLES[view]) view = "today";
    state.view = view;
    if (location.hash !== "#" + view) {
      try { history.replaceState(null, "", "#" + view); } catch (e) { location.hash = view; }
    }
    $all(".nav-item").forEach(function (n) { n.classList.toggle("active", n.getAttribute("data-view") === view); });
    $all(".view").forEach(function (s) { s.classList.toggle("active", s.id === "view-" + view); });
    syncTopbar();
    closeMobileNav();
    var activeNav = $('.nav-item[data-view="' + view + '"]');
    if (activeNav && activeNav.scrollIntoView) activeNav.scrollIntoView({ block: "nearest", behavior: "smooth" });
    var main = $(".main"); if (main) main.scrollTo({ top: 0, behavior: "smooth" });
  }
  function renderAll() {
    renderToday(); renderForecast(); renderIntegrity(); renderHygiene(); renderMethod();
    renderDashboard(); renderDeals(); renderCompanies();
    renderContacts(); renderTasks(); renderQuotes(); renderReports();
    renderLeads(); renderNewsletter(); renderCareers();
    renderSettings(); renderPrivacy(); renderNotifications();
    var newLeads = data.leads.filter(function (l) { return l.status === "New"; }).length;
    var lb = $("#leadBadge"); if (lb) { lb.textContent = newLeads; lb.style.display = newLeads ? "" : "none"; }
    var openTasks = data.tasks.filter(function (t) { return !t.done && t.dueOffset <= 0; }).length;
    var badgeEl = $("#taskBadge");
    badgeEl.textContent = openTasks; badgeEl.style.display = openTasks ? "" : "none";
    syncTopbar();
  }

  $all(".nav-item").forEach(function (n) {
    n.addEventListener("click", function () { switchView(n.getAttribute("data-view")); });
  });
  var COLLAPSE_KEY = "pipeline-crm-sidebar-collapsed";
  function setCollapsed(collapsed) {
    document.body.classList.toggle("sidebar-collapsed", collapsed);
    var btn = $("#collapseBtn");
    btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
    btn.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
    btn.title = (collapsed ? "Expand sidebar" : "Collapse sidebar") + "  [";
    try { localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0"); } catch (e) {}
  }
  try { if (localStorage.getItem(COLLAPSE_KEY) === "1") setCollapsed(true); } catch (e) {}
  $("#collapseBtn").addEventListener("click", function () {
    setCollapsed(!document.body.classList.contains("sidebar-collapsed"));
  });
  $("#menuBtn").addEventListener("click", function () {
    var open = $("#sidebar").classList.toggle("open");
    $("#sidebarScrim").hidden = !open;
    this.setAttribute("aria-expanded", open ? "true" : "false");
    this.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  });
  $("#sidebarScrim").addEventListener("click", closeMobileNav);
  window.addEventListener("resize", function () { if (window.innerWidth > 860) closeMobileNav(); });
  $("#searchTrigger").addEventListener("click", openSearch);
  $("#bellBtn").addEventListener("click", function () { var pn = $("#notifPanel"); pn.hidden = !pn.hidden; renderNotifications(); });
  $("#newRecordBtn").addEventListener("click", openCreate);
  $("#createClose").addEventListener("click", function () { $("#createBackdrop").hidden = true; });
  $("#createBackdrop").addEventListener("click", function (e) { if (e.target === this) this.hidden = true; });
  $("#resetDemo").addEventListener("click", function () { try { localStorage.removeItem(LS_KEY); } catch (e) {} location.reload(); });
  $("#searchBackdrop").addEventListener("click", function (e) { if (e.target === this) closeSearch(); });
  $("#globalSearchInput").addEventListener("input", function (e) { renderSearchResults(e.target.value); });
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openSearch(); }
    if (e.key === "Escape") { closeSearch(); closeDrawer(); $("#notifPanel").hidden = true; $("#createBackdrop").hidden = true; closeMobileNav(); }
    if (e.key === "[" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) {
      setCollapsed(!document.body.classList.contains("sidebar-collapsed"));
    }
  });

  var viewAs = $("#viewAsSelect");
  if (viewAs) viewAs.addEventListener("change", function () {
    var parts = viewAs.value.split(":");
    state.role = parts[0];
    if (parts[1]) state.asOwner = parts[1];
    audit("role.view_as", D.ROLES[state.role].label,
      state.role === "rep" ? "Scoped to own records (" + state.asOwner + ")" : "Scope: " + D.ROLES[state.role].scope);
    persist(); renderAll();
    toast("Viewing as " + D.ROLES[state.role].label +
      (state.role === "rep" ? " (" + state.asOwner + ", own records only)" : ""));
  });
  window.addEventListener("hashchange", function () {
    var v = location.hash.replace("#", "");
    if (TITLES[v] && v !== state.view) switchView(v);
  });
  var initialView = location.hash.replace("#", "");
  renderAll();
  switchView(TITLES[initialView] ? initialView : "today");
})();
