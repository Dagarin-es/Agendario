// Agendario ya no es una PWA. Este fichero solo existe para quien la tenía instalada:
// el navegador lo descarga al comprobar si hay service worker nuevo, y él borra las cachés
// antiguas, se da de baja y recarga las pestañas abiertas. Se puede quitar en una versión futura.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      try {
        for (const k of await caches.keys()) await caches.delete(k);
      } catch {}
      await self.registration.unregister();
      const tabs = await self.clients.matchAll({ type: "window" });
      for (const t of tabs) t.navigate(t.url);
    })(),
  );
});
