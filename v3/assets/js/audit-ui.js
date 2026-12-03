/* TrooCRO page audit report (CRO core spec): three separate reads, one tab each (CRO, Design, Speed). Layout and look from
   her Design canvas (claude.ai artifact GWDFAzcX9WPTP3RkCqxu4t, 28 Nov 2026): underline tabs with a number pill each,
   cards with a hover spotlight, the first card of each tab with a moving glow border, numbers that count up.
   There is no combined score. Brand-facing text only: no codes. */
(function (win) {
  "use strict";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var ms = function (v) { return v == null ? "not measured" : v >= 1000 ? (v / 1000).toFixed(1) + " s" : Math.round(v) + " ms"; };
  var tone = function (l) { l = String(l || "").toLowerCase(); return /good|strong|fast|^met/.test(l) ? "ok" : /needs|moderate|partial|average/.test(l) ? "mid" : /poor|weak|missing|slow/.test(l) ? "bad" : "none"; };
  var money = function (p, c) { return p == null ? "" : (c === "INR" ? "₹" : c === "USD" ? "$" : (c || "") + " ") + Number(p).toLocaleString("en-IN"); };
  var sc = function (v) { return v ? (v >= 4 ? "ok" : v >= 3 ? "mid" : "bad") : "none"; };
  var sev = { critical: "bad", major: "mid", minor: "low" }, word = { critical: "Critical", major: "Major", minor: "Minor" };
  var pill = function (t, txt) { return '<span class="rx-pill p-' + t + '">' + esc(txt) + "</span>"; };
  var count = function (v, dec) { return '<b class="rx-big" data-rx-count="' + v + '" data-rx-dec="' + (dec || 0) + '">' + Number(v).toFixed(dec || 0) + "</b>"; };
  var head = function (h, sub) { return '<div class="rx-sh"><h2>' + h + "</h2>" + (sub ? "<p>" + sub + "</p>" : "") + "</div>"; };
  function counts(c) { var miss = (c.missing || []).length, part = (c.partial || []).length, met = c.met || 0; return { miss: miss, part: part, met: met, tot: miss + part + met }; }

  /* ---------------- tabs: underline, one number pill each ---------------- */
  function tab(id, label, t, txt) {
    return '<button type="button" class="rx-tab" role="tab" id="rx-t-' + id + '" aria-controls="rx-p-' + id + '" data-au-tab="' + id + '"><span>' + label + '</span><span class="rx-tn c-' + t + '">' + esc(txt) + "</span></button>";
  }
  function tabs(P) {
    var n = counts(P.customer || {}), u = P.ui || {}, s = P.speed || {};
    var cro = n.miss ? ["bad", n.miss + " doubt" + (n.miss > 1 ? "s" : "")] : n.part ? ["mid", n.part + " in part"] : ["ok", "All answered"];
    var des = u.average == null ? ["none", "Not scored"] : [tone(u.label), u.average.toFixed(1) + " / 5"];
    var spd = s.score == null ? ["none", "Not measured"] : [s.score >= 90 ? "ok" : s.score >= 50 ? "mid" : "bad", s.score + " / 100"];
    return '<div class="rx-tabrow"><div class="rx-tabs" role="tablist" aria-label="Audit sections">' + tab("cro", "CRO", cro[0], cro[1]) + tab("design", "Design", des[0], des[1]) + tab("speed", "Speed", spd[0], spd[1]) + "</div>" +
      '<nav class="rx-jump" data-au-jump aria-label="Jump to">' + [["rx-questions", "Six questions"], ["rx-fix", "Fix first"], ["rx-doubts", "Buyer doubts"], ["rx-rivals", "Competitors"], ["rx-findings", "All findings"], ["rx-coverage", "Coverage"]].map(function (j) { return '<button type="button" data-au-to="' + j[0] + '">' + j[1] + "</button>"; }).join("") + "</nav></div>";
  }

  /* ---------------- CRO tab (layout from "CRO tab v2", 30 Nov) ----------------
     Summary cards, Fix first (3, then more), Buyer doubts (not answered / in part), All findings (one list with
     P0 / P1 / P2 / AI filters and a category filter; a row opens to its evidence), Coverage (every check, by result). */
  function croPanel(c, R) {
    var n = counts(c), miss = c.missing || [], part = c.partial || [], B = R.buyers || {}, p0 = (B.personas || [])[0];
    var st = n.miss ? ["bad", "Likely losing buyers"] : n.part ? ["mid", "Some doubts open"] : ["ok", "Doubts answered"];
    var x = '<div class="rx-grid g300">';
    x += '<article class="rx-card glow rx-col16"><div class="rx-ch"><span class="rx-k">Buyer doubts</span>' + pill(st[0], st[1]) + '</div><div class="rx-num">' + count(n.miss) + "<span>of " + n.tot + ' left unanswered</span></div><div class="rx-stack" aria-hidden="true"><i class="gx b-bad" style="flex:' + n.miss + '"></i><i class="gx b-mid" style="flex:' + n.part + '"></i><i class="gx b-ok" style="flex:' + n.met + '"></i></div><div class="rx-leg"><span><b class="c-bad">' + n.miss + '</b> not answered</span><span><b class="c-mid">' + n.part + '</b> in part</span><span><b class="c-ok">' + n.met + "</b> answered</span></div></article>";
    x += '<article class="rx-card"><span class="rx-k">Main cause</span>' + (c.main_cause ? '<h3 class="rx-h24">' + esc(c.main_cause.label) + '</h3><p class="rx-t">' + esc(c.main_cause.description) + "</p>" : '<h3 class="rx-h24">No single cause</h3>') +
      ((c.next_causes || []).length ? '<span class="rx-k rx-k2">Also behind it</span><div class="rx-chips">' + c.next_causes.map(function (q) { return "<span>" + esc(q.label) + "</span>"; }).join("") + "</div>" : "") + "</article>";
    x += '<article class="rx-card"><div class="rx-ch"><span class="rx-k">Who buys this</span><span class="rx-k">' + (B.source === "reviews" ? "From your reviews" : B.source === "stated" ? "Chosen by you" : B.source === "ai" ? "✨ Suggested by AI" : "From category") + "</span></div>" +
      (p0 ? '<h3 class="rx-h20">' + esc(p0.label) + '</h3><p class="rx-t">' + esc(p0.worry) + "</p>" : '<p class="rx-t">No buyer type for this category.</p>') +
      ((B.personas || []).length > 1 ? '<p class="rx-m">Also: ' + B.personas.slice(1).map(function (q) { return esc(q.label); }).join(", ") + "</p>" : "") +
      (R.buyers_ai && !R.buyers_ai.fits ? '<div class="rx-aibuy"><em class="rx-aitag bad">AI: these buyers don’t fit this product</em>' + (R.buyers_ai.reason ? '<p class="rx-m rx-aiwhy">' + esc(R.buyers_ai.reason) + "</p>" : "") + ((R.buyers_ai.suggested || []).length ? '<p class="rx-m">Likely buyers: ' + R.buyers_ai.suggested.map(function (q) { return "<b>" + esc(q.label) + "</b> (" + esc(q.worry) + ")"; }).join("; ") + "</p>" : "") + "</div>" : "") + "</article></div>";
    var first = (p0 && p0.label.toLowerCase()) || "a first-time shopper";
    x += questionsSec(R.questions);
    x += '<section class="rx-sec" id="rx-fix">' + head("Fix first", "Ranked by how much each one likely blocks a sale for " + esc(first) + ".") + changes(R.changes || []) + "</section>";
    if (miss.length || part.length) x += doubtsSec(miss, part);
    var pr = R.product || {};
    if (pr.url) x += '<section class="rx-sec" id="rx-rivals" data-au-rivals="' + esc(JSON.stringify({ url: pr.url, category: pr.category, competitors: R.competitors_input || [] })) + '">' + head("Competitor analysis", "Your page next to 3 competitors, on the same six buyer questions.") + '<div class="rx-card rx-rvload"><p class="rx-m">Reading competitor pages. This takes 30 to 60 seconds.</p></div></section>';
    if (B.worries && B.worries.length) x += '<section class="rx-sec">' + head("What reviewers ask about") + '<article class="rx-card rx-list">' + B.worries.slice(0, 6).map(function (w) { return '<div class="rx-li"><i class="b-mid"></i><div><b>' + esc(w.worry) + "</b><span>" + w.mentions + " review" + (w.mentions > 1 ? "s" : "") + "</span></div></div>"; }).join("") + "</article></section>";
    x += findingsSec(R.findings || [], R.ai_checks || [], R.ai_layer);
    x += coverageSec(R.checks, (R.findings || []).length);
    return x;
  }
  var IMP = { High: ["bad", 0, "P0"], Medium: ["mid", 1, "P1"], Lower: ["none", 2, "P2"] };
  var CHK = { confirmed: "Double-checked: a second, separate check agreed", unconfirmed: "The second check couldn’t confirm this", disagreed: "The second check disagreed", single: "Checked once" };
  var SHOW = 7;
  /* v5.12: the six questions every product page must answer (NJ, 3 Dec). Each shows whether the page answers it,
     the top gaps behind it and, when answered, the page words that prove it. */
  function questionsSec(Q) {
    if (!Q || !Q.length) return "";
    var ST = { answered: ["ok", "Answered"], partly: ["mid", "Mostly answered"], weak: ["mid", "Weak"], missing: ["bad", "Not answered"], not_checked: ["none", "Not checked"] };
    var open = Q.filter(function (q) { return q.status === "missing" || q.status === "weak"; }).length;
    return '<section class="rx-sec" id="rx-questions">' + head("Six buyer questions", open ? open + " of 6 are not answered well on this page." : "The page answers every buyer question.") +
      '<div class="rx-qgrid">' + Q.map(function (q) {
        var st = ST[q.status] || ST.not_checked;
        return '<article class="rx-q q-' + st[0] + '"><div class="rx-ch"><b>' + esc(q.label) + "</b>" + pill(st[0], st[1]) + '</div><p class="rx-m">' + esc(q.ask) + "</p>" +
          ((q.gaps || []).length ? '<ul class="rx-qgap">' + q.gaps.map(function (g) { return "<li>" + (g.p ? '<span class="rx-qp">' + esc(g.p) + "</span>" : "") + esc(g.name) + (g.from === "ai" ? ' <em class="rx-qai">AI</em>' : "") + "</li>"; }).join("") + "</ul>" : "") +
          (q.proof && !(q.gaps || []).length ? '<p class="rx-qok">"' + esc(q.proof.quote) + '"</p>' : "") +
          '<p class="rx-qn">' + q.passed + " passed · " + q.failed + " to fix</p></article>";
      }).join("") + "</div></section>";
  }
  function doubtsSec(miss, part) {
    var card = function (b, t) { return '<div class="rx-dq b-' + t + '"><b>' + esc(b.name) + "</b>" + (b.question ? "<span>" + esc(b.question) + "</span>" : "") + "</div>"; };
    var k0 = miss.length ? "miss" : "part";
    var seg = function (k, label, n) { return '<button type="button" class="rx-segb' + (k === k0 ? " on" : "") + '" data-au-dq="' + k + '" aria-pressed="' + (k === k0) + '">' + label + " <span>" + n + "</span></button>"; };
    return '<section class="rx-sec" id="rx-doubts">' + head("Buyer doubts", "Questions a shopper is likely asking that the page doesn’t settle yet.") +
      '<div class="rx-card rx-dqbox"><div class="rx-seg" role="group" aria-label="Which doubts to show">' + (miss.length ? seg("miss", "Not answered", miss.length) : "") + (part.length ? seg("part", "Answered in part", part.length) : "") + "</div>" +
      '<div class="rx-dgrid" data-au-dqp="miss"' + (k0 === "miss" ? "" : " hidden") + ">" + miss.map(function (b) { return card(b, "bad"); }).join("") + "</div>" +
      '<div class="rx-dgrid" data-au-dqp="part"' + (k0 === "part" ? "" : " hidden") + ">" + part.map(function (b) { return card(b, "mid"); }).join("") + "</div></div></section>";
  }
  /* Every failed check (Neeraj, 29 Nov: "give all, P0 P1 P2, across all root causes") plus the AI checks, in one list */
  function findingsSec(F, AI, meta) {
    if (!F.length && !AI.length) return "";
    var rows = [];
    F.forEach(function (f, i) {
      var A = f.ai, mis = A && !A.fits, named = A && A.fits && A.title && A.title.toLowerCase() !== String(f.name).toLowerCase() ? A.title : f.name, I = IMP[f.impact] || IMP.Lower;
      rows.push({ attr: 'data-fi="' + i + '"', lv: I[2], tone: I[0], ord: I[1], cause: f.cause || "Other", ai: false, ok: f.checked === "confirmed", mis: mis,
        title: named + (f.from_reviews ? ' <em class="rx-rev">From your reviews</em>' : ""),
        body: (f.saw ? '<p class="rx-t">' + esc(f.saw) + "</p>" : "") + (named !== f.name ? '<p class="rx-lib">Library check: ' + esc(f.name) + "</p>" : "") + (mis ? '<p class="rx-m rx-aiwhy"><em class="rx-aitag bad">AI: doesn’t fit this product</em> ' + esc(A.reason || "") + "</p>" : "") +
          '<div class="rx-ftags">' + (f.doubts || []).map(function (d) { return "<span>" + esc(d) + "</span>"; }).join("") + (CHK[f.checked] ? '<span class="c-' + f.checked + '">' + CHK[f.checked] + "</span>" : "") + "</div>" });
    });
    AI.forEach(function (c, i) {
      var fail = c.verdict === "fail", I = fail ? IMP[c.impact] || IMP.Lower : null;
      rows.push({ attr: 'data-ai="' + i + '"', lv: fail ? I[2] : c.verdict === "pass" ? "Pass" : "—", tone: fail ? I[0] : c.verdict === "pass" ? "ok" : "none", ord: fail ? I[1] : 3, cause: c.cause || "Other", ai: true, ok: false, mis: false,
        title: esc(c.name) + ' <em class="rx-aitag">✨ AI</em>' + (fail ? "" : ' <span class="rx-m">' + (c.verdict === "pass" ? "Passed" : "Can’t tell") + "</span>"),
        body: (c.quote ? '<p class="rx-t">“' + esc(c.quote) + "”</p>" : c.saw ? '<p class="rx-t">' + esc(c.saw) + "</p>" : "") + (c.check ? '<p class="rx-lib">Check: ' + esc(c.check) + "</p>" : "") + (c.note ? '<p class="rx-m">' + esc(c.note) + "</p>" : "") +
          '<div class="rx-ftags">' + (c.doubt ? "<span>" + esc(c.doubt) + "</span>" : "") + "<span>Written by AI for this product, not in our library yet</span></div>" });
    });
    rows.sort(function (a, b) { return a.ord - b.ord; });
    var n = function (lv) { return rows.filter(function (r) { return r.lv === lv; }).length; }, nAI = AI.length, def = n("P0") ? "P0" : n("P1") ? "P1" : "all";
    var cats = []; rows.forEach(function (r) { if (cats.indexOf(r.cause) < 0) cats.push(r.cause); });
    var pillB = function (k, label, m) { return m ? '<button type="button" class="rx-fp' + (k === def ? " on" : "") + '" data-au-ff="' + k + '" aria-pressed="' + (k === def) + '">' + label + " <span>" + m + "</span></button>" : ""; };
    var aiFail = AI.filter(function (c) { return c.verdict === "fail"; }).length;
    return '<section class="rx-sec" id="rx-findings">' + head("All findings", F.length + " library checks this page fails" + (aiFail ? ", plus " + aiFail + " new check" + (aiFail > 1 ? "s" : "") + " written by AI for this product" : "") + ". Click a row for the evidence.") +
      '<div class="rx-card rx-fbox" data-au-fl data-def="' + def + '"><div class="rx-fbar"><div class="rx-fps" role="group" aria-label="Filter by priority">' + pillB("P0", "P0 high", n("P0")) + pillB("P1", "P1 medium", n("P1")) + pillB("P2", "P2 lower", n("P2")) + pillB("ai", "AI checks", nAI) + pillB("all", "All", rows.length) + "</div>" +
      '<label class="rx-fcat"><span>Category</span><select data-au-fcat><option value="">All ' + cats.length + " categories</option>" + cats.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + "</option>"; }).join("") + "</select></label></div>" +
      '<div class="rx-flist">' + rows.map(function (r) {
        return '<div class="rx-frow rx-fl' + (r.mis ? " rx-misfit" : "") + '" ' + r.attr + ' data-lv="' + r.lv + '" data-src="' + (r.ai ? "ai" : "lib") + '" data-cause="' + esc(r.cause) + '"><button type="button" class="rx-fh" aria-expanded="false"><span class="rx-flv c-' + r.tone + '"><i></i>' + esc(r.lv) + (/^P\d$/.test(r.lv) ? " " + ["High", "Medium", "Lower"][+r.lv[1]] : "") + '</span><span class="rx-ft">' + r.title + (r.ok ? ' <span class="rx-okm" title="Double-checked: a second, separate check agreed">✓</span>' : "") + '</span><span class="rx-fc">' + esc(r.cause) + '</span><i class="rx-chev" aria-hidden="true"></i></button><div class="rx-fb" hidden>' + r.body + "</div></div>";
      }).join("") + '</div><div class="rx-ffoot"><span class="rx-m" data-au-fcount></span><button type="button" class="rx-btn ghost sm" data-au-fall>Show all</button></div></div></section>';
  }
  /* Every other check (100% visibility): a bar and four tiles; a tile opens its full list with the reasons */
  function coverageSec(C, nFail) {
    C = C || {};
    var G = [["fail", "Failed", "listed above", "bad"], ["pass", "Passed", "What we saw on the page", "ok"], ["cannot_tell", "Couldn’t check from the page", "The page didn’t show enough to decide, for example things seen only after tapping into checkout", "mid"], ["not_applicable", "Don’t apply to this product", "Why each one was ruled out", "off"]];
    var num = function (k) { return k === "fail" ? nFail : (C[k] || []).length; }, tot = G.reduce(function (a, g) { return a + num(g[0]); }, 0);
    if (!tot) return "";
    return '<section class="rx-sec" id="rx-coverage">' + head("Coverage", "Everything we checked on this page. Speed checks live in the Speed tab.") +
      '<div class="rx-card rx-cov"><div class="rx-num">' + count(tot) + '<span>checks run</span></div><div class="rx-stack" aria-hidden="true">' + G.map(function (g) { return '<i class="gx b-' + g[3] + '" style="flex:' + num(g[0]) + '"></i>'; }).join("") + "</div>" +
      '<div class="rx-ctiles">' + G.map(function (g) { return '<button type="button" class="rx-ct" data-au-cov="' + g[0] + '" aria-expanded="false"><b class="c-' + g[3] + '">' + num(g[0]) + "</b><span>" + g[1] + (g[0] === "fail" ? " (listed above)" : "") + "</span></button>"; }).join("") + "</div>" +
      G.slice(1).map(function (g) {
        var L = C[g[0]] || []; if (!L.length) return "";
        return '<div class="rx-clist" data-au-covl="' + g[0] + '" hidden><p class="rx-m rx-fgnote">' + g[1] + ": " + g[2] + ".</p>" + L.map(function (c) { return '<div class="rx-frow rx-orow"><div class="rx-fm"><b>' + esc(c.name) + "</b>" + (c.why ? '<span class="rx-m">' + esc(c.why) + "</span>" : "") + '</div><span class="rx-ocause">' + esc(c.cause) + "</span></div>"; }).join("") + "</div>";
      }).join("") + "</div></section>";
  }
  function changes(list) {
    if (!list.length) return '<p class="rx-m">No change was confirmed by the second read, so none is listed.</p>';
    var M = 3;
    return '<div class="rx-changes">' + list.map(function (c, i) {
      return '<article class="rx-card rx-chg' + (i >= M ? " more" : "") + (c.ai && !c.ai.fits ? " rx-misfit" : "") + '" data-ci="' + i + '"' + (i >= M ? " hidden" : "") + '><span class="rx-n">' + (i + 1) + '</span><div class="rx-cm"><h3>' + esc(c.title) + (c.from_reviews ? ' <em class="rx-rev">From your reviews</em>' : "") + (c.ai_check ? ' <em class="rx-aitag" title="Written by AI for this product, not in our library yet">✨ AI</em>' : "") + (c.checked ? ' <em class="rx-dc" title="A second, separate check agreed">✓ Double-checked</em>' : "") + (c.ai && !c.ai.fits ? ' <em class="rx-aitag bad">AI: doesn’t fit this product</em>' : "") + "</h3>" + (c.ai && !c.ai.fits && c.ai.reason ? '<p class="rx-m rx-aiwhy">' + esc(c.ai.reason) + "</p>" : "") + (c.ai && c.ai.fits && c.ai.title ? '<p class="rx-lib">For this product: <b>' + esc(c.ai.title) + "</b></p>" : "") + (c.change ? '<p class="rx-t">' + esc(c.change) + "</p>" : "") + (c.why ? '<p class="rx-m">' + esc(c.why) + "</p>" : "") + "</div>" +
        (c.evidence ? '<div class="rx-ev"><span>On the page now</span><p>' + esc(c.evidence) + "</p></div>" : "") + "</article>";
    }).join("") + "</div>" + (list.length > M ? '<button type="button" class="rx-btn ghost sm" data-au-more>Show ' + (list.length - M) + " more</button>" : "");
  }

  /* ---------------- Design tab ---------------- */
  function segs(score) { var t = sc(score), out = ""; for (var k = 1; k <= 5; k++) out += '<i class="gx ' + (score && k <= score ? "b-" + t : "b-off") + '"></i>'; return '<div class="rx-segs" aria-hidden="true">' + out + "</div>"; }
  function designPanel(u, A) {
    if (u.average == null) return '<article class="rx-card"><span class="rx-k">Design</span><p class="rx-t">' + esc(u.note || "Not scored: no screenshot of the page could be taken.") + "</p></article>";
    var x = '<div class="rx-grid g360"><article class="rx-card glow rx-col16"><div class="rx-ch"><span class="rx-k">UI alignment</span>' + pill(tone(u.label), u.label) + '</div><div class="rx-num">' + count(u.average, 1) + "<span>/ 5</span></div>" + (u.recommendation ? '<p class="rx-t">' + esc(u.recommendation) + "</p>" : "") +
      '<div class="rx-bars" aria-hidden="true">' + u.params.map(function (p) { return '<i class="gy b-' + (p.score ? sc(p.score) : "off") + '" style="height:' + (p.score ? Math.min(56, p.score * 13) : 6) + 'px"></i>'; }).join("") + "</div></article>";
    x += '<article class="rx-card rx-list"><div class="rx-lh"><b>Fix first</b></div>' + ((u.issues || []).length ? u.issues.map(function (i) { return '<div class="rx-li rx-fix"><span class="rx-sp c-' + sc(i.score) + '">' + (i.score ? i.score + "/5" : "–") + "</span><div><b>" + esc(i.label) + "</b><span>" + esc(i.note) + "</span></div></div>"; }).join("") : '<p class="rx-m">No design check scored low.</p>') + "</article></div>";
    x += '<section class="rx-sec">' + head("The nine design checks") + '<div class="rx-grid g320 tight">' + u.params.map(function (p) {
      return '<article class="rx-card rx-pc"><div class="rx-ch"><b>' + esc(p.label) + '</b><span class="rx-mono c-' + sc(p.score) + '">' + (p.score ? p.score + "/5" : "–") + "</span></div>" + segs(p.score) + (p.note ? '<p class="rx-m">' + esc(p.note) + "</p>" : "") + "</article>";
    }).join("") + "</div></section>";
    return x + annotated(A);
  }
  /* UI problems pinned on the page: numbered pins in a column beside the phone (they never cover the page), each joined
     to the phone's edge by a short line that ends at the problem's exact height; pins at nearly the same height are
     spread one pin apart so they never sit on each other. The picked one turns purple and its area is outlined. */
  function annotated(A) {
    if (!A || !(A.images || []).length || !(A.marks || []).length) return "";
    var desk = A.device === "Desktop";
    var shots = A.images.map(function (src, k) {
      return '<div class="rx-shot" data-au-k="' + k + '"' + (k ? " hidden" : "") + '><img src="' + esc(src) + '" alt="' + (desk ? "Desktop" : "Phone screen " + (k + 1)) + ' of your page" decoding="async">' +
        A.marks.map(function (m, i) { if (m.image !== k) return ""; var b = m.box; return '<span class="rx-area" data-au-m="' + i + '" style="left:' + b[1] / 10 + "%;top:" + b[0] / 10 + "%;width:" + (b[3] - b[1]) / 10 + "%;height:" + (b[2] - b[0]) / 10 + '%"></span>'; }).join("") + "</div>";
    }).join("");
    var GAP = desk ? 7.5 : 5.2;
    var pins = A.images.map(function (src, k) {
      var mk = A.marks.map(function (m, i) { return { m: m, i: i, y: (m.box[0] + m.box[2]) / 20 }; }).filter(function (o) { return o.m.image === k; }).sort(function (p, q) { return p.y - q.y; });
      mk.forEach(function (o, j) { o.p = Math.max(o.y, j ? mk[j - 1].p + GAP : 2.5); });
      for (var j = mk.length - 1; j >= 0; j--) { var cap = j === mk.length - 1 ? 97.5 : mk[j + 1].p - GAP; if (mk[j].p > cap) mk[j].p = cap; }
      return '<div class="rx-pins" data-au-pk="' + k + '"' + (k ? " hidden" : "") + '><svg class="rx-lines" viewBox="0 0 18 100" preserveAspectRatio="none" aria-hidden="true">' + mk.map(function (o) {
        return '<line data-au-m="' + o.i + '" class="s-' + (sev[o.m.severity] || "low") + '" x1="0" y1="' + o.p + '" x2="18" y2="' + o.y + '" vector-effect="non-scaling-stroke"/>';
      }).join("") + "</svg>" + mk.map(function (o) {
        return '<button type="button" class="rx-pin s-' + (sev[o.m.severity] || "low") + '" data-au-m="' + o.i + '" style="top:' + o.p + '%" aria-label="' + esc((o.i + 1) + ". " + o.m.area + ": " + o.m.what) + '">' + (o.i + 1) + "</button>";
      }).join("") + "</div>";
    }).join("");
    var pager = A.images.length < 2 ? "" : '<div class="rx-pager" role="tablist">' + A.images.map(function (src, k) {
      var c = A.marks.filter(function (m) { return m.image === k; }).length;
      return '<button type="button" role="tab" data-au-go="' + k + '" aria-selected="' + (k ? "false" : "true") + '"' + (k ? "" : ' class="on"') + ">Screen " + (k + 1) + (c ? " (" + c + ")" : "") + "</button>";
    }).join("") + "</div>";
    var notes = '<div class="rx-notes">' + A.marks.map(function (m, i) {
      var t = sev[m.severity] || "low";
      return '<button type="button" class="rx-note" data-au-m="' + i + '" data-au-img="' + m.image + '"><span class="rx-nd s-' + t + '">' + (i + 1) + '</span><span class="rx-nt"><span>' + esc(m.area) + "</span><b>" + esc(m.what) + '</b></span><span class="rx-sev v-' + t + '">' + esc(word[m.severity] || m.severity) + "</span></button>";
    }).join("") + "</div>";
    return '<section class="rx-sec">' + head("Where on your page", "The design problems pinned on your page as a " + (desk ? "desktop" : "phone") + " shopper sees it. Tap a pin or a note.") +
      '<div class="rx-anno"><article class="rx-card rx-phonecard' + (desk ? " is-desk" : "") + '"><div class="rx-pinwrap">' + pins + '<div class="rx-frame"><div class="rx-screen">' + shots + "</div></div></div>" + pager + "</article>" + notes + "</div></section>";
  }

  /* ---------------- Speed tab ---------------- */
  var MET = [
    ["lcp", "Main content shows", "How long until the main image or headline appears.", 2500, 4000, function (v) { return ms(v); }],
    ["cls", "Layout jumps", "How much the page shifts while it loads, so taps land on the wrong thing.", 0.1, 0.25, function (v) { return v == null ? "not measured" : v.toFixed(2); }],
    ["tbt", "Page frozen by scripts", "How long scripts block taps and scrolling while the page loads.", 200, 600, function (v) { return ms(v); }]];
  /* the scale has three equal parts (good, needs work, poor); the marker sits inside the part the value falls in */
  function mark(v, good, poor) { if (v == null) return null; var t = v <= good ? v / good : v <= poor ? 1 + (v - good) / (poor - good) : 2 + Math.min(1, (v - poor) / poor); return Math.max(0, Math.min(100, t / 3 * 100)); }
  function speedPanel(s) {
    if (s.score == null) return '<article class="rx-card"><span class="rx-k">Speed</span><h3 class="rx-h24">' + esc(s.band || "Not measured") + '</h3><p class="rx-t">' + esc(s.note || "Google PageSpeed could not measure this page.") + "</p></article>";
    var m = s.metrics || {}, r = s.rated || {}, f = s.field || {}, t = s.score >= 90 ? "ok" : s.score >= 50 ? "mid" : "bad";
    var x = '<div class="rx-grid g380"><article class="rx-card glow rx-gcard"><span class="rx-k">Lab score</span><div class="rx-gauge"><svg width="240" height="132" viewBox="0 0 200 110" aria-hidden="true"><path d="M 20 100 A 80 80 0 0 1 180 100" class="trk"/><path d="M 20 100 A 80 80 0 0 1 180 100" class="val s-' + t + '" data-rx-arc="' + (251.33 * s.score / 100).toFixed(1) + '" stroke-dasharray="' + (251.33 * s.score / 100).toFixed(1) + ' 400"/></svg><div class="rx-gnum">' + count(s.score) + "<span>/ 100</span></div></div>" + pill(tone(s.band), s.band) + '<p class="rx-m">Google PageSpeed on a mid-range phone, ' + s.runs + " run" + (s.runs > 1 ? "s" : "") + " averaged.</p></article>";
    var field = f.overall && (f.lcp || f.ttfb);
    var tiles = field ? [[f.lcp ? ms(f.lcp.p75) : "–", "Main content shows", f.lcp && f.lcp.category], [f.ttfb ? ms(f.ttfb.p75) : "–", "Server answers", f.ttfb && f.ttfb.category]] : [[ms(m.fcp), "First thing on screen"], [ms(m.ttfb), "Server answers"]];
    x += '<article class="rx-card rx-col18"><span class="rx-k">What real visitors get</span><p class="rx-h18">' + (f.overall ? 'Real Chrome visitors rate this page <b class="c-' + tone(f.overall) + '">' + esc(String(f.overall).toLowerCase()) + "</b>." : "Google has too little real-visitor data for this page.") + '</p><div class="rx-tiles">' +
      tiles.map(function (q) { return '<div><b class="reveal' + (q[2] ? " c-" + tone(q[2]) : "") + '">' + esc(q[0]) + "</b><span>" + q[1] + "</span></div>"; }).join("") + '</div><p class="rx-m sm">' + (field ? "From Google’s own field data: the slowest quarter of real visits." : "Lab numbers from the test phone, since field data is missing.") + "</p></article></div>";
    x += '<section class="rx-sec">' + head("Core Web Vitals", "What a phone shopper feels while the page loads.") + '<div class="rx-grid g300">' + MET.map(function (d) {
      var v = m[d[0]], pos = mark(v, d[3], d[4]);
      return '<article class="rx-card rx-met"><b class="rx-ml">' + d[1] + '</b><b class="rx-mv reveal c-' + tone(r[d[0]]) + '">' + esc(d[5](v)) + '</b><div class="rx-scale" aria-hidden="true"><div><i class="gx z-ok"></i><i class="gx z-mid"></i><i class="gx z-bad"></i></div>' + (pos == null ? "" : '<em class="mark" style="left:' + pos.toFixed(1) + '%"></em>') + '</div><p class="rx-m sm">Good is ' + d[5](d[3]) + ' or less</p><p class="rx-t">' + d[2] + "</p></article>";
    }).join("") + "</div></section>";
    return x;
  }

  /* ---------------- page ---------------- */
  function render(R) {
    var h = R.header || {}, p = R.product || {}, P = R.pillars || {};
    var chip = function (k, v) { return v ? "<span><i>" + k + "</i> " + esc(v) + "</span>" : ""; };
    var sep = '<i class="rx-sep"></i>';
    var out = '<div class="rx-wrap">';
    out += '<header class="rx-hero"><div class="rx-id">' + (p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy">' : '<span class="rx-noimg">Photo</span>') + '<div class="rx-idt"><span class="rx-eyebrow">' + esc(h.label || "Page audit") + "</span><h1>" + esc(p.title) + '</h1><div class="rx-meta"><span>' + esc(p.brand) + "</span>" + (p.price ? sep + "<span>" + esc(money(p.price, p.currency)) + "</span>" : "") + sep + "<span>" + esc(p.category) + "</span>" + sep + '<a href="' + esc(p.url) + '" target="_blank" rel="noopener">Open page</a></div></div></div>' +
      '<div class="rx-bar"><div class="rx-chips">' + chip("Goal", h.goal) + chip("Device", h.device) + chip("Visitors", h.traffic) + chip("Buyer types", String(h.buyers || "").replace(/^Buyer types: /, "").replace(/^assumed from category$/, "From category")) + chip("Sections", /opened every section/i.test(h.reader || "") ? "All opened" : h.reader) + "</div>" +
      "<p>Three separate reads, no combined score. Findings are likely, not confirmed. <span class=\"rx-info\" tabindex=\"0\" title=\"One page, three reads: CRO, Design and Speed. Findings marked ✓ Double-checked were confirmed by a second, separate check that can verify that kind of finding.\">i</span></p></div></header>";
    /* v5.11: a report built without the real-browser read (it failed three times: a heavy page or a bot check) says so,
       instead of looking as sure as a full read (Rare Carat, 1 Dec: 1 problem from the plain HTML) */
    var reach = (R.coverage && R.coverage.reach) || {};
    if (reach.fell_back) out += '<p class="rx-partial" role="note" style="margin:16px 0 0;padding:14px 18px;border-radius:14px;background:#1D1512;border:1px solid #5A3A2B;color:#F3D9C9;font-size:14px;line-height:1.5"><b>Partial read.</b> Our real browser could not open this page this time (it was too heavy or showed a bot check), so this audit is built from the page\'s code alone and on-screen checks are under-counted. Run it again in a few minutes for a full read.</p>';
    out += tabs(P);
    out += '<section class="rx-panel" role="tabpanel" id="rx-p-cro" aria-labelledby="rx-t-cro" data-au-panel="cro">' + croPanel(P.customer || {}, R) + "</section>";
    out += '<section class="rx-panel" role="tabpanel" id="rx-p-design" aria-labelledby="rx-t-design" data-au-panel="design" hidden>' + designPanel(P.ui || {}, R.annotations) + "</section>";
    out += '<section class="rx-panel" role="tabpanel" id="rx-p-speed" aria-labelledby="rx-t-speed" data-au-panel="speed" hidden>' + speedPanel(P.speed || {}) + "</section>";
    out += '<div class="rx-next"><a class="rx-btn primary" href="contact.html">Fix it with TrooCRO</a><button type="button" class="rx-btn ghost" data-au-again>Audit another page</button></div></div>';
    return out;
  }

  /* hover spotlight on report cards and scan screen cards: the glow follows the pointer */
  win.document.addEventListener("pointermove", function (e) {
    var c = e.target.closest && e.target.closest(".rx-card, .an-spot"); if (!c) return;
    var r = c.getBoundingClientRect(); c.style.setProperty("--x", (e.clientX - r.left) + "px"); c.style.setProperty("--y", (e.clientY - r.top) + "px");
  }, { passive: true });
  var still = win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches;
  /* numbers count up (1.4 s, ease-out) and the speed arc fills with them, the first time a tab is shown */
  function countUp(panel) {
    if (!panel || panel.getAttribute("data-rx-done")) return;
    panel.setAttribute("data-rx-done", "1");
    var nums = [].slice.call(panel.querySelectorAll("[data-rx-count]")), arcs = [].slice.call(panel.querySelectorAll("[data-rx-arc]"));
    if (still || !win.requestAnimationFrame) return;
    var t0 = performance.now();
    (function step(t) {
      var k = Math.min(1, (t - t0) / 1400), v = 1 - Math.pow(1 - k, 3);
      nums.forEach(function (el) { el.textContent = (Number(el.getAttribute("data-rx-count")) * v).toFixed(Number(el.getAttribute("data-rx-dec"))); });
      arcs.forEach(function (el) { el.setAttribute("stroke-dasharray", (Number(el.getAttribute("data-rx-arc")) * v).toFixed(1) + " 400"); });
      if (k < 1) win.requestAnimationFrame(step);
    })(t0);
  }
  function wireCro(root) {
    var $$ = function (sel, el) { return [].slice.call((el || root).querySelectorAll(sel)); };
    $$("[data-au-to]").forEach(function (b) { b.addEventListener("click", function () { var t = root.querySelector("#" + b.getAttribute("data-au-to")); if (t) t.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" }); }); });
    $$("[data-au-dq]").forEach(function (b) { b.addEventListener("click", function () { var k = b.getAttribute("data-au-dq"); $$("[data-au-dq]").forEach(function (x) { var on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); }); $$("[data-au-dqp]").forEach(function (p) { p.hidden = p.getAttribute("data-au-dqp") !== k; }); }); });
    var box = root.querySelector("[data-au-fl]");
    if (box) {
      var st = { f: box.getAttribute("data-def"), cat: "", all: false }, rows = $$(".rx-fl", box), cnt = box.querySelector("[data-au-fcount]"), more = box.querySelector("[data-au-fall]");
      var match = function (r) { var lv = r.getAttribute("data-lv"); return (st.f === "all" || (st.f === "ai" ? r.getAttribute("data-src") === "ai" : lv === st.f)) && (!st.cat || r.getAttribute("data-cause") === st.cat); };
      var apply = function () {
        var m = rows.filter(match), shown = st.all ? m.length : Math.min(SHOW, m.length);
        rows.forEach(function (r) { r.hidden = true; }); m.forEach(function (r, i) { r.hidden = i >= shown; });
        cnt.textContent = m.length ? "Showing " + shown + " of " + m.length : "Nothing here with this filter.";
        more.hidden = shown >= m.length; more.textContent = "Show all " + m.length;
      };
      $$("[data-au-ff]", box).forEach(function (b) { b.addEventListener("click", function () { st.f = b.getAttribute("data-au-ff"); st.all = false; $$("[data-au-ff]", box).forEach(function (x) { var on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); }); apply(); }); });
      var cs = box.querySelector("[data-au-fcat]"); if (cs) cs.addEventListener("change", function () { st.cat = cs.value; st.all = false; apply(); });
      more.addEventListener("click", function () { st.all = true; apply(); });
      box.addEventListener("click", function (e) { var h = e.target.closest(".rx-fh"); if (!h || !box.contains(h)) return; var b = h.nextElementSibling, open = b.hidden; b.hidden = !open; h.setAttribute("aria-expanded", open); });
      apply();
    }
    $$("[data-au-cov]").forEach(function (b) { b.addEventListener("click", function () {
      var k = b.getAttribute("data-au-cov");
      if (k === "fail") { var bt = root.querySelector('[data-au-ff="all"]'); if (bt) bt.click(); var f = root.querySelector("#rx-findings"); if (f) f.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" }); return; }
      var L = root.querySelector('[data-au-covl="' + k + '"]'); if (!L) return; var open = L.hidden;
      $$("[data-au-covl]").forEach(function (x) { x.hidden = true; }); $$("[data-au-cov]").forEach(function (x) { x.setAttribute("aria-expanded", "false"); x.classList.remove("on"); });
      L.hidden = !open; b.setAttribute("aria-expanded", open); b.classList.toggle("on", open);
    }); });
  }
  /* v5.13: competitor analysis (NJ, 3 Dec). Filled after the report: the engine reads 3 rival pages with a plain fetch
     and compares them on the six buyer questions. Cached for 7 days per page. */
  var QL = { what: "What is it", help: "Will it help", why_this: "Why this", how_use: "How to use", who_for: "Who it is for", why_you: "Why buy from you" };
  function rivalsHtml(d) {
    if (!d || !d.ok) return '<div class="rx-card"><p class="rx-m">' + esc((d && d.reason) || "Competitor pages could not be read this time.") + "</p></div>";
    var cur = function (v) { return v == null ? "?" : "₹" + Number(v).toLocaleString("en-IN"); };
    var cols = [{ brand: (d.you && d.you.brand) || "You", title: d.you && d.you.title, price: d.you && d.you.price, rating: d.you && d.you.rating, you: true }].concat(d.rivals || []);
    var row = function (who) { return (d.table || []).filter(function (t) { return String(t.who || "").toLowerCase() === String(who).toLowerCase(); })[0] || {}; };
    var cell = function (c, k) { var r = c.you ? row("You") : row(c.brand); return esc(r[k] || "not stated"); };
    var x = '<div class="rx-card rx-rvt"><div class="rx-rvscroll"><table class="rx-rv"><thead><tr><th></th>' + cols.map(function (c) { return "<th>" + (c.you ? "<b>You</b>" : '<a href="' + esc(c.url) + '" target="_blank" rel="noopener">' + esc(c.brand) + "</a>" + (c.source === "you" ? ' <em class="rx-qai">your pick</em>' : "")) + '<span class="rx-m">' + esc(String(c.title || "").slice(0, 60)) + "</span></th>"; }).join("") + "</tr></thead><tbody>" +
      [["Price", function (c) { return esc(cur(c.price)); }], ["Rating", function (c) { var r = c.rating; return r && r.value ? esc(r.value + (r.count ? " (" + r.count + ")" : "")) : "not shown"; }], ["Pack", function (c) { return cell(c, "pack"); }], ["Per unit", function (c) { return cell(c, "per_unit") || "-"; }], ["Offer", function (c) { return cell(c, "offer"); }], ["Delivery and returns", function (c) { return cell(c, "delivery_returns"); }], ["Warranty", function (c) { return cell(c, "warranty"); }]].map(function (r) { return "<tr><th>" + r[0] + "</th>" + cols.map(function (c) { return "<td>" + r[1](c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div></div>";
    var T = { ahead: ["ok", "You are ahead"], level: ["mid", "Level"], behind: ["bad", "You are behind"] };
    x += '<div class="rx-qgrid rx-rvq">' + (d.questions || []).map(function (q) { var t = T[q.you] || T.level; return '<article class="rx-q q-' + t[0] + '"><div class="rx-ch"><b>' + esc(QL[q.key] || q.key) + "</b>" + pill(t[0], t[1]) + '</div><p class="rx-m">' + esc(q.note) + "</p>" + (q.best && q.quote ? '<p class="rx-qok">' + esc(q.best) + ': "' + esc(q.quote) + '"</p>' : "") + "</article>"; }).join("") + "</div>";
    if ((d.borrow || []).length) x += '<article class="rx-card rx-list"><div class="rx-lh"><b>What to borrow from them</b></div>' + d.borrow.map(function (b) { return '<div class="rx-li"><i class="b-mid"></i><div><b>' + esc(b.what) + '</b> <span class="rx-m">(' + esc(b.from) + ")</span><p class=\"rx-m\">" + esc(b.why) + (b.quote ? ' They say: "' + esc(b.quote) + '"' : "") + "</p></div></div>"; }).join("") + "</article>";
    var A = d.angle;
    if (A) x += '<article class="rx-card rx-rvang"><span class="rx-k">Your angle</span><p class="rx-t">' + esc(A.summary) + "</p>" + ((A.claims || []).length ? '<ul class="rx-qgap">' + A.claims.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ul>" : "") + ((A.block_points || []).length ? '<div class="rx-rvblock"><span class="rx-k">Draft "why us" block for your page</span><b>' + esc(A.block_title) + "</b><ul>" + A.block_points.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ul></div>" : "") + "</article>";
    return x;
  }
  function loadRivals(root) {
    var sec = root.querySelector("[data-au-rivals]"); if (!sec) return;
    var cfg = win.TROOCRO_CONFIG || {}, api = cfg.auditApi; if (!api) return;
    var q; try { q = JSON.parse(sec.getAttribute("data-au-rivals")); } catch (e) { return; }
    var box = sec.querySelector(".rx-rvload");
    var ctl = win.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 150000);
    win.fetch(api + "/audit_rivals", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(q), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); }).catch(function () { return { ok: false, reason: "Competitor pages could not be read this time." }; })
      .then(function (d) { clearTimeout(t); var wrap = win.document.createElement("div"); wrap.innerHTML = rivalsHtml(d); if (box) box.replaceWith.apply(box, [].slice.call(wrap.childNodes)); });
  }
  function wire(root, again) {
    var m = root.querySelector("[data-au-more]");
    if (m) m.addEventListener("click", function () { [].forEach.call(root.querySelectorAll(".rx-chg.more"), function (li) { li.hidden = false; }); m.remove(); });
    var a = root.querySelector("[data-au-again]"); if (a && again) a.addEventListener("click", again);
    wireCro(root);
    loadRivals(root);
    var tabs = [].slice.call(root.querySelectorAll("[data-au-tab]"));
    function pick(id, focus) {
      tabs.forEach(function (t) { var on = t.getAttribute("data-au-tab") === id; t.classList.toggle("on", on); t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
      [].forEach.call(root.querySelectorAll("[data-au-panel]"), function (el) { var on = el.getAttribute("data-au-panel") === id; el.hidden = !on; if (on) countUp(el); });
      var jp = root.querySelector("[data-au-jump]"); if (jp) jp.hidden = id !== "cro";
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { pick(t.getAttribute("data-au-tab")); });
      t.addEventListener("keydown", function (e) { if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return; e.preventDefault(); var n = tabs[(i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length]; pick(n.getAttribute("data-au-tab"), true); });
    });
    if (tabs.length) pick("cro");
    var an = root.querySelector(".rx-anno"); if (!an) return;
    function show(k) {
      [].forEach.call(an.querySelectorAll(".rx-shot"), function (el) { el.hidden = el.getAttribute("data-au-k") !== String(k); });
      [].forEach.call(an.querySelectorAll(".rx-pins"), function (el) { el.hidden = el.getAttribute("data-au-pk") !== String(k); });
      [].forEach.call(an.querySelectorAll("[data-au-go]"), function (b) { var on = b.getAttribute("data-au-go") === String(k); b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
    }
    function sel(i) { [].forEach.call(an.querySelectorAll("[data-au-m]"), function (el) { el.classList.toggle("on", el.getAttribute("data-au-m") === i); }); }
    an.addEventListener("click", function (e) {
      var go = e.target.closest("[data-au-go]"); if (go) { show(go.getAttribute("data-au-go")); return; }
      var t = e.target.closest("[data-au-m]"); if (!t) return;
      if (t.hasAttribute("data-au-img")) show(t.getAttribute("data-au-img"));
      sel(t.getAttribute("data-au-m"));
    });
    var first = an.querySelector(".rx-note"); if (first) { show(first.getAttribute("data-au-img")); sel(first.getAttribute("data-au-m")); }
  }
  function failed(reason) {
    var own = /bot check|status 4|blocked|could not be read|did not load|not reached|own browser/i.test(reason || "");
    return '<div class="rx-wrap"><section class="rx-sec"><span class="rx-eyebrow">Page audit</span><h1 class="rx-fail">We couldn\'t finish this audit</h1><p class="rx-t">' + esc(String(reason || "The page could not be read or graded right now.").replace(/\s*Use "Read it from your own browser"[^.]*\./i, "")) + ' No partial result is shown.' + (own ? " You can still audit it from your own browser: it reads the page the way you see it, one click from a bookmark." : " Try again in a few minutes.") + '</p><div class="rx-next">' + (own ? '<a class="rx-btn primary" href="analyze.html?from=audit#own-browser">Read it from your own browser</a>' : "") + '<button type="button" class="rx-btn ghost" data-au-again>Try another page</button></div></section></div>';
  }
  win.TrooAudit = { render: render, wire: wire, failed: failed };
})(window);
