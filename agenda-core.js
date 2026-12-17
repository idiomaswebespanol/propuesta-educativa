/* =========================================================
   NÚCLEO COMPARTILHADO DA AGENDA — Programas de Español
   ---------------------------------------------------------
   Usado pela página do aluno (agenda.js) e pelo painel
   administrativo (admin.js):
   - leitura, validação e exportação da configuração
   - cálculo de horários e disponibilidade
   - armazenamento local das reservas

   Fase 1 (sem servidor): configuração e reservas vivem no
   localStorage do navegador. Na fase 2 (Supabase), basta trocar
   as funções de leitura/gravação por chamadas ao banco mantendo
   esta mesma interface.
   ========================================================= */
(function(){
  "use strict";

  const CONFIG_KEY = "jm_agenda_config_v1";
  const STORE_KEY = "jm_agenda_v1";

  const WEEKDAYS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
  const WEEKDAYS_LABEL = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
  const WEEKDAYS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const BOOKING_STATUS = ["pending", "confirmed", "cancelled"];

  let memoryConfigFallback = null;
  let memoryBookingsFallback = null;
  let formatterTz = null;
  let formatter = null;

  /* ---------- 1. Utilidades de data e hora ---------- */
  function pad(n){ return String(n).padStart(2, "0"); }
  function clone(value){ return JSON.parse(JSON.stringify(value)); }
  function toMin(hhmm){
    const parts = String(hhmm).split(":");
    return Number(parts[0]) * 60 + Number(parts[1]);
  }
  function minToTime(min){ return pad(Math.floor(min / 60)) + ":" + pad(min % 60); }
  function isTime(value){
    return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  }
  function capitalize(text){ return text ? text.charAt(0).toUpperCase() + text.slice(1) : text; }

  function dateKeyFromParts(y, m, d){ return y + "-" + pad(m) + "-" + pad(d); }
  function parseKey(key){
    const p = String(key).split("-").map(Number);
    return { y: p[0], m: p[1], d: p[2] };
  }
  function daysInMonth(y, m){
    // m de 1 a 12
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
  }
  function isValidKey(key){
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(key))) return false;
    const p = parseKey(key);
    if (p.m < 1 || p.m > 12) return false;
    return p.d >= 1 && p.d <= daysInMonth(p.y, p.m);
  }
  function keyToUTC(key, minutes){
    const p = parseKey(key);
    return Date.UTC(p.y, p.m - 1, p.d, 0, 0) + (minutes || 0) * 60000;
  }
  function addDays(key, n){
    const p = parseKey(key);
    const dt = new Date(Date.UTC(p.y, p.m - 1, p.d + n));
    return dateKeyFromParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }
  function weekdayOf(key){
    const p = parseKey(key);
    return new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
  }
  function formatLong(key){
    const p = parseKey(key);
    return WEEKDAYS[weekdayOf(key)] + ", " + p.d + " de " + MONTHS[p.m - 1];
  }
  function formatShortDate(key){
    const p = parseKey(key);
    return pad(p.d) + "/" + pad(p.m) + "/" + p.y;
  }

  /* ---------- 2. Configuração ---------- */
  function defaultConfig(){
    const def = window.AGENDA_CONFIG_DEFAULT || window.AGENDA_CONFIG;
    return def ? clone(def) : null;
  }

  function normalizeConfig(cfg){
    cfg = cfg || {};
    const windows = {};
    for (let d = 0; d < 7; d++) {
      const ranges = Array.isArray(cfg.windows && cfg.windows[d]) ? cfg.windows[d] : [];
      windows[d] = ranges.map(function(r){
        return { start: String((r && r.start) || ""), end: String((r && r.end) || "") };
      });
    }
    const breaks = (Array.isArray(cfg.breaks) ? cfg.breaks : []).map(function(b){
      return { start: String((b && b.start) || ""), end: String((b && b.end) || "") };
    });
    const blockedDates = (Array.isArray(cfg.blockedDates) ? cfg.blockedDates : [])
      .map(function(k){ return String(k); })
      .filter(function(k, i, arr){ return arr.indexOf(k) === i; })
      .sort();
    const services = (Array.isArray(cfg.services) ? cfg.services : []).map(function(s){
      s = s || {};
      return {
        id: String(s.id || "").trim().toLowerCase(),
        name: String(s.name || "").trim(),
        durationMin: Number(s.durationMin),
        detail: String(s.detail == null ? "" : s.detail).trim()
      };
    });
    return {
      timezone: String(cfg.timezone || "").trim() || "America/Sao_Paulo",
      leadTimeHours: Number(cfg.leadTimeHours),
      horizonDays: Number(cfg.horizonDays),
      durationMin: Number(cfg.durationMin),
      bufferMin: Number(cfg.bufferMin),
      breaks: breaks,
      windows: windows,
      blockedDates: blockedDates,
      services: services
    };
  }

  function isValidTimezone(tz){
    if (!tz || typeof tz !== "string") return false;
    try {
      new Intl.DateTimeFormat("en-CA", { timeZone: tz });
      return true;
    } catch (e) {
      return false;
    }
  }

  function validateConfig(cfg){
    const errors = [];
    if (!cfg || typeof cfg !== "object") return ["Configuração inválida."];

    if (!isValidTimezone(cfg.timezone)) errors.push("Fuso horário inválido. Use, por exemplo, America/Sao_Paulo.");

    function checkInt(label, value, min, max){
      const n = Number(value);
      if (!Number.isInteger(n) || n < min || n > max) {
        errors.push(label + " deve ser um número inteiro entre " + min + " e " + max + ".");
      }
    }
    checkInt("Antecedência mínima (horas)", cfg.leadTimeHours, 0, 168);
    checkInt("Prazo de agendamento (dias)", cfg.horizonDays, 1, 365);
    checkInt("Duração da aula (min)", cfg.durationMin, 15, 240);
    checkInt("Intervalo entre aulas (min)", cfg.bufferMin, 0, 240);

    const windows = cfg.windows || {};
    for (let d = 0; d < 7; d++) {
      const ranges = windows[d] || [];
      if (!Array.isArray(ranges)) { errors.push("Franjas inválidas para " + WEEKDAYS_LABEL[d] + "."); continue; }
      ranges.forEach(function(r, i){
        if (!isTime(r && r.start) || !isTime(r && r.end)) {
          errors.push(WEEKDAYS_LABEL[d] + ": franja " + (i + 1) + " com horário inválido.");
          return;
        }
        if (toMin(r.end) <= toMin(r.start)) {
          errors.push(WEEKDAYS_LABEL[d] + ": a franja " + (i + 1) + " precisa terminar depois de começar.");
        }
      });
    }

    (cfg.breaks || []).forEach(function(b, i){
      if (!isTime(b && b.start) || !isTime(b && b.end)) {
        errors.push("Pausa " + (i + 1) + ": horário inválido.");
      } else if (toMin(b.end) <= toMin(b.start)) {
        errors.push("Pausa " + (i + 1) + ": precisa terminar depois de começar.");
      }
    });

    const blocked = cfg.blockedDates || [];
    if (!Array.isArray(blocked)) errors.push("Lista de datas bloqueadas inválida.");
    else blocked.forEach(function(k){
      if (!isValidKey(k)) errors.push("Data bloqueada inválida: " + k + ".");
    });

    const services = cfg.services || [];
    if (!Array.isArray(services) || services.length === 0) {
      errors.push("Cadastre pelo menos um serviço.");
    } else {
      const ids = {};
      const maxDuration = Number(cfg.durationMin);
      services.forEach(function(s, i){
        const label = "Serviço " + (i + 1);
        const id = String((s && s.id) || "").trim();
        if (!/^[a-z0-9][a-z0-9_-]{0,29}$/.test(id)) {
          errors.push(label + ": o identificador deve usar apenas letras minúsculas, números, hífen ou sublinhado (até 30 caracteres).");
        } else if (ids[id]) {
          errors.push("Identificador de serviço repetido: " + id + ".");
        } else {
          ids[id] = true;
        }
        const name = String((s && s.name) || "").trim();
        if (name.length < 2 || name.length > 80) errors.push(label + ": informe um nome de 2 a 80 caracteres.");
        const dur = Number(s && s.durationMin);
        if (!Number.isInteger(dur) || dur < 5 || dur > 480) {
          errors.push(label + ": a duração deve ser um número inteiro entre 5 e 480 minutos.");
        } else if (Number.isInteger(maxDuration) && maxDuration >= 15 && maxDuration <= 240 && dur > maxDuration) {
          errors.push(label + ": a duração não pode ser maior que a duração padrão da aula (" + maxDuration + " min).");
        }
        if (s && s.detail != null && String(s.detail).length > 80) {
          errors.push(label + ": o detalhe pode ter até 80 caracteres.");
        }
      });
    }

    if (errors.length === 0) {
      if (openWeekdays(cfg).length === 0) {
        errors.push("Abra pelo menos um dia da semana com uma franja de horário.");
      } else if (!openWeekdays(cfg).some(function(d){ return slotsForWeekday(cfg, d).length > 0; })) {
        errors.push("Com estas franjas, duração e intervalos nenhum horário é gerado. Ajuste os horários ou a duração.");
      }
    }
    return errors;
  }

  function readConfigRaw(){
    try { return window.localStorage.getItem(CONFIG_KEY); }
    catch (e) { return memoryConfigFallback; }
  }

  // Retorna a configuração efetiva e de onde ela veio: "local" (painel) ou "file" (agenda-config.js)
  function loadConfigState(){
    const base = defaultConfig();
    const raw = readConfigRaw();
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        const candidate = parsed && parsed.config ? parsed.config : parsed;
        if (validateConfig(candidate).length === 0) {
          return {
            config: normalizeConfig(candidate),
            source: "local",
            savedAt: (parsed && typeof parsed.savedAt === "string") ? parsed.savedAt : ""
          };
        }
      } catch (e) { /* override inválido: ignora e usa o arquivo */ }
    }
    return { config: base ? normalizeConfig(base) : null, source: "file", savedAt: "" };
  }

  function loadConfig(){
    const st = loadConfigState();
    return st.config;
  }

  function saveConfig(cfg){
    const errors = validateConfig(cfg);
    if (errors.length) return { ok: false, errors: errors };
    const clean = normalizeConfig(cfg);
    const savedAt = new Date().toISOString();
    const payload = JSON.stringify({ version: 1, savedAt: savedAt, config: clean }, null, 2);
    try {
      window.localStorage.setItem(CONFIG_KEY, payload);
      memoryConfigFallback = payload;
      return { ok: true, config: clean, savedAt: savedAt };
    } catch (e) {
      return { ok: false, errors: ["Não foi possível salvar neste navegador (armazenamento indisponível)."] };
    }
  }

  function resetConfig(){
    memoryConfigFallback = null;
    try { window.localStorage.removeItem(CONFIG_KEY); } catch (e) { /* nada a limpar */ }
  }

  function exportConfigJS(cfg){
    const clean = normalizeConfig(cfg);
    const json = JSON.stringify(clean, null, 2);
    return [
      "/* =========================================================",
      "   CONFIGURAÇÃO DA AGENDA — gerada pelo painel administrativo",
      "   ---------------------------------------------------------",
      "   Para publicar: substitua o conteúdo de agenda-config.js",
      "   por este arquivo e envie ao site.",
      "   ========================================================= */",
      "window.AGENDA_CONFIG_DEFAULT = " + json + ";",
      "",
      "// Compatibilidade: a configuração efetiva é lida via AgendaCore.loadConfig()",
      "window.AGENDA_CONFIG = window.AGENDA_CONFIG_DEFAULT;",
      ""
    ].join("\n");
  }

  /* ---------- 3. Geração de horários e disponibilidade ---------- */
  function openWeekdays(cfg){
    return [0, 1, 2, 3, 4, 5, 6].filter(function(d){ return (cfg.windows[d] || []).length > 0; });
  }

  function slotsForWeekday(cfg, weekday){
    const wins = cfg.windows[weekday] || [];
    const breaks = (cfg.breaks || []).map(function(b){ return { start: toMin(b.start), end: toMin(b.end) }; });
    const out = [];
    wins.forEach(function(w){
      const winEnd = toMin(w.end);
      let cursor = toMin(w.start);
      let guard = 0;
      while (cursor + cfg.durationMin <= winEnd && guard++ < 60) {
        const s = cursor, e = cursor + cfg.durationMin;
        const hit = breaks.find(function(b){ return s < b.end && e > b.start; });
        if (hit) { cursor = hit.end; continue; }
        if (!out.some(function(x){ return x.startMin === s; })) out.push({ startMin: s, endMin: e });
        cursor = e + cfg.bufferMin;
      }
    });
    return out.sort(function(a, b){ return a.startMin - b.startMin; });
  }

  function isBlockedDate(cfg, key){
    return (cfg.blockedDates || []).indexOf(key) !== -1;
  }

  // "Agora" no fuso configurado, sem depender do fuso do aparelho do visitante
  function nowInZone(cfg){
    if (formatterTz !== cfg.timezone) {
      formatterTz = cfg.timezone;
      formatter = new Intl.DateTimeFormat("en-CA", {
        timeZone: cfg.timezone, year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23"
      });
    }
    const parts = {};
    formatter.formatToParts(new Date()).forEach(function(p){ if (p.type !== "literal") parts[p.type] = p.value; });
    const key = parts.year + "-" + parts.month + "-" + parts.day;
    return {
      key: key,
      minutes: Number(parts.hour) * 60 + Number(parts.minute),
      maxKey: addDays(key, cfg.horizonDays)
    };
  }

  function dayInfo(cfg, key, now, bookings){
    const baseSlots = slotsForWeekday(cfg, weekdayOf(key));
    if (!baseSlots.length) return { open: false, reason: "closed", slots: [], freeCount: 0 };
    if (isBlockedDate(cfg, key)) return { open: false, reason: "blocked", slots: [], freeCount: 0 };
    if (key < now.key) return { open: false, reason: "past", slots: [], freeCount: 0 };
    if (key > now.maxKey) return { open: false, reason: "far", slots: [], freeCount: 0 };
    const nowWall = keyToUTC(now.key, now.minutes);
    const leadMs = cfg.leadTimeHours * 3600000;
    const slots = baseSlots.map(function(s){
      let state = "free";
      if (keyToUTC(key, s.startMin) - nowWall < leadMs) state = "lead";
      else if (bookings.some(function(b){ return b.date === key && s.startMin < b.endMin && b.startMin < s.endMin; })) state = "taken";
      return { startMin: s.startMin, endMin: s.endMin, state: state };
    });
    const freeCount = slots.filter(function(s){ return s.state === "free"; }).length;
    return { open: true, reason: null, slots: slots, freeCount: freeCount };
  }

  /* ---------- 4. Textos derivados da configuração ---------- */
  function describeDays(cfg){
    const open = openWeekdays(cfg);
    if (!open.length) return "Sem dias disponíveis";
    if (open.length === 7) return "Todos os dias";
    const weekdaysOnly = open.length === 5 && [1, 2, 3, 4, 5].every(function(d){ return open.indexOf(d) !== -1; });
    if (weekdaysOnly) return "Segunda a sexta";
    return open.map(function(d){ return WEEKDAYS_SHORT[d]; }).join(", ");
  }
  function describeHours(cfg){
    let minStart = 1441, maxEnd = -1;
    openWeekdays(cfg).forEach(function(d){
      (cfg.windows[d] || []).forEach(function(w){
        const s = toMin(w.start), e = toMin(w.end);
        if (s < minStart) minStart = s;
        if (e > maxEnd) maxEnd = e;
      });
    });
    return maxEnd < 0 ? "—" : minToTime(minStart) + " às " + minToTime(maxEnd);
  }
  function describeBreaks(cfg){
    const list = (cfg.breaks || []).map(function(b){ return b.start + " às " + b.end; });
    return list.length ? list.join(" · ") : "Sem pausa";
  }
  function describeDaySlots(cfg){
    const open = openWeekdays(cfg);
    if (!open.length) return "—";
    const signature = function(d){ return slotsForWeekday(cfg, d).map(function(s){ return s.startMin; }).join(","); };
    const first = signature(open[0]);
    const same = open.every(function(d){ return signature(d) === first; });
    if (!same) return "Variam conforme o dia";
    return slotsForWeekday(cfg, open[0]).map(function(s){ return minToTime(s.startMin); }).join(" · ");
  }
  function describeSlotCount(cfg){
    const open = openWeekdays(cfg);
    if (!open.length) return "Sem horários disponíveis.";
    const counts = open.map(function(d){ return slotsForWeekday(cfg, d).length; });
    const max = Math.max.apply(null, counts);
    const same = counts.every(function(c){ return c === max; });
    if (!same) return "Horários conforme o dia.";
    return max + (max === 1 ? " horário por dia." : " horários por dia.");
  }

  function describe(cfg){
    return {
      days: describeDays(cfg),
      hours: describeHours(cfg),
      breaks: describeBreaks(cfg),
      daySlots: describeDaySlots(cfg),
      slotCount: describeSlotCount(cfg)
    };
  }

  /* ---------- 5. Reservas no armazenamento local ---------- */
  function makeId(){
    return "b_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }
  function readRawBookings(){
    try { return window.localStorage.getItem(STORE_KEY); }
    catch (e) { return memoryBookingsFallback; }
  }
  function writeRawBookings(text){
    memoryBookingsFallback = text;
    try { window.localStorage.setItem(STORE_KEY, text); return true; }
    catch (e) { return false; }
  }

  // Aceita reservas antigas (mesmo que o serviço já não exista na configuração)
  function sanitizeBooking(b){
    if (!b || typeof b !== "object") return null;
    const date = String(b.date || "");
    if (!isValidKey(date)) return null;
    const startMin = Number(b.startMin), endMin = Number(b.endMin);
    if (!Number.isInteger(startMin) || !Number.isInteger(endMin) || startMin < 0 || endMin > 1440 || endMin <= startMin) return null;
    const status = BOOKING_STATUS.indexOf(b.status) !== -1 ? b.status : "pending";
    return {
      id: (typeof b.id === "string" && b.id) ? b.id.slice(0, 40) : makeId(),
      serviceId: String(b.serviceId || "servico").slice(0, 30),
      serviceName: String(b.serviceName || "Serviço").slice(0, 80),
      date: date,
      startMin: startMin,
      endMin: endMin,
      name: String(b.name || "").slice(0, 80),
      contact: String(b.contact || "").slice(0, 30),
      note: String(b.note || "").slice(0, 300),
      status: status,
      createdAt: typeof b.createdAt === "string" ? b.createdAt : new Date().toISOString(),
      updatedAt: typeof b.updatedAt === "string" ? b.updatedAt : ""
    };
  }

  function readBookings(){
    const raw = readRawBookings();
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      const arr = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.bookings) ? parsed.bookings : []);
      return arr.map(sanitizeBooking).filter(Boolean);
    } catch (e) { return []; }
  }

  function writeBookings(bookings){
    const payload = JSON.stringify({
      version: 1,
      savedAt: new Date().toISOString(),
      bookings: bookings
    }, null, 2);
    return writeRawBookings(payload);
  }

  function listActiveBookings(){
    return readBookings().filter(function(b){ return b.status !== "cancelled"; });
  }

  function createBooking(cfg, input){
    input = input || {};
    const svc = cfg.services.find(function(s){ return s.id === input.serviceId; });
    if (!svc) return { ok: false, error: "Serviço inválido." };
    const now = nowInZone(cfg);
    const date = String(input.date || "");
    if (!isValidKey(date) || date < now.key) return { ok: false, error: "Data inválida. Escolha um dia no calendário." };
    if (date > now.maxKey) return { ok: false, error: "Esta data está fora do prazo de agendamento." };

    const all = readBookings();
    const active = all.filter(function(b){ return b.status !== "cancelled"; });
    const info = dayInfo(cfg, date, now, active);
    const startMin = Number(input.startMin);
    const slot = info.slots.find(function(s){ return s.startMin === startMin; });
    if (!slot) return { ok: false, error: "Este horário não existe na agenda. Escolha outro." };
    if (slot.state === "taken") return { ok: false, error: "Este horário acabou de ser ocupado. Escolha outro, por favor." };
    if (slot.state === "lead") return { ok: false, error: "Este horário está dentro da antecedência mínima de " + cfg.leadTimeHours + " h." };

    const name = String(input.name || "").trim();
    const contactRaw = String(input.contact || "").trim();
    const digits = contactRaw.replace(/\D/g, "");
    if (name.length < 2) return { ok: false, error: "Informe seu nome para a reserva.", field: "name" };
    if (digits.length < 10 || digits.length > 13) return { ok: false, error: "Informe um WhatsApp válido com DDD (ex.: 11 91234-5678).", field: "contact" };

    const booking = {
      id: makeId(),
      serviceId: svc.id,
      serviceName: svc.name,
      date: date,
      startMin: startMin,
      endMin: startMin + svc.durationMin,
      name: name.slice(0, 80),
      contact: contactRaw.slice(0, 30),
      note: String(input.note || "").trim().slice(0, 300),
      status: "pending",
      createdAt: new Date().toISOString(),
      updatedAt: ""
    };
    all.push(booking);
    writeBookings(all);
    return { ok: true, booking: booking };
  }

  /* ---------- 6. Operações do painel administrativo ---------- */
  function setBookingStatus(id, status){
    if (BOOKING_STATUS.indexOf(status) === -1) return { ok: false, error: "Status inválido." };
    const list = readBookings();
    const booking = list.find(function(b){ return b.id === id; });
    if (!booking) return { ok: false, error: "Reserva não encontrada." };
    booking.status = status;
    booking.updatedAt = new Date().toISOString();
    writeBookings(list);
    return { ok: true, booking: booking };
  }

  function deleteBooking(id){
    const list = readBookings();
    const next = list.filter(function(b){ return b.id !== id; });
    if (next.length === list.length) return { ok: false, error: "Reserva não encontrada." };
    writeBookings(next);
    return { ok: true };
  }

  function clearBookings(){
    writeBookings([]);
    return { ok: true };
  }

  function exportBookingsJSON(){
    return JSON.stringify({
      version: 1,
      exportedAt: new Date().toISOString(),
      bookings: readBookings()
    }, null, 2);
  }

  function storageOk(){
    try {
      const key = "__jm_agenda_test__";
      window.localStorage.setItem(key, "1");
      window.localStorage.removeItem(key);
      return true;
    } catch (e) { return false; }
  }

  window.AgendaCore = {
    CONFIG_KEY: CONFIG_KEY,
    STORE_KEY: STORE_KEY,
    WEEKDAYS: WEEKDAYS,
    WEEKDAYS_LABEL: WEEKDAYS_LABEL,
    WEEKDAYS_SHORT: WEEKDAYS_SHORT,
    MONTHS: MONTHS,
    clone: clone,
    toMin: toMin,
    minToTime: minToTime,
    isTime: isTime,
    capitalize: capitalize,
    dateKeyFromParts: dateKeyFromParts,
    parseKey: parseKey,
    daysInMonth: daysInMonth,
    isValidKey: isValidKey,
    keyToUTC: keyToUTC,
    addDays: addDays,
    weekdayOf: weekdayOf,
    formatLong: formatLong,
    formatShortDate: formatShortDate,
    defaultConfig: defaultConfig,
    normalizeConfig: normalizeConfig,
    validateConfig: validateConfig,
    loadConfigState: loadConfigState,
    loadConfig: loadConfig,
    saveConfig: saveConfig,
    resetConfig: resetConfig,
    exportConfigJS: exportConfigJS,
    openWeekdays: openWeekdays,
    slotsForWeekday: slotsForWeekday,
    isBlockedDate: isBlockedDate,
    nowInZone: nowInZone,
    dayInfo: dayInfo,
    describe: describe,
    readBookings: readBookings,
    writeBookings: writeBookings,
    listActiveBookings: listActiveBookings,
    createBooking: createBooking,
    setBookingStatus: setBookingStatus,
    deleteBooking: deleteBooking,
    clearBookings: clearBookings,
    exportBookingsJSON: exportBookingsJSON,
    storageOk: storageOk
  };
})();
