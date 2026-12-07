/* UI preview: the question flow (troopod.io questions + page-audit questions), then the full report with the
   revenue summary on top. Uses a saved report; nothing is sent anywhere. In the live Lite the money maths runs on the
   server; here it runs in the page only so the preview can react to the answers. */
(function () {
  "use strict";
  var doc = document, R = window.LT_FULL, BM = window.LT_BENCH || {};
  if (!R) return;
  var cnt = function (x) { return Array.isArray(x) ? x.length : +x || 0; };
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || doc).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var ARROW = '<svg width="14" height="14" aria-hidden="true"><use href="#i-arrow"/></svg>';
  var CHECK = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var SPARK = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v4M12 17v4M3 12h4M17 12h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  var P = R.product || {}, price = +P.price || 0;
  var CATS = ["Beauty & Personal Care", "Fashion & Apparel", "Jewellery & Accessories", "Health & Wellness", "Food & Beverages", "Home & Living", "Electronics & Gadgets", "Baby & Kids", "Pet Care", "Sports & Fitness", "Games & Toys"];
  var bandOf = function (p) { return !p ? null : p < 500 ? "< ₹500" : p < 2000 ? "₹500–₹2,000" : p < 5000 ? "₹2,000–₹5,000" : "₹5,000+"; };
  var DET = { category: CATS.indexOf(P.category) >= 0 ? P.category : null, aovBand: bandOf(price) };
  var personas = ((R.buyers || {}).personas || []).map(function (p, k) { return ["p" + k, p.label, p.worry]; });
  var QS = [
    { id: "category", title: "What do you sell?", sub: "It picks the checks for your category and the benchmark we compare you with.", cols: 3, opts: CATS.map(function (c) { return [c, c]; }).concat([["Other", "Others: fintech, healthtech, agencies, services"]]) },
    { id: "revenue", title: "What's your store's monthly revenue?", sub: "A rough range is fine. It turns your report into what this page is costing you in rupees.", cols: 2, opts: [["300000", "Under ₹5 lakh"], ["1250000", "₹5 lakh to ₹20 lakh"], ["6000000", "₹20 lakh to ₹1 crore"], ["30000000", "₹1 crore to ₹5 crore"], ["75000000", "Over ₹5 crore"], ["", "Not sure"]] },
    { id: "aovBand", title: "What's a typical order worth?", sub: "Stores at different price points convert very differently.", cols: 2, opts: [["< ₹500", "Under ₹500"], ["₹500–₹2,000", "₹500 to ₹2,000"], ["₹2,000–₹5,000", "₹2,000 to ₹5,000"], ["₹5,000+", "Over ₹5,000"]] },
    { id: "goal", title: "What matters most right now?", sub: "Your first fixes are ordered around it.", cols: 1, opts: [["conversion", "More orders from the same traffic"], ["aov", "Bigger baskets"], ["ads", "Better return on ad spend"], ["speed", "A faster store"], ["ai", "Showing up in AI answers"], ["repeat", "More repeat buyers"]] },
    { id: "device", title: "Where do most shoppers buy?", sub: "We read the page phone first unless you say otherwise.", cols: 2, opts: [["Phone", "Phone"], ["Desktop", "Desktop"], ["Both", "Both"], ["Not sure", "Not sure"]] },
    { id: "traffic", title: "Where do most visitors come from?", sub: "Visitors from paid ads need more convincing, so their doubts rank higher.", cols: 2, opts: [["paid", "Mostly paid ads (Meta, Google)"], ["search", "Mostly Google search"], ["social", "Mostly Instagram or influencers"], ["email", "Mostly email or WhatsApp"], ["direct", "Mostly direct"], ["unsure", "A mix, or not sure"]] },
    { id: "visitors", title: "How many people visit this page a month?", sub: "A rough guess is fine.", cols: 1, opts: [["5000", "Under 10,000"], ["30000", "10,000 to 50,000"], ["120000", "50,000 to 2 lakh"], ["300000", "Over 2 lakh"], ["", "Not sure"]] },
    { id: "buyers", title: "Who mainly buys this?", sub: "Pick up to two, or Not sure. Their doubts decide which changes come first.", cols: 1, multi: 2, opts: personas },
    { id: "competitors", title: "Who do shoppers compare you with?", sub: "Optional. Add up to two sites and we'll show where they're ahead.", type: "comp" }
  ];
  var DEF = { goal: "conversion", device: "Phone", traffic: "unsure" };
  var QA = { buyers: [], competitors: ["", ""] }, qi = 0, advT = 0;
  var cur = function (q) { return QA[q.id] !== undefined ? QA[q.id] : DET[q.id] || DEF[q.id]; };

  /* ---------- money (same rules the live Lite will run on the server) ---------- */
  function money(n) {
    if (n == null || !isFinite(n)) return "–";
    var a = Math.abs(n);
    if (a >= 1e7) return "₹" + (Math.round(n / 1e5) / 100).toFixed(2).replace(/\.?0+$/, "") + " crore";
    if (a >= 1e5) return "₹" + (Math.round(n / 1e3) / 100).toFixed(2).replace(/\.?0+$/, "") + " lakh";
    return "₹" + Math.round(n).toLocaleString("en-IN");
  }
  var BAND_MID = { "< ₹500": 400, "₹500–₹2,000": 1200, "₹2,000–₹5,000": 3200, "₹5,000+": 7500 };
  function math() {
    var cat = cur(QS[0]) || "Other", band = cur(QS[2]) || bandOf(price), cu = (R.pillars || {}).customer || {};
    var met = cnt(cu.met), part = cnt(cu.partial), miss = cnt(cu.missing), tot = met + part + miss;
    var settled = tot ? (met + 0.5 * part) / tot * 100 : null;
    var revIn = +QA.revenue || 0, vis = +QA.visitors || 0;
    var cvr = BM[cat + "|" + band] || BM["Other|" + band] || 1.5, aov = price || BAND_MID[band] || 0;
    var est = (vis || 30000) * cvr / 100 * aov, rev = revIn || est;
    if (!rev || settled == null) return null;
    var lossRate = Math.min(0.35, Math.max(0.03, 0.5 * (85 - settled) / 85));
    var L = R.lift_total || {}, lo = (+L.low || 0) / 100, mid = (+L.mid || 0) / 100;
    var hi = Math.min(mid || lo, 0.75 * lossRate); lo = Math.min(lo, hi);
    return { rev: rev, revSrc: revIn ? "you" : "estimate", vis: vis || 30000, visSrc: vis ? "you" : "estimate", cvr: cvr, cat: cat, aov: aov, settled: settled, lossRate: lossRate, loss: rev * lossRate, upLo: rev * lo, upHi: rev * hi, lift: L, nFix: (R.changes || []).length };
  }

  /* ---------- summary on top of the report ---------- */
  function summary() {
    var C = R.coverage || {}, fail = +C.fail || 0, pass = +C.pass || 0, judged = fail + pass, pct = judged ? Math.round(100 * fail / judged) : 0;
    var cu0 = (R.pillars || {}).customer || {}, cu = { missing: cnt(cu0.missing), partial: cnt(cu0.partial) }, sp = (R.pillars || {}).speed || {}, ui = (R.pillars || {}).ui || {};
    var slow = Object.keys(sp.rated || {}).filter(function (k) { return sp.rated[k] === "poor"; }).length;
    var M = math(), Rr = 54, C0 = 2 * Math.PI * Rr;
    var sub = [cu.missing ? cu.missing + " buyer questions left unanswered" : "", cu.partial ? cu.partial + " answered only in part" : "", slow ? slow + " speed problem" + (slow > 1 ? "s" : "") : ""].filter(Boolean).join("  ·  ");
    var h = '<section class="ls-hero"><div class="ls-top"><div class="ls-head"><span class="ls-badge">' + SPARK + "Needs attention</span>" +
      '<h2>You’re <em>failing ' + fail + " conversion signals</em> on this page.</h2><p>Every one is a reason a shopper leaves without buying" + (sub ? "  ·  " + esc(sub) : "") + "</p></div>" +
      '<div class="ls-gauge"><div class="ls-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="' + Rr + '" class="bg"/><circle cx="60" cy="60" r="' + Rr + '" class="fg" stroke-dasharray="' + (C0 * pct / 100).toFixed(1) + " " + C0.toFixed(1) + '"/></svg><b>' + fail + "<small>/" + judged + '</small></b></div><span class="ls-k">Signals failing</span><div class="ls-bar"><i style="width:' + pct + '%"></i></div><span class="ls-pct">' + pct + "% of checks failed</span></div></div>";
    h += '<div class="ls-chips"><span><b>' + (cu.missing || 0) + "</b> questions unanswered</span><span><b>" + (cu.partial || 0) + "</b> answered in part</span>" + (ui.average != null ? "<span>Design <b>" + ui.average + "/5</b></span>" : "") + (sp.score != null ? "<span>Speed <b>" + sp.score + "/100</b></span>" : "") + "<span><b>" + (C.checks || judged) + "</b> signals checked</span></div>";
    if (M) {
      h += '<div class="ls-sum"><span class="ls-k">Summary</span><h3>What this page is costing you, and what we can win back</h3></div>';
      h += '<div class="ls-row loss"><span class="ls-k">Revenue you’re losing</span><p>Based on our analysis, you’re losing <b>' + money(M.loss) + "</b> every month.</p><span class=\"ls-s\">This page settles only " + Math.round(M.settled) + "% of the doubts shoppers have before they buy, so about " + Math.round(M.lossRate * 100) + "% of the sales it could make walk away.</span></div>";
      h += '<div class="ls-row gain"><span class="ls-k">Revenue we can unlock</span><p>We can get you <b>' + money(M.upLo) + (M.upHi > M.upLo * 1.05 ? " to " + money(M.upHi) : "") + "</b> more every month, on the same traffic.</p><span class=\"ls-s\">From the " + M.nFix + " fixes we found on this page. " + (M.lift.source ? "Counted from " + esc(M.lift.source) + (M.lift.measured ? ", where " + esc(M.lift.metric || "add-to-cart") + " rose " + M.lift.measured + "%" : "") + ", taken at the lower end." : "") + "</span></div>";
      var basis = M.revSrc === "you" ? "Based on your monthly revenue of about " + money(M.rev) + "." :
        "Based on an estimated " + money(M.rev) + " a month: " + (M.visSrc === "you" ? "" : "about ") + M.vis.toLocaleString("en-IN") + " visitors × " + M.cvr + "% conversion (the " + esc(M.cat) + " benchmark) × " + money(M.aov) + " order value. Tell us your revenue for an exact figure.";
      h += '<p class="ls-basis">' + basis + " Estimates, not a promise.</p>";
    }
    return h + "</section>";
  }


  /* ---------- Fix first on the phone: each fix shown on a crop of the phone screenshot ----------
     Preview: the boxes below were placed by hand on the saved screenshots. In the live Lite the engine places them. */
  var LOCS = window.LT_LOCS || {};
  function shot(i, loc, shots) {
    var src = shots[loc.image]; if (!src) return "";
    var b = loc.box, top = b[0] / 10, left = b[1] / 10, h = (b[2] - b[0]) / 10, w = (b[3] - b[1]) / 10;
    var mid = (b[0] + b[2]) / 2000, win = 0.5; /* show about half the screen height, centred on the box */
    var y0 = Math.max(0, Math.min(1 - win, mid - win / 2));
    var add = loc.kind === "add";
    return '<figure class="ls-fig' + (add ? " add" : "") + '" data-ls-zoom="' + i + '" role="button" tabindex="0" aria-label="Open this screenshot full size"><div class="ls-crop" style="--ratio:' + (win * 844 / 390).toFixed(4) + '"><div class="ls-img" style="transform:translateY(' + (-y0 * 100).toFixed(2) + '%)">' +
      '<img src="' + src + '" alt="" loading="lazy"><span class="ls-box" style="top:' + top + "%;left:" + left + "%;width:" + w + "%;height:" + h + '%"><i>' + (add ? "Add it here" : String(i + 1)) + "</i></span></div></div>" +
      "<figcaption>On your page · phone screen " + (loc.image + 1) + "</figcaption></figure>";
  }

  /* ---------- full-size screenshot: tap to open, zoom with buttons, wheel or pinch, drag to move ---------- */
  var LB = null;
  function openZoom(i) {
    var loc = LOCS[i + 1], src = (((R.annotations || {}).images) || [])[loc && loc.image];
    if (!loc || !src) return;
    var b = loc.box, add = loc.kind === "add";
    var el = doc.createElement("div"); el.className = "ls-lb" + (add ? " add" : ""); el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Screenshot, full size");
    el.innerHTML = '<div class="ls-lb-bar"><span>Fix ' + (i + 1) + " · phone screen " + (loc.image + 1) + '</span><div class="ls-lb-ctl"><button type="button" data-z="-" aria-label="Zoom out">&minus;</button><button type="button" data-z="0" aria-label="Fit to screen">Fit</button><button type="button" data-z="+" aria-label="Zoom in">+</button><button type="button" data-z="x" aria-label="Close">&times;</button></div></div>' +
      '<div class="ls-lb-view"><div class="ls-lb-pic"><img src="' + src + '" alt="Your page on a phone"><span class="ls-box" style="top:' + b[0] / 10 + "%;left:" + b[1] / 10 + "%;width:" + (b[3] - b[1]) / 10 + "%;height:" + (b[2] - b[0]) / 10 + '%"><i>' + (add ? "Add it here" : String(i + 1)) + "</i></span></div></div>";
    doc.body.appendChild(el); doc.body.classList.add("ls-noscroll");
    var view = $(".ls-lb-view", el), pic = $(".ls-lb-pic", el), st = { k: 1, x: 0, y: 0 };
    var apply = function () { pic.style.transform = "translate(" + st.x + "px," + st.y + "px) scale(" + st.k + ")"; };
    var zoom = function (f, cx, cy) {
      var r = view.getBoundingClientRect(); cx = (cx == null ? r.left + r.width / 2 : cx) - r.left - pic.offsetLeft; cy = (cy == null ? r.top + r.height / 2 : cy) - r.top - pic.offsetTop;
      var k2 = Math.max(1, Math.min(5, st.k * f)), q = k2 / st.k;
      st.x = cx - (cx - st.x) * q; st.y = cy - (cy - st.y) * q; st.k = k2; if (k2 === 1) { st.x = 0; st.y = 0; } apply();
    };
    LB = { el: el, close: function () { doc.body.classList.remove("ls-noscroll"); el.remove(); LB = null; } };
    el.addEventListener("click", function (e) {
      var z = e.target.closest("[data-z]"); if (z) { var v = z.getAttribute("data-z"); if (v === "x") LB.close(); else if (v === "0") { st = { k: 1, x: 0, y: 0 }; apply(); } else zoom(v === "+" ? 1.5 : 1 / 1.5); return; }
      if (e.target === view) LB.close();
    });
    view.addEventListener("wheel", function (e) { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
    view.addEventListener("dblclick", function (e) { if (st.k > 1) { st = { k: 1, x: 0, y: 0 }; apply(); } else zoom(2.2, e.clientX, e.clientY); });
    var pts = {}, last = null, pinch0 = null;
    view.addEventListener("pointerdown", function (e) { if (e.target.closest(".ls-lb-bar")) return; pts[e.pointerId] = [e.clientX, e.clientY]; view.setPointerCapture(e.pointerId); last = [e.clientX, e.clientY]; });
    view.addEventListener("pointermove", function (e) {
      if (!pts[e.pointerId]) return; pts[e.pointerId] = [e.clientX, e.clientY];
      var ids = Object.keys(pts);
      if (ids.length === 2) { var a = pts[ids[0]], c = pts[ids[1]], d = Math.hypot(a[0] - c[0], a[1] - c[1]); if (pinch0) zoom(d / pinch0, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2); pinch0 = d; return; }
      if (st.k > 1 && last) { st.x += e.clientX - last[0]; st.y += e.clientY - last[1]; apply(); }
      last = [e.clientX, e.clientY];
    });
    var up = function (e) { delete pts[e.pointerId]; pinch0 = null; last = null; };
    view.addEventListener("pointerup", up); view.addEventListener("pointercancel", up);
    $('[data-z="x"]', el).focus();
  }
  doc.addEventListener("click", function (e) { var f = e.target.closest("[data-ls-zoom]"); if (f) openZoom(+f.getAttribute("data-ls-zoom")); });
  doc.addEventListener("keydown", function (e) {
    if (LB && e.key === "Escape") { LB.close(); return; }
    if (LB && (e.key === "+" || e.key === "=")) $('[data-z="+"]', LB.el).click();
    if (LB && e.key === "-") $('[data-z="-"]', LB.el).click();
    var f = e.target.closest && e.target.closest("[data-ls-zoom]"); if (!LB && f && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openZoom(+f.getAttribute("data-ls-zoom")); }
  });

  function annotateFixes(root) {
    var shots = ((R.annotations || {}).images) || [];
    if (!shots.length) return;
    $$(".rv-fix", root).forEach(function (a, i) {
      var loc = LOCS[i + 1]; if (!loc || a.querySelector(".ls-fig")) return;
      var fm = a.querySelector(".rv-fm"), pair = a.querySelector(".rv-pair"), meta = a.querySelector(".rv-meta2");
      if (!fm || !pair) return;
      var body = doc.createElement("div"); body.className = "ls-fixbody";
      body.innerHTML = shot(i, loc, shots);
      var txt = doc.createElement("div"); txt.className = "ls-fixtxt";
      txt.appendChild(pair); if (meta) txt.appendChild(meta);
      body.appendChild(txt); fm.appendChild(body);
    });
  }

  /* ---------- report ---------- */
  function showReport() {
    clearTimeout(advT);
    var main = $("main");
    main.innerHTML = '<section data-panel="report" aria-label="Your report"><div data-report></div></section>';
    var root = $("[data-report]", main);
    root.innerHTML = window.TrooAudit.render(R);
    window.TrooAudit.wire(root, function () { location.hash = ""; location.reload(); });
    var cro = $('[data-au-panel="cro"]', root);
    if (cro) cro.insertAdjacentHTML("afterbegin", summary()); else root.insertAdjacentHTML("afterbegin", summary());
    annotateFixes(root);
    /* Lite does not show All findings or Coverage (the live Lite never sends them) */
    ["rx-findings", "rx-coverage"].forEach(function (id) { var el = doc.getElementById(id); if (el) el.parentNode.removeChild(el); $$('[data-au-to="' + id + '"]', root).forEach(function (b) { b.parentNode.removeChild(b); }); });
    doc.body.setAttribute("data-an-view", "report");
    window.scrollTo(0, 0);
  }

  /* ---------- questions ---------- */
  function facts() {
    var C = R.coverage || {};
    return [["Page", "Product page"], ["Category", DET.category || "Reading…"], ["Price", price ? money(price) : "–"], ["Reviews read", (C.reviews && C.reviews.read) || "–"], ["Checks lined up", C.checks || "–"]]
      .map(function (f) { return "<li><span>" + esc(f[0]) + "</span><b>" + esc(f[1]) + "</b></li>"; }).join("");
  }
  function qHtml(q, i) {
    var h = '<span class="qz-num">' + (i + 1) + ARROW + '</span><h2 class="qz-title" id="qz-title">' + esc(q.title) + '</h2><p class="qz-sub">' + esc(q.sub) + "</p>";
    if (q.type === "comp") {
      h += '<div class="qz-comp">' + [0, 1].map(function (k) { return '<label class="an-input qz-inp"><span class="pfx">https://</span><input type="text" inputmode="url" autocapitalize="none" spellcheck="false" data-qz-comp="' + k + '" placeholder="' + (k ? "another.com" : "competitor.com") + '" value="' + esc(QA.competitors[k]) + '"></label>'; }).join("") +
        '</div><div class="qz-go"><button class="btn btn-primary qz-start" type="button" data-qz-start>See my report ' + ARROW + '</button><span class="qz-enter">or press <kbd>Enter</kbd></span></div>';
      return h;
    }
    var d = DET[q.id], c = cur(q);
    if (d) { var lab = (q.opts.filter(function (o) { return o[0] === d; })[0] || [0, d])[1]; h += '<div class="qz-det">' + SPARK + "<span>We read you as <b>" + esc(lab) + "</b>. Keep it or pick another.</span></div>"; }
    var opts = q.multi ? q.opts.concat([["unsure", "Not sure", ""]]) : q.opts;
    h += '<div class="qz-opts c' + (q.cols || 1) + '" role="' + (q.multi ? "group" : "radiogroup") + '" aria-labelledby="qz-title">' + opts.map(function (o, k) {
      var on = q.multi ? (o[0] === "unsure" ? !QA.buyers.length && QA.buyersTouched : QA.buyers.indexOf(o[0]) >= 0) : String(c) === String(o[0]) && c !== undefined;
      return '<button type="button" class="qz-opt' + (on ? " on" : "") + '" role="' + (q.multi ? "checkbox" : "radio") + '" aria-checked="' + on + '" data-v="' + esc(o[0]) + '"><kbd>' + String.fromCharCode(65 + k) + "</kbd><span>" + esc(o[1]) +
        (d === o[0] ? ' <em class="qz-detected">Detected</em>' : "") + (o[2] ? '<small class="qz-small">' + esc(o[2]) + "</small>" : "") + '</span><i class="tick">' + CHECK + "</i></button>";
    }).join("") + "</div>";
    return h + '<div class="qz-go"><button class="btn btn-light btn-sm qz-ok" type="button" data-qz-ok>OK ' + CHECK + '</button><span class="qz-enter">press <kbd>Enter</kbd></span></div>';
  }
  function renderQ(i) {
    var q = QS[i], st = $("[data-qz-stage]");
    st.innerHTML = '<div class="qz-q">' + qHtml(q, i) + "</div>";
    $$("[data-qz-prog] i").forEach(function (b, k) { b.className = k < i ? "done" : k === i ? "cur" : ""; });
    $("[data-qz-count]").textContent = (i + 1) + " of " + QS.length;
    $("[data-qz-back]").classList.toggle("is-off", i === 0);
  }
  function choose(v) {
    var q = QS[qi]; if (!q || q.type === "comp") return;
    if (q.multi) {
      var sl = QA.buyers.slice(); QA.buyersTouched = true;
      if (v === "unsure") sl = []; else { var ix = sl.indexOf(v); if (ix >= 0) sl.splice(ix, 1); else { sl.push(v); if (sl.length > q.multi) sl.shift(); } }
      QA.buyers = sl; renderQ(qi); return;
    }
    QA[q.id] = v; renderQ(qi);
    clearTimeout(advT); advT = setTimeout(next, 420);
  }
  function next() { clearTimeout(advT); var q = QS[qi]; if (q.type !== "comp" && QA[q.id] === undefined && cur(q) !== undefined) QA[q.id] = cur(q); if (qi < QS.length - 1) { qi++; renderQ(qi); } else showReport(); }
  function prev() { clearTimeout(advT); if (qi > 0) { qi--; renderQ(qi); } }

  function startQuestions() {
    var main = $("main");
    main.innerHTML = '<section data-panel="questions" aria-label="A few quick questions"><div class="qz"><div class="wrap qz-wrap"><div class="qz-main">' +
      '<div class="qz-top"><div class="qz-prog" data-qz-prog aria-hidden="true">' + QS.map(function () { return "<i></i>"; }).join("") + '</div><span class="an-label" data-qz-count>1 of ' + QS.length + "</span></div>" +
      '<div class="qz-stage" data-qz-stage></div><div class="qz-nav"><button class="qz-link" type="button" data-qz-back><svg width="13" height="13"><use href="#i-left"/></svg>Back</button><span class="qz-hint">Press a letter to answer, <kbd>Enter</kbd> to continue</span><button class="qz-link" type="button" data-qz-skip>Skip to my report<svg width="13" height="13"><use href="#i-arrow"/></svg></button></div></div>' +
      '<aside class="qz-live" aria-live="polite"><div class="qz-live-card"><div class="qz-live-top"><span class="an-tag live">Page read</span><span class="an-label">preview</span></div>' +
      '<div class="browser"><div class="bbar"><i></i><i></i><i></i><span class="url">' + esc(String(P.url || "").replace(/^https?:\/\/(www\.)?/, "")) + "</span></div>" +
      '<div class="bview ls-shot">' + (P.image ? '<img src="' + esc(P.image) + '" alt="">' : "") + "</div></div>" +
      '<div class="qz-live-title">' + esc(P.title || "") + '</div><ul class="qz-facts">' + facts() + '</ul><p class="an-note">Your scan is already running. Answer while it reads.</p></div></aside></div></div></section>';
    doc.body.setAttribute("data-an-view", "questions");
    renderQ(0);
  }

  doc.addEventListener("click", function (e) {
    var t = e.target.closest("[data-v], [data-qz-ok], [data-qz-back], [data-qz-skip], [data-qz-start]");
    if (!t) return;
    if (t.hasAttribute("data-v")) choose(t.getAttribute("data-v"));
    else if (t.hasAttribute("data-qz-ok")) next();
    else if (t.hasAttribute("data-qz-back")) prev();
    else if (t.hasAttribute("data-qz-skip")) showReport();
    else if (t.hasAttribute("data-qz-start")) { $$("[data-qz-comp]").forEach(function (x) { QA.competitors[+x.getAttribute("data-qz-comp")] = x.value.trim(); }); showReport(); }
  });
  doc.addEventListener("keydown", function (e) {
    if (doc.body.getAttribute("data-an-view") !== "questions" || e.metaKey || e.ctrlKey || e.altKey) return;
    var q = QS[qi], inInput = /INPUT|TEXTAREA/.test((e.target || {}).tagName || "");
    if (e.key === "Enter") { e.preventDefault(); if (q.type === "comp") $("[data-qz-start]").click(); else next(); return; }
    if (inInput || q.type === "comp") return;
    var k = e.key.toUpperCase().charCodeAt(0) - 65, b = $$(".qz-opt")[k];
    if (e.key.length === 1 && b) { e.preventDefault(); choose(b.getAttribute("data-v")); }
  });

  if (/report/.test(location.hash)) showReport(); else startQuestions();
})();
