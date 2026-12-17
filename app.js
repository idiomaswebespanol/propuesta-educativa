/* =========================================================
   CONFIGURAÇÃO — preencher apenas se for usar (vazio = desligado)
   GA4_ID: ex. "G-XXXXXXXXXX"
   META_PIXEL_ID: ex. "1234567890"
   YOUTUBE_VIDEO_ID: apenas o ID do vídeo de apresentação
   Atenção LGPD: ativar medição exige atualizar o aviso de
   privacidade e, quando aplicável, coletar consentimento.
   ========================================================= */
const CONFIG = window.CONFIG = {
  GA4_ID: "",
  META_PIXEL_ID: "",
  YOUTUBE_VIDEO_ID: "",
  WHATSAPP_NUMBER: "553299092071"
};

(function initMeasurement(){
  if (CONFIG.GA4_ID) {
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(CONFIG.GA4_ID);
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function(){ window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", CONFIG.GA4_ID, { anonymize_ip: true });
  }
  if (CONFIG.META_PIXEL_ID) {
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
      n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
      n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;
      t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}
      (window,document,"script","https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", CONFIG.META_PIXEL_ID);
    window.fbq("track", "PageView");
  }
})();

function track(eventName, params){
  params = params || {};
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(Object.assign({ event: eventName }, params));
  if (typeof window.gtag === "function") window.gtag("event", eventName, params);
  if (eventName === "clic_whatsapp" && typeof window.fbq === "function") {
    window.fbq("track", "Lead", { content_name: params.pack || "whatsapp", content_category: params.seccion || "" });
  }
}

/* Vídeo de apresentação opcional (só carrega com ID configurado) */
(function optionalVideo(){
  const slot = document.getElementById("videoSlot");
  if (!slot || !CONFIG.YOUTUBE_VIDEO_ID || !/^[A-Za-z0-9_-]{6,20}$/.test(CONFIG.YOUTUBE_VIDEO_ID)) return;
  const frame = document.createElement("iframe");
  frame.className = "video-frame";
  frame.src = "https://www.youtube-nocookie.com/embed/" + CONFIG.YOUTUBE_VIDEO_ID;
  frame.title = "Vídeo de apresentação de Jonathan Mendoza";
  frame.loading = "lazy";
  frame.allow = "accelerometer; encrypted-media; picture-in-picture";
  frame.allowFullscreen = true;
  slot.appendChild(frame);
})();

/* Barra de progresso + seção ativa (otimizado com rAF) */
(function scrollFx(){
  const bar = document.getElementById("progress");
  if (!bar) return;
  const sections = [...document.querySelectorAll("section[id]")];
  const navLinks = [...document.querySelectorAll("#mainNav a")];
  let ticking = false;
  function update(){
    ticking = false;
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    bar.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + "%";
    let current = null;
    sections.forEach(function(s){ if (h.scrollTop >= s.offsetTop - 160) current = s.id; });
    navLinks.forEach(function(a){ a.classList.toggle("on", a.getAttribute("href") === "#" + current); });
  }
  window.addEventListener("scroll", function(){
    if (!ticking){ ticking = true; requestAnimationFrame(update); }
  }, { passive:true });
  update();
})();

/* Menu móvel acessível */
(function mobileMenu(){
  const burger = document.getElementById("burger");
  const nav = document.getElementById("mainNav");
  if (!burger || !nav) return;
  function setOpen(open){
    nav.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
    burger.textContent = open ? "✕" : "☰";
  }
  burger.addEventListener("click", function(){ setOpen(!nav.classList.contains("open")); });
  nav.querySelectorAll("a").forEach(function(a){ a.addEventListener("click", function(){ setOpen(false); }); });
  document.addEventListener("keydown", function(e){
    if (e.key === "Escape" && nav.classList.contains("open")){ setOpen(false); burger.focus(); }
  });
})();

/* Revelar elementos ao rolar (sem JS, tudo permanece visível) */
(function reveal(){
  const els = document.querySelectorAll(".rv");
  if (!("IntersectionObserver" in window) || !els.length) return;
  const io = new IntersectionObserver(function(entries){
    entries.forEach(function(x){
      if (x.isIntersecting){ x.target.classList.remove("rv-pending"); x.target.classList.add("in"); io.unobserve(x.target); }
    });
  }, { threshold: 0.08 });
  els.forEach(function(el){ el.classList.add("rv-pending"); io.observe(el); });
})();

/* Imagens com fallback: se não carregarem, mostra-se o placeholder */
document.querySelectorAll("img[data-remove-on-error]").forEach(function(img){
  function handleError(){ img.remove(); }
  img.addEventListener("error", handleError);
  if (img.complete && img.naturalWidth === 0 && img.loading !== "lazy") handleError();
});

/* Medição de cliques importantes (WhatsApp e navegação comercial) */
document.querySelectorAll("[data-wa]").forEach(function(a){
  a.addEventListener("click", function(){
    track("clic_whatsapp", { pack: a.dataset.wa, seccion: a.dataset.seccion || "", pagina: location.pathname });
  });
});
document.querySelectorAll("[data-track]").forEach(function(a){
  a.addEventListener("click", function(){ track("clic_site", { elemento: a.dataset.track, pagina: location.pathname }); });
});

/* Ano do rodapé */
const yearEl = document.getElementById("year");
if (yearEl) yearEl.textContent = new Date().getFullYear();
