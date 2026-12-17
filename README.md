# Programas de Español — Jonathan Mendoza

Landing page en portugués (pt-BR) para captar alumnos brasileños de clases particulares de español online (A1–C1).

**Sitio publicado (GitHub Pages):** https://idiomaswebespanol.github.io/propuesta-educativa/

## Estructura

| Archivo | Descripción |
|---|---|
| `index.html` | Página principal (embudo completo + teaser del test). |
| `teste.html` | Test de nivel de 10 preguntas + tarjeta de diagnóstico. |
| `club/index.html` | **Club de Conversación Pop**: práctica conversacional guiada en español (series, cine, música y cultura pop) con CTA a WhatsApp. Enlazada desde el menú, el hero y el pie de `index.html`. |
| `agenda.html` | **Agenda del alumno** (prototipo local, solo vista pública; ver sección más abajo). `noindex` y fuera del sitemap; enlazada desde los botones «Escolher horário» de `index.html`, `teste.html` y la barra móvil. |
| `admin/index.html` | **Panel administrativo** (prototipo local, separado de la agenda del alumno). `noindex, nofollow`; no está enlazado desde el sitio ni en el sitemap. `admin.html` en la raíz redirige a `admin/`. |
| `404.html` | Página de error personalizada de GitHub Pages. |
| `css/styles.css` | Todos los estilos del sitio. |
| `css/fonts.css` + `fonts/` | Fuentes auto-alojadas (Playfair Display, Karla, JetBrains Mono; subset latin, licencia SIL OFL). |
| `css/agenda.css`, `css/club.css` | Estilos específicos de la agenda del alumno y del club. |
| `js/app.js` | JS compartido: `CONFIG`, medición, tracking, menú móvil, scroll, reveal, fallback de imágenes. |
| `js/teste.js` | Lógica del test de nivel. |
| `js/agenda-config.js` | Configuración de horarios de la agenda (días, franjas, pausas, duración, fechas bloqueadas, servicios). Es la fuente por defecto del sitio. |
| `js/agenda-core.js` | Núcleo compartido entre la agenda del alumno y el panel: carga/validación/exportación de la configuración, cálculo de horarios y disponibilidad, y almacenamiento local de reservas. |
| `js/agenda.js` | Lógica de la agenda del alumno (calendario, horarios y solicitud de reserva). |
| `admin/admin.css`, `admin/admin.js` | Estilos y lógica del panel administrativo. |
| `assets/` | Imágenes: `favicon.svg`, `favicon-club.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `og-cover.jpg`, `og-cover-club.jpg` y `hero-club.webp`. |
| `site.webmanifest` | Instalación como app (los iconos viven en `assets/`). |
| `robots.txt`, `sitemap.xml` | SEO. `admin/` y `tests/` quedan bloqueados en `robots.txt`. Nota: en un *project site* (`/propuesta-educativa/`) los buscadores solo leen el `robots.txt` de la raíz del host, no el de esta subcarpeta; el `sitemap.xml` sí se puede enviar desde Search Console con su URL completa. |
| `tests/` | Pruebas E2E con Playwright (ver `tests/README.md`). También se publican en GitHub Pages, por eso están bloqueadas en `robots.txt`. |
| `.nojekyll` | Evita que GitHub Pages procese el sitio con Jekyll. |
| `.gitignore` | Excluye `tests/node_modules/` y `tests/shots/`. |
| `assets/foto-jonathan.jpg` | **Pendiente de subir** (foto real del profesor; si falta se muestra el placeholder "JM"). |

## Publicación en GitHub Pages

1. Subir todos los archivos a la rama `main` del repositorio `idiomaswebespanol/propuesta-educativa`.
2. En GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/ (root)`**.
3. El sitio queda en `https://idiomaswebespanol.github.io/propuesta-educativa/`.
4. Si algún día se usa un dominio propio, hay que reemplazar `https://idiomaswebespanol.github.io/propuesta-educativa/` en:
   - `canonical`, `og:url`, `og:image`, `twitter:image` de `index.html` y `teste.html`.
   - `sitemap.xml` y `robots.txt`.
   - Las rutas absolutas `/propuesta-educativa/...` de `404.html` (o cambiar a un dominio raíz).

