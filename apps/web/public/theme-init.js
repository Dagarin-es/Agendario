// Modo oscuro antes de pintar (evita el destello blanco). Fichero aparte para no necesitar
// scripts en línea (la política de seguridad de contenido solo permite scripts propios).
try {
  var m = localStorage.getItem("agendario-theme");
  // «agendario-system-dark» solo lo escribe la app de Android: lo que dijo el sistema la última vez
  var s = localStorage.getItem("agendario-system-dark");
  var sys = s ? s === "1" : matchMedia("(prefers-color-scheme: dark)").matches;
  if (m === "dark" || (m !== "light" && sys)) document.documentElement.classList.add("dark");
} catch (e) {}
// Limpieza de la antigua PWA (hasta la 2.1): da de baja service workers y borra sus cachés.
try {
  if ("serviceWorker" in navigator && !window.Capacitor) {
    navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { r.unregister(); }); });
    if (window.caches) caches.keys().then(function (ks) { ks.forEach(function (k) { caches.delete(k); }); });
  }
} catch (e) {}
