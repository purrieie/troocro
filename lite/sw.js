/* TrooCRO Lite: shows the "report ready" notification (phones need a service worker for it) and opens the report on click. */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
/* a push from the server (sent when the audit finishes, even if the tab was frozen or closed) */
self.addEventListener("push", function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || "Your TrooCRO report is ready", { body: d.body || "Open it to see what to fix first.", tag: d.tag || "troocro", icon: "assets/fav/icon-192.png", badge: "assets/fav/icon-192.png", data: { url: d.url || self.registration.scope } }));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) if (list[i].url.split("#")[0] === url.split("#")[0] && "focus" in list[i]) return list[i].focus();
    return self.clients.openWindow ? self.clients.openWindow(url) : null;
  }));
});
