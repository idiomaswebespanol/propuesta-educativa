/* =========================================================
   AGENDA DO ALUNO — Programas de Español
   ---------------------------------------------------------
   Esta aplicação é somente para o aluno:
   - lê a configuração efetiva via AgendaCore (painel local ou agenda-config.js)
   - mostra dias e horários livres no mês
   - registra a solicitação e gera a mensagem do WhatsApp

   Não há painel administrativo aqui. A configuração de horários
   fica no painel separado (admin.html), que na fase local salva
   no navegador e gera o agenda-config.js; na fase 2 gravará no
   Supabase.

   A interface só usa AgendaStore.list() e AgendaStore.create().
   Na fase 2, troca-se o adaptador por chamadas ao Supabase
   (com RLS e restrição de sobreposição no banco).
   ========================================================= */
(function(){
  "use strict";

  const Core = window.AgendaCore;
  if (!Core) return;
  const CFG = Core.loadConfig();
  if (!CFG) return;

  /* ---------- 0. Contexto vindo do site (?pacote=4|8|10 · ?servico=diagnostico) ---------- */
  const query = new URLSearchParams(window.location.search);
  const pkgNum = parseInt(query.get("pacote"), 10);
  const PACKAGE = [4, 8, 10].indexOf(pkgNum) !== -1 ? pkgNum : null;
  const REQUESTED_SERVICE = query.get("servico") || "";

  /* ---------- 1. Camada de dados (reservas no navegador) ---------- */
  const state = {
    viewYear: 0,
    viewMonth: 0,
    selectedDate: null,
    selectedSlot: null
  };

  function activeBookings(){
    return Core.listActiveBookings();
  }

  const AgendaStore = window.AgendaStore = {
    // Lista somente as reservas ativas, sem dados pessoais
    list: function(){
      return activeBookings().map(function(b){
        return { date: b.date, startMin: b.startMin, endMin: b.endMin, status: b.status };
      });
    },

    create: function(input){
      return Core.createBooking(CFG, input);
    }
  };

  /* ---------- 2. Textos derivados da configuração ---------- */
  const texts = Core.describe(CFG);

  /* ---------- 3. Interface ---------- */
  const els = {};
  function $(id){ return document.getElementById(id); }
  function prefersReducedMotion(){
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function isNarrow(){
    return window.matchMedia("(max-width: 880px)").matches;
  }
  function nowInZone(){ return Core.nowInZone(CFG); }
  function dayInfo(key, now, bookings){ return Core.dayInfo(CFG, key, now, bookings); }

  function firstSelectableInMonth(y, m0, now, bookings){
    const total = Core.daysInMonth(y, m0 + 1);
    for (let d = 1; d <= total; d++) {
      const key = Core.dateKeyFromParts(y, m0 + 1, d);
      const info = dayInfo(key, now, bookings);
      if (info.open && info.freeCount > 0) return key;
    }
    return null;
  }

  // Texto lido por leitores de tela (os números visíveis ficam aria-hidden)
  function dayAria(key, info, freeCount, takenCount, isToday){
    let tail;
    if (info.reason === "closed") tail = "fechado";
    else if (info.reason === "blocked") tail = "indisponível";
    else if (info.reason === "past") tail = "data passada";
    else if (info.reason === "far") tail = "fora do prazo de agendamento";
    else if (freeCount > 0) tail = freeCount + (freeCount === 1 ? " horário livre" : " horários livres");
    else if (takenCount > 0) tail = "lotado";
    else tail = "sem horários disponíveis";
    return (isToday ? "Hoje, " : "") + Core.formatLong(key) + ": " + tail;
  }

  function renderCalendar(){
    const now = nowInZone();
    const bookings = activeBookings();
    const nowP = Core.parseKey(now.key);

    els.calTitle.textContent = Core.capitalize(Core.MONTHS[state.viewMonth]) + " de " + state.viewYear;

    els.calPrev.disabled = state.viewYear * 12 + state.viewMonth <= nowP.y * 12 + (nowP.m - 1);
    let ny = state.viewYear, nm = state.viewMonth + 1;
    if (nm > 11) { nm = 0; ny++; }
    els.calNext.disabled = Core.dateKeyFromParts(ny, nm + 1, 1) > now.maxKey;
    els.calToday.disabled = state.viewYear === nowP.y && state.viewMonth === nowP.m - 1 && state.selectedDate === now.key;

    els.calGrid.textContent = "";
    const firstKey = Core.dateKeyFromParts(state.viewYear, state.viewMonth + 1, 1);
    const offset = (Core.weekdayOf(firstKey) + 6) % 7; // semana começa na segunda
    for (let i = 0; i < offset; i++) {
      const blank = document.createElement("div");
      blank.className = "day-blank";
      blank.setAttribute("aria-hidden", "true");
      els.calGrid.appendChild(blank);
    }
    const total = Core.daysInMonth(state.viewYear, state.viewMonth + 1);
    for (let d = 1; d <= total; d++) {
      const key = Core.dateKeyFromParts(state.viewYear, state.viewMonth + 1, d);
      const info = dayInfo(key, now, bookings);
      const freeCount = info.open ? info.freeCount : 0;
      const takenCount = info.open ? info.slots.filter(function(s){ return s.state === "taken"; }).length : 0;
      const selectable = info.open && freeCount > 0;
      const isToday = key === now.key;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "day";
      if (isToday) btn.classList.add("is-today");
      if (key === state.selectedDate) btn.classList.add("is-selected");
      if (!selectable) btn.classList.add((info.open && takenCount > 0) ? "is-full" : "is-off");
      btn.disabled = !selectable;
      if (selectable) btn.setAttribute("aria-pressed", String(key === state.selectedDate));
      const label = dayAria(key, info, freeCount, takenCount, isToday);
      btn.title = label;

      const sr = document.createElement("span");
      sr.className = "sr-only";
      sr.textContent = label;
      const num = document.createElement("span");
      num.className = "day-num";
      num.textContent = String(d);
      num.setAttribute("aria-hidden", "true");
      const meta = document.createElement("span");
      meta.className = "day-meta";
      meta.textContent = freeCount > 0 ? String(freeCount) : (takenCount > 0 ? "0" : "—");
      meta.setAttribute("aria-hidden", "true");
      btn.appendChild(sr);
      btn.appendChild(num);
      btn.appendChild(meta);

      btn.addEventListener("click", function(){ selectDay(key, true); });
      els.calGrid.appendChild(btn);
    }
  }

  function renderSlots(){
    const now = nowInZone();
    const bookings = activeBookings();
    const key = state.selectedDate;
    els.slots.textContent = "";

    if (!key) {
      els.dayTitle.textContent = "Escolha um dia";
      els.daySub.textContent = "Nenhum horário disponível neste mês. Veja o mês anterior ou o seguinte.";
      els.slotsEmpty.hidden = true;
      return;
    }
    const info = dayInfo(key, now, bookings);
    els.dayTitle.textContent = Core.capitalize(Core.formatLong(key));
    if (!info.open) {
      els.daySub.textContent = "Este dia não está disponível para agendamento.";
      els.slotsEmpty.hidden = false;
      els.slotsEmpty.textContent = "Escolha outro dia no calendário.";
      return;
    }
    const freeCount = info.freeCount;
    const breakText = (CFG.breaks || []).length
      ? " · pausa " + CFG.breaks.map(function(b){ return b.start + "–" + b.end; }).join(", ")
      : "";
    els.daySub.textContent = freeCount + " de " + info.slots.length + " horários livres · aula de " +
      CFG.durationMin + " min + " + CFG.bufferMin + " min de intervalo" + breakText;

    info.slots.forEach(function(s){
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "slot" + (s.state === "taken" ? " is-taken" : "");
      btn.disabled = s.state !== "free";
      btn.dataset.start = String(s.startMin);
      const range = Core.minToTime(s.startMin) + " – " + Core.minToTime(s.startMin + CFG.durationMin);
      const status = s.state === "free" ? "Livre" : (s.state === "taken" ? "Ocupado" : "Indisponível");
      const b = document.createElement("b");
      b.textContent = range;
      const sp = document.createElement("span");
      sp.textContent = status;
      btn.appendChild(b);
      btn.appendChild(sp);
      btn.addEventListener("click", function(){ selectSlot(s.startMin); });
      els.slots.appendChild(btn);
    });

    els.slotsEmpty.hidden = freeCount > 0;
    if (freeCount === 0) {
      els.slotsEmpty.textContent = info.slots.some(function(s){ return s.state === "taken"; })
        ? "Todos os horários deste dia já estão ocupados. Escolha outro dia no calendário."
        : "Os horários deste dia já passaram do prazo mínimo de antecedência. Escolha outro dia.";
    }
  }

  function hideSuccess(){ els.successBox.hidden = true; }
  function hideError(){
    els.bookingError.textContent = "";
    els.bookingError.classList.remove("show");
    els.bkName.removeAttribute("aria-invalid");
    els.bkContact.removeAttribute("aria-invalid");
  }
  function showError(msg, field){
    els.bookingError.textContent = msg;
    els.bookingError.classList.add("show");
    if (field === "name") { els.bkName.setAttribute("aria-invalid", "true"); els.bkName.focus(); }
    else if (field === "contact") { els.bkContact.setAttribute("aria-invalid", "true"); els.bkContact.focus(); }
  }

  function renderDayPanel(){
    state.selectedSlot = null;
    els.bookingBox.hidden = true;
    hideSuccess();
    hideError();
    renderSlots();
  }

  function scrollPanelOnMobile(target, block){
    if (!isNarrow()) return;
    target.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: block || "start" });
  }

  function selectDay(key, user){
    state.selectedDate = key;
    renderCalendar();
    renderDayPanel();
    if (user) {
      scrollPanelOnMobile(els.dayTitle, "start");
      els.dayTitle.focus({ preventScroll: true });
    }
  }

  function currentService(){
    return CFG.services.find(function(s){ return s.id === els.bkService.value; }) || CFG.services[0];
  }

  function renderContext(){
    const box = $("agendaContext");
    if (!box) return;
    const svc = currentService();
    let text = "";
    let backHref = "index.html#pacotes";
    let backLabel = "Voltar aos pacotes";
    if (PACKAGE !== null && svc && svc.id === "aula") {
      text = "Pacote escolhido: " + PACKAGE + " aulas. O pacote vai junto na sua solicitação.";
    } else if (svc && svc.id === "diagnostico") {
      text = "Serviço escolhido: Diagnóstico de nível (45 min).";
      backHref = "teste.html#diagnostico";
      backLabel = "Ver detalhes do diagnóstico";
    }
    box.textContent = "";
    if (!text) { box.hidden = true; return; }
    const span = document.createElement("span");
    span.textContent = text;
    const link = document.createElement("a");
    link.href = backHref;
    link.textContent = backLabel;
    box.appendChild(span);
    box.appendChild(link);
    box.hidden = false;
  }

  function updateSlotSummary(){
    if (!state.selectedDate || state.selectedSlot === null) return;
    const svc = currentService();
    els.slotSummary.textContent = Core.capitalize(Core.formatLong(state.selectedDate)) + " · " +
      Core.minToTime(state.selectedSlot) + " às " + Core.minToTime(state.selectedSlot + svc.durationMin) +
      " (" + svc.name + ")";
  }

  function selectSlot(startMin){
    state.selectedSlot = startMin;
    hideSuccess();
    hideError();
    updateSlotSummary();
    els.bookingBox.hidden = false;
    els.bookingTitle.focus({ preventScroll: true });
    els.bookingBox.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "nearest" });
  }

  function showSuccess(booking){
    els.bookingBox.hidden = true;
    state.selectedSlot = null;
    els.successTitle.textContent = "Solicitação enviada!";
    els.successText.textContent = booking.serviceName + " · " + Core.formatLong(booking.date) + " · " +
      Core.minToTime(booking.startMin) + " às " + Core.minToTime(booking.endMin) + " (horário de Brasília). Nome: " +
      booking.name + ". A vaga fica pendente até a confirmação do Jonathan pelo WhatsApp.";

    const number = (window.CONFIG && window.CONFIG.WHATSAPP_NUMBER) || "";
    const lines = [
      "Olá, Jonathan! Quero confirmar minha solicitação de agendamento pelo site.",
      "Serviço: " + booking.serviceName,
      "Data: " + Core.formatLong(booking.date),
      "Horário: " + Core.minToTime(booking.startMin) + " às " + Core.minToTime(booking.endMin) + " (horário de Brasília)",
      "Nome: " + booking.name
    ];
    if (booking.note) lines.push("Observação: " + booking.note);
    lines.push("[origem: agenda-local]");
    els.successWhats.href = "https://wa.me/" + encodeURIComponent(number) + "?text=" + encodeURIComponent(lines.join("\n"));

    els.successBox.hidden = false;
    els.successBox.focus({ preventScroll: true });
    els.successBox.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "nearest" });

    if (typeof window.track === "function") {
      window.track("agenda_reserva_criada", { service: booking.serviceId, date: booking.date, start: Core.minToTime(booking.startMin) });
    }
  }

  function changeMonth(delta){
    let y = state.viewYear, m = state.viewMonth + delta;
    if (m < 0) { m = 11; y--; }
    if (m > 11) { m = 0; y++; }
    state.viewYear = y;
    state.viewMonth = m;
    const now = nowInZone();
    const bookings = activeBookings();
    const sp = state.selectedDate ? Core.parseKey(state.selectedDate) : null;
    if (!sp || sp.y !== y || sp.m - 1 !== m) {
      state.selectedDate = firstSelectableInMonth(y, m, now, bookings);
    }
    renderCalendar();
    renderDayPanel();
  }

  function goToday(){
    const now = nowInZone();
    const p = Core.parseKey(now.key);
    state.viewYear = p.y;
    state.viewMonth = p.m - 1;
    const info = dayInfo(now.key, now, activeBookings());
    state.selectedDate = (info.open && info.freeCount > 0) ? now.key : firstSelectableInMonth(p.y, p.m - 1, now, activeBookings());
    renderCalendar();
    renderDayPanel();
  }

  function bindEvents(){
    els.calPrev.addEventListener("click", function(){ if (!els.calPrev.disabled) changeMonth(-1); });
    els.calNext.addEventListener("click", function(){ if (!els.calNext.disabled) changeMonth(1); });
    els.calToday.addEventListener("click", function(){ if (!els.calToday.disabled) goToday(); });

    els.bkService.addEventListener("change", function(){ updateSlotSummary(); renderContext(); });
    els.bkName.addEventListener("input", hideError);
    els.bkContact.addEventListener("input", hideError);

    els.bookingForm.addEventListener("submit", function(e){
      e.preventDefault();
      hideError();
      if (state.selectedDate === null || state.selectedSlot === null) { renderDayPanel(); return; }
      const pkgNote = (PACKAGE !== null && els.bkService.value === "aula")
        ? "Pacote de " + PACKAGE + " aulas"
        : "";
      const userNote = els.bkNote.value.trim();
      const note = [pkgNote, userNote].filter(Boolean).join(" · ");
      const res = AgendaStore.create({
        date: state.selectedDate,
        startMin: state.selectedSlot,
        serviceId: els.bkService.value,
        name: els.bkName.value,
        contact: els.bkContact.value,
        note: note
      });
      if (!res.ok) {
        showError(res.error, res.field);
        if (!res.field) { renderCalendar(); renderSlots(); }
        return;
      }
      const booking = res.booking;
      els.bookingForm.reset();
      hideError();
      renderCalendar();
      renderSlots();
      showSuccess(booking);
    });

    els.bkCancel.addEventListener("click", function(){
      state.selectedSlot = null;
      els.bookingBox.hidden = true;
      hideError();
      els.dayTitle.focus({ preventScroll: true });
      scrollPanelOnMobile(els.dayTitle, "start");
    });

    els.successAnother.addEventListener("click", function(){
      hideSuccess();
      state.selectedSlot = null;
      renderSlots();
      els.dayTitle.focus({ preventScroll: true });
      scrollPanelOnMobile(els.dayTitle, "start");
    });

    els.successWhats.addEventListener("click", function(){
      if (typeof window.track === "function") {
        window.track("clic_whatsapp", { pack: "agenda", seccion: "agenda-local", pagina: location.pathname });
      }
    });
  }

  function initElements(){
    els.calTitle = $("calTitle");
    els.calPrev = $("calPrev");
    els.calNext = $("calNext");
    els.calToday = $("calToday");
    els.calGrid = $("calGrid");
    els.dayTitle = $("dayTitle");
    els.daySub = $("daySub");
    els.slots = $("slots");
    els.slotsEmpty = $("slotsEmpty");
    els.bookingBox = $("bookingBox");
    els.bookingTitle = $("bookingTitle");
    els.bookingForm = $("bookingForm");
    els.bookingError = $("bookingError");
    els.slotSummary = $("slotSummary");
    els.bkService = $("bkService");
    els.bkName = $("bkName");
    els.bkContact = $("bkContact");
    els.bkNote = $("bkNote");
    els.bkCancel = $("bkCancel");
    els.successBox = $("successBox");
    els.successTitle = $("successTitle");
    els.successText = $("successText");
    els.successWhats = $("successWhats");
    els.successAnother = $("successAnother");
    els.ruleDays = $("ruleDays");
    els.ruleHours = $("ruleHours");
    els.ruleBreak = $("ruleBreak");
    els.ruleSlots = $("ruleSlots");
    els.ruleCount = $("ruleCount");
    els.hintDuration = $("hintDuration");
    els.hintBuffer = $("hintBuffer");
  }

  function init(){
    initElements();

    // Textos das regras sempre derivados da configuração efetiva
    els.ruleDays.textContent = texts.days;
    els.ruleHours.textContent = texts.hours;
    els.ruleBreak.textContent = texts.breaks;
    els.ruleSlots.textContent = texts.daySlots;
    els.ruleCount.textContent = texts.slotCount;
    els.hintDuration.textContent = String(CFG.durationMin);
    els.hintBuffer.textContent = String(CFG.bufferMin);

    const now = nowInZone();
    const p = Core.parseKey(now.key);
    state.viewYear = p.y;
    state.viewMonth = p.m - 1;

    CFG.services.forEach(function(svc){
      const opt = document.createElement("option");
      opt.value = svc.id;
      opt.textContent = svc.name + " — " + (svc.detail || svc.durationMin + " min");
      els.bkService.appendChild(opt);
    });

    if (REQUESTED_SERVICE && CFG.services.some(function(s){ return s.id === REQUESTED_SERVICE; })) {
      els.bkService.value = REQUESTED_SERVICE;
    } else if (PACKAGE !== null && CFG.services.some(function(s){ return s.id === "aula"; })) {
      els.bkService.value = "aula";
    }
    renderContext();

    const bookings = activeBookings();
    const todayInfo = dayInfo(now.key, now, bookings);
    state.selectedDate = (todayInfo.open && todayInfo.freeCount > 0)
      ? now.key
      : firstSelectableInMonth(p.y, p.m - 1, now, bookings);

    bindEvents();
    renderCalendar();
    renderDayPanel();
  }

  init();
})();
