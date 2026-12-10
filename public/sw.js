// Service worker: permite instalar o app e receber notificações (ex.: novo pedido de repasse).
// Não guarda páginas em cache — os dados sempre vêm atualizados do servidor.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { titulo: "Acesso Pass", corpo: e.data ? e.data.text() : "" }; }
  e.waitUntil(
    self.registration.showNotification(d.titulo || "Acesso Pass", {
      body: d.corpo || "",
      icon: "/app-192.png",
      badge: "/app-192.png",
      tag: d.tag || undefined,
      renotify: true,
      requireInteraction: true,
      vibrate: [200, 100, 200, 100, 300],
      data: { url: d.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const alvo = new URL(e.notification.data?.url || "/", self.location.origin).href;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((lista) => {
      for (const c of lista) if (c.url.startsWith(self.location.origin)) { c.navigate(alvo); return c.focus(); }
      return self.clients.openWindow(alvo);
    }),
  );
});
