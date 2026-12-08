/* The landing page is drawn inside shadow roots ([data-lp] hosts), where the site-wide Book a demo form
   (troopod.io/js/demo-popup.js) can't see which link was clicked: it only sees the host. This hands each click on a
   Book a demo link inside a shadow root to the form through a hidden link in the page, carrying the same data-cta,
   so the form opens and book_demo + Meta Contact fire exactly as for any other Book a demo button.
   The landing footer's "Do not sell or share" link is handed to the page footer's link the same way. */
(function () {
  var doc = document, proxy = null;
  function hand(e) {
    if (e.type === "auxclick" && e.button !== 1) return;
    if (e.type === "click" && e.button) return;
    var path = e.composedPath ? e.composedPath() : [], a = null;
    for (var i = 0; i < path.length; i++) {
      var n = path[i];
      if (n === doc.body) break;
      if (n.nodeType === 1 && n.getRootNode && n.getRootNode() !== doc && n.matches && n.matches('[data-book-demo], a[href*="#book-demo"], a[href*="calendly.com"]')) { a = n; break; }
    }
    if (!a) { optOut(e, path); return; }
    e.preventDefault(); e.stopPropagation();
    if (!proxy) { proxy = doc.createElement("a"); proxy.href = "#book-demo"; proxy.setAttribute("data-book-demo", ""); proxy.hidden = true; doc.body.appendChild(proxy); }
    proxy.setAttribute("data-cta", a.getAttribute("data-cta") || "landing");
    proxy.click();
  }
  /* the footer "Do not sell or share" link inside the landing works through the page's own one (wired by consent-banner.js) */
  var OPTED = "Opted out of sale/sharing";
  function lightOpt() { return doc.querySelector("footer [data-optout]") || doc.querySelector("[data-optout]"); }
  function optOut(e, path) {
    if (e.type !== "click") return;
    for (var i = 0; i < path.length && path[i] !== doc.body; i++) {
      var n = path[i];
      if (n.nodeType === 1 && n.getRootNode && n.getRootNode() !== doc && n.hasAttribute && n.hasAttribute("data-optout")) {
        e.preventDefault(); e.stopPropagation();
        var l = lightOpt(); if (l) l.click();
        n.textContent = OPTED; return;
      }
    }
  }
  function markOpted() {
    if (!/(?:^|; )troopod_cookie_consent=rejected/.test(doc.cookie)) return;
    [].forEach.call(doc.querySelectorAll("[data-lp]"), function (h) { if (h.shadowRoot) [].forEach.call(h.shadowRoot.querySelectorAll("[data-optout]"), function (a) { a.textContent = OPTED; }); });
  }
  setTimeout(markOpted, 800); setTimeout(markOpted, 3000);
  doc.addEventListener("click", hand, true);
  doc.addEventListener("auxclick", hand, true);
})();