## Configuración de medición

Editar `CONFIG` al inicio de `js/app.js`:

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

`agenda.html` es **solo la vista del alumno**: muestra días y horarios libres y permite enviar una solicitud de reserva. No incluye panel de administración, lista de reservas, botones de limpiar/importar datos ni cancelaciones. Mientras sea prototipo lleva `noindex, nofollow` y queda fuera del sitemap, pero ya está enlazada desde el sitio: botones «Escolher horário» del hero, de cada tarjeta de paquete, del bloque «Por que o de 10?», del CTA final, de la barra fija móvil y del menú/rodapé; el botón de diagnóstico de `teste.html` y del teaser de `index.html` también abre la agenda.

**Parámetros de URL que entiende `agenda.html`:**

| Parámetro | Efecto |
|---|---|
| `?pacote=4`, `?pacote=8`, `?pacote=10` | Preselecciona el servicio «Aula particular», muestra un aviso con el paquete elegido y añade «Pacote de N aulas» a la observación de la reserva y al mensaje de WhatsApp. |
| `?servico=diagnostico` | Preselecciona el servicio «Diagnóstico de nível» y muestra un aviso con enlace a los detalles del diagnóstico. |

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
- Al confirmar: la reserva queda como *pendente* y se genera el enlace de WhatsApp con servicio, fecha, hora, nombre y, si vino de un paquete, el paquete elegido ya escritos.

**Panel de administración (aparte):** la configuración de horarios y la gestión de reservas (confirmar, cancelar, bloquear fechas) no viven en `agenda.html`, sino en `admin.html` (ver la sección siguiente). `agenda.js` solo expone `AgendaStore.list()` (sin datos personales: solo fecha, hora y estado) y `AgendaStore.create(...)`.

**Pruebas locales:** abrir `http://localhost:8000/agenda.html`; las reservas de prueba quedan en `localStorage` bajo la clave `jm_agenda_v1`. Para reiniciar las pruebas, borrar esa clave desde las herramientas del navegador (Application → Local Storage). En la vista previa integrada de OpenCode cada carga usa un origen aislado, así que las reservas no sobreviven al recargar ahí.

## Panel de administración (prototipo, fase 1)

`admin/` es una página **separada** de la agenda del alumno, con `noindex, nofollow`, sin enlaces desde el sitio público y bloqueada en `robots.txt` (`Disallow: /propuesta-educativa/admin`). `admin.html` en la raíz solo redirige a `admin/`. Comparte con `agenda.html` la lógica de `agenda-core.js` y la configuración de `agenda-config.js`.

**Sin Supabase (fase 1), todo es local al navegador:**

| Qué | Dónde se guarda | Cómo llega a los alumnos |
|---|---|---|
| Configuración editada en el panel | `localStorage`, clave `jm_agenda_config_v1` | Solo en ese navegador. Para publicarla: **Baixar agenda-config.js** y sustituir el archivo del sitio. |
| Reservas | `localStorage`, clave `jm_agenda_v1` | Solo se ven las reservas hechas en ese mismo navegador. En otro dispositivo el panel aparece vacío. |

**Secciones del panel:**

- **Horários e regras:** duración de la clase, intervalo entre clases, antelación mínima, días hacia adelante, días abiertos con una o varias franjas horarias, pausas y **prévia dos horários** generados (con validación en vivo: avisa si una franja no produce ningún horario o si la configuración no es válida).
- **Serviços e bloqueios:** alta/baja/edición de servicios (identificador, nombre, duración, detalle) y fechas bloqueadas (`AAAA-MM-DD`, feriados/vacaciones). La duración de un servicio no puede superar la duración estándar de la clase; al cambiar esta última, los servicios y detalles que usaban la duración anterior se actualizan.
- **Reservas:** lista con filtro (activas, pendientes, confirmadas, canceladas, todas), contadores, acciones para **confirmar**, **cancelar** (libera el horario en la agenda del alumno), **volver a pendiente/reabrir**, **excluir**, descargar un **backup JSON** y apagar todas las reservas. Las reservas conservan `serviceName` y `endMin` aunque el servicio se elimine después de la configuración.

