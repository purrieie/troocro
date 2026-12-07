/* TrooCRO Lite: start an audit, follow it, show the trimmed report the server sends.
   This file holds no engine logic. The server decides what a report contains; this only draws it. */
(function () {
  "use strict";
  var API = "https://mrfixorpmhrnkxhqzesn.supabase.co/functions/v1/troocro-lite";
  var DEMO = "https://calendly.com/nj-troopod/troopod-demo";
  var doc = document;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var panels = { start: $('[data-panel="start"]'), scan: $('[data-panel="scan"]'), report: $('[data-panel="report"]') };
  var show = function (name) { Object.keys(panels).forEach(function (k) { if (panels[k]) panels[k].hidden = k !== name; }); window.scrollTo({ top: 0, behavior: "smooth" }); };
  var err = $("[data-lt-err]");
  var setErr = function (m) { if (err) { err.textContent = m || ""; err.hidden = !m; } };

  function post(path, body) {
    return fetch(API + "/" + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return { ok: false, reason: "Something went wrong. Please try again." }; }); })
      .catch(function () { return { ok: false, reason: "Could not reach TrooCRO. Check your connection and try again." }; });
  }
  function cleanUrl(v) {
    v = String(v || "").trim();
    if (!v) return null;
    if (!/^https?:\/\//i.test(v)) v = "https://" + v;
    try { var u = new URL(v); return /\./.test(u.hostname) ? u.href : null; } catch (e) { return null; }
  }

  /* ---------- start ---------- */
  var form = $("[data-lt-form]");
  if (form) form.addEventListener("submit", function (e) {
    e.preventDefault();
    var url = cleanUrl($("input", form).value);
    if (!url) return setErr("Paste the full link of one product page.");
    setErr("");
    var btn = $("button", form); btn.disabled = true;
    post("start", { url: url }).then(function (j) {
      btn.disabled = false;
      if (!j.ok) return setErr(j.reason || "Could not start the audit.");
      history.replaceState(null, "", "?a=" + encodeURIComponent(j.job));
      follow(j.job, url);
    });
  });

  /* ---------- follow ---------- */
  var STEPS = ["Opening your page like a shopper on a phone", "Reading every section and the reviews", "Checking it against the questions buyers ask", "Ranking what to fix first"];
  var timer = null, started = 0;
  function paintScan(stage, age) {
    var list = $("[data-lt-steps]");
    if (list) list.innerHTML = STEPS.map(function (s, i) { return '<li class="' + (i < stage ? "done" : i === stage ? "on" : "") + '"><i></i>' + esc(s) + "</li>"; }).join("");
    var t = $("[data-lt-time]"); if (t) t.textContent = age ? Math.floor(age / 60) + ":" + String(age % 60).padStart(2, "0") : "0:00";
  }
  function follow(job, url) {
    show("scan");
    var u = $("[data-lt-url]"); if (u) u.textContent = url ? url.replace(/^https?:\/\/(www\.)?/, "") : "";
    started = Date.now(); paintScan(0, 0);
    var misses = 0;
    var tick = function () {
      post("job", { job: job }).then(function (j) {
        if (!j.ok) {
          if (j.missing || ++misses > 4) { show("start"); return setErr(j.reason || "That audit was not found. Run the page again."); }
          return (timer = setTimeout(tick, 5000));
        }
        misses = 0;
        if (j.step === "failed") { show("start"); history.replaceState(null, "", location.pathname); return setErr(j.reason || "The audit could not finish. Try again."); }
        if (j.step === "done" && j.report) return render(j.report);
        var p = j.progress || {}, stage = !p.read ? (j.age_s > 20 ? 1 : 0) : p.of && p.done >= p.of ? 3 : 2;
        paintScan(stage, j.age_s || Math.round((Date.now() - started) / 1000));
        timer = setTimeout(tick, 4000);
      });
    };
    clearTimeout(timer); tick();
  }

  /* ---------- report ---------- */
  var money = function (p, cur) { if (p == null) return ""; try { return new Intl.NumberFormat(cur === "INR" ? "en-IN" : "en", { style: "currency", currency: cur || "INR", maximumFractionDigits: 0 }).format(p); } catch (e) { return String(p); } };
  var LOCK = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 1 1 6 0v3H9Z"/></svg>';
  function fixCard(f, i) {
    var lift = f.lift ? '<div class="lt-lift"><b>+' + esc(f.lift.pct) + '<small>%</small></b><span>' + esc(f.lift.metric || "conversion") + ", estimated</span></div>" : "";
    var tags = (f.from_reviews ? '<span class="lt-tag">From reviews</span>' : "") + (f.checked ? '<span class="lt-tag ok">Double-checked</span>' : "");
    return '<article class="lt-fix"><span class="lt-num">0' + (i + 1) + '</span><div class="lt-fm">' +
      '<div class="lt-fh"><h3>' + esc(f.title) + "</h3>" + lift + "</div>" + (tags ? '<div class="lt-tags">' + tags + "</div>" : "") +
      '<div class="lt-pair">' + (f.now ? '<div class="lt-pan bad"><span>On the page now</span><p>' + esc(f.now) + "</p></div>" : "") +
      (f.change ? '<div class="lt-pan ok"><span>What to do</span><p>' + esc(f.change) + "</p></div>" : "") + "</div>" +
      (f.why ? '<div class="lt-why"><span>' + (f.asked ? "Shopper asks" : "Why it matters") + "</span><p>" + (f.asked ? "“" + esc(f.why) + "”" : esc(f.why)) + "</p></div>" : "") +
      "</div></article>";
  }
  function lockedCard(i) {
    // placeholder only: the server sends no content for locked fixes
    return '<article class="lt-fix lt-locked" aria-label="Locked fix"><span class="lt-num">0' + (i + 1) + '</span><div class="lt-fm">' +
      '<div class="lt-skel w60"></div><div class="lt-pair"><div class="lt-pan"><div class="lt-skel"></div><div class="lt-skel w80"></div></div><div class="lt-pan"><div class="lt-skel"></div><div class="lt-skel w70"></div></div></div>' +
      '</div><span class="lt-lockico">' + LOCK + "</span></article>";
  }
  function render(r) {
    clearTimeout(timer);
    var out = $("[data-lt-report]"), p = r.product || {}, F = r.fixes || { open: [], locked: 0 };
    var head = '<div class="lt-prod">' + (p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy">' : "") +
      '<div><span class="eyebrow">Page audit</span><h1>' + esc(p.title || "Your product page") + "</h1><p>" + esc([p.brand, money(p.price, p.currency)].filter(Boolean).join("  ·  ")) +
      (p.url ? '  ·  <a href="' + esc(p.url) + '" target="_blank" rel="noopener nofollow">View page</a>' : "") + "</p></div></div>";
    var total = (F.open || []).length + (F.locked || 0);
    var fixes = '<section class="lt-sec"><div class="lt-sh"><h2>Fix first</h2><span>' + total + " fixes ranked by impact</span></div>" +
      ((F.open || []).length ? F.open.map(fixCard).join("") : '<p class="lt-dim">No change was confirmed on this page.</p>');
    if (F.locked) {
      var locked = ""; for (var k = 0; k < F.locked; k++) locked += lockedCard((F.open || []).length + k);
      fixes += '<div class="lt-gate">' + locked + '<div class="lt-gate-cta"><b>' + F.locked + " more fixes for this page</b><p>Unlock the full list with a TrooCRO specialist. We walk you through each fix and what it is worth.</p>" +
        '<a class="btn btn-primary" href="' + DEMO + '" target="_blank" rel="noopener">Book a demo to unlock</a></div></div>';
    }
    fixes += "</section>";
    var Q = r.questions || [];
    var qs = Q.length ? '<section class="lt-sec"><div class="lt-sh"><h2>Questions your page leaves open</h2><span>What a buyer still wonders after reading it</span></div><ul class="lt-qs">' +
      Q.map(function (q) { return '<li><span class="lt-dot ' + (q.status === "partial" ? "mid" : "bad") + '"></span><p>' + esc(q.question) + '</p><em>' + (q.status === "partial" ? "Partly answered" : "Not answered") + "</em></li>"; }).join("") + "</ul></section>" : "";
    var R = r.reviews || {}, A = R.asks || [];
    var rv = A.length ? '<section class="lt-sec"><div class="lt-sh"><h2>Reviewers ask</h2><span>' + (R.read ? "From " + R.read + " reviews of this product" : "From this product's reviews") + '</span></div><ul class="lt-qs">' +
      A.map(function (a) { return '<li><span class="lt-dot rv"></span><p>“' + esc(a.ask) + '”</p><em>' + (a.mentions ? a.mentions + (a.mentions === 1 ? " mention" : " mentions") : "") + "</em></li>"; }).join("") + "</ul></section>" : "";
    var cta = '<section class="lt-cta"><h2>Want these fixed on your store?</h2><p>TrooCRO builds the fixes, tests them and reports what they made you.</p><div class="btn-row"><a class="btn btn-primary" href="' + DEMO + '" target="_blank" rel="noopener">Book a demo</a><button class="btn btn-ghost" type="button" data-lt-again>Audit another page</button></div></section>';
    out.innerHTML = head + fixes + qs + rv + cta;
    show("report");
  }

  doc.addEventListener("click", function (e) {
    if (e.target.closest("[data-lt-again]")) { history.replaceState(null, "", location.pathname); show("start"); var i = $("input", form); if (i) { i.value = ""; i.focus(); } }
  });

  if (window.LT_MOCK) return render(window.LT_MOCK);
  var q = new URLSearchParams(location.search).get("a");
  if (q && /^lt-[a-f0-9]{32}$/.test(q)) follow(q, "");
})();
