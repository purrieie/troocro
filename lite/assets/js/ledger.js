/* TrooCRO Lite, "The Ledger" design: question flow, then the report in three reads (CRO, Design, Speed).
   UI preview: draws a saved report; nothing is sent anywhere. In the live Lite the money maths and the trimming run on
   the server, and the locked fixes arrive as a count only. */
(function () {
  "use strict";
  var doc = document, R = null, BM = window.LT_BENCH || {}, LOCS = window.LT_LOCS || {};
  var DEMO = "https://calendly.com/nj-troopod/troopod-demo";
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || doc).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var cnt = function (x) { return Array.isArray(x) ? x.length : +x || 0; };
  var main = $("main");
  var LOGO = '<svg width="22" height="22" aria-hidden="true"><use href="#mark"/></svg>';
  var CHECK = '<svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var SPARK = '<svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v4M12 17v4M3 12h4M17 12h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var LOCK = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 1 1 6 0v3H9Z"/></svg>';
  var ARROW = "→";

  var P, price, PIL, CU, UI, SP, DET, personas, COV, FAIL, JUDGED, MISS, PART, POOR, GOOD, SHOTS;
  var CATS = ["Beauty & Personal Care", "Fashion & Apparel", "Jewellery & Accessories", "Health & Wellness", "Food & Beverages", "Home & Living", "Electronics & Gadgets", "Baby & Kids", "Pet Care", "Sports & Fitness", "Games & Toys"];
  var bandOf = function (p) { return !p ? null : p < 500 ? "< ₹500" : p < 2000 ? "₹500–₹2,000" : p < 5000 ? "₹2,000–₹5,000" : "₹5,000+"; };
  /* amounts are shown in the store's own currency: rupees in lakh and crore, anything else with its own symbol */
  var CURR = "INR", SYM = { USD: "$", GBP: "£", EUR: "€", AUD: "A$", CAD: "C$", SGD: "S$", NZD: "NZ$" };
  var money = function (n) {
    if (n == null || !isFinite(n)) return "–";
    var a = Math.abs(n);
    if (CURR !== "INR") {
      var sy = SYM[CURR] || CURR + " ", v = a >= 1e6 ? (Math.round(n / 1e5) / 10) + "M" : a >= 1e4 ? Math.round(n / 1e3) + "K" : Math.round(n).toLocaleString("en-US");
      return sy + v;
    }
    if (a >= 1e7) return "₹" + (Math.round(n / 1e5) / 100).toFixed(2).replace(/\.?0+$/, "") + " crore";
    if (a >= 1e5) return "₹" + (Math.round(n / 1e3) / 100).toFixed(2).replace(/\.?0+$/, "") + " lakh";
    return "₹" + Math.round(n).toLocaleString("en-IN");
  };

  /* ---------------- questions ---------------- */
  var QS = [
    { id: "category", short: "You sell", title: "What do you sell?", sub: "It picks the checks for your category and the benchmark we compare you with.", opts: CATS.map(function (c) { return [c, c]; }).concat([["Other", "Others: fintech, healthtech, agencies, services"]]) },
    { id: "revenue", short: "Monthly revenue", title: "What's your store's monthly revenue?", sub: "A rough range is fine. It turns your report into what this page is costing you in rupees.", opts: [["300000", "Under ₹5 lakh"], ["1250000", "₹5 lakh to ₹20 lakh"], ["6000000", "₹20 lakh to ₹1 crore"], ["30000000", "₹1 crore to ₹5 crore"], ["75000000", "Over ₹5 crore"], ["", "Not sure"]] },
    { id: "aovBand", short: "Typical order", title: "What's a typical order worth?", sub: "Stores at different price points convert very differently.", opts: [["< ₹500", "Under ₹500"], ["₹500–₹2,000", "₹500 to ₹2,000"], ["₹2,000–₹5,000", "₹2,000 to ₹5,000"], ["₹5,000+", "Over ₹5,000"]] },
    { id: "goal", short: "Main goal", title: "What matters most right now?", sub: "Your first fixes are ordered around it.", opts: [["conversion", "More orders from the same traffic"], ["aov", "Bigger baskets"], ["ads", "Better return on ad spend"], ["speed", "A faster store"], ["ai", "Showing up in AI answers"], ["repeat", "More repeat buyers"]] },
    { id: "device", short: "Shoppers buy on", title: "Where do most shoppers buy?", sub: "We read the page phone first unless you say otherwise.", opts: [["Phone", "Phone"], ["Desktop", "Desktop"], ["Both", "Both"], ["Not sure", "Not sure"]] },
    { id: "traffic", short: "Visitors come from", title: "Where do most visitors come from?", sub: "Visitors from paid ads need more convincing, so their doubts rank higher.", opts: [["paid", "Mostly paid ads (Meta, Google)"], ["search", "Mostly Google search"], ["social", "Mostly Instagram or influencers"], ["email", "Mostly email or WhatsApp"], ["direct", "Mostly direct"], ["unsure", "A mix, or not sure"]] },
    { id: "visitors", short: "Monthly visitors", title: "How many people visit this page a month?", sub: "A rough guess is fine.", opts: [["5000", "Under 10,000"], ["30000", "10,000 to 50,000"], ["120000", "50,000 to 2 lakh"], ["300000", "Over 2 lakh"], ["", "Not sure"]] },
    { id: "buyers", short: "Who buys", title: "Who mainly buys this?", sub: "Pick up to two, or Not sure. Their doubts decide which changes come first.", multi: 2, opts: [] },
    { id: "competitors", short: "Compared with", title: "Who do shoppers compare you with?", sub: "Optional. Add up to two sites and we'll show where they're ahead.", type: "comp" }
  ];
  var DEF = { goal: "conversion", device: "Phone", traffic: "unsure" };
  var QA = { buyers: [], competitors: ["", ""] }, advT = 0;
  var cur = function (q) { return QA[q.id] !== undefined ? QA[q.id] : DET[q.id] || DEF[q.id]; };
  /* ---------------- money (same rules the live Lite runs on the server) ---------------- */
  var BAND_MID = { "< ₹500": 400, "₹500–₹2,000": 1200, "₹2,000–₹5,000": 3200, "₹5,000+": 7500 };
  function math() {
    if (R.money) { var S = R.money; if (S.hidden) return null; S.lift = S.lift || {}; return S; } /* live: the server works the money out */
    var cat = cur(QS[0]) || "Other", band = cur(QS[2]) || bandOf(price);
    var met = cnt(CU.met), part = cnt(CU.partial), miss = cnt(CU.missing), tot = met + part + miss;
    var settled = tot ? (met + 0.5 * part) / tot * 100 : null;
    var revIn = +QA.revenue || 0, vis = +QA.visitors || 0;
    var cvr = BM[cat + "|" + band] || BM["Other|" + band] || 1.5, aov = price || BAND_MID[band] || 0;
    var est = (vis || 30000) * cvr / 100 * aov, rev = revIn || est;
    if (!rev || settled == null) return null;
    var lossRate = Math.min(0.35, Math.max(0.03, 0.5 * (85 - settled) / 85));
    var L = R.lift_total || {}, lo = (+L.low || 0) / 100, mid = (+L.mid || 0) / 100;
    var hi = Math.min(mid || lo, 0.75 * lossRate); lo = Math.min(lo, hi);
    return { rev: rev, revSrc: revIn ? "you" : "estimate", vis: vis || 30000, visSrc: vis ? "you" : "estimate", cvr: cvr, cat: cat, aov: aov, settled: settled, lossRate: lossRate, loss: rev * lossRate, lo: lo, hi: hi, upLo: rev * lo, upHi: rev * hi, lift: L, nFix: (R.changes || []).length };
  }

  /* ---------------- shared report parts ---------------- */
  function bind(d) {
    R = d; P = R.product || {}; price = +P.price || 0; CURR = String((R.money && R.money.currency) || P.currency || "INR").toUpperCase(); PIL = R.pillars || {}; CU = PIL.customer || {}; UI = PIL.ui || {}; SP = PIL.speed || {};
    DET = { category: CATS.indexOf(P.category) >= 0 ? P.category : null, aovBand: bandOf(price) };
    personas = ((R.buyers || {}).personas || []).map(function (p, k) { return ["p" + k, p.label, p.worry]; }); QS[7].opts = personas;
    COV = R.coverage || {}; FAIL = +COV.fail || 0; JUDGED = FAIL + (+COV.pass || 0);
    MISS = cnt(CU.missing); PART = cnt(CU.partial);
    POOR = Object.keys(SP.rated || {}).filter(function (k) { return SP.rated[k] === "poor"; });
    GOOD = Object.keys(SP.rated || {}).filter(function (k) { return SP.rated[k] === "good"; });
    SHOTS = (R.fix_shots && R.fix_shots.length ? R.fix_shots : (R.annotations || {}).images) || [];
  }
  var FIELD_WORD = { FAST: "good", AVERAGE: "average", SLOW: "poor" };
  var tone = function (s) { return s >= 4 ? "g" : s >= 3 ? "a" : "r"; };
  var speedTone = function (s) { return s >= 90 ? "g" : s >= 50 ? "a" : "r"; };
  function head(tab) {
    var meta = ["Page audit", P.brand, price ? money(price) : "", P.category, "Goal: " + String((R.header || {}).goal || "conversion").toLowerCase(), "Device: " + String((R.header || {}).device || "phone").toLowerCase()].filter(Boolean).join("  ·  ");
    var t = function (id, label, val, cls) { return '<button type="button" class="lr-tab' + (tab === id ? " on" : "") + '" data-tab="' + id + '">' + label + ' <em class="' + cls + '">' + val + "</em></button>"; };
    return '<header class="lr-head"><div class="lr-meta"><span class="lr-dt">' + esc(meta) + '</span><span class="lr-ph">' + esc(["Page audit", P.brand, price ? money(price) : ""].filter(Boolean).join("  ·  ")) + '</span></div><div class="lr-titlerow"><h1>' + (P.logo ? '<span class="lr-logo"><img src="' + esc(P.logo) + '" alt="' + esc(P.brand || "Brand") + '" loading="lazy"></span>' : "") + "<span>" + esc(P.title || "Your product page") + '</span></h1></div>' +
      '<nav class="lr-tabs" aria-label="Report reads">' + t("cro", "CRO", MISS + " doubts", "r") + t("design", "Design", (UI.average != null ? UI.average + " / 5" : "–"), tone(UI.average)) + t("speed", "Speed", (SP.score != null ? SP.score + " / 100" : "–"), speedTone(SP.score)) + "</nav></header>";
  }
  function otherReads(tab) {
    var card = function (id, k, big, small) { return '<button type="button" class="lr-side lr-read" data-tab="' + id + '"><span class="lr-k">' + k + "</span><b>" + big + "</b><small>" + small + "</small><i>" + ARROW + "</i></button>"; };
    var cards = [];
    if (tab !== "cro") cards.push(card("cro", "CRO", MISS + " doubts unanswered", FAIL + " of " + JUDGED + " signals failing"));
    if (tab !== "design" && UI.average != null) cards.push(card("design", "Design", UI.average + " / 5", esc(UI.label || "") + " · 3 checks to fix first"));
    if (tab !== "speed" && SP.score != null) cards.push(card("speed", "Speed", SP.score + " / 100", esc(SP.band || "") + (POOR.length ? " · " + POOR.length + " speed problem" + (POOR.length > 1 ? "s" : "") : "")));
    return '<section class="lr-sec lr-others"><span class="lr-k">The other two reads</span><div class="lr-two">' + cards.join("") + "</div></section>";
  }
  function cta(second) {
    return '<section class="lr-cta"><div><h2>Want these fixes built for you?</h2><p>TrooCRO builds and tests them on your store.</p></div><div class="lr-cta-b"><a class="lr-btn" href="' + DEMO + '" target="_blank" rel="noopener">Fix it with TrooCRO</a>' + second + "</div></section>";
  }

  /* ---------------- phone crops and zoom ---------------- */
  function locOf(c, i) { return c.loc && R.fix_shots ? c.loc : LOCS[i + 1] || null; }
  function crop(src, boxes, focus, attrs, cap) {
    // desktop shows about half a screen; phone shows a wide strip (about 29% of a screen) around the box
    var f = focus || [0, 0, 1000, 1000], at = function (win) { var top = f[0] / 1000, h = (f[2] - f[0]) / 1000, y = h + 0.06 > win ? top - 0.03 : (f[0] + f[2]) / 2000 - win / 2; return Math.max(0, Math.min(1 - win, y)); };
    var w1 = 0.5, w2 = 0.62 * 390 / 844;
    return '<figure class="lr-shot" ' + attrs + ' role="button" tabindex="0" aria-label="Open this screenshot full size"><div class="lr-crop" style="--r:' + (w1 * 844 / 390).toFixed(4) + ';--r2:0.62;--ty:' + (-at(w1) * 100).toFixed(2) + '%;--ty2:' + (-at(w2) * 100).toFixed(2) + '%"><div class="lr-img"><img src="' + src + '" alt="" loading="lazy">' + boxes + "</div></div>" + (cap ? "<figcaption>" + cap + "</figcaption>" : "") + "</figure>";
  }
  function boxHtml(b, kind, label, sev) {
    return '<span class="lr-box ' + (kind === "add" ? "add" : sev === "minor" ? "minor" : "here") + '" style="top:' + b[0] / 10 + "%;left:" + b[1] / 10 + "%;width:" + (b[3] - b[1]) / 10 + "%;height:" + (b[2] - b[0]) / 10 + '%"><i>' + esc(label) + "</i></span>";
  }
  var ZOOMS = [];
  function zoomable(src, boxes, title) { ZOOMS.push({ src: src, boxes: boxes, title: title }); return 'data-zoom="' + (ZOOMS.length - 1) + '"'; }
  var LB = null;
  function openZoom(k) {
    var Z = ZOOMS[k]; if (!Z) return;
    var el = doc.createElement("div"); el.className = "lr-lb"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
    el.innerHTML = '<div class="lr-lb-bar"><span>' + esc(Z.title) + '</span><div><button type="button" data-z="-" aria-label="Zoom out">&minus;</button><button type="button" data-z="0">Fit</button><button type="button" data-z="+" aria-label="Zoom in">+</button><button type="button" data-z="x" aria-label="Close">&times;</button></div></div><div class="lr-lb-view"><div class="lr-lb-pic"><img src="' + Z.src + '" alt="Your page on a phone">' + Z.boxes + "</div></div>";
    doc.body.appendChild(el); doc.body.classList.add("lr-noscroll");
    var view = $(".lr-lb-view", el), pic = $(".lr-lb-pic", el), st = { k: 1, x: 0, y: 0 };
    var apply = function () { pic.style.transform = "translate(" + st.x + "px," + st.y + "px) scale(" + st.k + ")"; };
    var zoom = function (f, cx, cy) {
      var r = view.getBoundingClientRect(); cx = (cx == null ? r.left + r.width / 2 : cx) - r.left - pic.offsetLeft; cy = (cy == null ? r.top + r.height / 2 : cy) - r.top - pic.offsetTop;
      var k2 = Math.max(1, Math.min(5, st.k * f)), q = k2 / st.k; st.x = cx - (cx - st.x) * q; st.y = cy - (cy - st.y) * q; st.k = k2; if (k2 === 1) { st.x = 0; st.y = 0; } apply();
    };
    LB = { el: el, close: function () { doc.body.classList.remove("lr-noscroll"); el.remove(); LB = null; } };
    el.addEventListener("click", function (e) { var z = e.target.closest("[data-z]"); if (z) { var v = z.getAttribute("data-z"); if (v === "x") LB.close(); else if (v === "0") { st = { k: 1, x: 0, y: 0 }; apply(); } else zoom(v === "+" ? 1.5 : 1 / 1.5); return; } if (e.target === view) LB.close(); });
    view.addEventListener("wheel", function (e) { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
    view.addEventListener("dblclick", function (e) { if (st.k > 1) { st = { k: 1, x: 0, y: 0 }; apply(); } else zoom(2.2, e.clientX, e.clientY); });
    var pts = {}, last = null, pinch0 = null;
    view.addEventListener("pointerdown", function (e) { pts[e.pointerId] = [e.clientX, e.clientY]; view.setPointerCapture(e.pointerId); last = [e.clientX, e.clientY]; });
    view.addEventListener("pointermove", function (e) {
      if (!pts[e.pointerId]) return; pts[e.pointerId] = [e.clientX, e.clientY]; var ids = Object.keys(pts);
      if (ids.length === 2) { var a = pts[ids[0]], c = pts[ids[1]], d = Math.hypot(a[0] - c[0], a[1] - c[1]); if (pinch0) zoom(d / pinch0, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2); pinch0 = d; return; }
      if (st.k > 1 && last) { st.x += e.clientX - last[0]; st.y += e.clientY - last[1]; apply(); } last = [e.clientX, e.clientY];
    });
    var up = function (e) { delete pts[e.pointerId]; pinch0 = null; last = null; }; view.addEventListener("pointerup", up); view.addEventListener("pointercancel", up);
    $('[data-z="x"]', el).focus();
  }

  /* ---------------- CRO ---------------- */
  function fixCard(c, i) {
    var L = locOf(c, i), shot = "";
    if (L && SHOTS[L.image]) { var bx = boxHtml(L.box, L.kind, L.kind === "add" ? "Add it here" : String(i + 1)); shot = crop(SHOTS[L.image], bx, L.box, zoomable(SHOTS[L.image], bx, "Fix " + (i + 1) + " · phone screen " + (L.screen || L.image + 1)), "On your page  ·  phone screen " + (L.screen || L.image + 1)); }
    var v = c.lift && +c.lift.shown, asked = /\?\s*$/.test(c.why || "");
    var tag = c.misfit ? '<span class="lr-tag r">AI: doesn\u2019t fit this product</span>' : c.checked ? '<span class="lr-tag g">Double-checked</span>' : c.ai_check ? '<span class="lr-tag p">AI check</span>' : c.from_reviews ? '<span class="lr-tag p">From reviews</span>' : "";
    var src = c.lift && c.lift.source ? String(c.lift.source) : "";
    var proof = src ? (/client/i.test(c.lift.label || "") && !/^(Research|Case studies|Client tests?)\b/i.test(src) ? "Our client work: " : "") + src : "";
    return '<article class="lr-fix' + (shot ? "" : " noshot") + '">' + (shot ? '<div class="lr-fix-shot">' + shot + "</div>" : "") + '<div class="lr-fix-body"><div class="lr-fix-top"><div><h3><span>0' + (i + 1) + "</span>" + esc(c.title) + "</h3>" + tag + (c.misfit && c.misfit_reason ? '<p class="lr-misfit">' + esc(c.misfit_reason) + "</p>" : "") + "</div>" +
      (v ? '<div class="lr-lift"><b>+' + v.toFixed(1) + "%</b><small>" + esc((c.lift.metric || "conversion")) + ", estimated</small></div>" : "") + "</div>" +
      '<div class="lr-grid"><div class="lr-cell r"><span>On the page now</span><p>' + esc(c.evidence) + '</p></div><div class="lr-cell g"><span>What to do</span><p>' + esc(c.change) + "</p></div>" +
      '<div class="lr-cell n"><span>' + (asked ? "Shopper asks" : "Why it matters") + "</span><p>" + esc(c.why) + "</p></div>" + (proof ? '<div class="lr-cell p"><span>Proof</span><p>' + esc(proof) + "</p></div>" : "") + "</div></div></article>";
  }
  function lockedRows(n, from) {
    var out = ""; for (var k = 0; k < n; k++) out += '<div class="lr-lrow" aria-hidden="true"><span class="lr-lnum">0' + (from + k + 1) + '</span><div class="lr-lthumb' + (k % 2 ? " b" : "") + '"></div><div class="lr-ltxt"><i></i><i class="s"></i></div><span class="lr-llift"><i></i></span></div>';
    return '<div class="lr-locked">' + out + '<div class="lr-gate"><span class="lr-gate-ico">' + LOCK + "</span><b>" + n + " more fixes on this page</b><p>You've seen " + from + " of " + (from + n) + ". Book a demo and we'll walk you through the rest.</p><a class=\"lr-btn\" href=\"" + DEMO + '" target="_blank" rel="noopener">Unlock all ' + (from + n) + " fixes</a></div></div>";
  }
  function croTab() {
    var M = math(), ch = R.changes || [], ranked = ch.filter(function (c) { return c.fix_first; }).concat(ch.filter(function (c) { return !c.fix_first; })).slice(0, 7), open = ranked.slice(0, 3);
    var nLocked = R.locked != null ? +R.locked || 0 : ranked.length - open.length, nAll = open.length + nLocked;
    var who = ((R.buyers || {}).personas || [])[0] || null, reviewsNote = String((R.header || {}).buyers || "").replace(/^Buyer types:\s*/i, "");
    var sub = ["Every one is a reason a shopper leaves without buying.", MISS ? MISS + " buyer questions left unanswered, " + PART + " answered only in part" + (POOR.length ? ", " + POOR.length + " speed problem." : ".") : ""].join(" ");
    var h = '<div class="lr-cols"><div class="lr-main">';
    h += '<div class="lr-hero"><div>';
    h += '<span class="lr-eye r">Needs attention</span><h2 class="lr-h">You’re <em class="r">failing ' + FAIL + " conversion signals</em> on this page.</h2><p class=\"lr-lead lr-dt\">" + esc(sub) + "</p><p class=\"lr-lead lr-ph\">Every one is a reason a shopper leaves without buying.</p>";
    h += '<p class="lr-stats lr-dt"><span>' + FAIL + "/" + JUDGED + " signals failing</span><span>CRO " + MISS + " doubts</span>" + (UI.average != null ? "<span>Design " + UI.average + "/5</span>" : "") + (SP.score != null ? "<span>Speed " + SP.score + "/100</span>" : "") + '<span class="d">' + JUDGED + " signals judged</span></p>";
    h += "</div>" + (/^https:\/\//.test(P.image || "") ? '<a class="lr-heroimg" href="' + esc(P.url || "#") + '" target="_blank" rel="noopener nofollow" aria-label="Open the product page"><img src="' + esc(P.image) + '" alt="' + esc(P.title || "") + '" loading="lazy"></a>' : "") + "</div>";
    var LEDGER = R.money && R.money.hidden ? '<section class="lr-ledger"><div class="lr-lhead"><span class="lr-k">Summary</span><span>No money figures on this page</span></div><p class="lr-dim lr-nomoney">' + esc(R.money.why || "") + "</p></section>" : "";
    if (M) {
      var basis = M.revSrc === "you" ? "From the monthly revenue you gave." : "About " + M.vis.toLocaleString("en-IN") + " visitors × " + M.cvr + "% conversion (the " + esc(M.cat) + " benchmark) × " + money(M.aov) + " order value.";
      LEDGER = '<section class="lr-ledger"><div class="lr-lhead"><span class="lr-k">Summary</span><span>What this page is costing you, and what we can win back</span></div>' +
        '<div class="lr-lline"><div><b>Estimated revenue from this page</b><p>' + basis + (M.revSrc === "you" ? "" : ' <button type="button" class="lr-link" data-edit="1">Use my real numbers</button>') + '</p></div><strong>' + money(M.rev) + "<small> / month</small></strong></div>" +
        '<div class="lr-lline r"><div><b>Revenue you’re losing</b><p>This page settles only ' + Math.round(M.settled) + "% of the doubts shoppers have before they buy, so about " + Math.round(M.lossRate * 100) + '% of the sales it could make walk away.</p></div><strong>− ' + money(M.loss) + "<small> / month</small></strong></div>" +
        '<div class="lr-lline g"><div><b>Revenue we can unlock</b><p>On the same traffic, from the ' + nAll + " fixes we found on this page." + (M.lift.source ? " Counted from " + esc(M.lift.source) + (M.lift.measured ? ", where " + esc(M.lift.metric || "add-to-cart") + " rose " + M.lift.measured + "%" : "") + ", taken at the lower end." : "") + '</p><p class="lr-dim">Estimates, not a promise.</p></div><strong>' + (M.upHi > 0 ? "+ " + money(M.upLo) + (M.upHi > M.upLo * 1.05 ? " to " + money(M.upHi) : "") + "<small> / month</small>" : "<small>Not enough evidence to put a number on it</small>") + "</strong></div></section>";
    }
    var sideCards = "";
    if (CU.main_cause) sideCards += '<div class="lr-side"><span class="lr-k">Main cause</span><b>' + esc(CU.main_cause.label) + "</b><p>" + esc(CU.main_cause.description) + "</p>" + ((CU.next_causes || []).length ? '<small>Also: ' + esc(CU.next_causes.map(function (x) { return x.label.toLowerCase(); }).join(", ")) + "</small>" : "") + "</div>";
    if (who) sideCards += '<div class="lr-side"><span class="lr-k">Who buys this · from your reviews</span><b>' + esc(who.label) + "</b><p>\u201C" + esc(who.worry) + "\u201D</p>" + (reviewsNote ? "<small>" + esc(reviewsNote.charAt(0).toUpperCase() + reviewsNote.slice(1)) + "</small>" : "") + "</div>";
    var SIDE = sideCards ? '<div class="lr-two lr-gap">' + sideCards + "</div>" : "";
    // phone: two jump buttons and a short summary first; the full ledger comes after the fixes
    h += '<div class="lr-ph lr-jump"><a class="lr-btn" href="#lr-fix">Fix first \u2193</a><a class="lr-btn ghost" href="#lr-doubts">Buyer doubts</a></div>';
    if (M) h += '<section class="lr-ph lr-mini"><span class="lr-k">Summary · every month</span><div class="lr-mrow r"><span>You’re losing</span><b>' + money(M.loss) + '</b></div>' + (M.upHi > 0 ? '<div class="lr-mrow g"><span>We can unlock</span><b>' + money(M.upLo) + (M.upHi > M.upLo * 1.05 ? " to " + money(M.upHi) : "") + "</b></div>" : "") +
      '<div class="lr-mgrid">' + (CU.main_cause ? '<div><span class="lr-k">Main cause</span><b>' + esc(CU.main_cause.label) + "</b></div>" : "") + (who ? '<div><span class="lr-k">Who buys this</span><b>' + esc(who.label) + "</b></div>" : "") + "</div></section>";
    h += '<div class="lr-dt">' + LEDGER + SIDE + "</div>";
    h += '<section class="lr-sec" id="lr-fix"><div class="lr-sh"><h2>Fix first</h2><span>Ranked by how much each one likely blocks a sale' + (who ? " for " + esc(who.label.toLowerCase()) : "") + ". " + nAll + " fixes, " + open.length + " shown.</span></div>" + open.map(fixCard).join("") + (nLocked ? lockedRows(nLocked, open.length) : "") + "</section>";
    var pct = function (x) { return Math.round(x * 1000) / 10; };
    if (M && M.hi > 0) h += '<div class="lr-liftline"><span>Fixing these ' + nAll + " fixes could lift " + esc(M.lift.metric || "add-to-cart") + " by</span><b>" + (pct(M.lo) === pct(M.hi) ? pct(M.lo) : pct(M.lo) + " to " + pct(M.hi)) + "%</b>" + (M.lift.source ? '<small class="lr-liftsrc">Same estimate as the money above, from ' + esc(M.lift.source) + ".</small>" : "") + "</div>";
    h += '<div class="lr-ph"><section class="lr-sec lr-how"><span class="lr-eye">How we got the numbers</span><h2 class="lr-h3">What this page is costing you, and what we can win back</h2>' + LEDGER + "</section>" +
      '<div class="lr-tiles"><span>' + FAIL + "/" + JUDGED + " signals failing</span><span>" + JUDGED + " signals judged (pass or fail)</span><span>" + MISS + " questions unanswered</span><span>" + PART + " answered in part</span></div>" + SIDE + "</div>";
    var dq = function (arr, kind) { return (Array.isArray(arr) ? arr : []).map(function (x) { return '<li class="' + kind + '"><i></i><div><b>' + esc(x.question) + "</b><span>" + esc(x.name || "") + "</span></div></li>"; }).join(""); };
    h += '<section class="lr-sec" id="lr-doubts"><div class="lr-sh"><h2>Buyer doubts</h2></div><p class="lr-sub">' + MISS + " questions the page doesn’t answer yet. " + PART + ' more are answered only in part.</p><ul class="lr-doubts">' + dq(CU.missing, "m") + '</ul><ul class="lr-doubts" data-part hidden>' + dq(CU.partial, "p") + '</ul>' + (PART ? '<button type="button" class="lr-link" data-showpart>Show ' + PART + " answered in part</button>" : "") + "</section>";
    var W = (R.buyers || {}).worries || [];
    var RB = R.buyers || {}, rvn = RB.reviews_read, rvt = RB.reviews_total;
    var rvLine = rvn ? "We read " + rvn + (rvt && rvt > rvn ? " of " + rvt : "") + " reviews. These are the doubts they raise, most mentioned first." : "Doubts raised in the product’s own reviews, most mentioned first.";
    W = W.slice().sort(function (a, b) { return (b.mentions || 0) - (a.mentions || 0); });
    if (W.length) h += '<section class="lr-sec"><div class="lr-sh"><h2>Reviewers ask</h2></div><p class="lr-sub">' + esc(rvLine) + '</p><ul class="lr-asks2">' + W.slice(0, 6).map(function (w) { return "<li><p>\u201C" + esc(w.worry) + "\u201D</p><span>" + w.mentions + (w.mentions === 1 ? " review" : " reviews") + "</span></li>"; }).join("") + "</ul></section>";
    h += "</div></div>";
    return h + cta('<button type="button" class="lr-btn ghost" data-again>Audit another page</button>');
  }

  /* ---------------- Design ---------------- */
  function designTab() {
    var params = (UI.params || []).slice(), A = R.annotations || {}, marks = A.marks || [], imgs = A.images || [];
    var segs = params.map(function (p) { return '<i class="' + tone(p.score) + '" title="' + esc(p.label) + ": " + p.score + '/5"></i>'; }).join("");
    var by = {}; params.forEach(function (p) { by[p.score] = (by[p.score] || 0) + 1; });
    var tally = Object.keys(by).sort().map(function (s) { return '<span class="' + tone(+s) + '">' + by[s] + " at " + s + "/5</span>"; }).join("");
    var h = '<div class="lr-cols"><div class="lr-main"><span class="lr-eye ' + tone(UI.average) + '">' + esc(UI.title || "UI alignment") + " · " + esc(UI.label || "") + '</span><h2 class="lr-h">Your design scores <em class="' + tone(UI.average) + '">' + UI.average + " out of 5</em>.</h2>" +
      '<p class="lr-lead">' + esc(UI.recommendation || "") + '</p><div class="lr-segs">' + segs + '</div><p class="lr-stats"><span>' + params.length + " design checks</span>" + tally + "</p>";
    if (marks.length && imgs.length) {
      var sev = function (m) { return m.severity === "minor" ? "minor" : "major"; };
      var phones = imgs.map(function (src, k) {
        var bx = marks.map(function (m, i) { return m.image === k ? boxHtml(m.box, "here", String(i + 1), sev(m)) : ""; }).join("");
        return '<div class="lr-phone"><figure class="lr-full" ' + zoomable(src, bx, "Phone screen " + (k + 1)) + ' role="button" tabindex="0"><img src="' + src + '" alt="">' + bx + "</figure><span>Phone screen " + (k + 1) + "  ·  tap to zoom</span></div>";
      }).join("");
      var list = marks.map(function (m, i) { return '<li class="' + sev(m) + '"><i>' + (i + 1) + "</i><div><b>" + esc((function (t) { return t.charAt(0).toUpperCase() + t.slice(1); })(String(m.what || "").replace(/^phone screen \d+:\s*/i, ""))) + "</b><span>" + esc(m.area) + " · " + esc(sev(m)) + " · screen " + (m.image + 1) + "</span></div></li>"; }).join("");
      h += '<section class="lr-sec"><div class="lr-sh"><h2>On your page</h2><span>' + marks.length + ' things we marked on your phone screens<em class="lr-ph-i">' + (imgs.length > 1 ? ". Swipe to see screen 2." : ".") + '</em></span></div><div class="lr-onpage"><div class="lr-phones">' + phones + '</div><div><ol class="lr-marks">' + list + '</ol><p class="lr-legend"><span class="major">Major</span><span class="minor">Minor</span></p></div></div></section>';
    }
    var low = params.slice().sort(function (a, b) { return a.score - b.score; });
    var markCount = function (label) { return marks.filter(function (m) { return m.area === label; }).length; };
    h += '<section class="lr-card"><div class="lr-sh"><h2>Fix first</h2><span>The three design checks holding the page back most</span></div>' + low.slice(0, 3).map(function (p, i) {
      var n = markCount(p.label);
      return '<div class="lr-drow"><span class="lr-dn">0' + (i + 1) + "</span><div><b>" + esc(p.label) + "</b><p>" + esc(p.note) + "</p>" + (n ? '<small class="r">Marked ' + n + " on your page</small>" : "") + '</div><strong class="' + tone(p.score) + '">' + p.score + "<small> / 5</small></strong></div>";
    }).join("") + '<p class="lr-dim">Scored from your page on a phone screen.</p></section>';
    h += '<section class="lr-sec"><div class="lr-sh"><h2>The ' + (params.length === 9 ? "nine" : params.length) + ' design checks</h2><span>Lowest scores first</span></div><div class="lr-checks">' + low.map(function (p) {
      var bars = ""; for (var k = 1; k <= 5; k++) bars += '<i class="' + (k <= p.score ? tone(p.score) : "") + '"></i>';
      return '<div class="lr-check"><div><b>' + esc(p.label) + "</b><p>" + esc(p.note) + '</p></div><span class="lr-bars">' + bars + '</span><em class="' + tone(p.score) + '">' + p.score + "/5</em></div>";
    }).join("") + '</div><div class="lr-avg"><span>Average across the ' + (params.length === 9 ? "nine" : params.length) + ' checks</span><b class="' + tone(UI.average) + '">' + UI.average + " / 5</b></div></section>";
    h += otherReads("design") + "</div></div>";
    return h + cta('<button type="button" class="lr-btn ghost" data-again>Audit another page</button>');
  }

  /* ---------------- Speed ---------------- */
  function speedTab() {
    var m = SP.metrics || {}, f = SP.field || {}, rated = SP.rated || {};
    var sec = function (ms) { return ms >= 1000 ? (ms / 1000).toFixed(1).replace(/\.0$/, "") + " s" : Math.round(ms) + " ms"; };
    var pill = function (word, cls) { return '<span class="lr-pill ' + cls + '">' + word + "</span>"; };
    var rw = { good: ["Good", "g"], needs: ["Needs work", "a"], needs_improvement: ["Needs work", "a"], poor: ["Poor", "r"] };
    var h = '<div class="lr-cols"><div class="lr-main"><span class="lr-eye ' + speedTone(SP.score) + '">Lab score · ' + esc(SP.band || "") + '</span><h2 class="lr-h">Your speed scores <em class="' + speedTone(SP.score) + '">' + SP.score + " out of 100</em>.</h2>" +
      '<p class="lr-lead">Google PageSpeed on a mid-range phone, ' + (SP.runs || 1) + " runs averaged." + (f.overall ? " Real Chrome visitors rate this page " + (FIELD_WORD[f.overall] || "average") + "." : "") + "</p>" +
      '<p class="lr-stats"><span class="r">' + POOR.length + " speed problem" + (POOR.length === 1 ? "" : "s") + '</span><span class="g">' + GOOD.length + " lab checks good</span>" + (f.overall ? "<span>Real visitors: " + (FIELD_WORD[f.overall] || "average") + "</span>" : "") + "</p>";
    if (rated.lcp === "poor" && m.lcp) {
      var lab = m.lcp / 1000, real = f.lcp && f.lcp.p75 ? f.lcp.p75 / 1000 : null, max = Math.max(12, Math.ceil(lab)), at = function (s) { return Math.min(100, 100 * s / max); };
      h += '<section class="lr-problem"><div class="lr-sh"><span class="lr-k r">The speed problem</span><span class="lr-k">LCP</span></div><h3>Main content shows in ' + sec(m.lcp) + " in the lab</h3>" +
        '<div class="lr-scale"><div class="lr-track"><i class="g" style="width:' + at(2.5) + '%"></i><i class="a" style="width:' + (at(4) - at(2.5)) + '%"></i><i class="r" style="width:' + (100 - at(4)) + '%"></i></div>' +
        (real ? '<span class="lr-mark" style="left:' + at(real) + '%"><em><b class="lr-dt-i">Real visitors</b><b class="lr-ph-i">Real</b> · ' + real.toFixed(1) + " s</em></span>" : "") + '<span class="lr-mark end" style="left:' + at(lab) + '%"><em><b class="lr-dt-i">Lab phone</b><b class="lr-ph-i">Lab</b> · ' + lab.toFixed(1) + " s</em></span>" +
        '<div class="lr-ticks"><span style="left:0">0 s</span><span style="left:' + at(2.5) + '%">2.5 s</span><span style="left:' + at(4) + '%">4 s</span><span style="left:100%">' + max + ' s</span></div></div>' +
        '<p class="lr-legend"><span class="g">Good, up to 2.5 s</span><span class="a">Needs improvement</span><span class="r">Poor, over 4 s</span></p></section>';
    }
    var row = function (name, code, val, p) { return '<div class="lr-vrow"><div><b>' + name + "</b><span>" + code + "</span></div>" + p + '<strong class="' + (p.indexOf(" g") > 0 ? "g" : p.indexOf(" r") > 0 ? "r" : "a") + '">' + val + "</strong></div>"; };
    var labRow = function (k, name, val) { var w = rw[rated[k]] || ["–", "a"]; return row(name, k.toUpperCase() + " · lab", val, pill(w[0], w[1])); };
    h += '<section class="lr-sec"><div class="lr-sh"><h2>Core Web Vitals</h2><span>What a phone shopper feels while the page loads.</span></div>' +
      (m.lcp != null ? labRow("lcp", "Main content shows", sec(m.lcp)) : "") + (m.cls != null ? labRow("cls", "Layout jumps", (+m.cls).toFixed(2)) : "") + (m.tbt != null ? labRow("tbt", "Page frozen by scripts", sec(m.tbt)) : "") + "</section>";
    var FW = { FAST: ["Good", "g"], AVERAGE: ["Average", "a"], SLOW: ["Poor", "r"] };
    var fRow = function (k, name, val) { var x = f[k]; if (!x) return ""; var w = FW[x.category] || ["–", "a"]; return row(name, k.toUpperCase() + " · real visits", val, pill(w[0], w[1])); };
    if (f.overall) h += '<section class="lr-sec"><div class="lr-sh"><h2>What real visitors get</h2><span>Real Chrome visitors rate this page <em class="a">' + (FIELD_WORD[f.overall] || "average") + "</em>.</span></div>" +
      fRow("lcp", "Main content shows", f.lcp ? sec(f.lcp.p75) : "") + fRow("ttfb", "Server answers", f.ttfb ? sec(f.ttfb.p75) : "") + fRow("inp", "Page reacts to a tap", f.inp ? sec(f.inp.p75) : "") + '<p class="lr-dim">From Google’s own field data: the slowest quarter of real visits.</p></section>';
    h += otherReads("speed") + "</div></div>";
    return h + cta('<a class="lr-btn ghost" href="' + DEMO + '" target="_blank" rel="noopener">Test your Core Web Vitals</a>');
  }

  /* ---------------- report shell ---------------- */
  var TAB = "cro";
  function report(tab) {
    TAB = tab || TAB; ZOOMS = []; clearTimeout(advT);
    var body = TAB === "design" ? designTab() : TAB === "speed" ? speedTab() : croTab();
    var partial = COV.partial ? '<p class="lr-partial" role="note"><b>Partial read.</b> Our real browser could not open this page this time, so this audit is built from the page\'s code alone and on-screen checks are under-counted. Run it again in a few minutes for a full read.</p>' : "";
    main.innerHTML = '<div class="lr">' + head(TAB) + partial + body + "</div>";
    doc.body.setAttribute("data-view", "report"); doc.body.setAttribute("data-an-view", "report");
    history.replaceState(null, "", location.pathname + location.search + "#report" + (TAB === "cro" ? "" : "-" + TAB));
    window.scrollTo(0, 0);
  }

  doc.addEventListener("click", function (e) {
    var t = e.target.closest("[data-edit],[data-tab],[data-zoom],[data-showpart],[data-again]");
    if (!t || doc.body.getAttribute("data-view") !== "report") return;
    if (t.hasAttribute("data-edit")) { if (window.LTQuestions) window.LTQuestions.edit(+t.getAttribute("data-edit")); }
    else if (t.hasAttribute("data-tab")) report(t.getAttribute("data-tab"));
    else if (t.hasAttribute("data-zoom")) openZoom(+t.getAttribute("data-zoom"));
    else if (t.hasAttribute("data-showpart")) { var p = $("[data-part]"); p.hidden = !p.hidden; t.textContent = p.hidden ? "Show " + PART + " answered in part" : "Hide the ones answered in part"; }
    else if (t.hasAttribute("data-again")) { if (window.LTQuestions) window.LTQuestions.restart(); }
  });
  doc.addEventListener("keydown", function (e) {
    if (LB) { if (e.key === "Escape") LB.close(); else if (e.key === "+" || e.key === "=") $('[data-z="+"]', LB.el).click(); else if (e.key === "-") $('[data-z="-"]', LB.el).click(); return; }
    var z = e.target.closest && e.target.closest("[data-zoom]"); if (z && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openZoom(+z.getAttribute("data-zoom")); }
  });
  /* the question flow (preview-full.js) hands over its answers and asks for a read */
  if (window.LT_FULL) bind(window.LT_FULL);
  window.LTLedger = { report: function (tab, answers, data) { if (data) bind(data); if (answers) QA = answers; if (R) report(tab); } };
})();
