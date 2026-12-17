# Programas de Español — Jonathan Mendoza

Landing page en portugués (pt-BR) para captar alumnos brasileños de clases particulares de español online (A1–C1).

**Sitio publicado (GitHub Pages):** https://idiomaswebespanol.github.io/propuesta-educativa/

## Estructura

| Archivo | Descripción |
|---|---|
| `index.html` | Página principal (embudo completo + teaser del test). |
| `teste.html` | Test de nivel de 10 preguntas + tarjeta de diagnóstico. |
| `styles.css` | Todos los estilos del sitio. |
| `fonts.css` + `fonts/` | Fuentes auto-alojadas (Playfair Display, Karla, JetBrains Mono; subset latin, licencia SIL OFL). |
| `app.js` | JS compartido: `CONFIG`, medición, tracking, menú móvil, scroll, reveal, fallback de imágenes. |
| `teste.js` | Lógica del test de nivel. |
| `agenda-config.js` | Configuración de horarios de la agenda (días, franjas, pausas, duración, fechas bloqueadas, servicios). Es la fuente por defecto del sitio. |
| `agenda-core.js` | Núcleo compartido entre la agenda del alumno y el panel: carga/validación/exportación de la configuración, cálculo de horarios y disponibilidad, y almacenamiento local de reservas. |
| `site.webmanifest`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` | Instalación como app / iconos móviles. |
| `favicon.svg` | Favicon. |
| `og-cover.jpg` | Imagen para compartir enlaces (1200×630). |
| `404.html` | Página de error personalizada de GitHub Pages. |
| `robots.txt`, `sitemap.xml` | SEO. Nota: en un *project site* (`/propuesta-educativa/`) los buscadores solo leen el `robots.txt` de la raíz del host, no el de esta subcarpeta; el `sitemap.xml` sí se puede enviar desde Search Console con su URL completa. |
| `.nojekyll` | Evita que GitHub Pages procese el sitio con Jekyll. |
| `foto-jonathan.jpg` | **Pendiente de subir** (foto real del profesor; si falta se muestra el placeholder "JM"). |

## Publicación en GitHub Pages

1. Subir todos los archivos a la rama `main` del repositorio `idiomaswebespanol/propuesta-educativa`.
2. En GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/ (root)`**.
3. El sitio queda en `https://idiomaswebespanol.github.io/propuesta-educativa/`.
4. Si algún día se usa un dominio propio, hay que reemplazar `https://idiomaswebespanol.github.io/propuesta-educativa/` en:
   - `canonical`, `og:url`, `og:image`, `twitter:image` de `index.html` y `teste.html`.
   - `sitemap.xml` y `robots.txt`.
   - Las rutas absolutas `/propuesta-educativa/...` de `404.html` (o cambiar a un dominio raíz).

## Configuración de medición

Editar `CONFIG` al inicio de `app.js`:

```js
const CONFIG = window.CONFIG = {
  GA4_ID: "",            // ej. "G-XXXXXXXXXX"
  META_PIXEL_ID: "",     // ej. "1234567890"
  YOUTUBE_VIDEO_ID: "",  // solo el ID del video
  WHATSAPP_NUMBER: "553299092071"
};
```

- Vacío = desactivado. No se carga ningún script de terceros.
- Si se activa GA4 o Meta Pixel, actualizar el aviso de privacidad y añadir consentimiento (LGPD) antes de cargar la medición. La CSP ya permite los dominios de Google Analytics/Tag Manager y Meta.

## Seguridad

- **CSP** (`Content-Security-Policy` en `<head>` de cada página): solo `'self'` para scripts, estilos y fuentes; dominios de analítica permitidos únicamente para medición; `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`.
- Sin JavaScript ni estilos inline en el HTML (no hay `onerror`, `onclick` ni `style="..."`).
- Fuentes auto-alojadas: sin peticiones a Google Fonts.
- Enlaces externos con `target="_blank"` llevan `rel="noopener noreferrer"`.
- `referrer` en modo `strict-origin-when-cross-origin`.
- Todo el JS es local y se carga con `defer`.
- Nota: GitHub Pages no permite cabeceras HTTP personalizadas; la CSP va como `<meta http-equiv>`. No cubre `frame-ancestors`/`X-Frame-Options` (no configurables en Pages).

## Rendimiento móvil

- CSS y fuentes locales (sin terceros), fuentes variables con `font-display: swap` y solo los pesos usados.
- JS diferido y sin dependencias.
- Imágenes con `width`/`height`, `decoding="async"`, `loading="lazy"` (salvo la principal) y fallback si no existen.
- `viewport-fit=cover` + `env(safe-area-inset-bottom)` en el CTA fijo y el footer.
- Se desactiva `backdrop-filter` en pantallas ≤ 880 px.
- Reveal progresivo: si JS falla o está desactivado, el contenido sigue siendo visible.
- Manifest + iconos para instalar en Android/iOS.
- Botones y opciones con objetivos táctiles ≥ 48 px y `touch-action: manipulation`.

## Pruebas locales

Abrir `index.html` directamente en el navegador funciona; para probar el manifest y rutas de `404.html` conviene servir la carpeta:

```powershell
python -m http.server 8000
# http://localhost:8000/
```

## Tareas pendientes

- [ ] Subir `foto-jonathan.jpg` (foto real; se usa en el hero y en la sección del profesor).
- [ ] Sustituir los testimonios de ejemplo por reseñas reales.
- [ ] Activar medición (GA4/Meta) solo con consentimiento LGPD.
