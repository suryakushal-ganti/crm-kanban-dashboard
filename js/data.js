/* Fictional demo data only. Every company, person and amount below was invented
   for this portfolio project. Dates for tasks/deals are day-offsets from "today"
   so the demo always shows a realistic Today / Overdue / Upcoming mix. */
(function (root) {
  "use strict";

  var STAGES = [
    { id: "prospecting",   label: "Prospecting",   probability: 0.10, color: "#38bdf8" },
    { id: "qualification", label: "Qualification", probability: 0.25, color: "#818cf8" },
    { id: "proposal",      label: "Proposal",      probability: 0.50, color: "#c084fc" },
    { id: "negotiation",   label: "Negotiation",   probability: 0.75, color: "#fbbf24" },
    { id: "won",           label: "Won",           probability: 1.00, color: "#34d399" },
    { id: "lost",          label: "Lost",          probability: 0.00, color: "#fb7185" }
  ];

  var OWNERS = ["Ava Chen", "Marco Ruiz", "Priya Nair", "Jordan Lee"];

  var COMPANIES = [
    { id: "c01", name: "Northwind Logistics",   industry: "Logistics",    city: "Austin",    employees: 420,  status: "Customer" },
    { id: "c02", name: "Bluepeak Software",     industry: "SaaS",         city: "Denver",    employees: 180,  status: "Prospect" },
    { id: "c03", name: "Harborview Retail",     industry: "Retail",       city: "Seattle",   employees: 950,  status: "Customer" },
    { id: "c04", name: "Summit Health Group",   industry: "Healthcare",   city: "Chicago",   employees: 2600, status: "Prospect" },
    { id: "c05", name: "Fernwood Manufacturing",industry: "Manufacturing",city: "Cleveland", employees: 740,  status: "Prospect" },
    { id: "c06", name: "Lumen Energy",          industry: "Energy",       city: "Houston",   employees: 1300, status: "Customer" },
    { id: "c07", name: "Atlas Financial",       industry: "Finance",      city: "New York",  employees: 3100, status: "Prospect" },
    { id: "c08", name: "Meadowbrook Foods",     industry: "Food & Bev",   city: "Portland",  employees: 260,  status: "Prospect" },
    { id: "c09", name: "Vertex Robotics",       industry: "Robotics",     city: "Boston",    employees: 390,  status: "Customer" },
    { id: "c10", name: "Cedarline Education",   industry: "Education",    city: "Phoenix",   employees: 610,  status: "Prospect" },
    { id: "c11", name: "Orbit Media",           industry: "Media",        city: "Los Angeles",employees: 150, status: "Prospect" },
    { id: "c12", name: "Stonebridge Legal",     industry: "Legal",        city: "Atlanta",   employees: 220,  status: "Customer" },
    { id: "c13", name: "Pioneer Agritech",      industry: "Agriculture",  city: "Fresno",    employees: 480,  status: "Prospect" },
    { id: "c14", name: "Silverline Travel",     industry: "Travel",       city: "Miami",     employees: 330,  status: "Prospect" },
    /* Two deliberate near-duplicates (fictional) so the Data Integrity page
       has real duplicates to detect, preview and merge. No deals attached,
       so pipeline totals are unaffected. */
    { id: "c15", name: "Northwind Logistic",    industry: "Logistics",    city: "Austin",    employees: 415,  status: "Prospect" },
    { id: "c16", name: "BluePeak Software Inc", industry: "SaaS",         city: "Denver",    employees: 180,  status: "Prospect" }
  ];

  var CONTACTS = [
    { id: "p01", name: "Elena Brooks",  role: "VP Operations",     companyId: "c01", email: "elena@northwind.example",  lifecycle: "Customer" },
    { id: "p02", name: "Tom Alvarez",   role: "Head of IT",        companyId: "c01", email: "tom@northwind.example",    lifecycle: "Customer" },
    { id: "p03", name: "Grace Liu",     role: "Product Lead",      companyId: "c02", email: "grace@bluepeak.example",   lifecycle: "MQL" },
    { id: "p04", name: "Sam Whitaker",  role: "CTO",               companyId: "c02", email: "sam@bluepeak.example",     lifecycle: "SQL" },
    { id: "p05", name: "Nora Fields",   role: "Store Ops Manager", companyId: "c03", email: "nora@harborview.example",  lifecycle: "Customer" },
    { id: "p06", name: "Dev Patel",     role: "Digital Director",  companyId: "c03", email: "dev@harborview.example",   lifecycle: "Customer" },
    { id: "p07", name: "Ruth Coleman",  role: "CIO",               companyId: "c04", email: "ruth@summithealth.example",lifecycle: "SQL" },
    { id: "p08", name: "Igor Petrov",   role: "Plant Manager",     companyId: "c05", email: "igor@fernwood.example",    lifecycle: "MQL" },
    { id: "p09", name: "Mia Torres",    role: "Procurement Lead",  companyId: "c05", email: "mia@fernwood.example",     lifecycle: "Lead" },
    { id: "p10", name: "Owen Hughes",   role: "Grid Analytics Mgr",companyId: "c06", email: "owen@lumen.example",       lifecycle: "Customer" },
    { id: "p11", name: "Sara Kim",      role: "Risk Analyst",      companyId: "c07", email: "sara@atlasfin.example",    lifecycle: "SQL" },
    { id: "p12", name: "Leo Martin",    role: "VP Finance",        companyId: "c07", email: "leo@atlasfin.example",     lifecycle: "MQL" },
    { id: "p13", name: "Ana Souza",     role: "Supply Chain Lead", companyId: "c08", email: "ana@meadowbrook.example",  lifecycle: "Lead" },
    { id: "p14", name: "Ben Carter",    role: "Engineering Dir.",  companyId: "c09", email: "ben@vertex.example",       lifecycle: "Customer" },
    { id: "p15", name: "Ivy Zhang",     role: "Admissions Head",   companyId: "c10", email: "ivy@cedarline.example",    lifecycle: "MQL" },
    { id: "p16", name: "Noah Reed",     role: "Content Strategist",companyId: "c11", email: "noah@orbitmedia.example",  lifecycle: "Lead" },
    { id: "p17", name: "Clara Jensen",  role: "Managing Partner",  companyId: "c12", email: "clara@stonebridge.example",lifecycle: "Customer" },
    { id: "p18", name: "Hugo Silva",    role: "Field Ops Manager", companyId: "c13", email: "hugo@pioneeragri.example", lifecycle: "SQL" },
    { id: "p19", name: "Tara Nguyen",   role: "Revenue Manager",   companyId: "c14", email: "tara@silverline.example",  lifecycle: "MQL" },
    { id: "p20", name: "Paul Meyer",    role: "IT Manager",        companyId: "c06", email: "paul@lumen.example",       lifecycle: "Customer" },
    { id: "p21", name: "Elena Brook",   role: "VP Operations",     companyId: "c15", email: "elena.brook@northwind.example", lifecycle: "Lead" },
    { id: "p22", name: "Grace Lui",     role: "Product Lead",      companyId: "c16", email: "grace.lui@bluepeak.example",    lifecycle: "Lead" }
  ];

  /* value in USD; closeOffset = days from today */
  var DEALS = [
    { id: "d01", title: "Fleet tracking rollout",     companyId: "c01", contactId: "p01", owner: "Ava Chen",   stage: "negotiation",   value: 86000,  ageDays: 34, closeOffset: 9 },
    { id: "d02", title: "Warehouse analytics pilot",  companyId: "c01", contactId: "p02", owner: "Marco Ruiz", stage: "proposal",      value: 42000,  ageDays: 21, closeOffset: 18 },
    { id: "d03", title: "Platform subscription",      companyId: "c02", contactId: "p04", owner: "Priya Nair", stage: "qualification", value: 58000,  ageDays: 12, closeOffset: 30 },
    { id: "d04", title: "Onboarding automation",      companyId: "c02", contactId: "p03", owner: "Jordan Lee", stage: "prospecting",   value: 24000,  ageDays: 5,  closeOffset: 45 },
    { id: "d05", title: "Store reporting suite",      companyId: "c03", contactId: "p06", owner: "Ava Chen",   stage: "won",           value: 67000,  ageDays: 52, closeOffset: -6 },
    { id: "d06", title: "Inventory sync add-on",      companyId: "c03", contactId: "p05", owner: "Marco Ruiz", stage: "proposal",      value: 31000,  ageDays: 16, closeOffset: 14 },
    { id: "d07", title: "Patient flow dashboard",     companyId: "c04", contactId: "p07", owner: "Priya Nair", stage: "negotiation",   value: 124000, ageDays: 47, closeOffset: 7 },
    { id: "d08", title: "Compliance reporting",       companyId: "c04", contactId: "p07", owner: "Jordan Lee", stage: "qualification", value: 48000,  ageDays: 19, closeOffset: 36 },
    { id: "d09", title: "Production line monitoring", companyId: "c05", contactId: "p08", owner: "Marco Ruiz", stage: "proposal",      value: 79000,  ageDays: 28, closeOffset: 21 },
    { id: "d10", title: "Supplier portal",            companyId: "c05", contactId: "p09", owner: "Ava Chen",   stage: "prospecting",   value: 36000,  ageDays: 8,  closeOffset: 52 },
    { id: "d11", title: "Grid load forecasting",      companyId: "c06", contactId: "p10", owner: "Priya Nair", stage: "won",           value: 98000,  ageDays: 63, closeOffset: -12 },
    { id: "d12", title: "Field crew scheduling",      companyId: "c06", contactId: "p20", owner: "Jordan Lee", stage: "negotiation",   value: 54000,  ageDays: 31, closeOffset: 11 },
    { id: "d13", title: "Risk reporting automation",  companyId: "c07", contactId: "p11", owner: "Ava Chen",   stage: "qualification", value: 112000, ageDays: 24, closeOffset: 40 },
    { id: "d14", title: "Finance close workflow",     companyId: "c07", contactId: "p12", owner: "Marco Ruiz", stage: "lost",          value: 69000,  ageDays: 58, closeOffset: -9 },
    { id: "d15", title: "Cold-chain tracking",        companyId: "c08", contactId: "p13", owner: "Priya Nair", stage: "prospecting",   value: 29000,  ageDays: 6,  closeOffset: 48 },
    { id: "d16", title: "Robot fleet telemetry",      companyId: "c09", contactId: "p14", owner: "Jordan Lee", stage: "proposal",      value: 91000,  ageDays: 26, closeOffset: 16 },
    { id: "d17", title: "Maintenance alerts",         companyId: "c09", contactId: "p14", owner: "Ava Chen",   stage: "won",           value: 47000,  ageDays: 44, closeOffset: -18 },
    { id: "d18", title: "Admissions funnel CRM",      companyId: "c10", contactId: "p15", owner: "Marco Ruiz", stage: "qualification", value: 38000,  ageDays: 15, closeOffset: 33 },
    { id: "d19", title: "Campaign analytics",         companyId: "c11", contactId: "p16", owner: "Priya Nair", stage: "lost",          value: 22000,  ageDays: 39, closeOffset: -4 },
    { id: "d20", title: "Matter intake automation",   companyId: "c12", contactId: "p17", owner: "Jordan Lee", stage: "negotiation",   value: 61000,  ageDays: 37, closeOffset: 5 },
    { id: "d21", title: "Crop yield dashboard",       companyId: "c13", contactId: "p18", owner: "Ava Chen",   stage: "proposal",      value: 44000,  ageDays: 18, closeOffset: 24 },
    { id: "d22", title: "Irrigation alerts",          companyId: "c13", contactId: "p18", owner: "Marco Ruiz", stage: "prospecting",   value: 19000,  ageDays: 4,  closeOffset: 55 },
    { id: "d23", title: "Dynamic pricing pilot",      companyId: "c14", contactId: "p19", owner: "Priya Nair", stage: "qualification", value: 73000,  ageDays: 22, closeOffset: 38 },
    { id: "d24", title: "Booking funnel analytics",   companyId: "c14", contactId: "p19", owner: "Jordan Lee", stage: "lost",          value: 34000,  ageDays: 49, closeOffset: -15 }
  ];


  /* Decision-layer fields per deal (fictional, seeded by hand so the demo
     always shows the same risk picture): days in current stage, dated next
     step (null = none recorded), close-date pushes, stakeholders engaged,
     days since last activity. Closed deals get neutral values. */
  var DEAL_SIGNALS = {
    d01: [12, "Send revised quote", 0, 1, 3, 1],
    d02: [24, "Pilot scope sign-off", -3, 2, 1, 4],
    d03: [9, "Discovery readout", 2, 0, 2, 2],
    d04: [5, "Intro call", -1, 0, 1, 6],
    d06: [18, "Follow up on proposal", -2, 1, 2, 3],
    d07: [19, "CIO negotiation review", 0, 3, 1, 2],
    d08: [26, null, null, 2, 1, 11],
    d09: [27, "Plant walkthrough", 3, 1, 2, 5],
    d10: [8, null, null, 0, 1, 8],
    d12: [8, "Pilot plan review", 1, 0, 3, 1],
    d13: [24, "Security questionnaire", -4, 2, 1, 9],
    d15: [6, "Intro call with Ana Souza", 3, 0, 1, 3],
    d16: [11, "Telemetry demo", 2, 1, 2, 2],
    d18: [15, null, null, 1, 1, 12],
    d20: [16, "Contract redlines", 1, 2, 2, 1],
    d21: [9, "Scope + case study", 5, 0, 2, 4],
    d22: [4, "Irrigation intro call", 6, 0, 1, 4],
    d23: [13, "Pricing review", 6, 1, 1, 6]
  };
  DEALS.forEach(function (d) {
    var sig = DEAL_SIGNALS[d.id] || [d.ageDays, null, null, 0, 2, 0];
    d.stageAgeDays = sig[0]; d.nextStep = sig[1]; d.nextStepDueOffset = sig[2];
    d.closePushes = sig[3]; d.stakeholders = sig[4]; d.lastActivityDays = sig[5];
  });

  /* Stage history: every stage each deal has entered, so stage win-rates
     are derived from history instead of guessed. Lost deals record the
     stage they died in (d14 Negotiation, d19 Qualification, d24 Proposal). */
  var LOST_AT = { d14: "negotiation", d19: "qualification", d24: "proposal" };
  var STAGE_ORDER = ["prospecting", "qualification", "proposal", "negotiation", "won"];
  var STAGE_HISTORY = [];
  DEALS.forEach(function (d) {
    var endStage = d.stage === "lost" ? LOST_AT[d.id] : d.stage;
    var endIdx = STAGE_ORDER.indexOf(endStage);
    for (var i = 0; i <= endIdx; i++) {
      STAGE_HISTORY.push({
        dealId: d.id, stage: STAGE_ORDER[i],
        enteredDaysAgo: Math.max(0, d.ageDays - i * 9),
        outcome: i === endIdx ? (d.stage === "lost" ? "lost" : d.stage === "won" ? "won" : "current") : "advanced"
      });
    }
    if (d.stage === "lost") {
      STAGE_HISTORY.push({ dealId: d.id, stage: "lost", enteredDaysAgo: Math.max(0, -d.closeOffset), outcome: "lost" });
    }
  });

  /* Forecast snapshots + audit log (fictional seed; the app appends real
     demo entries when deals move, gates block, merges/imports happen). */
  var FORECAST_SNAPSHOTS = [
    { when: "4 weeks ago", commit: 142000, best: 498000, riskAdjusted: 398000, note: "Quarter start baseline" },
    { when: "2 weeks ago", commit: 186000, best: 565000, riskAdjusted: 441000, note: "Two proposals advanced" },
    { when: "Last week", commit: 201000, best: 612000, riskAdjusted: 472000, note: "Summit close pushed again; excluded from commit" }
  ];
  var AUDIT_LOG = [
    { when: "2h ago", actor: "Ava Chen", action: "deal.stage_changed", record: "Fleet tracking rollout", detail: "Proposal -> Negotiation" },
    { when: "4h ago", actor: "Priya Nair", action: "deal.close_pushed", record: "Patient flow dashboard", detail: "Close date pushed (3rd push)" },
    { when: "Yesterday", actor: "Marco Ruiz", action: "deal.stage_changed", record: "Production line monitoring", detail: "Qualification -> Proposal" },
    { when: "Yesterday", actor: "System", action: "gate.blocked", record: "Compliance reporting", detail: "No next step recorded for Qualification deal" },
    { when: "2 days ago", actor: "Priya Nair", action: "deal.stage_changed", record: "Dynamic pricing pilot", detail: "Prospecting -> Qualification" },
    { when: "3 days ago", actor: "Marco Ruiz", action: "import.dry_run", record: "Cedarline contacts", detail: "12 rows: 10 create, 2 skip-duplicate, 0 errors" }
  ];

  /* dueOffset = days from today (negative = overdue) */
  var TASKS = [
    { id: "t01", title: "Send revised quote to Elena Brooks",      owner: "Ava Chen",   dueOffset: 0,  priority: "High",   done: false, dealId: "d01" },
    { id: "t02", title: "Prepare negotiation brief for Summit",    owner: "Priya Nair", dueOffset: 0,  priority: "High",   done: false, dealId: "d07" },
    { id: "t03", title: "Follow up on inventory sync proposal",    owner: "Marco Ruiz", dueOffset: -2, priority: "Medium", done: false, dealId: "d06" },
    { id: "t04", title: "Chase security questionnaire — Atlas",    owner: "Ava Chen",   dueOffset: -4, priority: "High",   done: false, dealId: "d13" },
    { id: "t05", title: "Demo prep: robot fleet telemetry",        owner: "Jordan Lee", dueOffset: 2,  priority: "Medium", done: false, dealId: "d16" },
    { id: "t06", title: "Intro call with Ana Souza",               owner: "Priya Nair", dueOffset: 3,  priority: "Low",    done: false, dealId: "d15" },
    { id: "t07", title: "Contract redlines — Stonebridge",         owner: "Jordan Lee", dueOffset: 1,  priority: "High",   done: false, dealId: "d20" },
    { id: "t08", title: "Discovery call notes — Bluepeak",         owner: "Priya Nair", dueOffset: -1, priority: "Medium", done: true,  dealId: "d03" },
    { id: "t09", title: "Send case study to Hugo Silva",           owner: "Ava Chen",   dueOffset: 5,  priority: "Low",    done: false, dealId: "d21" },
    { id: "t10", title: "Pricing review — Silverline pilot",       owner: "Priya Nair", dueOffset: 6,  priority: "Medium", done: false, dealId: "d23" },
    { id: "t11", title: "Kickoff scheduled — Harborview suite",    owner: "Ava Chen",   dueOffset: -7, priority: "Medium", done: true,  dealId: "d05" },
    { id: "t12", title: "Update forecast notes for Q review",      owner: "Marco Ruiz", dueOffset: 4,  priority: "Low",    done: false, dealId: null }
  ];

  var ACTIVITIES = [
    { id: "a01", text: "Ava Chen moved Fleet tracking rollout to Negotiation", when: "2h ago",  kind: "stage" },
    { id: "a02", text: "Priya Nair logged a call with Ruth Coleman (Summit Health Group)", when: "4h ago", kind: "call" },
    { id: "a03", text: "Jordan Lee created task: Contract redlines — Stonebridge", when: "6h ago", kind: "task" },
    { id: "a04", text: "Marco Ruiz sent proposal for Production line monitoring", when: "Yesterday", kind: "email" },
    { id: "a05", text: "Grid load forecasting marked Won — $98,000", when: "Yesterday", kind: "won" },
    { id: "a06", text: "Ava Chen added contact Elena Brooks (Northwind Logistics)", when: "2 days ago", kind: "contact" },
    { id: "a07", text: "Priya Nair moved Dynamic pricing pilot to Qualification", when: "2 days ago", kind: "stage" },
    { id: "a08", text: "Store reporting suite marked Won — $67,000", when: "3 days ago", kind: "won" },
    { id: "a09", text: "Marco Ruiz imported 12 contacts for Cedarline Education", when: "3 days ago", kind: "import" },
    { id: "a10", text: "Jordan Lee scheduled demo with Vertex Robotics", when: "4 days ago", kind: "meeting" }
  ];

  /* Generic pipelines (clean-room names). Deals carry a pipeline so the
     board can switch between multiple pipelines like a full CRM. */
  var PIPELINES = [
    { id: "core", label: "Core Sales" }, { id: "enterprise", label: "Enterprise" },
    { id: "smb", label: "SMB" }, { id: "partner", label: "Partner" }
  ];
  DEALS.forEach(function (d, i) {
    d.pipeline = d.value >= 90000 ? "enterprise" : d.value >= 45000 ? "core"
      : i % 5 === 4 ? "partner" : "smb";
  });

  var LEADS = [
    { id:"l01", name:"Maya Singh", company:"Kitework Labs", source:"Website", score:92, status:"New", owner:"Ava Chen", email:"maya@kitework.example" },
    { id:"l02", name:"Omar Farouk", company:"Dune Retail Group", source:"Webinar", score:84, status:"Working", owner:"Marco Ruiz", email:"omar@duneretail.example" },
    { id:"l03", name:"Lena Hoffmann", company:"Nordhaus Energy", source:"Referral", score:78, status:"New", owner:"Priya Nair", email:"lena@nordhaus.example" },
    { id:"l04", name:"Chris Doyle", company:"Harbor Freight Co", source:"Ads", score:61, status:"Working", owner:"Jordan Lee", email:"chris@harborfreight.example" },
    { id:"l05", name:"Aisha Bello", company:"Sahel Health", source:"Website", score:88, status:"Qualified", owner:"Ava Chen", email:"aisha@sahelhealth.example" },
    { id:"l06", name:"Ivan Sokolov", company:"Baltic Shipping", source:"Event", score:54, status:"New", owner:"Marco Ruiz", email:"ivan@baltic.example" },
    { id:"l07", name:"Ruth Adeyemi", company:"Cocoa Export Ltd", source:"Webinar", score:73, status:"Qualified", owner:"Priya Nair", email:"ruth@cocoaexport.example" },
    { id:"l08", name:"Ken Watanabe", company:"Sakura Mobility", source:"Referral", score:95, status:"Working", owner:"Jordan Lee", email:"ken@sakura.example" }
  ];
  var SUBSCRIBERS = [
    { id:"s01", name:"Elena Brooks", email:"elena@northwind.example", list:"Product updates", status:"Subscribed", joined:"Mar 2026" },
    { id:"s02", name:"Grace Liu", email:"grace@bluepeak.example", list:"Monthly insights", status:"Subscribed", joined:"Apr 2026" },
    { id:"s03", name:"Sam Whitaker", email:"sam@bluepeak.example", list:"Product updates", status:"Subscribed", joined:"May 2026" },
    { id:"s04", name:"Mia Torres", email:"mia@fernwood.example", list:"Events", status:"Unsubscribed", joined:"Jan 2026" },
    { id:"s05", name:"Sara Kim", email:"sara@atlasfin.example", list:"Monthly insights", status:"Subscribed", joined:"Jun 2026" },
    { id:"s06", name:"Noah Reed", email:"noah@orbitmedia.example", list:"Events", status:"Subscribed", joined:"Jul 2026" },
    { id:"s07", name:"Tara Nguyen", email:"tara@silverline.example", list:"Product updates", status:"Subscribed", joined:"Aug 2026" },
    { id:"s08", name:"Hugo Silva", email:"hugo@pioneeragri.example", list:"Monthly insights", status:"Unsubscribed", joined:"Feb 2026" }
  ];
  var APPLICATIONS = [
    { id:"j01", name:"Nina Park", role:"Data Analyst", stage:"Screening", score:86, applied:"2d ago", email:"nina@candidate.example" },
    { id:"j02", name:"Arjun Mehta", role:"Sales Executive", stage:"Interview", score:91, applied:"4d ago", email:"arjun@candidate.example" },
    { id:"j03", name:"Sofia Rossi", role:"Data Analyst", stage:"Applied", score:74, applied:"5d ago", email:"sofia@candidate.example" },
    { id:"j04", name:"David Osei", role:"Support Specialist", stage:"Interview", score:82, applied:"1w ago", email:"david@candidate.example" },
    { id:"j05", name:"Yuki Tanaka", role:"Product Designer", stage:"Offer", score:94, applied:"2w ago", email:"yuki@candidate.example" },
    { id:"j06", name:"Lucas Meyer", role:"Sales Executive", stage:"Screening", score:68, applied:"3d ago", email:"lucas@candidate.example" },
    { id:"j07", name:"Fatima Noor", role:"Data Analyst", stage:"Applied", score:79, applied:"1d ago", email:"fatima@candidate.example" }
  ];

  var CRM_DATA = {
    stages: STAGES, owners: OWNERS, companies: COMPANIES, pipelines: PIPELINES,
    contacts: CONTACTS, deals: DEALS, tasks: TASKS, activities: ACTIVITIES,
    stageHistory: STAGE_HISTORY, forecastSnapshots: FORECAST_SNAPSHOTS, auditLog: AUDIT_LOG,
    leads: LEADS, subscribers: SUBSCRIBERS, applications: APPLICATIONS
  };

  root.CRM_DATA = CRM_DATA;
  if (typeof module !== "undefined" && module.exports) module.exports = CRM_DATA;
})(typeof window !== "undefined" ? window : globalThis);
