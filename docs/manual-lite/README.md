# Manual de Agendario Lite

- Fuentes: `portada.html`, `estilo.css`, `temas/*.html`, capturas en `img/`.
- Capturas: `cd lite && VITE_CAPTURAS=1 npm run build`, después `python3 docs/manual-lite/guiones/capturas.py`
  (datos inventados de `datos.py`). Volver a compilar sin la variable antes de cualquier APK local.
- PDF: `python3 docs/manual-lite/guiones/construir.py` → `Agendario-Lite-Manual.pdf` (la versión sale de `LITE_VERSION`).
- Se publica en `https://dagalab.es/agendario-lite/manual/Agendario-Lite-Manual.pdf`.
