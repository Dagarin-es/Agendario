# Manual de Agendario

El PDF (`apps/web/public/manual/Agendario-Manual.pdf`) sale entero de estas fuentes. No se parchea a mano.

| Fichero | Qué es |
|---|---|
| `temas/00-…11-….html` | El texto, un fichero por capítulo (fragmentos HTML); el número del nombre es el del capítulo. El 00 es la introducción (tomada de `docs/web/agendario-viaje.html` y de la landing) |
| `portada.html` | La portada |
| `estilo.css` | Estilo de las páginas |
| `img/` | Capturas |
| `guiones/datos.py` | Datos inventados de las capturas (se crean por la API) |
| `guiones/capturas.py` | Hace todas las capturas con Playwright |
| `guiones/construir.py` | Monta el PDF: índice, numeración, versión, fecha y marcadores salen solos |
| `guiones/hacer.sh` | Todo seguido |
| `antiguo/` | El sistema anterior (parches sobre el PDF de la 1.1). Ya no se usa |

## En cada versión

1. Cambiar el texto del capítulo afectado en `temas/` (no se añaden capítulos de «novedades»: se actualiza el tema).
2. Si cambia algo visible, rehacer capturas.
3. Generar el PDF y revisarlo página a página (`pdftoppm -r 45 -png …`).

```bash
bash docs/manual/guiones/hacer.sh        # compila, base de datos nueva, datos, capturas y PDF
bash docs/manual/guiones/hacer.sh pdf    # solo el PDF (cambios de texto)
```

Para repetir solo algunas capturas, con el servidor de pruebas en marcha: `python3 capturas.py app-ficha web-lista`.

## Necesita

PostgreSQL local (usuario `ag` / `ag`), Chrome (variable `CHROME` si no es el de Playwright), `pip install playwright pypdf pillow`, fuentes Inter y Noto Color Emoji, y los puertos 80 y 3002 libres. La base de datos `manual` se borra y se crea en cada pasada: no usarla para nada más.

## Reglas

- Solo datos inventados en las capturas. Gmail, Todoist, buscador de direcciones y vista previa de enlaces van simulados.
- Clases útiles: `figure.m` (móvil), `figure.w alto|medio|bajo` (web, recortada por abajo), `.al-lado` (texto y móvil), `.fotos` (varios móviles), `.tip` `.warn` `.info`, `ol.pasos`, `.et web|app|admin`.
- Cada `<h2>` entra solo en el índice.

**Vista Previa del Mac**: la portada se mete como una sola imagen y el marco redondeado de las capturas lo dibuja `construir.py` en la propia imagen. No usar `border-radius`, `object-fit` ni bordes translúcidos en las capturas desde `estilo.css`.