**Barra de configuración:** *Salvar e aplicar neste navegador* (guarda en `localStorage` y la agenda del alumno de ese navegador ya usa las reglas nuevas), *Baixar agenda-config.js* (genera el archivo listo para sustituir el del sitio; incluye `AGENDA_CONFIG_DEFAULT` y el alias `AGENDA_CONFIG`) y *Restaurar padrão do arquivo* (borra el override local y vuelve a leer `agenda-config.js`).

**Flujo para publicar sin Supabase:** editar en `admin.html` → guardar → *Baixar agenda-config.js* → reemplazar `agenda-config.js` en el repositorio y subirlo. A partir de ahí todos los alumnos reciben la nueva configuración; las reservas siguen siendo locales hasta la fase 2.

**Seguridad mientras sea local:** no hay login real; la única "protección" es que la página no está enlazada ni indexada. Cualquiera que conozca la URL puede abrir el panel, pero solo modifica la copia local de **su** navegador (no afecta al sitio ni a otros alumnos). No poner datos sensibles en el panel hasta que exista Supabase Auth. Los enlaces de descarga usan `Blob` + `URL.createObjectURL`, compatibles con la CSP actual.

**Paso a Supabase (fase 2):**

- Sustituir en `agenda-core.js` las funciones de configuración y reservas (`loadConfigState`, `saveConfig`, `resetConfig`, `readBookings`, `createBooking`, `setBookingStatus`, `deleteBooking`, `clearBookings`) por llamadas a Supabase manteniendo la misma interfaz; `agenda.js`, `admin.js` y `admin.html` casi no cambian.
- Leer la configuración desde Supabase en lugar de `localStorage`/`agenda-config.js`.
- Proteger `admin.html` con Supabase Auth (solo Jonathan) y RLS: los alumnos solo pueden leer configuración/horarios ocupados (sin datos personales) y crear reservas; confirmar/cancelar/borrar solo el admin.
- Tablas sugeridas: `services`, `availability_windows` (o `settings` con las franjas), `blocked_dates`, `bookings` (`starts_at`/`ends_at` en `timestamptz`, estados `pending`/`confirmed`/`cancelled`). La validación y la exclusión de solapamientos deben vivir también en el servidor (restricción en Postgres), no solo en el cliente.
- Cuando la agenda sea pública y estable, enlazarla desde el sitio, quitarle `noindex` a `agenda.html` y añadirla al `sitemap.xml` (dejar `admin.html` siempre fuera).

## Seguridad

- **CSP** (`Content-Security-Policy` en `<head>` de cada página): solo `'self'` para scripts, estilos y fuentes; dominios de analítica permitidos únicamente para medición; `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`. En `agenda.html` y `admin.html` la CSP es aún más restrictiva (`connect-src 'self'`, `frame-src 'none'`).
- `admin.html` y `agenda.html` llevan `noindex, nofollow`, no están enlazadas desde `index.html`/`teste.html` ni en `sitemap.xml`; `admin.html` además está en `Disallow` de `robots.txt`. Todo el texto que escribe el usuario (servicios, notas, nombres) se inserta con `textContent`, nunca `innerHTML`.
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
# Sitio:  http://localhost:8000/
# Test:   http://localhost:8000/teste.html
# Agenda: http://localhost:8000/agenda.html
# Panel:  http://localhost:8000/admin/
```

## Tareas pendientes

- [ ] Subir `assets/foto-jonathan.jpg` (foto real; se usa en el hero y en la sección del profesor).
- [ ] Sustituir los testimonios de ejemplo por reseñas reales.
- [ ] Activar medición (GA4/Meta) solo con consentimiento LGPD.
- [ ] Validar la agenda local y, cuando pase a Supabase, enlazarla desde el sitio, quitarle `noindex` y añadirla al `sitemap.xml`.
- [ ] Fase 2 (Supabase): conectar `agenda-core.js` a Supabase, proteger `admin.html` con Supabase Auth + RLS y centralizar reservas/configuración.
