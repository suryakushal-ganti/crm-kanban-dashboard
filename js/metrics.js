/* Pure metric calculations — shared by the UI and scripts/verify.mjs so the
   numbers on screen are exactly the numbers under test. */
(function (root) {
  "use strict";

  function stageMap(stages) {
    var m = {};
    stages.forEach(function (s, i) { m[s.id] = { label: s.label, probability: s.probability, color: s.color, index: i }; });
    return m;
  }

  function isOpen(deal) { return deal.stage !== "won" && deal.stage !== "lost"; }

  function computeMetrics(data) {
    var sm = stageMap(data.stages);
    var deals = data.deals;
    var open = deals.filter(isOpen);
    var won = deals.filter(function (d) { return d.stage === "won"; });
    var lost = deals.filter(function (d) { return d.stage === "lost"; });

    var openPipeline = open.reduce(function (s, d) { return s + d.value; }, 0);
    var weightedForecast = open.reduce(function (s, d) {
      return s + d.value * sm[d.stage].probability;
    }, 0);
    var closed = won.length + lost.length;
    var winRate = closed ? won.length / closed : 0;
    var avgDealAge = open.length
      ? open.reduce(function (s, d) { return s + d.ageDays; }, 0) / open.length : 0;

    var byStage = data.stages.map(function (s) {
      var inStage = deals.filter(function (d) { return d.stage === s.id; });
      return {
        id: s.id, label: s.label, color: s.color, probability: s.probability,
        count: inStage.length,
        value: inStage.reduce(function (sum, d) { return sum + d.value; }, 0)
      };
    });

    /* Funnel: a deal "reached" stage i if it currently sits at stage i or any
       later open stage, or it was Won. Lost deals are excluded because the
       stage at which they were lost is not recorded in this demo dataset.
       Conversion[i] = reached[i] / reached[i-1]. */
    var funnelStages = data.stages.filter(function (s) { return s.id !== "lost"; });
    var funnel = funnelStages.map(function (s) {
      var idx = sm[s.id].index;
      var reached = deals.filter(function (d) {
        if (d.stage === "lost") return false;
        if (d.stage === "won") return true;
        return sm[d.stage].index >= idx;
      }).length;
      return { id: s.id, label: s.label, color: s.color, reached: reached };
    });
    funnel.forEach(function (f, i) {
      f.conversionFromPrev = i === 0 ? 1 : (funnel[i - 1].reached ? f.reached / funnel[i - 1].reached : 0);
      f.conversionFromStart = funnel[0].reached ? f.reached / funnel[0].reached : 0;
    });

    var leaderboard = data.owners.map(function (owner) {
      var mine = deals.filter(function (d) { return d.owner === owner; });
      var myOpen = mine.filter(isOpen);
      var myWon = mine.filter(function (d) { return d.stage === "won"; });
      var myLost = mine.filter(function (d) { return d.stage === "lost"; });
      var myClosed = myWon.length + myLost.length;
      return {
        owner: owner,
        openDeals: myOpen.length,
        openPipeline: myOpen.reduce(function (s, d) { return s + d.value; }, 0),
        weighted: myOpen.reduce(function (s, d) { return s + d.value * sm[d.stage].probability; }, 0),
        wonCount: myWon.length,
        wonValue: myWon.reduce(function (s, d) { return s + d.value; }, 0),
        winRate: myClosed ? myWon.length / myClosed : 0,
        tasksDone: data.tasks.filter(function (t) { return t.owner === owner && t.done; }).length
      };
    }).sort(function (a, b) { return b.weighted - a.weighted; });

    return {
      totalDeals: deals.length,
      openDeals: open.length,
      wonDeals: won.length,
      lostDeals: lost.length,
      openPipeline: openPipeline,
      weightedForecast: weightedForecast,
      winRate: winRate,
      avgDealAge: avgDealAge,
      byStage: byStage,
      funnel: funnel,
      leaderboard: leaderboard
    };
  }

  var api = { computeMetrics: computeMetrics, isOpen: isOpen };
  root.CRM_METRICS = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
