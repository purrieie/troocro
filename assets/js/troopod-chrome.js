/* troopod.io header + footer behaviour on the TrooCRO pages (mirrors troopod.io Header.tsx / Footer.tsx, same as /trooperformance). */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function toggle(btn, panel, open) {
    open = open === undefined ? btn.getAttribute("aria-expanded") !== "true" : open;
    btn.setAttribute("aria-expanded", String(open)); panel.hidden = !open;
  }
  var dd = document.querySelector(".tsh-dd-btn"), menu = $("tshMenu");
  if (dd && menu) {
    dd.addEventListener("click", function () { toggle(dd, menu); });
    document.addEventListener("mousedown", function (e) { if (!dd.parentNode.contains(e.target)) toggle(dd, menu, false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") toggle(dd, menu, false); });
  }
  var burger = document.querySelector(".tsh-burger"), mob = $("tshMobile");
  if (burger && mob) burger.addEventListener("click", function () { toggle(burger, mob); });
  var msol = document.querySelector(".tsh-msol"), msub = $("tshMsub");
  if (msol && msub) msol.addEventListener("click", function () { toggle(msol, msub); });

  // Book a Demo clicks open the popup (assets/js/demo-popup.js); the lead event fires only when its form is sent.

  // Sticky "Check" box: shown once the hero's URL box has scrolled up under the header. It sends the page to the analyzer.
  var sticky = document.querySelector(".tsh-hdr .tp-sticky"), hero = document.querySelector("[data-url-form]"), stuckNow = null, ticking = false;
  function checkSticky() {
    ticking = false;
    if (!sticky) return;
    var stuck = !!hero && hero.getBoundingClientRect().bottom <= 64;
    if (stuck === stuckNow) return;
    stuckNow = stuck;
    sticky.classList.toggle("on", stuck);
    sticky.setAttribute("aria-hidden", stuck ? "false" : "true");
    var f = sticky.querySelectorAll("input, button");
    for (var i = 0; i < f.length; i++) f[i].setAttribute("tabindex", stuck ? "0" : "-1");
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(checkSticky); } }
  if (sticky) {
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    checkSticky();
    sticky.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = (sticky.querySelector("input").value || "").trim();
      if (!v) { sticky.querySelector("input").focus(); return; }
      location.href = "analyze.html?url=" + encodeURIComponent(v);
    });
  }
  // the hero box and the sticky box share what's typed
  if (hero && sticky) {
    var hi = hero.querySelector("input"), si = sticky.querySelector("input");
    if (hi && si) { hi.addEventListener("input", function () { si.value = hi.value; }); si.addEventListener("input", function () { hi.value = si.value; }); }
  }

  // Footer: newsletter (same endpoint and payload as troopod.io) and year.
  var y = $("tsfYear"); if (y) y.textContent = String(new Date().getFullYear());
  var nf = $("tsfNews"), msg = $("tsfMsg");
  if (nf) nf.addEventListener("submit", function (e) {
    e.preventDefault(); e.stopPropagation();
    var input = $("tsfEmail"), btn = nf.querySelector("button");
    if (!input.value || !input.checkValidity()) { input.focus(); msg.hidden = false; msg.className = "tsf-msg err"; msg.textContent = "Enter a valid email address."; return; }
    btn.disabled = true; msg.hidden = true;
    fetch("https://functions.troopod.io/MjM=", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ formType: "form2", email: input.value, dateTimeIST: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) }) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); input.value = ""; msg.className = "tsf-msg ok"; msg.textContent = "Subscribed successfully!"; })
      .catch(function () { msg.className = "tsf-msg err"; msg.textContent = "Subscription failed. Please try again."; })
      .then(function () { msg.hidden = false; btn.disabled = false; });
  }, true);
})();
