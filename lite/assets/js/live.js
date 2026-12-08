/* TrooCRO Lite, live: paste a link, answer the questions while we open the page, then the report (ledger.js).
   This file holds no engine logic. The server runs the audit, trims the report and works out the money. */
(function () {
  "use strict";
  var win = window;
  var API = "https://mrfixorpmhrnkxhqzesn.supabase.co/functions/v1/troocro-lite";
  var doc = document;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || doc).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var ARROW = '<svg width="14" height="14" aria-hidden="true"><use href="#i-arrow"/></svg>';
  var CHECK = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var SPARK = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v4M12 17v4M3 12h4M17 12h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var main = $("main"), START = main.innerHTML;

  function post(path, body) {
    return fetch(API + "/" + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return { ok: false, reason: "Something went wrong. Please try again." }; }); })
      .catch(function () { return { ok: false, reason: "Could not reach TrooCRO. Check your connection and try again." }; });
  }
  function cleanUrl(v) {
    v = String(v || "").trim(); if (!v) return null;
    if (!/^https?:\/\//i.test(v)) v = "https://" + v;
    try { var u = new URL(v); return /\./.test(u.hostname) ? u.href : null; } catch (e) { return null; }
  }
  /* every run is logged from the moment a link is entered (answers, completion with the report link, lead), like troopod.io/troocro */
  function uuid() { try { if (win.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* old browser */ } return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, function () { return (Math.random() * 16 | 0).toString(16); }); }
  function utmNow() { var o = {}; try { var q = new URLSearchParams(location.search); ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid"].forEach(function (k) { if (q.get(k)) o[k] = q.get(k).slice(0, 120); }); var a = JSON.parse(sessionStorage.getItem("tp_attr") || "null"); if (a && typeof a === "object") Object.keys(a).forEach(function (k) { if (!o[k] && a[k]) o[k] = String(a[k]).slice(0, 200); }); } catch (e) { /* ignore */ } return o; }
  function dl(ev, data) { try { var o = { event: ev }; for (var k in data) o[k] = data[k]; (win.dataLayer = win.dataLayer || []).push(o); } catch (e) { /* no-op */ } }
  var hostOf = function (u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } };
  var RUN = "";
  var unlockKey = function (job) { try { return localStorage.getItem("lt_unlock:" + job) || ""; } catch (e) { return ""; } };
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem("lt:" + k) || "null"); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem("lt:" + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  /* prices in the store's own currency (read from the page); the question options are rupee bands converted for display */
  var CURR = "INR", SYM = { USD: "$", GBP: "£", EUR: "€", AUD: "A$", CAD: "C$", SGD: "S$", NZD: "NZ$" };
  var FX = { INR: 1, USD: 84, AED: 22.9, SAR: 22.4, QAR: 23, OMR: 218, KWD: 274, BHD: 223, GBP: 107, EUR: 91, SGD: 63, AUD: 55, CAD: 61, NZD: 50, MYR: 19, NPR: 0.63, LKR: 0.28, BDT: 0.7 };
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

  /* ---------------- state ---------------- */
  var URL0 = "", PEEK = null, JOB = null, REPORT = null, startP = null;
  var CATS = ["Beauty & Personal Care", "Fashion & Apparel", "Jewellery & Accessories", "Health & Wellness", "Food & Beverages", "Home & Living", "Electronics & Gadgets", "Baby & Kids", "Pet Care", "Sports & Fitness", "Games & Toys"];
  var bandOf = function (p) { if (!p) return null; p = p * (FX[CURR] || 1); return p < 500 ? "< ₹500" : p < 2000 ? "₹500–₹2,000" : p < 5000 ? "₹2,000–₹5,000" : "₹5,000+"; };
  /* the revenue and order-value questions in the store's currency: values sent are in that currency, the band keys stay the same */
  var REV_INR = [["300000", null, 500000], ["1250000", 500000, 2000000], ["6000000", 2000000, 10000000], ["30000000", 10000000, 50000000], ["75000000", 50000000, null]];
  var AOV_INR = [["< ₹500", null, 500], ["₹500–₹2,000", 500, 2000], ["₹2,000–₹5,000", 2000, 5000], ["₹5,000+", 5000, null]];
  function localiseQs() {
    var f = FX[CURR] || 1, nice = function (x) { var v = x / f, m = Math.pow(10, Math.max(0, Math.floor(Math.log10(v)) - 1)); return Math.round(v / m) * m; };
    var label = function (lo, hi) { return lo == null ? "Under " + money(nice(hi)) : hi == null ? "Over " + money(nice(lo)) : money(nice(lo)) + " to " + money(nice(hi)); };
    var rq = Q("revenue"), aq = Q("aovBand");
    if (!rq.inr) { rq.inr = { opts: rq.opts, sub: rq.sub }; aq.inr = { opts: aq.opts }; }
    if (CURR === "INR") { rq.opts = rq.inr.opts; rq.sub = rq.inr.sub; aq.opts = aq.inr.opts; return; }
    rq.opts = REV_INR.map(function (r) { return [String(Math.round(+r[0] / f)), label(r[1], r[2])]; }).concat([["", "Not sure"]]);
    rq.sub = "A rough range is fine. It turns your report into what this page is costing you, in " + CURR + ".";
    aq.opts = AOV_INR.map(function (r) { return [r[0], label(r[1], r[2])]; });
  }
  var DET = {}, personas = [], personasFor = "";
  var QS = [
    { id: "category", title: "What do you sell?", sub: "It picks the checks for your category and the benchmark we compare you with.", cols: 3, opts: CATS.map(function (c) { return [c, c]; }).concat([["Other", "Others: fintech, healthtech, agencies, services"]]) },
    { id: "revenue", title: "What's your store's monthly revenue?", sub: "A rough range is fine. It turns your report into what this page is costing you in rupees.", cols: 2, opts: [["300000", "Under ₹5 lakh"], ["1250000", "₹5 lakh to ₹20 lakh"], ["6000000", "₹20 lakh to ₹1 crore"], ["30000000", "₹1 crore to ₹5 crore"], ["75000000", "Over ₹5 crore"], ["", "Not sure"]] },
    { id: "aovBand", title: "What's a typical order worth?", sub: "Stores at different price points convert very differently.", cols: 2, opts: [["< ₹500", "Under ₹500"], ["₹500–₹2,000", "₹500 to ₹2,000"], ["₹2,000–₹5,000", "₹2,000 to ₹5,000"], ["₹5,000+", "Over ₹5,000"]] },
    { id: "device", title: "Where do most shoppers buy?", sub: "We read the page phone first unless you say otherwise.", cols: 2, opts: [["Phone", "Phone"], ["Desktop", "Desktop"], ["Both", "Both"], ["Not sure", "Not sure"]] },
    { id: "buyers", title: "Who mainly buys this?", sub: "Pick up to two, or Not sure. Their doubts decide which changes come first.", cols: 1, multi: 2, opts: [] },
    { id: "competitors", title: "Who do shoppers compare you with?", sub: "Optional. Add up to two sites, or let us find them for you.", type: "comp" }
  ];
  var Q = function (id) { return QS.filter(function (q) { return q.id === id; })[0]; }, idx = function (id) { return QS.indexOf(Q(id)); };
  var BUYERS = idx("buyers");
  var DEF = { goal: "conversion", device: "Phone", traffic: "unsure" };
  var QA = { buyers: [], competitors: ["", ""] }, qi = 0, advT = 0, mode = "new";
  var cur = function (q) { return QA[q.id] !== undefined ? QA[q.id] : DET[q.id] || DEF[q.id]; };
  var catNow = function () { return cur(Q("category")) || "Other"; };
  var answers = function () { return { category: catNow(), revenue: QA.revenue || "", revCur: QA.revCur || CURR, visitors: "", aovBand: cur(Q("aovBand")) || "" }; };

  /* ---------------- start: the landing page (desktop and phone designs, each in its own shadow root) ---------------- */
  function roots() { return $$("[data-lp]").map(function (h) { return h.shadowRoot; }).filter(Boolean); }
  function landingOn(on) { doc.documentElement.classList.toggle("lp-on", !!on); }
  function bindStart() {
    $$("[data-lp]").forEach(function (host) {
      if (host.shadowRoot) return;
      var t = doc.getElementById(host.getAttribute("data-lp")); if (!t) return;
      var root = host.attachShadow({ mode: "open" }); root.appendChild(t.content.cloneNode(true));
      [].slice.call(root.querySelectorAll("[data-lt-form]")).forEach(function (form) {
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var err = form.nextElementSibling && form.nextElementSibling.hasAttribute("data-lt-err") ? form.nextElementSibling : null;
          var url = cleanUrl($("input", form).value);
          if (!url) { if (err) { err.textContent = "Paste the full link of one product page."; err.hidden = false; } return; }
          var u0 = new URL(url), home = u0.pathname.replace(/\/+$/, "") === "" && !u0.search;
          if (home && form.getAttribute("data-warned") !== url) {
            form.setAttribute("data-warned", url);
            if (err) { err.textContent = "That looks like your homepage. Paste one product page link, the page with the Add to cart button. Press Analyze again to run the homepage anyway."; err.classList.add("lp-warn"); err.hidden = false; }
            var inp = $("input", form); if (inp) { inp.focus(); inp.select && inp.select(); }
            return;
          }
          if (err) { err.hidden = true; err.classList.remove("lp-warn"); }
          landingOn(false); begin(url);
        });
      });
      /* in-page links (#how, #proof, #platform) point inside the shadow root */
      root.addEventListener("click", function (e) {
        var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
        var el = root.getElementById(a.getAttribute("href").slice(1)); if (!el) return;
        e.preventDefault(); el.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      /* reveal on scroll where the browser has no scroll-driven animations */
      if (!(win.CSS && CSS.supports && CSS.supports("animation-timeline: view()")) && "IntersectionObserver" in win) {
        var hp = root.querySelector(".hp"); if (hp) hp.classList.add("js-reveal");
        var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) x.target.classList.add("in"); }); }, { threshold: 0.18 });
        [].slice.call(root.querySelectorAll(".wrap>div:not(:first-child)")).forEach(function (el) { io.observe(el); });
      }
    });
    landingOn(true);
  }
  function landingError(reason) {
    roots().forEach(function (root) {
      var f = root.querySelector("[data-lt-form]"), err = f && f.nextElementSibling;
      if (err && err.hasAttribute("data-lt-err")) { err.textContent = reason; err.classList.remove("lp-warn"); err.hidden = false; }
      var inp = f && f.querySelector("input"); if (inp && URL0) inp.value = URL0.replace(/^https?:\/\//, "");
    });
  }
  function begin(url) {
    URL0 = url; PEEK = null; JOB = null; REPORT = null; startP = null; DET = {}; personas = []; personasFor = "";
    QA = { buyers: [], competitors: ["", ""] }; mode = "new";
    SHOT = null; shotAsk = 0; CURR = "INR"; localiseQs();
    VIEWP = fetchView(url).then(function (v) { if (v && v.html) warmView(v.html); return v; });
    startQuestions(0);
    RUN = uuid(); try { sessionStorage.setItem("lt:run", RUN); } catch (e) { /* private mode */ }
    post("peek", { url: url, run: RUN, page: location.href.split("#")[0], referrer: doc.referrer || "", utm: utmNow(), user_agent: navigator.userAgent }).then(function (p) {
      if (URL0 !== url) return;
      if (!p.ok) { PEEK = { failed: true, reason: p.reason }; paintLive(); return; }
      PEEK = p; if (p.url) URL0 = p.url;
      CURR = String((p.product && p.product.currency) || "INR").toUpperCase(); localiseQs();
      DET = { category: CATS.indexOf(p.category) >= 0 || p.category === "Other" ? p.category : null, aovBand: bandOf(p.product && p.product.price) };
      paintLive();
      if (doc.body.getAttribute("data-an-view") === "questions" && (qi === idx("category") || qi === idx("aovBand"))) renderQ(qi);
      loadPersonas();
    });
  }
  function loadPersonas() {
    var cat = catNow(); if (personasFor === cat) return; personasFor = cat;
    post("personas", { url: URL0, category: cat }).then(function (j) {
      if (personasFor !== cat) return;
      if (!j.ok || !(j.personas || []).length) { personasFor = ""; return; } /* try again when the question shows */
      personas = (j.personas || []).map(function (p) { return [p.id, p.label, p.worry]; });
      QS[BUYERS].opts = personas;
      QA.buyers = QA.buyers.filter(function (v) { return personas.some(function (p) { return p[0] === v; }); });
      if (doc.body.getAttribute("data-an-view") === "questions" && qi === BUYERS) renderQ(qi);
    });
  }

  /* the audit starts once the answers it needs are in (after "Who buys"); the rest only changes the money */
  function startAudit() {
    if (startP) return startP;
    var body = { url: URL0, category: catNow(), device: cur(Q("device")) === "Not sure" ? "Phone" : cur(Q("device")), goal: DEF.goal, traffic: DEF.traffic, personas: QA.buyers.slice(0, 2) };
    body.run = RUN; body.answers = Object.assign({}, QA, answers());
    startP = post("start", body).then(function (j) {
      if (!j.ok) { startP = null; return j; }
      JOB = j.job; store.set("job:" + JOB, { url: URL0, qa: QA, det: DET, run: RUN }); sendSub();
      dl("speed_audit_start", { store: hostOf(URL0), audit_type: "cro_lite", page: "troocro_report" });
      history.replaceState(null, "", location.pathname + "?a=" + encodeURIComponent(JOB));
      return j;
    });
    return startP;
  }

  /* ---------------- questions ---------------- */
  function facts() {
    var pr = (PEEK && PEEK.product) || {};
    var rows = [["Page", PEEK && PEEK.failed ? "Could not open yet" : PEEK ? "Product page" : "Opening…"], ["Category", DET.category || (PEEK ? "Pick below" : "Reading…")], ["Brand", pr.brand || "–"], ["Price", pr.price ? money(pr.price) : "–"]];
    return rows.map(function (f) { return "<li><span>" + esc(f[0]) + "</span><b>" + esc(f[1]) + "</b></li>"; }).join("");
  }
  function paintLive() {
    var card = $("[data-qz-livecard]"); if (!card) return;
    var pr = (PEEK && PEEK.product) || {};
    $("[data-qz-ptitle]", card).textContent = pr.title || (PEEK && PEEK.failed ? "We could not open this page yet. We'll try again when the audit starts." : "Opening your page…");
    $("[data-qz-facts]", card).innerHTML = facts();
    var tag = $("[data-qz-tag]", card); tag.textContent = PEEK && !PEEK.failed ? "Page read" : "Reading"; tag.classList.toggle("live", !!(PEEK && !PEEK.failed));
  }
  function qHtml(q, i) {
    var h = '<span class="qz-num">' + (i + 1) + ARROW + '</span><h2 class="qz-title" id="qz-title">' + esc(q.title) + '</h2><p class="qz-sub">' + esc(q.sub) + "</p>";
    if (q.type === "comp") {
      h += '<div class="qz-comp">' + [0, 1].map(function (k) { return '<label class="an-input qz-inp"><span class="pfx">https://</span><input type="text" inputmode="url" autocapitalize="none" spellcheck="false" data-qz-comp="' + k + '" placeholder="' + (k ? "another.com" : "competitor.com") + '" value="' + esc(String(QA.competitors[k] || "").replace(/^https?:\/\//, "").replace(/\/$/, "")) + '"></label>'; }).join("") +
        '</div><div class="qz-findrow"><button class="btn btn-ghost btn-sm qz-find" type="button" data-qz-find>' + SPARK + 'Find competitors for me</button><span class="qz-findnote" data-qz-findnote></span></div>' +
        '<div class="qz-go"><button class="btn btn-primary qz-start" type="button" data-qz-start>See my report ' + ARROW + '</button><span class="qz-enter">or press <kbd>Enter</kbd></span></div>';
      return h;
    }
    var d = DET[q.id], c = cur(q);
    if (q.multi && !q.opts.length) return h + '<p class="qz-sub">Loading the buyer types for your category…</p><div class="qz-go"><button class="btn btn-light btn-sm qz-ok" type="button" data-qz-ok>Skip ' + ARROW + "</button></div>";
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
    var q = QS[i], st = $("[data-qz-stage]"); if (!st) return;
    st.innerHTML = '<div class="qz-q">' + qHtml(q, i) + "</div>";
    $$("[data-qz-prog] i").forEach(function (b, k) { b.className = k < i ? "done" : k === i ? "cur" : ""; });
    $("[data-qz-count]").textContent = (i + 1) + " of " + QS.length;
    $("[data-qz-back]").classList.toggle("is-off", i === 0);
    if (q.multi && !q.opts.length && URL0) { loadPersonas(); clearTimeout(renderQ.t); renderQ.t = setTimeout(function () { if (qi === i && doc.body.getAttribute("data-an-view") === "questions" && !QS[i].opts.length) renderQ(i); }, 3000); }
  }
  function choose(v) {
    var q = QS[qi]; if (!q || q.type === "comp") return;
    if (q.multi) {
      var sl = QA.buyers.slice(); QA.buyersTouched = true;
      if (v === "unsure") sl = []; else { var ix = sl.indexOf(v); if (ix >= 0) sl.splice(ix, 1); else { sl.push(v); if (sl.length > q.multi) sl.shift(); } }
      QA.buyers = sl; renderQ(qi); return;
    }
    QA[q.id] = v; if (q.id === "revenue") QA.revCur = CURR; /* the currency the revenue answer was given in */ renderQ(qi);
    if (q.id === "category") loadPersonas();
    clearTimeout(advT); advT = setTimeout(next, 420);
  }
  function next() {
    clearTimeout(advT); var q = QS[qi];
    if (q.type !== "comp" && !q.multi && QA[q.id] === undefined && cur(q) !== undefined) QA[q.id] = cur(q);
    if (q.id === "category") loadPersonas();
    if (mode === "new" && qi === BUYERS) startAudit();
    if (qi < QS.length - 1) { qi++; renderQ(qi); } else finish();
  }
  function prev() { clearTimeout(advT); if (qi > 0) { qi--; renderQ(qi); } }
  function readComps() { $$("[data-qz-comp]").forEach(function (x) { QA.competitors[+x.getAttribute("data-qz-comp")] = x.value.trim(); }); }

  function startQuestions(i) {
    main.innerHTML = '<section data-panel="questions" aria-label="A few quick questions"><div class="qz"><div class="wrap qz-wrap"><div class="qz-main">' +
      '<div class="qz-top"><div class="qz-prog" data-qz-prog aria-hidden="true">' + QS.map(function () { return "<i></i>"; }).join("") + '</div><span class="an-label" data-qz-count>1 of ' + QS.length + "</span></div>" +
      '<div class="qz-stage" data-qz-stage></div><div class="qz-nav"><button class="qz-link" type="button" data-qz-back><svg width="13" height="13"><use href="#i-left"/></svg>Back</button><span class="qz-hint">Press a letter to answer, <kbd>Enter</kbd> to continue</span><button class="qz-link" type="button" data-qz-skip>Skip to my report<svg width="13" height="13"><use href="#i-arrow"/></svg></button></div></div>' +
      '<aside class="qz-live" aria-live="polite"><div class="qz-live-card" data-qz-livecard><div class="qz-live-top"><span class="an-tag" data-qz-tag>Reading</span><span class="an-label">TrooCRO Lite</span></div>' +
      '<div class="browser"><div class="bbar"><i></i><i></i><i></i><span class="url">' + esc(URL0.replace(/^https?:\/\/(www\.)?/, "")) + "</span></div></div>" +
      '<div class="qz-live-title" data-qz-ptitle></div><ul class="qz-facts" data-qz-facts></ul><p class="an-note">' + (mode === "edit" ? "Change an answer and we'll redo the numbers." : "We start reading your page as soon as you tell us who buys it.") + "</p></div></aside></div></div></section>";
    doc.body.setAttribute("data-an-view", "questions"); doc.body.removeAttribute("data-view");
    qi = i || 0; renderQ(qi); paintLive(); window.scrollTo(0, 0);
  }

  /* ---------------- competitors: one click asks the server, which asks Gemini ---------------- */
  var COMPS = {};
  function findCompetitors(btn) {
    readComps();
    var note = $("[data-qz-findnote]"); btn.disabled = true; note.textContent = "Looking for the stores your shoppers compare you with…";
    var pr = (PEEK && PEEK.product) || {};
    /* one lookup per audit: a second click reuses the first answer (the server also keeps it per store for 7 days) */
    var ask = COMPS[URL0] ? Promise.resolve(COMPS[URL0]) : post("competitors", { url: URL0, title: pr.title || "", brand: pr.brand || "", category: catNow(), price: pr.price || null, currency: pr.currency || "" });
    ask.then(function (j) {
      if (j && j.ok && (j.competitors || []).length) COMPS[URL0] = j;
      btn.disabled = false;
      var list = (j && j.competitors) || [];
      if (!j.ok || !list.length) { note.textContent = j.reason || "We couldn't find any this time. Add them yourself, or skip."; return; }
      var free = [0, 1].filter(function (k) { return !QA.competitors[k]; }), names = [];
      list.forEach(function (c) { var k = free.shift(); if (k == null) return; QA.competitors[k] = c.url.replace(/^https?:\/\//, "").replace(/\/$/, ""); names.push(c.name); });
      if (QS[qi].type === "comp") renderQ(qi);
      var n2 = $("[data-qz-findnote]"); if (n2) n2.textContent = names.length ? "Found " + names.join(" and ") + ". Change them if they're not right." : "Both boxes are filled. Clear one to try again.";
    });
  }

  /* ---------------- after the questions: follow the audit, then the report ---------------- */
  function finish() {
    readComps(); autoNotify(true);
    if (JOB) store.set("job:" + JOB, { url: URL0, qa: QA, det: DET });
    if (mode === "edit" && JOB) return follow(true);
    startAudit().then(function (j) { if (j && j.ok === false) return failed(j.reason || "Could not start the audit."); follow(); });
    scan();
  }
  /* ---------------- the real page in the phone (ported from the v3 scanner) ----------------
     A copy of the page from troocro-page-view, drawn in a sandboxed frame WITHOUT scripts (allow-same-origin only, so
     nothing on the store runs). If the copy is unusable, the page reader's real phone screenshot is shown instead; the
     drawn wireframe is the last resort. The agents' cursors, boxes and pins sit on the real parts of the page. */
  var PAGE_VIEW = "https://mrfixorpmhrnkxhqzesn.supabase.co/functions/v1/troocro-page-view";
  var REDUCED = !!(win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var FF = { on: false };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var VIEWP = null, SHOT = null, shotAsk = 0, RV = null, shotShown = false, pinN = {};
  function fetchView(url) {
    if (!win.fetch) return Promise.resolve(null);
    var ctl = win.AbortController ? new AbortController() : null, t = ctl ? setTimeout(function () { ctl.abort(); }, 15000) : 0;
    return fetch(PAGE_VIEW + "?url=" + encodeURIComponent(url), { signal: ctl ? ctl.signal : undefined })
      .then(function (r) { clearTimeout(t); return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }
  function cssOk(html) {
    return String(html || "").replace(/<link\b[^>]*>/gi, function (t) {
      if (!/\brel\s*=\s*["']?[^"'>]*stylesheet/i.test(t)) return t;
      return t.replace(/\s(?:crossorigin|integrity)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/gi, "");
    });
  }
  var LAZY_CSS = "<style>img.lazyload,img.lazyloading,img[class*=lazy i],img[class*=fade i]{opacity:1!important;visibility:visible!important}</style>";
  function prepView(html) {
    html = cssOk(html).replace(/<img\b[^>]*>/gi, function (t) {
      var at = function (n) { var m = t.match(new RegExp("\\s" + n + "\\s*=\\s*([\"'])([^\"']*)\\1", "i")); return m ? m[2] : ""; };
      var ds = at("data-src") || at("data-lazy-src") || at("data-original"), dss = at("data-srcset"), src = at("src");
      if (ds && (!src || /^data:|placeholder|blank|spacer/i.test(src))) { t = t.replace(/\ssrc\s*=\s*(["'])[^"']*\1/i, ""); t = t.replace(/^<img/i, '<img src="' + ds.replace(/\{width\}/g, "800") + '"'); }
      if (dss && !at("srcset")) t = t.replace(/^<img/i, '<img srcset="' + dss.replace(/\{width\}/g, "800") + '"');
      if (ds) t = /\sclass\s*=\s*["']/i.test(t) ? t.replace(/\sclass\s*=\s*(["'])/i, ' class=$1lazyloaded ') : t.replace(/^<img/i, '<img class="lazyloaded"');
      return t.replace(/\sloading\s*=\s*(["']?)lazy\1/i, "");
    });
    html = html.replace(/(<html\b[^>]*\bclass\s*=\s*["'][^"']*)\bno-js\b/i, "$1js");
    /* drop any script that slipped through: the frame cannot run it anyway */
    html = html.replace(/<script\b[\s\S]*?<\/script>/gi, "").replace(/<script\b[^>]*\/?>/gi, "")
      .replace(/<link\b[^>]*\b(?:modulepreload|prefetch|preconnect|dns-prefetch)\b[^>]*>/gi, "").replace(/<link\b[^>]*\bas\s*=\s*["']?(?:script|fetch|document)\b[^>]*>/gi, "")
      .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, "").replace(/<(?:video|audio)\b[\s\S]*?<\/(?:video|audio)>/gi, "");
    var hm = /<\/head>/i.exec(html);
    return hm ? html.slice(0, hm.index) + LAZY_CSS + html.slice(hm.index) : LAZY_CSS + html;
  }
  /* drawn once in a hidden frame while the shopper answers the questions, so the images are cached for the scan */
  function warmView(html) {
    try {
      var fr = doc.createElement("iframe"); fr.setAttribute("sandbox", "allow-same-origin"); fr.setAttribute("aria-hidden", "true"); fr.tabIndex = -1;
      fr.style.cssText = "position:fixed;left:0;top:0;width:390px;height:844px;border:0;opacity:0;pointer-events:none;z-index:-1";
      fr.srcdoc = prepView(html); doc.body.appendChild(fr);
      setTimeout(function () { try { fr.parentNode && fr.parentNode.removeChild(fr); } catch (e) { /* gone */ } }, 30000);
    } catch (e) { /* only a head start */ }
  }
  function onScan() { return !!$("[data-ag-log]") && SH && !SH.finished; }
  function mountView() {
    RV = null; shotShown = false; pinN = {};
    Promise.resolve(VIEWP).then(function (v) {
      if (!onScan()) return;
      if (v && v.html) mountReal(v); else shotOnly();
    });
  }
  function phoneBox(view) {
    var BZ = 11, W = view.clientWidth - 70, H = view.clientHeight, scale;
    view.style.height = "";
    if (win.innerWidth < 600) { W = view.clientWidth; scale = Math.min((W - 2 * BZ - 8) / 390, 1); H = Math.round(844 * scale) + 2 * BZ + 12; view.style.height = H + "px"; }
    else scale = Math.min((H - 2 * BZ - 12) / 844, (W - 2 * BZ - 8) / 390, 1);
    var sw = Math.round(390 * scale), sh = Math.round(844 * scale);
    return { BZ: BZ, W: W, H: H, scale: scale, sw: sw, sh: sh, ox: Math.max(0, Math.round((W - sw - 2 * BZ) / 2)) + BZ, oy: Math.max(0, Math.round((H - sh - 2 * BZ) / 2)) + BZ };
  }
  function holderFor(b) {
    var holder = doc.createElement("div"); holder.className = "ag-real is-phone";
    holder.style.left = (b.ox - b.BZ) + "px"; holder.style.top = (b.oy - b.BZ) + "px"; holder.style.right = "auto"; holder.style.bottom = "auto";
    holder.style.width = (b.sw + 2 * b.BZ) + "px"; holder.style.height = (b.sh + 2 * b.BZ) + "px";
    var scr = doc.createElement("div"); scr.className = "ag-screen"; scr.style.width = b.sw + "px"; scr.style.height = b.sh + "px"; holder.appendChild(scr);
    return { holder: holder, scr: scr };
  }
  function mountReal(v) {
    var view = $(".ag-view"), pg = $("[data-ag-page]"); if (!view || !pg) return;
    var B = phoneBox(view), hs = holderFor(B), holder = hs.holder;
    var fr = doc.createElement("iframe");
    fr.setAttribute("sandbox", "allow-same-origin");
    fr.setAttribute("title", "Your page, as the agents see it");
    fr.setAttribute("tabindex", "-1");
    fr.className = "ag-frame";
    fr.style.width = "390px"; fr.style.height = Math.ceil(B.sh / B.scale) + "px"; fr.style.transform = "scale(" + B.scale + ")";
    fr.srcdoc = prepView(v.html);
    hs.scr.appendChild(fr);
    view.insertBefore(holder, pg);
    var done = false;
    function reject() { holder.remove(); shotOnly(); }
    function ready() {
      if (done) return; done = true;
      if (!onScan()) return;
      var d, w;
      try { d = fr.contentDocument; w = fr.contentWindow; } catch (e) { return reject(); }
      if (!d || !d.body) return reject();
      $$("img", d).forEach(function (im) {
        var ds = im.getAttribute("data-src") || im.getAttribute("data-lazy-src") || im.getAttribute("data-original"), dss = im.getAttribute("data-srcset");
        if (ds && (!im.getAttribute("src") || /data:image|placeholder|blank/i.test(im.getAttribute("src")))) im.setAttribute("src", ds.replace(/\{width\}/g, "800"));
        if (dss && !im.getAttribute("srcset")) im.setAttribute("srcset", dss.replace(/\{width\}/g, "800"));
        im.removeAttribute("loading");
      });
      /* faded gallery photos are shown, except inside pop-ups, lightboxes, drawers and other overlays */
      var OVL = /modal|lightbox|popup|pop-up|drawer|overlay|zoom|pswp|quick-?view|(^|[\s_-])lb($|[\s_-])/i;
      var inOverlay = function (im) {
        for (var a = im.parentElement; a && a !== d.body; a = a.parentElement) {
          if (a.getAttribute("aria-hidden") === "true" || a.getAttribute("aria-modal") === "true" || a.getAttribute("role") === "dialog" || a.tagName === "DIALOG") return true;
          if (OVL.test(String(a.className && a.className.baseVal !== undefined ? a.className.baseVal : a.className || "") + " " + (a.id || ""))) return true;
          try { if (w.getComputedStyle(a).position === "fixed") return true; } catch (e) { /* keep going */ }
        }
        return false;
      };
      $$("img", d).forEach(function (im) {
        try {
          var r = im.getBoundingClientRect(); if (r.width < 120 || r.top > 2600 || inOverlay(im)) return;
          for (var a = im, k = 0; a && a !== d.body && k < 7; a = a.parentElement, k++) { var cs = w.getComputedStyle(a); if (cs.opacity === "0") a.style.setProperty("opacity", "1", "important"); if (cs.visibility === "hidden") a.style.setProperty("visibility", "visible", "important"); }
        } catch (e) { /* skip */ }
      });
      /* full-screen covers with next to no text (page-transition covers, loaders) are hidden */
      $$("body *", d).forEach(function (e) {
        try {
          var cs = w.getComputedStyle(e); if (cs.position !== "fixed" || cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") return;
          var vw = w.innerWidth || 390, vh = w.innerHeight || 844, r = e.getBoundingClientRect(), area = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
          if (area > vw * vh * 0.5 && String(e.innerText || "").replace(/\s+/g, " ").trim().length < 150) e.style.setProperty("display", "none", "important");
        } catch (err) { /* skip */ }
      });
      var t0w = Date.now(), wait = function (go) {
        var pend = $$("img", d).filter(function (im) { try { var r = im.getBoundingClientRect(); return r.top < 900 && r.bottom > 0 && r.width > 40 && !im.complete; } catch (e) { return false; } });
        if (!pend.length || Date.now() - t0w > 5000) return go();
        setTimeout(function () { wait(go); }, 250);
      };
      /* a page that fades in looks blank for a moment: a blank first screen is looked at again for up to 3 s */
      var settled = function (go, tries) {
        var why = copyBroken(d, w);
        if (why === "blank" && tries < 6) return setTimeout(function () { settled(go, tries + 1); }, 500);
        go(why);
      };
      wait(function () { setTimeout(function () { settled(function (broken) {
        if (!onScan()) return;
        var text = (d.body.innerText || "").replace(/\s+/g, " ").length;
        var els = findRegions(d, w);
        var why = broken || (text < 250 ? "short" : !els.title && !els.cta ? "no title or buy button" : "");
        var cv = $(".ag-canvas"); if (cv) cv.setAttribute("data-copy", why || "ok"); /* why the copy was set aside, for checks */
        if (why) return reject();
        RV = { frame: fr, doc: d, win: w, scale: B.scale, els: els, H: B.sh, pins: [], boxes: [], ox: B.ox, oy: B.oy, phone: true, how: "copy" };
        realShot(holder);
        holder.classList.add("on"); pg.classList.add("hide");
        $(".ag-canvas").classList.add("is-real");
        Object.keys(pinN).forEach(function (k) { pinN[k].remove(); }); pinN = {};
      }, 0); }, 300); });
    }
    fr.addEventListener("load", ready);
    setTimeout(ready, 6000);
  }
  /* the copy drawn without scripts is not the page when it is blank, or when the gallery is stacked in one column */
  function copyBroken(d, w) {
    try {
      var hit = 0, n = 0, x, y, e, t, bg;
      for (y = 20; y < 844; y += 30) for (x = 15; x < 390; x += 30) {
        n++; e = d.elementFromPoint(x, y); if (!e) continue; t = String(e.tagName).toUpperCase();
        if (/^(IMG|SVG|VIDEO|PICTURE|BUTTON|INPUT|CANVAS)$/.test(t)) { hit++; continue; }
        if ([].some.call(e.childNodes, function (c) { return c.nodeType === 3 && c.textContent.trim().length > 1; })) { hit++; continue; }
        bg = w.getComputedStyle(e).backgroundImage; if (bg && bg !== "none") hit++;
      }
      if (hit / n < 0.08) return "blank";
      var col = 0;
      [].forEach.call(d.images, function (im) {
        var r = im.getBoundingClientRect(); if (r.width < 150) return;
        var p = im.closest("div,ul,section"); if (!p) return;
        var tops = [].filter.call(p.querySelectorAll("img"), function (j) { var q = j.getBoundingClientRect(); return q.width >= 150 && Math.abs(q.left - r.left) < 5; })
          .map(function (j) { return j.getBoundingClientRect().top; }).sort(function (a, b) { return a - b; });
        var stack = 1; for (var k = 1; k < tops.length; k++) if (tops[k] - tops[k - 1] > 100) stack++;
        if (stack > col) col = stack;
      });
      return col >= 6 ? "stacked" : "";
    } catch (err) { return ""; }
  }
  /* no usable copy: the reader's real phone screenshot on its own (no boxes: positions come from the copy) */
  function whenShot(fn) { var k = 0; (function look() { if (!onScan()) return; if (SHOT) return fn(SHOT); if (++k < 240) setTimeout(look, 1000); })(); }
  function shotOnly() {
    whenShot(function (src) {
      var view = $(".ag-view"), pg = $("[data-ag-page]");
      if (RV || shotShown || !view || !pg) return;
      shotShown = true;
      var B = phoneBox(view), hs = holderFor(B);
      var im = new Image(); im.alt = ""; im.className = "ag-shot";
      im.onload = function () {
        if (!onScan() || RV) return;
        hs.scr.appendChild(im); view.insertBefore(hs.holder, pg);
        setTimeout(function () { hs.holder.classList.add("on"); im.classList.add("on"); pg.classList.add("hide"); $(".ag-canvas").classList.add("is-real", "shot-only"); }, 30);
      };
      im.src = src;
    });
  }
  /* the reader's real render (scripts ran, so review stars and offers show) laid over the copy, scrolling with it */
  function realShot(holder) {
    whenShot(function (src) {
      if (!RV || !holder.isConnected) return;
      var im = new Image(); im.alt = ""; im.className = "ag-shot";
      im.onload = function () {
        if (!RV || !holder.isConnected) return;
        (holder.querySelector(".ag-screen") || holder).appendChild(im); RV.shot = im; placePins();
        requestAnimationFrame(function () { im.classList.add("on"); });
      };
      im.src = src;
    });
  }
  function findRegions(d, w) {
    var ATC = /add to (cart|bag|basket)|buy (it )?now|add to order|shop now|order now/i;
    function ok(el, maxTop) {
      if (!el || !el.getBoundingClientRect) return false;
      var r = el.getBoundingClientRect(), cs = w.getComputedStyle(el);
      if (r.width < 24 || r.height < 10 || cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) return false;
      return maxTop == null || r.top + w.scrollY < maxTop;
    }
    function first(sel, test, maxTop) {
      var L; try { L = d.querySelectorAll(sel); } catch (e) { return null; }
      for (var i = 0; i < L.length && i < 400; i++) if (ok(L[i], maxTop) && (!test || test(L[i]))) return L[i];
      return null;
    }
    function tx(el) { return (el.innerText || el.value || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim(); }
    var R = {};
    R.nav = first("header") || first("nav") || first("[class*=header]");
    R.title = first("main h1, h1");
    R.cta = first("button, input[type=submit], a", function (el) { var t = tx(el); return t.length < 40 && ATC.test(t); }, 2400) || first("form[action*='/cart/add'] [type=submit]") ||
      first("a[class*=btn], a[class*=button], button", function (el) { var t = tx(el); return t.length > 2 && t.length < 30; }, 1200);
    R.price = first("[class*=price]", function (el) { var t = tx(el); return /\d/.test(t) && t.length < 90; }, 1800);
    R.reviews = first("[class*=rating], [class*=review], [class*=stars], [class*=jdgm], [class*=yotpo], [class*=loox], [class*=okendo], [class*=stamped]", null, 1800);
    R.details = first("variant-radios, variant-selects, fieldset, select[name*=ption], [class*=variant], [class*=swatch], [class*=option]", null, 2000);
    var TRUSTW = /return|exchange|deliver|ship|cod\b|cash on|genuine|authentic|warrant|secure|guarantee|free|certified|made in|cruelty|dermat/i;
    R.trust = first("[class*=trust], [class*=usp], [class*=icon-with-text], [class*=guarantee], [class*=delivery], [class*=shipping]", function (el) { var t = tx(el); return t.length > 3 && t.length < 300; }, 2600) ||
      first("[class*=badge], [class*=benefit], [class*=feature]", function (el) { var t = tx(el); return t.length < 300 && TRUSTW.test(t); }, 2600);
    R.img = first("main img, img", function (el) { var r = el.getBoundingClientRect(); return r.width > 180 && r.height > 140; }, 1600);
    R.content = first("[class*=description], .rte, [class*=accordion]", function (el) { return tx(el).length > 40; }) || first("main h2");
    R.footer = first("footer") || first("[class*=footer]");
    var fb = { price: "title", reviews: "title", details: "cta", trust: "cta", content: "img", img: "title", nav: "title", title: "cta" };
    Object.keys(fb).forEach(function (k) { if (!R[k]) R[k] = R[fb[k]] || null; });
    return R;
  }
  function realRect(name) {
    if (!RV || !RV.els[name]) return null;
    var b = RV.els[name].getBoundingClientRect(), s = RV.scale, fx = $("[data-ag-fx]"); if (!fx) return null;
    var W = fx.clientWidth, H = fx.clientHeight;
    var x = b.left * s + RV.ox, y = b.top * s + RV.oy, w = Math.min(b.width * s, RV.ox + RV.H * 390 / 844 - x), h = Math.min(b.height * s, H * 0.8);
    var top = RV.oy, bot = RV.oy + RV.H;
    if (y + h < top + 4 || y > bot - 4) return { x: x, y: -999, w: Math.max(20, w), h: 14, W: W, H: H };
    if (y < top) { h -= top - y; y = top; } h = Math.min(h, bot - y);
    return { x: Math.max(0, x), y: y, w: Math.max(20, w), h: Math.max(14, h), W: W, H: H };
  }
  /* camera: one smooth scroll at a time; the agent's cursor glides in step with it */
  var CAM = { q: Promise.resolve(), at: {} };
  function easeIO(k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
  function camPlan(name) {
    if (!RV || !RV.els[name]) return null;
    var w = RV.win, viewH = RV.H / RV.scale, b = RV.els[name].getBoundingClientRect(), from = w.scrollY;
    var maxY = Math.max(0, Math.max(RV.doc.documentElement.scrollHeight || 0, RV.doc.body ? RV.doc.body.scrollHeight : 0) - viewH);
    var inView = b.top > viewH * 0.06 && b.top + Math.min(b.height, viewH * 0.45) < viewH * 0.9;
    var to = inView ? from : Math.min(maxY, Math.max(0, b.top + from - viewH * 0.26)), dy = Math.abs(to - from) * RV.scale;
    return { from: from, to: to, dur: REDUCED || dy < 3 ? 0 : Math.round(Math.min(1700, 520 + dy * 0.55)) };
  }
  function camRun(pl) {
    return new Promise(function (res) {
      if (!pl || !RV) return res();
      if (!pl.dur) { if (pl.to !== pl.from) RV.win.scrollTo(0, pl.to); placePins(); return res(); }
      var w = RV.win, t0c = performance.now(), over = false;
      function fin() { if (over) return; over = true; CAM.cur = null; try { w.scrollTo(0, pl.to); } catch (e) { /* gone */ } placePins(); res(); }
      CAM.cur = fin;
      (function stepC(now) {
        if (over) return;
        if (!RV) return fin();
        var k = Math.min(1, (now - t0c) / pl.dur);
        w.scrollTo(0, pl.from + (pl.to - pl.from) * easeIO(k)); placePins();
        if (k < 1) win.requestAnimationFrame(stepC); else fin();
      })(t0c);
    });
  }
  function camTop() {
    CAM.q = CAM.q.then(function () {
      if (!RV) return;
      var from = RV.win.scrollY, dy = from * RV.scale;
      return camRun({ from: from, to: 0, dur: REDUCED || dy < 3 ? 0 : Math.round(Math.min(1900, 600 + dy * 0.45)) });
    });
    return CAM.q;
  }
  function placePins() {
    if (!RV) return;
    if (RV.shot) RV.shot.style.transform = "translateY(" + (-RV.win.scrollY * RV.scale) + "px)";
    RV.pins.forEach(function (pp) {
      var r = realRect(pp.region); if (!r) return;
      pp.el.style.left = Math.min(r.x + r.w - 10 - pp.slot * 30, RV.ox + RV.H * 390 / 844 - 26 - pp.slot * 30) + "px";
      pp.el.style.top = (r.y - 9) + "px";
      pp.el.style.opacity = r.y < -10 || r.y > r.H - 10 ? "0" : "";
    });
    RV.boxes = RV.boxes.filter(function (bx) { return bx.el.isConnected; });
    RV.boxes.forEach(function (bx) { var r = realRect(bx.region); if (r) boxAt(bx.el, r); });
  }
  function regionRect(name) {
    if (RV) return realRect(name);
    var fx = $("[data-ag-fx]"), el = $('[data-ag-page] [data-r="' + name + '"]');
    if (!fx || !el || $(".ag-canvas.shot-only")) return null;
    var a = fx.getBoundingClientRect(), b = el.getBoundingClientRect();
    return { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height, W: a.width, H: a.height };
  }
  function moveCur(id, x, y) { var c = $('[data-cur="' + id + '"]'); if (c) c.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)"; }
  function park(id) {
    var fx = $("[data-ag-fx]"), a = AGI[id]; if (!fx || !a) return;
    delete CAM.at[id];
    var c = $('[data-cur="' + id + '"]'); if (c) { c.style.transitionDuration = ""; c.style.transitionTimingFunction = ""; }
    moveCur(id, fx.clientWidth * a.park[0] - 40, fx.clientHeight * a.park[1] - 8);
  }
  function aim(id, r, spot, dur) {
    var c = $('[data-cur="' + id + '"]');
    if (c) { c.style.transitionDuration = REDUCED ? "0ms" : Math.max(550, dur || 0) + "ms"; c.style.transitionTimingFunction = dur ? "cubic-bezier(0.65, 0, 0.35, 1)" : ""; }
    moveCur(id, r.x + r.w * spot[0], r.y + Math.min(r.h * 0.6, 22 + spot[1] * Math.max(0, r.h - 30)));
  }
  /* one move at a time: the others wait on the rail while the camera moves */
  function goTo(id, region) {
    CAM.q = CAM.q.then(function () {
      if (!onScan() || !SH || SH.st[id] !== "run") return;
      var spot = [0.25 + 0.25 * Math.random(), Math.random()];
      AGENTS.forEach(function (a) { if (a.id !== id && CAM.at[a.id]) park(a.id); });
      CAM.at[id] = region;
      if (!RV) { var r0 = regionRect(region); if (r0) aim(id, r0, spot, 0); return sleep(REDUCED ? 0 : 480); }
      var pl = camPlan(region), r = realRect(region);
      if (r && pl) { r.y -= (pl.to - pl.from) * RV.scale; aim(id, r, spot, pl.dur); }
      return camRun(pl).then(function () { var r2 = realRect(region); if (r2) aim(id, r2, spot, 300); return sleep(pl && pl.dur ? 120 : 260); });
    }).catch(function () {});
    return CAM.q;
  }
  function boxAt(b, r) { b.style.left = (r.x - 3) + "px"; b.style.top = (r.y - 3) + "px"; b.style.width = (r.w + 6) + "px"; b.style.height = (r.h + 6) + "px"; }
  function clearBoxes() { var fx = $("[data-ag-fx]"); if (!fx) return; $$(".ag-box:not(.out)", fx).forEach(function (o) { o.classList.add("out"); setTimeout(function () { o.remove(); }, 450); }); }
  function track(b, region) { if (RV) RV.boxes.push({ el: b, region: region }); }
  var RNAME = { nav: "Header", title: "Product name", img: "Photos", price: "Price", reviews: "Reviews", details: "Options", cta: "Add to cart", trust: "Trust badges", content: "Details and FAQ", footer: "Footer" };
  function flash(region, label, color) {
    var r = regionRect(region), fx = $("[data-ag-fx]"); if (!r || !fx) return;
    clearBoxes();
    var b = doc.createElement("div"); b.className = "ag-box map"; if (color) b.style.setProperty("--c", color);
    boxAt(b, r);
    if (label) b.innerHTML = "<span" + (r.y < 26 ? ' class="in"' : "") + ">" + esc(label) + "</span>";
    fx.appendChild(b); track(b, region);
    setTimeout(function () { b.classList.add("out"); }, 1700);
    setTimeout(function () { b.remove(); }, 2200);
  }
  function focusOn(region, color, title, sub) {
    var r = regionRect(region), fx = $("[data-ag-fx]"); if (!r || !fx) return null;
    clearBoxes();
    var b = doc.createElement("div"); b.className = "ag-box focus"; b.style.setProperty("--c", color);
    boxAt(b, r);
    b.innerHTML = '<i class="ag-beam"></i><span class="ag-tag' + (r.y < 30 ? " in" : "") + '"><b>' + esc(title) + "</b><em>" + esc(sub || "") + "</em></span>";
    fx.appendChild(b); track(b, region);
    return { done: function () { b.classList.add("out"); setTimeout(function () { b.remove(); }, 500); } };
  }
  function byPageOrder(list) {
    return list.map(function (rg, i) { var r = regionRect(rg); return { rg: rg, y: r ? r.y + (RV ? RV.win.scrollY * RV.scale : 0) : 1e6 + i }; })
      .sort(function (a, b) { return a.y - b.y; }).map(function (x) { return x.rg; });
  }
  /* pins come only from what the Lite report shows: fix numbers 1 to 3, a lock for locked fixes, "!" counts for buyer doubts */
  var LOCK_SVG = '<svg width="9" height="10" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 1 1 6 0v3H9Z"/></svg>';
  function pin(region, kind, text) {
    var r = regionRect(region), fx = $("[data-ag-fx]"); if (!r || !fx) return;
    var key = region + ":" + kind, d = pinN[key], slot = { doubt: 0, lock: 1, fix: 2 }[kind] || 0;
    if (!d) {
      d = pinN[key] = doc.createElement("span");
      d.className = "ag-pin lt-p" + kind; d._n = 0; d._t = [];
      d.style.left = Math.min(r.x + r.w - 10 - slot * 30, (RV ? RV.ox + RV.H * 390 / 844 - 26 : r.W - 30) - slot * 30) + "px"; d.style.top = Math.max(2, r.y - 9) + "px";
      fx.appendChild(d);
      if (RV) RV.pins.push({ el: d, region: region, slot: slot });
    }
    d._n++;
    if (kind === "fix") { d._t.push(text); d.textContent = d._t.join(","); }
    else if (kind === "lock") d.innerHTML = LOCK_SVG;
    else d.textContent = "!" + (d._n > 1 ? " " + d._n : "");
  }
  /* buyer doubts to a part of the page, from the doubt's own name and question (as the server does for fixes) */
  function regionOfText(t) {
    t = String(t || "").toLowerCase();
    if (/review|rating|star|testimonial|social|endorse|others (say|bought)/.test(t)) return "reviews";
    if (/deliver|ship|dispatch|pincode|arrive|return|exchange|refund|risk|cod\b|cash on|warrant|guarantee|secure|trust|authentic|genuine|counterfeit|legit|certif|channel|online vs/.test(t)) return "trust";
    if (/price|mrp|discount|offer|coupon|emi|worth|value|cost|bundle|combo/.test(t)) return "price";
    if (/size|variant|colou?r|shade|option|swatch|\bfit\b/.test(t)) return "details";
    if (/photo|image|gallery|video|look like|demo/.test(t)) return "img";
    return "content";
  }
  /* each working agent visits its parts of the page, one move at a time */
  var TOUR = {
    reader: { list: ["nav", "title", "img", "price", "cta", "footer"], walk: true },
    speed: { list: ["img", "cta"], label: function (rg) { return "Timing " + (rg === "img" ? "the photos" : "the buy button"); } },
    barrier: { list: ["reviews", "trust", "details", "content"], focus: "Looking for buyer doubts" },
    conv: { list: ["title", "img", "price", "details", "cta", "trust", "reviews", "content"], focus: "Reading the checks" },
    plan: { list: [], plan: true }
  };
  function tour(id) {
    var T = TOUR[id], k = 0, order = null;
    (function next() {
      if (!onScan() || !SH || SH.st[id] !== "run") return;
      if (T.plan) { if (!REPORT) return setTimeout(next, 800); planPins(); return; }
      order = order || byPageOrder(T.list);
      var rg = order[k++ % order.length];
      goTo(id, rg).then(function () {
        if (!onScan() || SH.st[id] !== "run") return;
        var a = AGI[id];
        if (T.focus) { var f = focusOn(rg, a.c, RNAME[rg] || "Page", T.focus); setTimeout(function () { if (f) f.done(); }, 1500); }
        else flash(rg, T.label ? T.label(rg) : RNAME[rg], a.c);
        setTimeout(next, REDUCED ? 600 : 1700);
      });
    })();
  }
  /* the Planner's pins, once the report is in: numbered fixes, locked fixes, buyer doubts */
  function planPins() {
    if (!REPORT || SH.pinned) return;
    SH.pinned = true; SH.pinnedAt = Date.now() + 1e9;
    var cu = (REPORT.pillars || {}).customer || {};
    (cu.missing || []).forEach(function (x) { pin(regionOfText(x.name + " " + x.question), "doubt"); });
    (REPORT.locked_regions || []).forEach(function (rg) { if (RNAME[rg]) pin(rg, "lock"); });
    var fx = REPORT.changes || [], seq = Promise.resolve();
    fx.forEach(function (c, i) {
      var rg = RNAME[c.region] ? c.region : regionOfText(c.title + " " + c.change);
      seq = seq.then(function () { return goTo("plan", rg); }).then(function () { if (!onScan()) return; pin(rg, "fix", String(i + 1)); flash(rg, "Fix " + (i + 1), AGI.plan.c); return sleep(REDUCED ? 100 : 700); });
    });
    seq.then(function () { if (SH) SH.pinnedAt = Date.now(); });
  }
  /* ---------------- the scan screen: TrooCRO agents at work (the v3 analyzer's screen) ----------------
     Only the overall steps show, never the checks, counts or engine data. The server's progress sets where each agent
     may get to; the screen moves them on one at a time, so a fast (cached) audit still reads as work being done. */
  var AGENTS = [
    { id: "reader", name: "Reader", role: "Opens and maps your page", c: "#CBBEFD", park: [0.93, 0.14], run: "Opening your page like a shopper on a phone", done: "Opened your page on a phone" },
    { id: "speed", name: "Speed", role: "Times your page on a phone", c: "#E5A93D", park: [0.93, 0.3], run: "Timing how fast it loads on a phone", done: "Checked for speed" },
    { id: "barrier", name: "Barriers", role: "Tags what stops buyers", c: "#EF6B57", park: [0.93, 0.46], run: "Reading reviews and what buyers worry about", done: "Checked for buyer barriers" },
    { id: "conv", name: "Conversion", role: "Runs the conversion checks", c: "#8B6BF7", park: [0.93, 0.62], run: "Checking the page for your category", done: "Checked the page for your category" },
    { id: "plan", name: "Planner", role: "Ranks what to fix first", c: "#F4F3F8", park: [0.93, 0.78], run: "Ranking fixes and marking them on your screens", done: "Ranked your fixes and marked them on your screens" }
  ];
  var AGI = {}; AGENTS.forEach(function (a) { AGI[a.id] = a; });
  var MIN_RUN = 7000, GAP = 2600;
  var timer = 0, tickT = 0, showT = 0, curT = 0, t0 = 0, SH = null;
  function fmt(sec) { sec = Math.max(0, sec | 0); return Math.floor(sec / 60) + ":" + ("0" + (sec % 60)).slice(-2); }
  function hostOf(u) { return String(u || "").replace(/^https?:\/\/(www\.)?/, "").split("/")[0]; }
  function pagePic(title, price, host, img) {
    return '<div class="pg-nav" data-r="nav"><span class="logo">' + esc(String(host || "").split(".")[0]) + '</span><span class="links"><i></i><i></i><i></i><i></i></span><span class="icons"><i></i><i></i></span></div>' +
      '<div class="pg-pdp"><div class="pg-img' + (img ? " has-img" : "") + '" data-r="img"' + (img ? ' style="background-image:url(&quot;' + esc(img) + '&quot;)"' : "") + '><div class="thumbs"><i></i><i></i><i></i></div></div><div class="pg-info"><div class="pg-crumb"><i></i><i></i></div><div class="pg-title" data-r="title">' + esc(String(title || "Your product").slice(0, 70)) + '</div><div class="pg-rate" data-r="reviews"><span class="st">★★★★★</span><i></i></div>' +
      '<div class="pg-price" data-r="price">' + (price ? "<b>" + esc(money(price)) + "</b>" : '<b class="sk"></b>') + '<s></s></div><div class="pg-var" data-r="details"><i></i><i></i><i></i></div><div class="pg-cta" data-r="cta">Add to cart</div><div class="pg-trust" data-r="trust"><i></i><i></i><i></i></div></div></div>' +
      '<div class="pg-sec" data-r="content"><i></i><i></i><i style="width:60%"></i></div>' +
      '<div class="pg-foot" data-r="footer"><div><i></i><i></i><i></i></div><div><i></i><i></i><i></i></div><div><i></i><i></i></div><div class="nl"><i></i><span></span></div></div>';
  }
  function scan() {
    var pr = (PEEK && PEEK.product) || {}, host = hostOf(URL0) || "your page";
    main.innerHTML = '<section data-panel="scan" aria-labelledby="an-scan-title"><div class="wrap ag ag2"><div class="ag-v2">' +
      '<div class="ag-phonecard an-spot an-glow"><div class="ag-canvas is-phone" data-ag-canvas><div class="bbar"><i></i><i></i><i></i><span class="url">' + esc(URL0.replace(/^https?:\/\/(www\.)?/, "") || host) + '</span><span class="ag-livepill"><b></b>Live</span></div>' +
      '<div class="ag-view"><div class="ag-page is-pdp" data-ag-page data-lt-page>' + pagePic(pr.title, pr.price, host, pr.image) + '</div><div class="ag-sweep on" data-ag-sweep aria-hidden="true"></div>' +
      '<div class="ag-fx" data-ag-fx aria-hidden="true">' + AGENTS.map(function (a) { return '<div class="ag-cur" data-cur="' + a.id + '" style="--c:' + a.c + '"><svg viewBox="0 0 16 16" width="16" height="16"><path d="M2 1.5 14 7.2 8.6 8.6 6.6 14Z" fill="var(--c)" stroke="#0A0A0C" stroke-width="1.2" stroke-linejoin="round"/></svg><span>' + esc(a.name) + "</span></div>"; }).join("") + "</div>" +
      '<div class="ag-done" data-s-done hidden><div><span class="an-label">Your report is ready</span><p class="ag-done-v">Opening your report…</p></div></div></div></div>' +
      '<div class="ag-nowcheck" data-ag-nowcheck hidden><div><span>Now checking</span><b data-ag-nc-t></b></div><em data-ag-nc-a></em></div></div>' +
      '<div class="ag-right"><div class="ag-top"><div><span class="eyebrow">TrooCRO agents at work</span><h2 class="h2" id="an-scan-title"><span data-s-verb>Reading</span> <b>' + esc(host) + '</b></h2></div>' +
      '<div class="ag-top-r"><span class="ag-pill an-tag live" data-s-status>Scanning</span><span class="ag-pill" data-s-time>0:00</span><span class="ag-pill" data-s-pct>0% done</span></div></div>' +
      '<div class="lt-eta" data-eta><div class="lt-eta-t"><b data-eta-h>Usually takes around 3 minutes</b><span data-eta-s hidden></span></div>' +
      '<button type="button" class="lt-eta-b" data-eta-n>Notify me when it is ready</button></div>' +
      '<div class="ag-prog" role="progressbar" aria-label="Scan progress" aria-valuemin="0" aria-valuemax="100" data-s-barwrap><i data-s-bar></i></div>' +
      '<section class="ag-team an-spot" aria-label="Your agents"><div class="ag-team-h"><b>Your agents</b><span class="an-label" data-ag-active>Starting</span></div><div class="ag-roster">' +
      AGENTS.map(function (a) { return '<div class="ag-a" data-ag="' + a.id + '" style="--c:' + a.c + '" title="' + esc(a.role) + '"><div class="ag-a-t"><span class="ag-av"><b>' + esc(a.name.charAt(0)) + '</b><i></i></span><b class="ag-nm">' + esc(a.name) + '</b></div><span class="ag-st">Queued</span><i class="ag-pb"><em data-ag-pb></em></i><div class="ag-a-s" data-ag-s>' + esc(a.role) + "</div></div>"; }).join("") +
      '</div><div class="ag-nowrow" data-ag-now aria-live="polite" hidden></div></section><div class="ag-log an-spot"><div class="ag-log-h"><b>Progress</b></div><ol data-ag-log aria-live="polite"></ol></div>' +
      '</div></div></div></section>';
    doc.body.setAttribute("data-an-view", "scan"); doc.body.removeAttribute("data-view"); window.scrollTo(0, 0);
    t0 = Date.now(); notified = false;
    SH = { st: {}, at: {}, lastDone: 0, target: { reader: "run", speed: "run" }, done: false, page: null };
    clearInterval(tickT);
    tickT = setInterval(function () { var e = $("[data-s-time]"); if (!e) return clearInterval(tickT); e.textContent = fmt((Date.now() - t0) / 1000) + " elapsed"; eta(); }, 500);
    var nb = $("[data-eta-n]"); if (nb) nb.addEventListener("click", function () { wantNotify(nb); });
    setTimeout(focusPhone, 600);
    if (NOTIFY && nb) { nb.textContent = "We will notify you"; nb.disabled = true; }
    logLine(AGI.reader, "Started reading your page", "", true);
    clearInterval(showT); showT = setInterval(step, 500);
    clearInterval(curT); CAM = { q: Promise.resolve(), at: {} };
    step(); mountView(); setTimeout(function () { AGENTS.forEach(function (a) { if (SH && SH.st[a.id] !== "run") park(a.id); }); }, 50);
  }
  /* the time banner: around 3 minutes, then "hold tight" lines that change every few seconds */
  var HOLD = ["Hold tight, you're almost there.", "Almost done. Writing up your fixes.", "Hold tight, we're almost done.", "Final checks on your report.", "Nearly there. Putting your fixes in order."];
  var NOTIFY = false, holdAt = 0, holdI = 0, flashT = null, readyTitle = "";
  function eta() {
    var box = $("[data-eta]"); if (!box || !SH) return;
    var h = $("[data-eta-h]", box), s = $("[data-eta-s]", box), secs = (Date.now() - t0) / 1000;
    if (SH.finished) { box.classList.remove("over"); box.classList.add("ready"); h.textContent = "Done. Opening your report."; s.textContent = "Took " + fmt(secs) + "."; s.hidden = false; return; }
    doc.title = "Scanning " + fmt(secs) + " | TrooCRO Lite";
    if (secs < 180) return;
    if (!box.classList.contains("over")) { box.classList.add("over"); holdAt = 0; s.textContent = "This page is taking a little longer than usual. Your report is nearly written."; s.hidden = false; box.onclick = function (e) { if (!e.target.closest("button")) holdAt = 0; }; }
    if (Date.now() - holdAt >= 6000) {
      holdAt = Date.now(); h.classList.remove("in"); void h.offsetWidth;
      h.textContent = HOLD[holdI++ % HOLD.length]; h.classList.add("in");
    }
  }
  /* a clock that keeps ticking in a background tab (browsers slow plain timers there to about once a minute) */
  var TK = null, TQ = [], TID = 0;
  function later(fn, ms) {
    if (TK === null) {
      try { TK = new Worker("assets/js/tick.js"); TK.onmessage = function () { var now = Date.now(), due = TQ.filter(function (x) { return x.at <= now; }); TQ = TQ.filter(function (x) { return x.at > now; }); due.forEach(function (x) { x.fn(); }); }; }
      catch (e) { TK = false; }
    }
    if (!TK) return setTimeout(fn, ms);
    var id = "t" + (++TID); TQ.push({ id: id, at: Date.now() + ms, fn: fn }); return id;
  }
  function cancel(id) { if (typeof id === "string") TQ = TQ.filter(function (x) { return x.id !== id; }); else clearTimeout(id); }
  /* the service worker shows the notification (phones cannot use new Notification) and opens the report when it is tapped */
  function swReg() {
    try { if (navigator.serviceWorker) return navigator.serviceWorker.register("sw.js").then(function () { return navigator.serviceWorker.ready; }).catch(function () { return null; }); } catch (e) {}
    return Promise.resolve(null);
  }
  var notified = false;
  /* web push: the server sends "report ready" itself, so it arrives even after the phone froze this tab or Chrome was closed */
  var PUSHSUB = null;
  function u8(k) { var b = atob(k.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((k.length + 3) % 4)), o = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; }
  function pushSub() {
    try { if (!("PushManager" in win) || !navigator.serviceWorker) return Promise.resolve(null); } catch (e) { return Promise.resolve(null); }
    return Promise.all([swReg(), post("vapid", {})]).then(function (a) {
      var reg = a[0], v = a[1]; if (!reg || !reg.pushManager || !v || !v.key) return null;
      return reg.pushManager.getSubscription().then(function (s) { return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(v.key) }); });
    }).catch(function () { return null; });
  }
  function sendSub() {
    if (!PUSHSUB || !JOB) return;
    var sub = PUSHSUB.toJSON ? PUSHSUB.toJSON() : PUSHSUB;
    post("notify", { job: JOB, sub: { endpoint: sub.endpoint, keys: sub.keys }, page_base: location.origin + location.pathname, hidden: !!doc.hidden, ua: navigator.userAgent + (navigator.brave ? " Brave" : "") });
  }
  /* fool-proof "report ready": ask once, on the tap that starts the audit, and subscribe every audit after that by itself */
  function autoNotify(ask) {
    try {
      if (!win.Notification || !("PushManager" in win)) return;
      var go = function () {
        NOTIFY = true;
        var nb = $("[data-eta-n]"); if (nb) { nb.textContent = "We will notify you"; nb.disabled = true; }
        pushSub().then(function (s) { if (s) { PUSHSUB = s; sendSub(); } else { var nb2 = $("[data-eta-n]"); if (nb2) nb2.textContent = "We will notify you while this tab stays open"; } });
      };
      if (Notification.permission === "granted") return go();
      if (ask && Notification.permission === "default") {
        var done = false, then = function (p) { if (!done && p === "granted") { done = true; go(); } };
        var r = Notification.requestPermission(then); if (r && r.then) r.then(then);
      }
    } catch (e) {}
  }
  function wantNotify(btn) {
    NOTIFY = true; btn.disabled = true; swReg();
    var asked = false, said = function (ok) { btn.textContent = ok ? "We will notify you" : "We will flag this tab"; if (ok && !asked && (asked = true)) pushSub().then(function (s) { PUSHSUB = s; if (s) sendSub(); else btn.textContent = "We will notify you while this tab stays open"; }); };
    try {
      /* iPhone Safari has no notifications outside a home-screen app: say what will happen instead */
      if (!win.Notification) { btn.textContent = "Keep this tab open, the report opens here"; return; }
      if (Notification.permission === "denied") { btn.textContent = "Notifications are blocked in this browser"; return; }
      if (Notification.permission === "granted") return said(true);
      btn.textContent = "Allow notifications…"; var r = Notification.requestPermission(function (p) { said(p === "granted"); }); if (r && r.then) r.then(function (p) { said(p === "granted"); }); return;
    } catch (e) {}
    said(false);
  }
  function notifyReady() {
    var away = doc.hidden || (doc.hasFocus && !doc.hasFocus());
    if (!NOTIFY || notified || !away) return;
    notified = true;
    var title = "Your TrooCRO report is ready", opts = { body: (hostOf(URL0) || "Your page") + ": open it to see what to fix first.", tag: "troocro-" + (JOB || ""), data: { url: location.href } };
    var plain = function () { try { var n = new Notification(title, opts); n.onclick = function () { win.focus(); n.close(); }; } catch (e) {} };
    try {
      if (!PUSHSUB && win.Notification && Notification.permission === "granted") {
        swReg().then(function (reg) { if (reg && reg.showNotification) reg.showNotification(title, opts).catch(plain); else plain(); });
      }
    } catch (e) {}
    if (!doc.hidden) return;
    clearInterval(flashT); var on = false;
    flashT = setInterval(function () {
      if (!doc.hidden) { clearInterval(flashT); doc.title = readyTitle || "TrooCRO Lite"; return; }
      doc.title = (on = !on) ? "Report ready" : "TrooCRO Lite";
    }, 1000);
  }
  /* where the server says each agent may be */
  function target(j) {
    var p = j.progress || {}, P = p.parts || {}, T = { reader: "run", speed: "run" };
    if (p.read) { T.reader = "done"; T.barrier = P.customer ? "done" : "run"; T.conv = P.grade ? "done" : "run"; }
    if (P.speed) T.speed = "done";
    if (j.step === "report") T.plan = "run";
    if (j.step === "done") AGENTS.forEach(function (a) { T[a.id] = "done"; });
    SH.target = T; SH.done = j.step === "done";
    if (j.page && j.page.title) { SH.page = j.page; var el = $("[data-lt-page]"); if (el && !el.getAttribute("data-real")) { el.setAttribute("data-real", "1"); var pr = (PEEK && PEEK.product) || {}; el.innerHTML = pagePic(j.page.title, j.page.price || pr.price, hostOf(URL0), pr.image); } }
  }
  /* one move at a time: an agent shows as working for at least MIN_RUN, and finishes at least GAP after the last one */
  function step() {
    if (!SH || !$("[data-ag-log]")) return clearInterval(showT);
    var now = Date.now(), S = SH.st, T = SH.target;
    var mayRun = function (id) { return id === "reader" || id === "speed" || (id === "plan" ? S.barrier === "done" && S.conv === "done" : S.reader === "done"); };
    AGENTS.forEach(function (a) { if (!S[a.id] && T[a.id] && mayRun(a.id)) setAg(a.id, "run"); });
    if (now - SH.lastDone >= GAP) {
      var next = AGENTS.filter(function (a) { return S[a.id] === "run" && T[a.id] === "done" && now - SH.at[a.id] >= MIN_RUN && (a.id !== "plan" || (SH.pinned && now - SH.pinnedAt >= 2500)); })[0];
      if (next) { setAg(next.id, "done"); SH.lastDone = now; }
    }
    if (SH.done && AGENTS.every(function (a) { return S[a.id] === "done"; }) && !SH.finished) {
      SH.finished = true; clearInterval(curT); eta(); notifyReady();
      var s = $("[data-s-status]"); if (s) { s.textContent = "Done"; s.classList.remove("live"); }
      var sw = $("[data-ag-sweep]"); if (sw) sw.classList.remove("on");
      var nc = $("[data-ag-nowcheck]"); if (nc) nc.hidden = true;
      camTop().then(function () { var d = $("[data-s-done]"); if (d) d.hidden = false; setTimeout(function () { if (REPORT && $("[data-s-done]")) show("cro"); }, 1600); });
    }
  }
  function setAg(id, st) {
    var S = SH.st; if (S[id] === st) return; S[id] = st; SH.at[id] = Date.now();
    var a = AGI[id], row = $('[data-ag="' + id + '"]'); if (!row) return;
    row.classList.remove("run", "done"); row.classList.add(st);
    $(".ag-st", row).textContent = st === "run" ? "Working" : "Done";
    $("[data-ag-s]", row).textContent = st === "run" ? a.run : a.done;
    $("[data-ag-pb]", row).style.width = st === "done" ? "100%" : "45%";
    var cur = $('[data-cur="' + id + '"]'); if (cur) cur.classList.toggle("on", st === "run");
    if (st === "run") setTimeout(function () { tour(id); }, 200); else park(id);
    if (st === "done") {
      var sub = "";
      if (id === "reader" && SH.page && SH.page.browser) sub = "Every collapsed section opened" + (SH.page.postcode ? ", delivery checked for " + SH.page.postcode : "");
      if (id === "conv") a = { id: a.id, name: a.name, c: a.c, done: "Checked the page for " + (catNow() !== "Other" ? catNow() : REPORT && REPORT.product && REPORT.product.category && REPORT.product.category !== "Other" ? REPORT.product.category : "your category") };
      logLine(a, a.done, sub);
    } else if (id === "plan") logLine(a, "Ranking your fixes", "", true);
    var done = AGENTS.filter(function (x) { return S[x.id] === "done"; }).length, run = AGENTS.filter(function (x) { return S[x.id] === "run"; });
    var pct = Math.min(99, Math.round(100 * (done + 0.4 * run.length) / AGENTS.length)); if (done === AGENTS.length) pct = 100;
    $("[data-s-bar]").style.width = pct + "%"; $("[data-s-pct]").textContent = pct + "% done"; $("[data-s-barwrap]").setAttribute("aria-valuenow", pct);
    $("[data-ag-active]").textContent = done === AGENTS.length ? "All done" : done + " done, " + run.length + " working, " + (AGENTS.length - done - run.length) + " queued";
    var verb = $("[data-s-verb]"); if (verb) verb.textContent = S.plan === "run" ? "Ranking fixes for" : S.reader === "done" ? "Checking" : "Reading";
    var nowEl = $("[data-ag-now]"); if (nowEl) { nowEl.innerHTML = run.slice(0, 3).map(function (x) { return '<div style="--c:' + x.c + '"><b>' + esc(x.name) + "</b><span>" + esc(x.run) + "</span></div>"; }).join(""); nowEl.hidden = !run.length; }
    var nc = $("[data-ag-nowcheck]"), last = run[run.length - 1];
    if (nc) { nc.hidden = !last; if (last) { $("[data-ag-nc-t]", nc).textContent = last.run; var w = $("[data-ag-nc-a]", nc); w.textContent = last.name; w.style.color = last.c; } }
  }
  function logLine(a, text, extra, info) {
    var list = $("[data-ag-log]"); if (!list) return;
    var prev = $(".ag-l.now", list); if (prev) prev.classList.remove("now");
    var li = doc.createElement("li"); li.className = "ag-l act" + (info ? "" : " now"); li.style.setProperty("--c", a.c);
    li.innerHTML = '<span class="tm">' + fmt((Date.now() - t0) / 1000) + '</span><span class="bd">' + (info ? "Info" : "Done") + '</span><span class="tx"><b>' + esc(text) + "</b>" + (extra ? "<em>" + esc(extra) + "</em>" : "") + '</span><span class="who">' + esc(a.name) + "</span>";
    list.insertBefore(li, list.firstChild);
  }
  /* on a phone, the scan screen keeps the on-screen phone in view: when the scan starts and every time the shopper comes back to the tab */
  function focusPhone() {
    if (doc.body.getAttribute("data-an-view") !== "scan" || win.innerWidth > 900) return;
    var cv = $(".ag-canvas"); if (!cv || !cv.getBoundingClientRect) return;
    var r = cv.getBoundingClientRect(), y = r.top + win.scrollY - Math.max(56, (win.innerHeight - r.height) / 2);
    try { win.scrollTo({ top: Math.max(0, y), behavior: "smooth" }); } catch (e) { win.scrollTo(0, Math.max(0, y)); }
  }
  doc.addEventListener("visibilitychange", function () { if (!doc.hidden) setTimeout(focusPhone, 150); });
  function stopScan() { cancel(timer); clearInterval(tickT); clearInterval(showT); clearInterval(curT); }
  function failed(reason) {
    stopScan(); history.replaceState(null, "", location.pathname);
    main.innerHTML = START; doc.body.setAttribute("data-an-view", "start"); doc.body.removeAttribute("data-view"); bindStart();
    landingError(reason);
  }
  function follow(quiet) {
    if (!quiet && !$("[data-ag-log]")) scan();
    var misses = 0;
    var tick = function () {
      if (!JOB) return (timer = later(tick, 1500));
      post("job", { job: JOB, hidden: !!doc.hidden, answers: answers(), key: unlockKey(JOB) || undefined, page_base: location.origin + location.pathname, shot: !SHOT && shotAsk < 4 && SH && SH.st.reader ? 1 : 0 }).then(function (j) {
        if (j && j.shot && /^data:image\//.test(j.shot)) SHOT = j.shot; else if (j && j.page && SH && SH.st.reader) shotAsk++;
        if (!j.ok) {
          if (j.missing || ++misses > 5) return failed(j.reason || "That audit was not found. Run the page again.");
          return (timer = later(tick, 5000));
        }
        misses = 0;
        if (j.step === "failed") return failed(j.reason || "The audit could not finish. Please try again.");
        if (j.step === "done" && j.report) {
          REPORT = j.report;
          if (PUSHSUB && !doc.hidden) post("seen", { job: JOB });
          if (quiet || !$("[data-ag-log]")) { stopScan(); return show("cro"); } /* a reopened link or new numbers: straight to the report */
          target(j); /* the scan screen plays out its last steps, then opens the report */
          if (doc.hidden || (doc.hasFocus && !doc.hasFocus())) { /* nobody is watching: tell them now, and skip the animation */
            notifyReady();
            if (doc.hidden && SH) { AGENTS.forEach(function (a) { if (SH.st[a.id] !== "done") setAg(a.id, "done"); }); SH.pinned = true; SH.pinnedAt = 0; step(); }
          }
          return;
        }
        if (quiet && !$("[data-ag-log]")) scan();
        quiet = false;
        target(j);
        timer = later(tick, 3000);
      });
    };
    cancel(timer); tick();
  }
  function show(tab) {
    if (!REPORT) return;
    stopScan();
    var P = REPORT.product || {};
    if (!REPORT.product.category) REPORT.product.category = catNow();
    if (!P.url) P.url = URL0;
    REPORT.header = REPORT.header || {};
    window.LTLedger.report(tab || "cro", QA, REPORT);
    try { if (JOB && !localStorage.getItem("lt_res:" + JOB)) { localStorage.setItem("lt_res:" + JOB, "1"); dl("speed_audit_result", { store: hostOf(P.url || URL0), audit_type: "cro_lite", cro_score: null, design_score: ((REPORT.pillars || {}).ui || {}).average, speed_score: ((REPORT.pillars || {}).speed || {}).score, page: "troocro_report" }); } } catch (e) { /* ignore */ }
    doc.title = readyTitle = (P.brand ? P.brand + ": " : "") + "page audit | TrooCRO Lite";
  }

  /* the report's unlock form: the server checks the job, logs the lead and sends the full report back with a key for this browser */
  window.LTLive = {
    job: function () { return JOB; },
    unlock: function (f) {
      if (!JOB) return Promise.resolve({ ok: false, reason: "That audit was not found. Run the page again." });
      var body = Object.assign({ job: JOB, run: RUN, answers: answers(), page_base: location.origin + location.pathname }, f);
      return post("unlock", body).then(function (j) {
        if (j && j.ok && j.report) {
          try { if (j.key) localStorage.setItem("lt_unlock:" + JOB, j.key); } catch (e) { /* private mode: unlocked for this visit only */ }
          REPORT = j.report;
          var P = REPORT.product = REPORT.product || {}; if (!P.category) P.category = catNow(); if (!P.url) P.url = URL0; REPORT.header = REPORT.header || {};
        }
        return j;
      });
    }
  };
  /* ledger.js calls these from the report */
  window.LTQuestions = {
    edit: function (i) { mode = "edit"; startQuestions(i); },
    restart: function () { stopScan(); history.replaceState(null, "", location.pathname); doc.title = "Free product page audit | TrooCRO"; main.innerHTML = START; doc.body.setAttribute("data-an-view", "start"); doc.body.removeAttribute("data-view"); bindStart(); window.scrollTo(0, 0); }
  };

  /* ---------------- events ---------------- */
  doc.addEventListener("click", function (e) {
    var t = e.target.closest("[data-v], [data-qz-ok], [data-qz-back], [data-qz-skip], [data-qz-start], [data-qz-find]");
    if (!t || doc.body.getAttribute("data-an-view") !== "questions") return;
    if (t.hasAttribute("data-v")) choose(t.getAttribute("data-v"));
    else if (t.hasAttribute("data-qz-ok")) next();
    else if (t.hasAttribute("data-qz-back")) prev();
    else if (t.hasAttribute("data-qz-skip")) { readComps(); finish(); }
    else if (t.hasAttribute("data-qz-start")) finish();
    else if (t.hasAttribute("data-qz-find")) findCompetitors(t);
  });
  doc.addEventListener("keydown", function (e) {
    if (doc.body.getAttribute("data-an-view") !== "questions" || e.metaKey || e.ctrlKey || e.altKey) return;
    var q = QS[qi], inInput = /INPUT|TEXTAREA/.test((e.target || {}).tagName || "");
    if (e.key === "Enter") { e.preventDefault(); if (q.type === "comp") finish(); else next(); return; }
    if (inInput || q.type === "comp") return;
    var k = e.key.toUpperCase().charCodeAt(0) - 65, b = $$(".qz-opt")[k];
    if (e.key.length === 1 && b) { e.preventDefault(); choose(b.getAttribute("data-v")); }
  });

  /* reopened link: ?a=<job> picks the audit up where it is */
  var a = /[?&]a=(lt-[a-f0-9]{32})/.exec(location.search);
  if (a) {
    JOB = a[1]; startP = Promise.resolve({ ok: true, job: JOB });
    var saved = store.get("job:" + JOB) || {};
    URL0 = saved.url || ""; if (saved.qa) QA = saved.qa; if (saved.det) DET = saved.det; RUN = saved.run || "";
    VIEWP = URL0 ? fetchView(URL0) : null;
    scan(); follow(true); autoNotify(false);
  } else {
    doc.body.setAttribute("data-an-view", "start"); bindStart();
    /* old links and ads: ?url=<page> starts the audit for that page straight away (troopod.io/troocro/analyze.html?url=... lands here) */
    var uq = null; try { uq = new URLSearchParams(location.search).get("url"); } catch (e) {}
    var u1 = uq && cleanUrl(uq);
    if (u1) { roots().forEach(function (r) { var i = r.querySelector("[data-lt-form] input"); if (i) i.value = u1.replace(/^https?:\/\//, ""); }); landingOn(false); begin(u1); }
  }
})();
