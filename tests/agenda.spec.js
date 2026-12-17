const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..').replace(/\\/g, '/');
const OUT = path.join(__dirname, 'shots');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
fs.mkdirSync(OUT, { recursive: true });

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.txt': 'text/plain', '.xml': 'application/xml' };

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const p = decodeURIComponent(req.url.split('?')[0]);
      const file = path.join(ROOT, p === '/' ? 'index.html' : p);
      if (!file.startsWith(path.normalize(ROOT)) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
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
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ' — ' + detail : ''}`);
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/`;
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const consoleErrors = [];

  async function open(url, viewport = { width: 1280, height: 900 }) {
    const ctx = await browser.newContext({ viewport, locale: 'pt-BR', colorScheme: 'light' });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => consoleErrors.push('PAGEERROR: ' + e.message));
    await page.goto(base + url, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready).catch(() => {});
    await page.waitForTimeout(400);
    return { ctx, page };
  }

  /* ---------- index.html escritorio ---------- */
  {
    const { ctx, page } = await open('index.html');
    const links = await page.evaluate(() => {
      const arr = (sel) => Array.from(document.querySelectorAll(sel)).map((a) => ({ href: a.getAttribute('href'), text: a.textContent.trim().replace(/\s+/g, ' ') }));
      return {
        navAgenda: arr('#mainNav a').filter((x) => /agenda\.html/.test(x.href)),
        headerCta: arr('.btn-nav'),
        hero: arr('.hero-ctas a'),
        packs: arr('.pack-ctas a'),
        why10: arr('.why10 a'),
        final: arr('.final-cta .hero-ctas a'),
        sticky: arr('.sticky-mobile a'),
        footer: arr('footer a').filter((x) => /agenda\.html/.test(x.href)),
        diag: arr('a[href*="servico=diagnostico"]')
      };
    });
    check('Nav tiene enlace Agenda', links.navAgenda.length === 1 && links.navAgenda[0].href === 'agenda.html');
    check('Botón del header lleva a agenda.html', links.headerCta.length === 1 && links.headerCta[0].href === 'agenda.html');
    check('Hero: botón principal «Escolher horário →» a agenda.html',
      links.hero[0] && links.hero[0].href === 'agenda.html' && links.hero[0].text === 'Escolher horário →',
      JSON.stringify(links.hero.map((x) => x.text + ' > ' + x.href)));
    check('Hero conserva WhatsApp del paquete 10', links.hero.some((x) => /wa\.me\/553299092071/.test(x.href) && /pacote de 10/.test(decodeURIComponent(x.href))));
    const packHrefs = links.packs.map((x) => x.href + '|' + x.text);
    check('Tarjetas 4/10/8 tienen «Escolher horário →» a agenda.html?pacote=N',
      links.packs.filter((x) => /^agenda\.html\?pacote=(4|8|10)$/.test(x.href) && x.text === 'Escolher horário →').length === 3 &&
      ['4', '10', '8'].every((n) => links.packs.some((x) => x.href === 'agenda.html?pacote=' + n)),
      JSON.stringify(packHrefs));
    check('Cada tarjeta conserva su botón de WhatsApp', links.packs.filter((x) => /wa\.me\/553299092071/.test(x.href)).length === 3);
    check('Bloque «Por que o de 10?» lleva a agenda.html?pacote=10',
      links.why10.length === 1 && links.why10[0].href === 'agenda.html?pacote=10');
    check('CTA final: «Escolher horário →» a agenda.html y conserva WhatsApp y test',
      links.final[0] && links.final[0].href === 'agenda.html' && links.final.some((x) => /wa\.me/.test(x.href)) && links.final.some((x) => x.href === 'teste.html'));
    check('Barra fija móvil: «Ver horários →» a agenda.html?pacote=10',
      links.sticky.length === 1 && links.sticky[0].href === 'agenda.html?pacote=10' && links.sticky[0].text === 'Ver horários →');
    check('Footer tiene enlace Agenda', links.footer.length === 1 && links.footer[0].href === 'agenda.html');
    check('Botón de diagnóstico del teaser abre agenda.html?servico=diagnostico',
      links.diag.length === 1 && links.diag[0].href === 'agenda.html?servico=diagnostico');
    check('Desktop index sin overflow horizontal', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await page.screenshot({ path: path.join(OUT, 'prop-index-desktop.png'), fullPage: true });
    await page.locator('#pacotes').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, 'prop-pacotes-desktop.png') });
    await ctx.close();
  }

  /* ---------- index.html móvil ---------- */
  {
    const { ctx, page } = await open('index.html', { width: 390, height: 844 });
    check('Móvil index sin overflow horizontal', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    const sticky = await page.evaluate(() => {
      const s = document.querySelector('.sticky-mobile');
      const a = s.querySelector('a');
      const r = s.getBoundingClientRect();
      const ar = a.getBoundingClientRect();
      return { display: getComputedStyle(s).display, fits: ar.right <= r.right + 1 && ar.left >= r.left - 1 && s.scrollWidth <= s.clientWidth + 1 };
    });
    check('Barra fija móvil visible y sin desbordar', sticky.display === 'flex' && sticky.fits, JSON.stringify(sticky));
    await page.screenshot({ path: path.join(OUT, 'prop-index-mobile.png'), fullPage: false });
    // menú móvil incluye Agenda
    await page.click('#burger');
    const navItems = await page.evaluate(() => Array.from(document.querySelectorAll('#mainNav a')).map((a) => a.textContent.trim() + '>' + a.getAttribute('href')));
    check('Menú móvil incluye Agenda', navItems.includes('Agenda>agenda.html'), JSON.stringify(navItems));
    await ctx.close();
  }

  /* ---------- navegación real: paquete 10 -> agenda ---------- */
  {
    const { ctx, page } = await open('index.html');
    await page.click('.pack.featured .pack-ctas a[href="agenda.html?pacote=10"]');
    await page.waitForLoadState('load');
    await page.waitForTimeout(400);
    check('Clic en «Escolher horário» del paquete 10 carga agenda.html?pacote=10',
      page.url() === base + 'agenda.html?pacote=10', page.url());
    const ctxState = await page.evaluate(() => {
      const box = document.getElementById('agendaContext');
      return {
        hidden: box.hidden,
        text: box.textContent.replace(/\s+/g, ' ').trim(),
        service: document.getElementById('bkService').value,
        options: Array.from(document.getElementById('bkService').options).map((o) => o.value),
        calDays: document.querySelectorAll('.day:not(:disabled)').length,
        navCurrent: (document.querySelector('#mainNav a[aria-current="page"]') || {}).textContent
      };
    });
    check('Agenda con ?pacote=10: aviso visible, servicio «aula» y enlace de vuelta',
      !ctxState.hidden && /Pacote escolhido: 10 aulas/.test(ctxState.text) && /Voltar aos pacotes/.test(ctxState.text) && ctxState.service === 'aula' && ctxState.calDays > 0,
      JSON.stringify(ctxState));
    await page.screenshot({ path: path.join(OUT, 'prop-agenda-pacote10.png'), fullPage: true });

    // seleccionar primer día disponible y primer horario libre
    await page.locator('.day:not(:disabled)').first().click();
    await page.waitForTimeout(300);
    await page.locator('.slot:not(:disabled)').first().click();
    await page.waitForTimeout(300);
    await page.fill('#bkName', 'Ana Teste');
    await page.fill('#bkContact', '(11) 91234-5678');
    await page.fill('#bkNote', 'Quero começar em janeiro');
    await page.click('#bkSubmit');
    await page.waitForTimeout(400);
    const success = await page.evaluate(() => ({
      visible: !document.getElementById('successBox').hidden,
      text: document.getElementById('successText').textContent,
      whats: document.getElementById('successWhats').getAttribute('href')
    }));
    let decoded = '';
    try { decoded = new URL(success.whats).searchParams.get('text') || ''; } catch (e) {}
    check('Reserva desde paquete 10: éxito y WhatsApp incluye el paquete elegido y la nota',
      success.visible && decoded.includes('Pacote de 10 aulas') && decoded.includes('Quero começar em janeiro') && decoded.includes('Aula particular'),
      decoded);
    const stored = await page.evaluate(() => {
      const raw = localStorage.getItem('jm_agenda_v1');
      return raw ? JSON.parse(raw).bookings.map((b) => b.note) : [];
    });
    check('Reserva guardada con el paquete en la nota', stored.some((n) => /Pacote de 10 aulas/.test(n || '')), JSON.stringify(stored));

    // cambiar servicio a diagnóstico: el aviso de paquete desaparece y la nota no debe llevar paquete
    await page.click('#successAnother');
    await page.locator('.slot:not(:disabled)').nth(1).click();
    await page.waitForTimeout(250);
    await page.selectOption('#bkService', 'diagnostico');
    await page.waitForTimeout(150);
    const afterSwitch = await page.evaluate(() => ({
      hidden: document.getElementById('agendaContext').hidden,
      text: document.getElementById('agendaContext').textContent.trim(),
      summary: document.getElementById('slotSummary').textContent
    }));
    check('Al cambiar el servicio a diagnóstico se actualiza el contexto',
      !afterSwitch.hidden && /Diagnóstico/.test(afterSwitch.text) && /Diagnóstico/.test(afterSwitch.summary), JSON.stringify(afterSwitch));
    await ctx.close();
  }

  /* ---------- agenda.html?servico=diagnostico ---------- */
  {
    const { ctx, page } = await open('agenda.html?servico=diagnostico');
    const st = await page.evaluate(() => {
      const box = document.getElementById('agendaContext');
      return {
        hidden: box.hidden,
        text: box.textContent.replace(/\s+/g, ' ').trim(),
        link: (box.querySelector('a') || {}).getAttribute ? box.querySelector('a').getAttribute('href') : '',
        service: document.getElementById('bkService').value
      };
    });
    check('Agenda con ?servico=diagnostico: servicio preseleccionado y aviso con enlace a teste.html#diagnostico',
      !st.hidden && st.service === 'diagnostico' && st.text.includes('Diagnóstico de nível') && st.link === 'teste.html#diagnostico',
      JSON.stringify(st));
    await ctx.close();
  }

  /* ---------- agenda.html sin parámetros ---------- */
  {
    const { ctx, page } = await open('agenda.html');
    const st = await page.evaluate(() => ({
      hidden: document.getElementById('agendaContext').hidden,
      service: document.getElementById('bkService').value,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1
    }));
    check('Agenda sin parámetros: sin aviso de contexto, servicio por defecto y sin overflow', st.hidden && st.service === 'aula' && !st.overflow, JSON.stringify(st));
    await ctx.close();
  }

  /* ---------- teste.html ---------- */
  {
    const { ctx, page } = await open('teste.html');
    const st = await page.evaluate(() => ({
      navAgenda: !!document.querySelector('#mainNav a[href="agenda.html"]'),
      diag: (document.querySelector('#diagnostico a.btn') || {}).getAttribute ? document.querySelector('#diagnostico a.btn').getAttribute('href') : '',
      footerAgenda: !!document.querySelector('footer a[href="agenda.html"]'),
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1
    }));
    check('Teste: nav/footer con Agenda, botón de diagnóstico a agenda.html?servico=diagnostico y sin overflow',
      st.navAgenda && st.diag === 'agenda.html?servico=diagnostico' && st.footerAgenda && !st.overflow, JSON.stringify(st));
    await page.screenshot({ path: path.join(OUT, 'prop-teste.png'), fullPage: true });
    await ctx.close();
  }

  await browser.close();
  server.close();
  const realErrors = consoleErrors.filter((e) => !/favicon|404/i.test(e));
  check('Sin errores de consola', realErrors.length === 0, realErrors.join(' | '));

  const failed = results.filter((r) => !r.ok);
  console.log(`\nRESUMEN: ${results.length - failed.length}/${results.length} pruebas superadas`);
  console.log('Capturas en: ' + OUT);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error('ERROR FATAL:', e); process.exit(2); });
