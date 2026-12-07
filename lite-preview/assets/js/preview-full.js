/* UI preview: draw the saved full report with the live report UI (audit-ui.js). */
(function () {
  var root = document.querySelector("[data-report]");
  if (!root || !window.TrooAudit || !window.LT_FULL) return;
  root.innerHTML = window.TrooAudit.render(window.LT_FULL);
  window.TrooAudit.wire(root, function () { window.location.href = window.location.pathname; });
  document.title = "TrooCRO page audit: preview";
})();
