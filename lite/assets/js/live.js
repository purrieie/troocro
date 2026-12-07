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
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem("lt:" + k) || "null"); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem("lt:" + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  var money = function (n) {
    if (n == null || !isFinite(n)) return "–";
    var a = Math.abs(n);
    if (a >= 1e7) return "₹" + (Math.round(n / 1e5) / 100).toFixed(2).replace(/\.?0+$/, "") + " crore";
    if (a >= 1e5) return "₹" + (Math.round(n / 1e3) / 100).toFixed(2).replace(/\.?0+$/, "") + " lakh";
    return "₹" + Math.round(n).toLocaleString("en-IN");
  };

  /* ---------------- state ---------------- */
  var URL0 = "", PEEK = null, JOB = null, REPORT = null, startP = null;
  var CATS = ["Beauty & Personal Care", "Fashion & Apparel", "Jewellery & Accessories", "Health & Wellness", "Food & Beverages", "Home & Living", "Electronics & Gadgets", "Baby & Kids", "Pet Care", "Sports & Fitness", "Games & Toys"];
  var bandOf = function (p) { return !p ? null : p < 500 ? "< ₹500" : p < 2000 ? "₹500–₹2,000" : p < 5000 ? "₹2,000–₹5,000" : "₹5,000+"; };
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
  var answers = function () { return { category: catNow(), revenue: QA.revenue || "", visitors: "", aovBand: cur(Q("aovBand")) || "" }; };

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
          if (err) err.hidden = true;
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
      if (err && err.hasAttribute("data-lt-err")) { err.textContent = reason; err.hidden = false; }
      var inp = f && f.querySelector("input"); if (inp && URL0) inp.value = URL0.replace(/^https?:\/\//, "");
    });
  }
  function begin(url) {
    URL0 = url; PEEK = null; JOB = null; REPORT = null; startP = null; DET = {}; personas = []; personasFor = "";
    QA = { buyers: [], competitors: ["", ""] }; mode = "new";
    startQuestions(0);
    post("peek", { url: url }).then(function (p) {
      if (URL0 !== url) return;
      if (!p.ok) { PEEK = { failed: true, reason: p.reason }; paintLive(); return; }
      PEEK = p; if (p.url) URL0 = p.url;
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
    startP = post("start", body).then(function (j) {
      if (!j.ok) { startP = null; return j; }
      JOB = j.job; store.set("job:" + JOB, { url: URL0, qa: QA, det: DET });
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
    QA[q.id] = v; renderQ(qi);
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
  function findCompetitors(btn) {
    readComps();
    var note = $("[data-qz-findnote]"); btn.disabled = true; note.textContent = "Looking for the stores your shoppers compare you with…";
    var pr = (PEEK && PEEK.product) || {};
    post("competitors", { url: URL0, title: pr.title || "", brand: pr.brand || "", category: catNow() }).then(function (j) {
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
    readComps();
    if (JOB) store.set("job:" + JOB, { url: URL0, qa: QA, det: DET });
    if (mode === "edit" && JOB) return follow(true);
    startAudit().then(function (j) { if (j && j.ok === false) return failed(j.reason || "Could not start the audit."); follow(); });
    scan();
  }
  /* ---------------- the scan screen: TrooCRO agents at work (the v3 analyzer's screen) ----------------
     Only the overall steps show, never the checks, counts or engine data. The server's progress sets where each agent
     may get to; the screen moves them on one at a time, so a fast (cached) audit still reads as work being done. */
  var AGENTS = [
    { id: "reader", name: "Reader", role: "Opens and maps your page", c: "#CBBEFD", run: "Opening your page like a shopper on a phone", done: "Opened your page on a phone" },
    { id: "speed", name: "Speed", role: "Times your page on a phone", c: "#E5A93D", run: "Timing how fast it loads on a phone", done: "Checked for speed" },
    { id: "barrier", name: "Barriers", role: "Tags what stops buyers", c: "#EF6B57", run: "Reading reviews and what buyers worry about", done: "Checked for buyer barriers" },
    { id: "conv", name: "Conversion", role: "Runs the conversion checks", c: "#8B6BF7", run: "Checking the page for your category", done: "Checked the page for your category" },
    { id: "plan", name: "Planner", role: "Ranks what to fix first", c: "#F4F3F8", run: "Ranking fixes and marking them on your screens", done: "Ranked your fixes and marked them on your screens" }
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
      '<div class="ag-view"><div class="ag-page is-pdp" data-lt-page>' + pagePic(pr.title, pr.price, host, pr.image) + '</div><div class="ag-sweep on" data-ag-sweep aria-hidden="true"></div>' +
      '<div class="ag-fx" data-ag-fx aria-hidden="true">' + AGENTS.map(function (a) { return '<div class="ag-cur" data-cur="' + a.id + '" style="--c:' + a.c + '"><svg viewBox="0 0 16 16" width="16" height="16"><path d="M2 1.5 14 7.2 8.6 8.6 6.6 14Z" fill="var(--c)" stroke="#0A0A0C" stroke-width="1.2" stroke-linejoin="round"/></svg><span>' + esc(a.name) + "</span></div>"; }).join("") + "</div>" +
      '<div class="ag-done" data-s-done hidden><div><span class="an-label">Your report is ready</span><p class="ag-done-v">Opening your report…</p></div></div></div></div>' +
      '<div class="ag-nowcheck" data-ag-nowcheck hidden><div><span>Now checking</span><b data-ag-nc-t></b></div><em data-ag-nc-a></em></div></div>' +
      '<div class="ag-right"><div class="ag-top"><div><span class="eyebrow">TrooCRO agents at work</span><h2 class="h2" id="an-scan-title"><span data-s-verb>Reading</span> <b>' + esc(host) + '</b></h2></div>' +
      '<div class="ag-top-r"><span class="ag-pill an-tag live" data-s-status>Scanning</span><span class="ag-pill" data-s-time>0:00</span><span class="ag-pill" data-s-pct>0% done</span></div></div>' +
      '<div class="ag-prog" role="progressbar" aria-label="Scan progress" aria-valuemin="0" aria-valuemax="100" data-s-barwrap><i data-s-bar></i></div>' +
      '<section class="ag-team an-spot" aria-label="Your agents"><div class="ag-team-h"><b>Your agents</b><span class="an-label" data-ag-active>Starting</span></div><div class="ag-roster">' +
      AGENTS.map(function (a) { return '<div class="ag-a" data-ag="' + a.id + '" style="--c:' + a.c + '" title="' + esc(a.role) + '"><div class="ag-a-t"><span class="ag-av"><b>' + esc(a.name.charAt(0)) + '</b><i></i></span><b class="ag-nm">' + esc(a.name) + '</b></div><span class="ag-st">Queued</span><i class="ag-pb"><em data-ag-pb></em></i><div class="ag-a-s" data-ag-s>' + esc(a.role) + "</div></div>"; }).join("") +
      '</div><div class="ag-nowrow" data-ag-now aria-live="polite" hidden></div></section><div class="ag-log an-spot"><div class="ag-log-h"><b>Progress</b></div><ol data-ag-log aria-live="polite"></ol></div>' +
      '<p class="an-note lt-scan-note">This takes about 3 minutes. You can close this tab and open this link again later; the audit keeps running.</p></div></div></div></section>';
    doc.body.setAttribute("data-an-view", "scan"); doc.body.removeAttribute("data-view"); window.scrollTo(0, 0);
    t0 = Date.now();
    SH = { st: {}, at: {}, lastDone: 0, target: { reader: "run", speed: "run" }, done: false, page: null };
    clearInterval(tickT);
    tickT = setInterval(function () { var e = $("[data-s-time]"); if (!e) return clearInterval(tickT); e.textContent = fmt((Date.now() - t0) / 1000) + " elapsed"; }, 500);
    logLine(AGI.reader, "Started reading your page", "", true);
    clearInterval(showT); showT = setInterval(step, 500);
    clearInterval(curT); curT = setInterval(moveCursors, 1800);
    step();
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
      var next = AGENTS.filter(function (a) { return S[a.id] === "run" && T[a.id] === "done" && now - SH.at[a.id] >= MIN_RUN; })[0];
      if (next) { setAg(next.id, "done"); SH.lastDone = now; }
    }
    if (SH.done && AGENTS.every(function (a) { return S[a.id] === "done"; }) && !SH.finished) {
      SH.finished = true; clearInterval(curT);
      var s = $("[data-s-status]"); if (s) { s.textContent = "Done"; s.classList.remove("live"); }
      var sw = $("[data-ag-sweep]"); if (sw) sw.classList.remove("on");
      var nc = $("[data-ag-nowcheck]"); if (nc) nc.hidden = true;
      var d = $("[data-s-done]"); if (d) d.hidden = false;
      setTimeout(function () { if (REPORT && $("[data-s-done]")) show("cro"); }, 1600);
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
    if (st === "done") {
      var sub = "";
      if (id === "reader" && SH.page && SH.page.browser) sub = "Every collapsed section opened" + (SH.page.postcode ? ", delivery checked for " + SH.page.postcode : "");
      if (id === "conv") a = { id: a.id, name: a.name, c: a.c, done: "Checked the page for " + catNow() };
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
    moveCursors();
  }
  /* the working agents' cursors move over the parts of the page they are looking at */
  var SPOTS = { reader: ["nav", "title", "img", "content", "footer"], speed: ["img", "nav", "content"], barrier: ["reviews", "trust", "details", "content"], conv: ["price", "cta", "title", "trust", "details"], plan: ["cta", "price", "title", "reviews"] };
  function moveCursors() {
    var view = $(".ag-view"); if (!view || !SH) return;
    var vr = view.getBoundingClientRect();
    AGENTS.forEach(function (a) {
      var cur = $('[data-cur="' + a.id + '"]'); if (!cur || SH.st[a.id] !== "run") return;
      var list = SPOTS[a.id], el = $('[data-lt-page] [data-r="' + list[Math.floor(Math.random() * list.length)] + '"]'); if (!el) return;
      var r = el.getBoundingClientRect();
      var x = r.left - vr.left + r.width * (0.2 + Math.random() * 0.6), y = r.top - vr.top + r.height * (0.2 + Math.random() * 0.6);
      cur.style.transform = "translate(" + Math.round(Math.max(4, Math.min(vr.width - 60, x))) + "px," + Math.round(Math.max(4, Math.min(vr.height - 30, y))) + "px)";
    });
  }
  function logLine(a, text, extra, info) {
    var list = $("[data-ag-log]"); if (!list) return;
    var prev = $(".ag-l.now", list); if (prev) prev.classList.remove("now");
    var li = doc.createElement("li"); li.className = "ag-l act" + (info ? "" : " now"); li.style.setProperty("--c", a.c);
    li.innerHTML = '<span class="tm">' + fmt((Date.now() - t0) / 1000) + '</span><span class="bd">' + (info ? "Info" : "Done") + '</span><span class="tx"><b>' + esc(text) + "</b>" + (extra ? "<em>" + esc(extra) + "</em>" : "") + '</span><span class="who">' + esc(a.name) + "</span>";
    list.insertBefore(li, list.firstChild);
  }
  function stopScan() { clearTimeout(timer); clearInterval(tickT); clearInterval(showT); clearInterval(curT); }
  function failed(reason) {
    stopScan(); history.replaceState(null, "", location.pathname);
    main.innerHTML = START; doc.body.setAttribute("data-an-view", "start"); doc.body.removeAttribute("data-view"); bindStart();
    landingError(reason);
  }
  function follow(quiet) {
    if (!quiet && !$("[data-ag-log]")) scan();
    var misses = 0;
    var tick = function () {
      if (!JOB) return (timer = setTimeout(tick, 1500));
      post("job", { job: JOB, answers: answers() }).then(function (j) {
        if (!j.ok) {
          if (j.missing || ++misses > 5) return failed(j.reason || "That audit was not found. Run the page again.");
          return (timer = setTimeout(tick, 5000));
        }
        misses = 0;
        if (j.step === "failed") return failed(j.reason || "The audit could not finish. Please try again.");
        if (j.step === "done" && j.report) {
          REPORT = j.report;
          if (quiet || !$("[data-ag-log]")) { stopScan(); return show("cro"); } /* a reopened link or new numbers: straight to the report */
          return target(j); /* the scan screen plays out its last steps, then opens the report */
        }
        if (quiet && !$("[data-ag-log]")) scan();
        quiet = false;
        target(j);
        timer = setTimeout(tick, 3000);
      });
    };
    clearTimeout(timer); tick();
  }
  function show(tab) {
    if (!REPORT) return;
    stopScan();
    var P = REPORT.product || {};
    if (!REPORT.product.category) REPORT.product.category = catNow();
    if (!P.url) P.url = URL0;
    REPORT.header = REPORT.header || {};
    window.LTLedger.report(tab || "cro", QA, REPORT);
    doc.title = (P.brand ? P.brand + ": " : "") + "page audit | TrooCRO Lite";
  }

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
    URL0 = saved.url || ""; if (saved.qa) QA = saved.qa; if (saved.det) DET = saved.det;
    scan(); follow(true);
  } else { doc.body.setAttribute("data-an-view", "start"); bindStart(); }
})();
