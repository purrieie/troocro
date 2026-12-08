/* TrooCRO Lite: shows the "report ready" notification (phones need a service worker for it) and opens the report on click. */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
/* a push from the server (sent when the audit finishes, even if the tab was frozen or closed) */
self.addEventListener("push", function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || "Your TrooCRO report is ready", { body: d.body || "Open it to see what to fix first.", tag: d.tag || "troocro", icon: "assets/fav/icon-192.png", badge: "assets/fav/icon-192.png", requireInteraction: true, data: { url: d.url || self.registration.scope } })
    .then(function () { return "shown"; }, function (x) { return "not shown: " + x; })
    .then(function (shown) {
      /* tell the server this phone got it, so a missing notification can be traced */
      var perm = ""; try { perm = Notification.permission; } catch (x) {}
      return self.registration.pushManager.getSubscription().then(function (s) {
        if (!d.job || !s) return;
        return fetch("https://mrfixorpmhrnkxhqzesn.supabase.co/functions/v1/troocro-lite/pushack", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ job: d.job, endpoint: s.endpoint, shown: shown + (perm ? " (" + perm + ")" : "") }) });
      }).catch(function () {});
    }));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) if (list[i].url.split("#")[0] === url.split("#")[0] && "focus" in list[i]) return list[i].focus();
    return self.clients.openWindow ? self.clients.openWindow(url) : null;
  }));
});
