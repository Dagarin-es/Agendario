// Modo oscuro antes de pintar (evita el destello blanco). Fichero aparte para no necesitar
// scripts en línea (la política de seguridad de contenido solo permite scripts propios).
try {
  var m = localStorage.getItem("agendario-theme");
  // «agendario-system-dark» solo lo escribe la app de Android: lo que dijo el sistema la última vez
  var s = localStorage.getItem("agendario-system-dark");
  var sys = s ? s === "1" : matchMedia("(prefers-color-scheme: dark)").matches;
  if (m === "dark" || (m !== "light" && sys)) document.documentElement.classList.add("dark");
} catch (e) {}
