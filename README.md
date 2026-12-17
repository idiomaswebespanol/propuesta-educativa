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
| `agenda.html`, `agenda.css`, `agenda.js` | **Agenda del alumno** (prototipo local, solo vista pública; ver sección más abajo). `noindex`; no está enlazada desde el sitio ni en el sitemap. |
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

## Agenda del alumno (prototipo, fase 1)

`agenda.html` es **solo la vista del alumno**: muestra días y horarios libres y permite enviar una solicitud de reserva. No incluye panel de administración, lista de reservas, botones de limpiar/importar datos ni cancelaciones. Mientras sea prototipo lleva `noindex, nofollow` y no está enlazada desde `index.html`/`teste.html`.

**Configuración separada en `agenda-config.js`:** define `window.AGENDA_CONFIG_DEFAULT` y es la fuente de horarios del sitio. La página del alumno lee la configuración efectiva con `AgendaCore.loadConfig()` (prioriza la copia guardada por el panel en ese navegador; si no existe, usa el archivo). Los textos de reglas que se ven en pantalla (días, funcionamiento, pausa, horarios del día y cantidad por día) se generan a partir de esta configuración.

| Campo | Descripción |
|---|---|
| `windows` | Franjas por día de la semana (`0` domingo … `6` sábado). |
| `breaks` | Pausas; al terminar la pausa la cuenta de horarios se reinicia. |
| `durationMin`, `bufferMin` | Duración de la clase e intervalo hasta la siguiente. |
| `leadTimeHours`, `horizonDays` | Antelación mínima y días hacia adelante que se muestran. |
| `blockedDates` | Fechas bloqueadas (`"AAAA-MM-DD"`): feriados, vacaciones, etc. |
| `services` | Servicios del formulario (nombre, duración, detalle). |
| `timezone` | Zona horaria de cálculo y visualización (`America/Sao_Paulo`). |

Con la configuración actual (lun–vie 07:00–18:00, pausa 12:00–14:00, 60 min + 30 min) resultan **6 horarios por día**: 07:00, 08:30, 10:00, 14:00, 15:30, 17:00. Para abrir sábado y/o domingo, añadir franjas a `6` y `0` en `windows`.

**Qué hace la página del alumno:**

- Calendario del mes completo (navegable dentro del plazo de 30 días) con el número de plazas libres por día.
- Panel del día con horarios libres/ocupados y formulario (servicio, nombre, WhatsApp y observación opcional).
- Validación en el cliente y comprobación de solapamientos antes de registrar la solicitud.
- Al confirmar: la reserva queda como *pendente* y se genera el enlace de WhatsApp con servicio, fecha, hora y nombre ya escritos.

**Panel de administración (aparte):** la configuración de horarios y la gestión de reservas (confirmar, cancelar, bloquear fechas) no viven en `agenda.html`, sino en `admin.html` (ver la sección siguiente). `agenda.js` solo expone `AgendaStore.list()` (sin datos personales: solo fecha, hora y estado) y `AgendaStore.create(...)`.

**Pruebas locales:** abrir `http://localhost:8000/agenda.html`; las reservas de prueba quedan en `localStorage` bajo la clave `jm_agenda_v1`. Para reiniciar las pruebas, borrar esa clave desde las herramientas del navegador (Application → Local Storage). En la vista previa integrada de OpenCode cada carga usa un origen aislado, así que las reservas no sobreviven al recargar ahí.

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
