/* TrooCRO "Book a demo" popup (same as troopod.io/trooperformance), used on the landing page and the report page.
   Every Calendly link (or [data-book-demo]) opens this form instead of going straight to Calendly.
   Events: click -> dataLayer book_demo + Meta Contact. Valid submit -> sheet row (source "troocro",
   report_url "Book a demo popup"), dataLayer generate_lead (lead_source troocro_demo) + Meta Lead with the
   row's event_id, then Calendly opens in a new tab with name and email filled in.
   A visitor who already left their details (this form or the report unlock form) goes straight to Calendly. */
(function () {
  var win = window, doc = document;
  var CFG = win.TROOCRO_CONFIG || {};
  var CALENDLY = CFG.calendly || "https://calendly.com/nj-troopod/troopod-demo";
  var SHEET = CFG.sheetEndpoint || "https://script.google.com/macros/s/AKfycbzSSvLAyFEfWHhY8NtRJ10-mhLEaOudtEya1JlUjbMDHS_gZjsH-jvHxYmzO21kkP4k/exec";
  var PAGE = /analyze\.html/.test(location.pathname) ? "troocro_report" : "troocro_landing";
  var LEAD_KEY = "tp_lead_contact";

  function track(ev, data) { try { var o = { event: ev }; for (var k in data) o[k] = data[k]; (win.dataLayer = win.dataLayer || []).push(o); } catch (e) {} }
  function fb(name, data, id) { try { if (typeof win.fbq === "function") win.fbq("track", name, data || {}, id ? { eventID: id } : {}); } catch (e) {} }
  function ck(n) { var m = doc.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)")); return m ? decodeURIComponent(m[1]) : ""; }
  function metaIds() { var ok = typeof win.tpConsent === "function" ? win.tpConsent() : ck("troopod_cookie_consent") === "accepted"; return { meta_consent: ok, fbp: ok ? ck("_fbp") : "", fbc: ok ? ck("_fbc") : "" }; }
  function attribution() {
    var q = new URLSearchParams(location.search), out = {}, land = {};
    try { land = JSON.parse(sessionStorage.getItem("tp_attr") || "{}") || {}; } catch (e) {}
    ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid"].forEach(function (k) { out[k] = q.get(k) || land[k] || ""; });
    out.referrer = land.referrer || doc.referrer || ""; out.landing_url = land.landing_url || location.href;
    return out;
  }
  function knownLead() { try { var l = JSON.parse(localStorage.getItem(LEAD_KEY) || "null"); return l && l.email ? l : null; } catch (e) { return null; } }
  function calendlyUrl(lead) {
    if (!lead) return CALENDLY;
    return CALENDLY + (CALENDLY.indexOf("?") < 0 ? "?" : "&") + "name=" + encodeURIComponent(lead.name || "") + "&email=" + encodeURIComponent(lead.email || "");
  }
  function esc(s) { return String(s || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  // ---------- validation (same rules as the report's unlock form) ----------
  var FREE_MAIL = ["gmail.com","googlemail.com","yahoo.com","yahoo.co.in","yahoo.in","yahoo.co.uk","ymail.com","rocketmail.com","outlook.com","outlook.in","hotmail.com","hotmail.co.in","hotmail.co.uk","live.com","live.in","msn.com","icloud.com","me.com","mac.com","aol.com","rediffmail.com","rediff.com","proton.me","protonmail.com","pm.me","tutanota.com","tuta.io","zoho.com","zohomail.com","zohomail.in","yandex.com","yandex.ru","gmx.com","gmx.net","gmx.de","mail.com","email.com","inbox.com","hey.com","fastmail.com","hushmail.com","mail.ru","web.de","qq.com","163.com","126.com","sina.com","naver.com","duck.com","mailinator.com","guerrillamail.com","yopmail.com","tempmail.com","temp-mail.org","10minutemail.com","trashmail.com","getnada.com"];
  var TYPOS = { "gmial.com": 1, "gmai.com": 1, "gamil.com": 1 };
  function personalMail(v) { var d = String(v).toLowerCase().split("@")[1] || ""; return FREE_MAIL.some(function (x) { return d === x || d.slice(-(x.length + 1)) === "." + x; }); }
  var CCS = [["IN", "+91"], ["US", "+1"], ["CA", "+1"], ["UK", "+44"], ["AU", "+61"], ["AE", "+971"], ["Other", "other"]];
  var PH_LEN = { "+1": 10, "+44": 10, "+61": 9, "+971": 9, "+91": 10 };
  function defaultCC() { var tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {} return /Calcutta|Kolkata/.test(tz) ? "IN" : /^Europe\/London/.test(tz) ? "UK" : /^Australia\//.test(tz) ? "AU" : /Dubai/.test(tz) ? "AE" : /^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax)/.test(tz) ? "CA" : /^America\//.test(tz) ? "US" : "IN"; }
  function cleanSite(v) { v = String(v || "").trim().replace(/\s+/g, "").replace(/^https?:\/\//i, "").replace(/\/+$/, "").toLowerCase(); return /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/.test(v) ? v : ""; }
  function rules(form) {
    var el = function (n) { return form.querySelector('[name="' + n + '"]'); };
    var digits = function () { var cc = el("cc").value, d = el("phone").value.replace(/\D/g, ""); if (cc === "+1" && d.length === 11 && d[0] === "1") d = d.slice(1); if (cc !== "+1" && cc !== "other" && d[0] === "0") d = d.slice(1); return d; };
    return {
      digits: digits,
      name: function () { var v = el("name").value.trim(); if (!v) return "Add your name."; if (v.replace(/[^a-zÀ-ɏ]/gi, "").length < 2) return "Please enter your name."; if (/[0-9@#$%^&*()_+=<>{}\[\]\\/|~`!?;:]/.test(v)) return "Names only have letters."; return ""; },
      email: function () { var v = el("email").value.trim().toLowerCase(), d = v.split("@")[1] || ""; if (!v) return "Add your work email."; if (!/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(v) || /\.\.|^\.|\.@|@-/.test(v)) return "That email looks a bit off. Like jamie@yourbrand.com"; if (TYPOS[d] || personalMail(v)) return "Please use your work email, like you@yourbrand.com. Gmail, Yahoo, Outlook and other personal inboxes aren’t accepted."; return ""; },
      phone: function () { var cc = el("cc").value, raw = el("phone").value, d = digits(), L = PH_LEN[cc]; if (!raw.replace(/\D/g, "")) return "Add a number you can be reached on."; if (cc === "other") return /^\+?\d[\d\s().-]{6,18}$/.test(raw.trim()) ? "" : "Add your country code, like +49 30 1234567"; if (d.length !== L) return "That number should have " + L + " digits. This one has " + d.length + "."; if (/^(\d)\1+$/.test(d)) return "Please enter a real number."; return ""; },
      website: function () { var v = el("website").value.trim(); if (!v) return "Add your store website."; if (/@/.test(v)) return "That looks like an email. Add your store website, like yourbrand.com"; return cleanSite(v) ? "" : "That doesn’t look like a website. Like yourbrand.com"; },
      orders: function () { return el("orders").value ? "" : "Pick a range, a rough guess is fine."; }
    };
  }
  function check(form, r, n) {
    var msg = r[n](), box = form.querySelector('[data-e="' + n + '"]'), input = form.querySelector('[name="' + n + '"]');
    if (box) box.textContent = msg;
    if (input) input.setAttribute("aria-invalid", msg ? "true" : "false");
    var wrap = input && input.closest(".tpd-f"); if (wrap) wrap.classList.toggle("bad", !!msg);
    return !msg;
  }

  // ---------- markup + styles (match the report's "Unlock your full report" card) ----------
  var CSS = [
    ".tpd-back{position:fixed;inset:0;z-index:2147483000;background:rgba(6,6,10,.72);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:24px 16px;box-sizing:border-box;opacity:0;transition:opacity .2s}",
    ".tpd-back.on{opacity:1}.tpd-back[hidden]{display:none}",
    ".tpd{position:relative;margin:auto 0;width:min(520px,100%);box-sizing:border-box;border-radius:22px;border:1px solid rgba(166,142,250,.45);background:linear-gradient(180deg,rgba(36,27,69,.97),rgba(14,14,18,.98));box-shadow:0 40px 120px -40px rgba(139,107,247,.8),inset 0 1px 0 rgba(255,255,255,.08);padding:28px;display:flex;flex-direction:column;gap:14px;color:#F4F3F8;font-family:'DM Sans',Inter,system-ui,sans-serif;text-align:left;transform:translateY(8px);transition:transform .25s cubic-bezier(.16,1,.3,1)}",
    ".tpd-back.on .tpd{transform:none}",
    ".tpd *{box-sizing:border-box}",
    ".tpd-x{position:absolute;top:14px;right:14px;width:36px;height:36px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:transparent;color:#CFCCD9;display:flex;align-items:center;justify-content:center;cursor:pointer}",
    ".tpd-x:hover{background:rgba(255,255,255,.06);color:#fff}",
    ".tpd-icon{width:48px;height:48px;border-radius:14px;display:flex;align-items:center;justify-content:center;color:#CBBEFD;background:rgba(139,107,247,.18);border:1px solid rgba(166,142,250,.4)}",
    ".tpd h3{margin:0;font-size:clamp(22px,2.4vw,28px);font-weight:400;letter-spacing:-.02em;line-height:1.2;padding-right:36px}",
    ".tpd>p{margin:0;font-size:15px;line-height:1.55;color:#CFCCD9}",
    ".tpd-fields{display:grid;grid-template-columns:1fr;gap:14px}",
    ".tpd-f{display:flex;flex-direction:column;gap:6px;min-width:0}",
    ".tpd-f label{font-size:13.5px;color:#CFCCD9}.tpd-f small{color:#6F6C7C;font-size:12px}",
    ".tpd input,.tpd select{width:100%;height:46px;border-radius:11px;border:1px solid rgba(255,255,255,.14);background:rgba(10,10,12,.7);color:#F4F3F8;padding:0 13px;font-size:16px;font-family:inherit;outline:0;min-width:0;margin:0}",
    ".tpd select{padding-right:36px;-webkit-appearance:none;appearance:none;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23CFCCD9' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\");background-repeat:no-repeat;background-position:right 12px center}",
    ".tpd select option{background:#16141F;color:#F4F3F8}",
    ".tpd input::placeholder{color:#6F6C7C}",
    ".tpd input:focus,.tpd select:focus{border-color:#A68EFA;box-shadow:0 0 0 3px rgba(166,142,250,.25)}",
    ".tpd-phone{display:grid;grid-template-columns:116px minmax(0,1fr)}",
    ".tpd-phone select{border-radius:11px 0 0 11px;border-right:0}.tpd-phone input{border-radius:0 11px 11px 0}",
    ".tpd-e{font-size:12.5px;color:#FF9A8A}.tpd-e:empty{display:none}",
    ".tpd-f.bad input,.tpd-f.bad select{border-color:rgba(239,107,87,.65)}",
    ".tpd-hp{position:absolute!important;left:-9999px!important;width:1px!important;height:1px!important;opacity:0}",
    ".tpd-btn{width:100%;height:50px;border:0;border-radius:10px;background:#8B6BF7;color:#fff;font-size:16px;font-weight:500;font-family:inherit;display:inline-flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;text-decoration:none;box-shadow:0 8px 24px -10px rgba(139,107,247,.35),inset 0 1px 0 rgba(255,255,255,.18)}",
    ".tpd-btn:hover{background:#9A7DF9}.tpd-btn[disabled]{opacity:.7;cursor:default}",
    ".tpd-note{font-size:12.5px;color:#A09DAD;text-align:center}",
    ".tpd-form,.tpd-ok{display:flex;flex-direction:column;gap:14px}",
    ".tpd-ok[hidden],.tpd-form[hidden]{display:none}",
    "@media (max-width:640px){.tpd{padding:22px 18px}.tpd-phone{grid-template-columns:104px minmax(0,1fr)}}",
    "@media (prefers-reduced-motion:reduce){.tpd-back,.tpd{transition:none}}",
    "html.tpd-lock,html.tpd-lock body{overflow:hidden}"
  ].join("\n");
  var ARROW = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var back = null, lastFocus = null, lastCta = "";

  function build() {
    var st = doc.createElement("style"); st.textContent = CSS; doc.head.appendChild(st);
    back = doc.createElement("div");
    back.className = "tpd-back"; back.hidden = true;
    var cc = defaultCC();
    back.innerHTML =
      '<div class="tpd" role="dialog" aria-modal="true" aria-labelledby="tpdTitle">' +
      '<button type="button" class="tpd-x" data-tpd-close aria-label="Close"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>' +
      '<form class="tpd-form" novalidate>' +
      '<div class="tpd-icon" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg></div>' +
      '<h3 id="tpdTitle">Book your free demo</h3><p style="margin:0;font-size:15px;line-height:1.55;color:#CFCCD9">See what’s stopping shoppers from buying on your product pages, and how we fix it. Pick a time on the next step.</p>' +
      '<div class="tpd-fields">' +
      '<div class="tpd-f"><label for="tpdName">Your name</label><input id="tpdName" name="name" autocomplete="name" placeholder="Jamie Carter"><span class="tpd-e" data-e="name"></span></div>' +
      '<div class="tpd-f"><label for="tpdEmail">Work email</label><input id="tpdEmail" name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" placeholder="jamie@yourbrand.com"><span class="tpd-e" data-e="email"></span></div>' +
      '<div class="tpd-f"><label for="tpdPhone">Phone <small>(WhatsApp or text)</small></label><div class="tpd-phone"><select name="cc" aria-label="Country code">' +
      CCS.map(function (c) { return '<option value="' + c[1] + '"' + (c[0] === cc ? " selected" : "") + ">" + c[0] + (c[1] === "other" ? "" : " " + c[1]) + "</option>"; }).join("") +
      '</select><input id="tpdPhone" name="phone" type="tel" autocomplete="tel-national" inputmode="tel" placeholder="' + (cc === "IN" ? "98765 43210" : "(415) 555 0132") + '"></div><span class="tpd-e" data-e="phone"></span></div>' +
      '<div class="tpd-f"><label for="tpdSite">Store website</label><input id="tpdSite" name="website" autocapitalize="none" spellcheck="false" placeholder="yourbrand.com"><span class="tpd-e" data-e="website"></span></div>' +
      '<div class="tpd-f"><label for="tpdOrders">Monthly orders</label><select id="tpdOrders" name="orders"><option value="" selected disabled>Pick a range</option>' +
      ["Under 500", "500 to 2,000", "2,000 to 10,000", "10,000 to 25,000", "25,000 to 50,000", "50,000+"].map(function (o) { return "<option>" + o + "</option>"; }).join("") + '</select><span class="tpd-e" data-e="orders"></span></div>' +
      '<div class="tpd-f"><label for="tpdHeard">How did you find TrooCRO?</label><select id="tpdHeard" name="heard_from"><option value="" selected>Pick one</option>' +
      ["Instagram", "Facebook", "LinkedIn", "Google", "Other"].map(function (o) { return "<option>" + o + "</option>"; }).join("") + '</select></div>' +
      '<input type="text" name="company_site" tabindex="-1" autocomplete="off" aria-hidden="true" class="tpd-hp">' +
      '</div><button class="tpd-btn" type="submit">Book my demo ' + ARROW + '</button>' +
      '<span class="tpd-note">Free call. Work email only. No spam, ever.</span></form>' +
      '<div class="tpd-ok" hidden><div class="tpd-icon" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div>' +
      '<h3 tabindex="-1">Thanks, you’re in.</h3><p style="margin:0;font-size:15px;line-height:1.55;color:#CFCCD9">We’ve got your details. Pick a time that suits you and we’ll walk you through your store.</p>' +
      '<a class="tpd-btn" data-tpd-cal href="' + esc(CALENDLY) + '" target="_blank" rel="noopener">Pick a time ' + ARROW + '</a></div>' +
      "</div>";
    doc.body.appendChild(back);
    var form = back.querySelector("form");
    back.addEventListener("click", function (e) { if (e.target === back || (e.target.closest && e.target.closest("[data-tpd-close]"))) close(); });
    doc.addEventListener("keydown", function (e) {
      if (!back || back.hidden) return;
      if (e.key === "Escape") close();
      if (e.key === "Tab") { // keep focus inside the dialog
        var f = [].slice.call(back.querySelectorAll("button, a[href], input:not(.tpd-hp), select")).filter(function (x) { return x.getClientRects().length; });
        if (!f.length) return;
        if (e.shiftKey && doc.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && doc.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    form.addEventListener("focusout", function (e) { var r = rules(form); if (e.target.name && r[e.target.name] && e.target.value) check(form, r, e.target.name); });
    form.addEventListener("input", function (e) { if (e.target.closest(".tpd-f.bad")) { var r = rules(form); if (r[e.target.name]) check(form, r, e.target.name); } });
    form.addEventListener("change", function (e) {
      if (e.target.name === "cc") { var v = e.target.value; form.querySelector('[name="phone"]').placeholder = v === "other" ? "+49 30 1234567" : v === "+44" ? "7700 900123" : v === "+61" ? "412 345 678" : v === "+971" ? "50 123 4567" : v === "+91" ? "98765 43210" : "(415) 555 0132"; }
      if (e.target.name === "orders") check(form, rules(form), "orders");
    });
    form.addEventListener("submit", function (e) { e.preventDefault(); e.stopPropagation(); submit(form); }, true);
  }

  function open(cta) {
    if (!back) build();
    lastFocus = doc.activeElement; lastCta = cta;
    var form = back.querySelector("form"), ok = back.querySelector(".tpd-ok");
    form.hidden = false; ok.hidden = true;
    var site = form.querySelector('[name="website"]');
    if (!site.value) { var u = new URLSearchParams(location.search).get("url"); if (u) site.value = cleanSite(u); }
    back.hidden = false; doc.documentElement.classList.add("tpd-lock");
    requestAnimationFrame(function () { back.classList.add("on"); });
    setTimeout(function () { var n = form.querySelector('[name="name"]'); if (n) n.focus({ preventScroll: true }); }, 60);
  }
  function close() {
    if (!back) return;
    back.classList.remove("on"); doc.documentElement.classList.remove("tpd-lock");
    setTimeout(function () { back.hidden = true; }, 200);
    if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
  }

  function submit(form) {
    var r = rules(form), g = function (n) { return (form.querySelector('[name="' + n + '"]') || {}).value || ""; };
    var bad = ["name", "email", "phone", "website", "orders"].filter(function (n) { return !check(form, r, n); });
    if (bad.length) { var f = form.querySelector('[name="' + bad[0] + '"]'); if (f) f.focus(); return; }
    var cc = g("cc"), ccLabel = form.querySelector('[name="cc"]').selectedOptions[0].textContent.slice(0, 2);
    var phone = cc === "other" ? g("phone").trim().replace(/[^\d+]/g, "").replace(/^(?!\+)/, "+") : cc + r.digits();
    var lead = { name: g("name").trim(), email: g("email").trim().toLowerCase() };
    var cal = calendlyUrl(lead);
    // Open Calendly now, while this is still the visitor's click (pop-up blockers allow it), then save the lead.
    if (!g("company_site")) { try { win.open(cal, "_blank", "noopener"); } catch (e) {} }
    var okBox = back.querySelector(".tpd-ok");
    okBox.querySelector("[data-tpd-cal]").href = cal;
    form.hidden = true; okBox.hidden = false;
    var h = okBox.querySelector("h3"); if (h) h.focus({ preventScroll: true });
    if (g("company_site")) return; // bots fill the hidden field: thank them, save nothing
    var leadId = "tpd-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
    var at = attribution();
    var row = Object.assign({
      source: "troocro", name: lead.name, email: lead.email, phone: phone,
      country_code: cc === "other" ? "" : cc + (cc === "+1" ? " " + ccLabel : ""),
      website: cleanSite(g("website")), orders: g("orders"), heard_from: g("heard_from"), competitors: "",
      speed_score: null, search_score: null, ai_score: null, report_url: "Book a demo popup",
      page: location.href.split("#")[0], submitted_at: new Date().toISOString(), event_id: leadId, user_agent: navigator.userAgent,
      "for": "Book a demo", lead_type: "book_demo", cta: lastCta
    }, at, metaIds());
    try { fetch(SHEET, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(row), keepalive: true }).catch(function () {}); } catch (e) {}
    track("generate_lead", { lead_source: "troocro_demo", cta: lastCta, page: PAGE }); // GTM -> GA4 generate_lead + Reddit Lead
    fb("Lead", { content_name: "TrooCRO demo" }, leadId);
    // backup copy in the TrooCRO lead table (Supabase), so a lead is never lost if the sheet script fails
    try { if (CFG.api) fetch(CFG.api.replace(/\/+$/, "") + "/lead", { method: "POST", headers: { "content-type": "application/json" }, keepalive: true, body: JSON.stringify({ source: "contact", name: lead.name, email: lead.email, website: row.website, interests: ["Book a demo"], message: JSON.stringify({ phone: phone, orders: row.orders, heard_from: row.heard_from, cta: lastCta, page: row.page, event_id: leadId }) }) }).catch(function () {}); } catch (e) {}
    try { localStorage.setItem(LEAD_KEY, JSON.stringify(lead)); } catch (e) {}
  }

  // ---------- every "Book a demo" ----------
  function ctaName(a) {
    if (a.closest(".tsh-mobile")) return "nav_mobile";
    if (a.closest("header, nav, #nav")) return "nav";
    if (a.getAttribute("data-cta")) return a.getAttribute("data-cta");
    if (a.closest("[data-unlock]")) return "fix_plan";
    if (a.closest(".wb, .rp")) return "report";
    if (a.closest(".hero")) return "hero";
    if (a.closest("footer")) return "footer";
    return a.getAttribute("data-cta") || "page";
  }
  doc.addEventListener("click", function (e) {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href*="calendly.com"], a[href$="contact.html"], a[href*="contact.html?"], [data-book-demo]');
    if (!a || (back && back.contains(a))) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var cta = ctaName(a);
    track("book_demo", { cta: cta, page: PAGE });
    fb("Contact", { content_name: "Book a demo", content_category: cta });
    var mob = doc.getElementById("tshMobile"), burger = doc.querySelector(".tsh-burger");
    if (mob && !mob.hidden && burger) { mob.hidden = true; burger.setAttribute("aria-expanded", "false"); }
    var known = knownLead();
    if (known) { win.open(calendlyUrl(known), "_blank", "noopener"); return; }
    open(cta);
  }, true);

  // Shared with the report's unlock form (analyzer.js): same validation, attribution and Meta ids, so both forms behave alike.
  win.tpLeadKit = { rules: rules, check: check, CCS: CCS, defaultCC: defaultCC, cleanSite: cleanSite, attribution: attribution, metaIds: metaIds, fb: fb, SHEET: SHEET,
    remember: function (name, email) { try { if (email) localStorage.setItem(LEAD_KEY, JSON.stringify({ name: name || "", email: email })); } catch (e) {} } };
  // Let the report's unlock form mark the visitor as known (audit.js calls this after a lead).
  win.tpRememberLead = function (name, email) { try { if (email) localStorage.setItem(LEAD_KEY, JSON.stringify({ name: name || "", email: email })); } catch (e) {} };
})();
