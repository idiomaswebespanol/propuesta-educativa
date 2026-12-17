const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..').replace(/\\/g, '/');
const OUT = path.join(__dirname, 'shots');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
fs.mkdirSync(OUT, { recursive: true });

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain', '.xml': 'application/xml' };

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const p = decodeURIComponent(req.url.split('?')[0]);
      let file = path.join(ROOT, p === '/' ? 'index.html' : p);
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      if (!file.startsWith(path.normalize(ROOT)) || !fs.existsSync(file)) {
        res.writeHead(404); res.end('not found'); return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ' — ' + detail : ''}`);
}

(async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ locale: 'pt-BR', viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  const external = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) external.push(r.url()); });

  await page.goto(base + 'club/', { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  await page.waitForTimeout(400);

  const state = await page.evaluate(() => {
    const img = document.querySelector('.club-art img');
    const waNums = Array.from(document.querySelectorAll('a[href*="wa.me"]')).map((a) => (a.href.match(/wa\.me\/(\d+)/) || [])[1]);
    const navLinks = Array.from(document.querySelectorAll('#mainNav a')).map((a) => a.getAttribute('href'));
    return {
      title: document.title,
      lang: document.documentElement.lang,
      h1: (document.querySelector('h1') || {}).textContent || '',
      img: img ? { src: img.getAttribute('src'), w: img.naturalWidth, h: img.naturalHeight, complete: img.complete } : null,
      waNums: Array.from(new Set(waNums)),
      waCount: waNums.length,
      navLinks,
      current: !!document.querySelector('#mainNav a[aria-current="page"]'),
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      fontsLoaded: Array.from(document.fonts).filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, '') + ':' + f.weight),
      inlineScripts: Array.from(document.querySelectorAll('script')).filter((s) => !s.src && s.type !== 'application/ld+json').length,
      csp: (document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || '',
      canonical: (document.querySelector('link[rel="canonical"]') || {}).href || '',
      ogImage: (document.querySelector('meta[property="og:image"]') || {}).content || '',
      footerClub: !!document.querySelector('footer a[href="./"]'),
      skip: !!document.querySelector('a.skip'),
      year: (document.getElementById('year') || {}).textContent
    };
  });

  check('Club: idioma pt-BR y marca en el título', state.lang === 'pt-BR' && /Club de Conversación Pop/.test(state.title));
  check('Club: h1 presente', state.h1.trim().length > 20, state.h1.trim().slice(0, 60));
  check('Club: imagen hero.webp cargada (900×600)', state.img && state.img.src === '../assets/hero-club.webp' && state.img.complete && state.img.w === 900 && state.img.h === 600, JSON.stringify(state.img));
  check('Club: todos los enlaces de WhatsApp usan +55 32 99092-071', state.waCount >= 3 && state.waNums.length === 1 && state.waNums[0] === '553299092071', JSON.stringify(state.waNums));
  check('Club: navegación con enlace actual y arranque correcto', state.navLinks.includes('./') && state.current && state.footerClub);
  check('Club: fuentes autoalojadas del repo (Playfair, Karla, JetBrains)', state.fontsLoaded.some((f) => f.startsWith('Playfair Display')) && state.fontsLoaded.some((f) => f.startsWith('Karla')) && state.fontsLoaded.some((f) => f.startsWith('JetBrains Mono')), state.fontsLoaded.join(', '));
  const rawHtml = fs.readFileSync(path.join(ROOT, 'club', 'index.html'), 'utf8');
  const staticInlineStyles = (rawHtml.match(/\sstyle=/g) || []).length;
  const staticInlineScripts = (rawHtml.match(/<script(?![^>]*\bsrc=)[^>]*>/g) || []).filter((s) => !/application\/ld\+json/.test(s)).length;
  check('Club: sin scripts ni estilos inline en el HTML (CSP estricta)', state.inlineScripts === 0 && staticInlineStyles === 0 && staticInlineScripts === 0 && /default-src 'self'; base-uri 'self'; object-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'/.test(state.csp), `staticStyles=${staticInlineStyles} staticScripts=${staticInlineScripts}`);
  check('Club: canonical y og:image absolutos correctos', state.canonical === 'https://idiomaswebespanol.github.io/propuesta-educativa/club/' && state.ogImage === 'https://idiomaswebespanol.github.io/propuesta-educativa/assets/og-cover-club.jpg', state.canonical);
  check('Club: skip link presente y año en el footer', state.skip && state.year === String(new Date().getFullYear()));
  check('Club: sin overflow horizontal en escritorio', !state.overflow);
  check('Club: sin peticiones externas', external.length === 0, external.join(', '));

  await page.screenshot({ path: path.join(OUT, 'club-desktop.png'), fullPage: true });

  // Móvil: menú hamburguesa y overflow
  const mctx = await browser.newContext({ locale: 'pt-BR', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const m = await mctx.newPage();
  m.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  await m.goto(base + 'club/', { waitUntil: 'load' });
  await m.waitForTimeout(400);
  const beforeOpen = await m.evaluate(() => getComputedStyle(document.getElementById('mainNav')).display);
  await m.click('#burger');
  const afterOpen = await m.evaluate(() => ({
    display: getComputedStyle(document.getElementById('mainNav')).display,
    expanded: document.getElementById('burger').getAttribute('aria-expanded'),
    overflow: document.documentElement.scrollWidth > window.innerWidth + 1
  }));
  check('Club móvil: menú hamburguesa abre/cierra con aria-expanded', beforeOpen === 'none' && afterOpen.display === 'flex' && afterOpen.expanded === 'true' && !afterOpen.overflow, JSON.stringify(afterOpen));
  await m.screenshot({ path: path.join(OUT, 'club-mobile.png'), fullPage: true });
  await mctx.close();

  // Botón de la propuesta → club
  const p = await ctx.newPage();
  const pErrors = [];
  p.on('pageerror', (e) => pErrors.push(e.message));
  await p.goto(base, { waitUntil: 'load' });
  await p.waitForTimeout(400);
  const links = await p.evaluate(() => ({
    nav: !!document.querySelector('#mainNav a[href="club/"]'),
    hero: Array.from(document.querySelectorAll('.hero-ctas a')).some((a) => a.getAttribute('href') === 'club/'),
    footer: !!document.querySelector('footer a[href="club/"]'),
    sitemap: null
  }));
  check('Propuesta: enlace al club en menú, hero y footer', links.nav && links.hero && links.footer, JSON.stringify(links));
  await p.click('.hero-ctas a[href="club/"]');
  await p.waitForLoadState('load');
  check('Propuesta: el botón del hero abre /club/', p.url() === base + 'club/', p.url());
  const sm = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  check('Sitemap incluye la URL del club', sm.includes('<loc>https://idiomaswebespanol.github.io/propuesta-educativa/club/</loc>'));

  check('Sin errores de consola', errors.length === 0 && pErrors.length === 0, errors.concat(pErrors).join(' | '));

  await browser.close();
  server.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\nRESUMEN: ${results.length - failed.length}/${results.length} pruebas superadas`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error('ERROR FATAL:', e); process.exit(2); });
