/* =========================================================
   PAINEL ADMINISTRATIVO — Programas de Español
   ---------------------------------------------------------
   Protótipo local (sem Supabase):
   - edita a configuração da agenda e salva no localStorage
     deste navegador (chave jm_agenda_config_v1)
   - gera o arquivo agenda-config.js para publicar no site
   - lista e gerencia as reservas locais (jm_agenda_v1)

   Na fase 2, as funções de AgendaCore (loadConfigState,
   saveConfig, readBookings, setBookingStatus...) passam a
   chamar o Supabase, mantendo esta interface.
   ========================================================= */
(function(){
  "use strict";

  const Core = window.AgendaCore;
  if (!Core) return;

  const state = {
    draft: null,
    savedConfig: null,
    source: "file",
    savedAt: "",
    savedWindows: {}
  };

  function $(id){ return document.getElementById(id); }

  // Cria elementos com textContent (nunca innerHTML) para dados digitados pelo usuário
  function el(tag, attrs, text){
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function(k){
        const v = attrs[k];
        if (v === false || v == null) return;
        if (k === "class") node.className = v;
        else if (k === "dataset") Object.keys(v).forEach(function(d){ node.dataset[d] = v[d]; });
        else if (v === true) node.setAttribute(k, "");
        else node.setAttribute(k, v);
      });
    }
    if (text != null) node.textContent = text;
    return node;
  }

  // Botão só com ícone: o nome acessível fica no texto .sr-only (o "✕" visível é aria-hidden)
  function iconButton(label, title, data){
    const btn = el("button", { type: "button", class: "icon-btn", title: title, dataset: data });
    btn.appendChild(el("span", { class: "icon-glyph", "aria-hidden": "true" }, "✕"));
    btn.appendChild(el("span", { class: "sr-only" }, label));
    return btn;
  }

  /* =====================================================
     1. Configuração: renderização e edição
     ===================================================== */
  function renderAllConfig(){
    renderGeneral();
    renderWindows();
    renderBreaks();
    renderServices();
    renderBlocked();
    refreshConfigUI();
  }

  function renderGeneral(){
    $("cfgDuration").value = String(state.draft.durationMin);
    $("cfgBuffer").value = String(state.draft.bufferMin);
    $("cfgLead").value = String(state.draft.leadTimeHours);
    $("cfgHorizon").value = String(state.draft.horizonDays);
    $("tzLabel").textContent = state.draft.timezone || "America/Sao_Paulo";
  }

  function bindGeneral(){
    const map = { cfgDuration: "durationMin", cfgBuffer: "bufferMin", cfgLead: "leadTimeHours", cfgHorizon: "horizonDays" };
    Object.keys(map).forEach(function(id){
      const input = $(id);
      input.addEventListener("input", function(){
        const prev = Number(state.draft[map[id]]);
        const next = Number(input.value);
        state.draft[map[id]] = next;
        // Ao mudar a duração padrão, acompanha os serviços que tinham a duração anterior
        if (id === "cfgDuration" && Number.isInteger(next) && next >= 15 && next <= 240) {
          let changed = false;
          state.draft.services.forEach(function(svc){
            if (Number(svc.durationMin) === prev && prev !== next) {
              svc.durationMin = next;
              // Mantém coerente o detalhe quando ele começa com "NN min" (ex.: "60 min · R$ 50")
              const m = typeof svc.detail === "string" ? svc.detail.match(/^\s*(\d+)\s*min\b/) : null;
              if (m && Number(m[1]) === prev) svc.detail = svc.detail.replace(/^\s*\d+\s*min\b/, next + " min");
              changed = true;
            }
          });
          if (changed) renderServices();
        }
        refreshConfigUI();
      });
    });
  }

  function normalizeForCompare(cfg){ return JSON.stringify(Core.normalizeConfig(cfg)); }

  function updateSourceBadge(){
    const src = $("configSource");
    if (state.source === "local") {
      src.textContent = "Configuração local ativa neste navegador";
      src.className = "admin-source is-local";
    } else {
      src.textContent = "Usando o agenda-config.js do site";
      src.className = "admin-source is-file";
    }
    const saved = $("lastSaved");
    if (state.source === "local" && state.savedAt) {
      const d = new Date(state.savedAt);
      saved.textContent = isNaN(d.getTime()) ? "" : "Salva em " + d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    } else {
      saved.textContent = "";
    }
  }

  function refreshConfigUI(){
    const errors = Core.validateConfig(state.draft);
    renderPreview(errors);

    const dirty = normalizeForCompare(state.draft) !== JSON.stringify(state.savedConfig);
    const badge = $("draftBadge");
    badge.textContent = dirty ? "Alterações não salvas" : "Tudo salvo";
    badge.className = "badge " + (dirty ? "is-dirty" : "is-clean");
    updateSourceBadge();
  }

  function renderPreview(errors){
    const errorBox = $("previewErrors");
    const previewBox = $("previewBox");
    errorBox.textContent = "";

    if (errors.length) {
      errorBox.hidden = false;
      errorBox.appendChild(el("strong", null, "Corrija antes de salvar:"));
      const ul = el("ul");
      errors.forEach(function(msg){ ul.appendChild(el("li", null, msg)); });
      errorBox.appendChild(ul);
      $("previewSummary").textContent = "";
      previewBox.textContent = "";
      previewBox.appendChild(el("p", { class: "small" }, "A prévia dos horários aparece quando a configuração estiver válida."));
      return;
    }

    errorBox.hidden = true;
    const info = Core.describe(state.draft);
    const breaksText = info.breaks === "Sem pausa" ? "sem pausa" : "pausa " + info.breaks;
    $("previewSummary").textContent = info.days + " · " + info.hours + " · " + breaksText + " · " + info.slotCount;

    previewBox.textContent = "";
    let openCount = 0, anySlot = false;
    [1, 2, 3, 4, 5, 6, 0].forEach(function(day){
      if (!(state.draft.windows[day] || []).length) return;
      openCount++;
      const slots = Core.slotsForWeekday(state.draft, day);
      const group = el("div", { class: "preview-day" });
      const head = el("div", { class: "preview-day-head" });
      head.appendChild(el("b", null, Core.WEEKDAYS_LABEL[day]));
      head.appendChild(el("span", { class: "small" }, slots.length + (slots.length === 1 ? " horário" : " horários")));
      group.appendChild(head);
      if (slots.length) {
        anySlot = true;
        const chips = el("div", { class: "preview-slots" });
        slots.forEach(function(s){
          chips.appendChild(el("span", {
            class: "preview-slot",
            title: Core.minToTime(s.startMin) + " – " + Core.minToTime(s.endMin)
          }, Core.minToTime(s.startMin)));
        });
        group.appendChild(chips);
      } else {
        group.appendChild(el("p", { class: "small preview-warning" }, "Nenhum horário cabe nas franjas com a duração e os intervalos atuais."));
      }
      previewBox.appendChild(group);
    });

    if (openCount === 0) {
      previewBox.appendChild(el("p", { class: "small preview-warning" }, "Nenhum dia aberto."));
    } else if (!anySlot) {
      previewBox.appendChild(el("p", { class: "small preview-warning" }, "Nenhum dia tem horários disponíveis: a página do aluno ficaria sem opções."));
    }
  }

  /* ---------- dias e franjas ---------- */
  function makeTimeField(id, labelText, value, data){
    const wrap = el("div", { class: "tf" });
    wrap.appendChild(el("label", { for: id }, labelText));
    const input = el("input", { type: "time", id: id, step: "900" });
    input.value = value || "";
    Object.keys(data).forEach(function(k){ input.dataset[k] = String(data[k]); });
    wrap.appendChild(input);
    return wrap;
  }

  function renderWindows(){
    const box = $("windowsBox");
    box.textContent = "";
    [1, 2, 3, 4, 5, 6, 0].forEach(function(day){
      const ranges = state.draft.windows[day] || [];
      const isOpen = ranges.length > 0;
      const card = el("div", { class: "day-config" + (isOpen ? "" : " is-closed"), dataset: { day: String(day) } });

      const head = el("div", { class: "day-config-head" });
      const toggleId = "dayOpen" + day;
      const label = el("label", { class: "switch", for: toggleId });
      const cb = el("input", { type: "checkbox", id: toggleId, dataset: { action: "toggle-day", day: String(day) } });
      cb.checked = isOpen;
      label.appendChild(cb);
      label.appendChild(el("span", { class: "switch-label" }, Core.WEEKDAYS_LABEL[day]));
      head.appendChild(label);
      head.appendChild(el("span", { class: "small day-config-count" }, isOpen ? (ranges.length === 1 ? "1 franja" : ranges.length + " franjas") : "Fechado"));
      card.appendChild(head);

      if (isOpen) {
        const list = el("div", { class: "range-list" });
        ranges.forEach(function(r, idx){
          const row = el("div", { class: "range-row" });
          row.appendChild(makeTimeField("win-" + day + "-" + idx + "-start", "Início", r.start, { action: "window-field", day: day, index: idx, field: "start" }));
          row.appendChild(el("span", { class: "range-sep", "aria-hidden": "true" }, "até"));
          row.appendChild(makeTimeField("win-" + day + "-" + idx + "-end", "Fim", r.end, { action: "window-field", day: day, index: idx, field: "end" }));
          row.appendChild(iconButton(
            "Remover franja das " + (r.start || "?") + " às " + (r.end || "?") + " de " + Core.WEEKDAYS_LABEL[day],
            "Remover franja",
            { action: "remove-window", day: String(day), index: String(idx) }
          ));
          list.appendChild(row);
        });
        card.appendChild(list);
        card.appendChild(el("button", {
          type: "button",
          class: "btn btn-secondary btn-small",
          dataset: { action: "add-window", day: String(day) }
        }, "+ Adicionar franja"));
      }
      box.appendChild(card);
    });
  }

  function onWindowsChanged(e){
    const t = e.target;
    const action = t.dataset ? t.dataset.action : "";
    if (action === "window-field") {
      const day = Number(t.dataset.day), idx = Number(t.dataset.index), field = t.dataset.field;
      const cur = state.draft.windows[day] && state.draft.windows[day][idx];
      if (cur && cur[field] !== t.value) {
        cur[field] = t.value;
        refreshConfigUI();
      }
    } else if (action === "toggle-day" && e.type === "change") {
      const day = Number(t.dataset.day);
      if (t.checked) {
        const saved = state.savedWindows[day];
        state.draft.windows[day] = (saved && saved.length) ? Core.clone(saved) : [{ start: "07:00", end: "18:00" }];
      } else {
        state.savedWindows[day] = Core.clone(state.draft.windows[day] || []);
        state.draft.windows[day] = [];
      }
      renderWindows();
      refreshConfigUI();
    }
  }

  function bindWindows(){
    const box = $("windowsBox");
    box.addEventListener("input", onWindowsChanged);
    box.addEventListener("change", onWindowsChanged);
    box.addEventListener("click", function(e){
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;
      const day = Number(btn.dataset.day);
      if (action === "add-window") {
        const ranges = state.draft.windows[day] || (state.draft.windows[day] = []);
        let start = "07:00", end = "12:00";
        const last = ranges[ranges.length - 1];
        if (last && Core.isTime(last.end)) {
          const s = Core.toMin(last.end);
          const e2 = Math.min(23 * 60, s + 180);
          if (s < e2) { start = Core.minToTime(s); end = Core.minToTime(e2); }
        }
        ranges.push({ start: start, end: end });
        renderWindows();
        const focusEl = $("win-" + day + "-" + (ranges.length - 1) + "-start");
        if (focusEl) focusEl.focus();
        refreshConfigUI();
      } else if (action === "remove-window") {
        const idx = Number(btn.dataset.index);
        const ranges = state.draft.windows[day] || [];
        ranges.splice(idx, 1);
        state.savedWindows[day] = [];
        renderWindows();
        refreshConfigUI();
      }
    });
  }

  /* ---------- pausas ---------- */
  function renderBreaks(){
    const box = $("breaksBox");
    box.textContent = "";
    const breaks = state.draft.breaks || [];
    if (!breaks.length) {
      box.appendChild(el("p", { class: "small empty-inline" }, "Sem pausas. A contagem de horários segue direto nas franjas do dia."));
    }
    breaks.forEach(function(b, idx){
      const row = el("div", { class: "range-row" });
      row.appendChild(makeTimeField("break-" + idx + "-start", "Início", b.start, { action: "break-field", index: idx, field: "start" }));
      row.appendChild(el("span", { class: "range-sep", "aria-hidden": "true" }, "até"));
      row.appendChild(makeTimeField("break-" + idx + "-end", "Fim", b.end, { action: "break-field", index: idx, field: "end" }));
      row.appendChild(iconButton(
        "Remover pausa " + (idx + 1) + " das " + (b.start || "?") + " às " + (b.end || "?"),
        "Remover pausa",
        { action: "remove-break", index: String(idx) }
      ));
      box.appendChild(row);
    });
  }

  function onBreaksChanged(e){
    const t = e.target;
    if (t.dataset && t.dataset.action === "break-field") {
      const idx = Number(t.dataset.index), field = t.dataset.field;
      const cur = state.draft.breaks[idx];
      if (cur && cur[field] !== t.value) {
        cur[field] = t.value;
        refreshConfigUI();
      }
    }
  }

  function bindBreaks(){
    const box = $("breaksBox");
    box.addEventListener("input", onBreaksChanged);
    box.addEventListener("change", onBreaksChanged);
    box.addEventListener("click", function(e){
      const btn = e.target.closest("button[data-action='remove-break']");
      if (!btn) return;
      state.draft.breaks.splice(Number(btn.dataset.index), 1);
      renderBreaks();
      refreshConfigUI();
    });
    $("btnAddBreak").addEventListener("click", function(){
      if (!Array.isArray(state.draft.breaks)) state.draft.breaks = [];
      state.draft.breaks.push({ start: "12:00", end: "14:00" });
      renderBreaks();
      const startEl = $("break-" + (state.draft.breaks.length - 1) + "-start");
      if (startEl) startEl.focus();
      refreshConfigUI();
    });
  }

  /* ---------- serviços ---------- */
  function nextServiceId(){
    const used = state.draft.services.map(function(s){ return String(s.id || "").toLowerCase(); });
    const base = "novo-servico";
    let id = base, n = 2;
    while (used.indexOf(id) !== -1) { id = base + "-" + n; n++; }
    return id;
  }

  function serviceField(idx, field, labelText, value, attrs){
    const wrap = el("div", { class: "field" });
    const id = "svc-" + idx + "-" + field;
    wrap.appendChild(el("label", { for: id }, labelText));
    const input = el("input", Object.assign({ type: "text", id: id }, attrs || {}));
    input.value = value == null ? "" : String(value);
    input.dataset.field = field;
    wrap.appendChild(input);
    return wrap;
  }

  function renderServices(){
    const box = $("servicesBox");
    box.textContent = "";
    state.draft.services.forEach(function(svc, idx){
      const row = el("div", { class: "service-row", dataset: { index: String(idx) } });
      const grid = el("div", { class: "service-grid" });
      grid.appendChild(serviceField(idx, "id", "Identificador", svc.id, { maxlength: "30", autocomplete: "off", spellcheck: "false" }));
      grid.appendChild(serviceField(idx, "name", "Nome", svc.name, { maxlength: "80" }));
      grid.appendChild(serviceField(idx, "durationMin", "Duração (min)", svc.durationMin, { type: "number", min: "5", max: "480", step: "5", inputmode: "numeric" }));
      grid.appendChild(serviceField(idx, "detail", "Detalhe (opcional)", svc.detail, { maxlength: "80", placeholder: "Ex.: 60 min · R$ 50" }));
      grid.appendChild(iconButton(
        "Remover serviço " + (svc.name || ("número " + (idx + 1))),
        "Remover serviço",
        { action: "remove-service", index: String(idx) }
      ));
      row.appendChild(grid);
      box.appendChild(row);
    });
  }

  function onServicesChanged(e){
    const t = e.target;
    if (!t.dataset || !t.dataset.field) return;
    const row = t.closest(".service-row");
    if (!row) return;
    const idx = Number(row.dataset.index), field = t.dataset.field;
    const svc = state.draft.services[idx];
    if (!svc) return;
    const value = field === "durationMin" ? Number(t.value) : t.value;
    if (svc[field] !== value) {
      svc[field] = value;
      refreshConfigUI();
    }
  }

  function bindServices(){
    const box = $("servicesBox");
    box.addEventListener("input", onServicesChanged);
    box.addEventListener("change", onServicesChanged);
    box.addEventListener("click", function(e){
      const btn = e.target.closest("button[data-action='remove-service']");
      if (!btn) return;
      state.draft.services.splice(Number(btn.dataset.index), 1);
      renderServices();
      refreshConfigUI();
    });
    $("btnAddService").addEventListener("click", function(){
      const idx = state.draft.services.length;
      state.draft.services.push({
        id: nextServiceId(),
        name: "Novo serviço",
        durationMin: Number(state.draft.durationMin) || 60,
        detail: ""
      });
      renderServices();
      const nameEl = $("svc-" + idx + "-name");
      if (nameEl) { nameEl.focus(); nameEl.select(); }
      refreshConfigUI();
    });
  }

  /* ---------- datas bloqueadas ---------- */
  function renderBlocked(){
    const list = $("blockedList");
    list.textContent = "";
    const dates = state.draft.blockedDates || [];
    if (!dates.length) {
      list.appendChild(el("li", { class: "blocked-empty small" }, "Nenhuma data bloqueada."));
      return;
    }
    dates.forEach(function(key){
      const li = el("li", { class: "blocked-item" });
      li.appendChild(el("span", { class: "blocked-date" }, Core.formatShortDate(key) + " · " + Core.capitalize(Core.WEEKDAYS[Core.weekdayOf(key)])));
      li.appendChild(iconButton(
        "Remover bloqueio de " + Core.formatShortDate(key),
        "Remover bloqueio",
        { action: "remove-blocked", key: key }
      ));
      list.appendChild(li);
    });
  }

  function bindBlocked(){
    const input = $("blockedDateInput");
    $("btnAddBlocked").addEventListener("click", function(){
      const error = $("blockedError");
      error.textContent = "";
      const key = input.value;
      if (!Core.isValidKey(key)) { error.textContent = "Escolha uma data válida."; input.focus(); return; }
      if (state.draft.blockedDates.indexOf(key) !== -1) { error.textContent = "Esta data já está bloqueada."; input.focus(); return; }
      state.draft.blockedDates.push(key);
      state.draft.blockedDates.sort();
      input.value = "";
      renderBlocked();
      refreshConfigUI();
      input.focus();
    });
    $("blockedList").addEventListener("click", function(e){
      const btn = e.target.closest("button[data-action='remove-blocked']");
      if (!btn) return;
      state.draft.blockedDates = state.draft.blockedDates.filter(function(k){ return k !== btn.dataset.key; });
      renderBlocked();
      refreshConfigUI();
    });
  }

  /* =====================================================
     2. Ações da configuração (salvar, baixar, restaurar)
     ===================================================== */
  function showFeedback(msg, isError){
    const box = $("configFeedback");
    box.textContent = msg || "";
    box.className = "admin-feedback" + (msg ? " show " + (isError ? "is-error" : "is-ok") : "");
  }

  function downloadText(filename, text, mime){
    const blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); }, 1500);
  }

  function bindConfigActions(){
    $("btnSave").addEventListener("click", function(){
      const res = Core.saveConfig(state.draft);
      if (!res.ok) {
        showFeedback("Não foi possível salvar: " + res.errors[0], true);
        refreshConfigUI();
        return;
      }
      state.savedConfig = res.config;
      state.draft = Core.clone(res.config);
      state.source = "local";
      state.savedAt = res.savedAt || "";
      state.savedWindows = {};
      renderAllConfig();
      showFeedback("Configuração salva e aplicada neste navegador. A página do aluno já usa estas regras.", false);
    });

    $("btnDownload").addEventListener("click", function(){
      const errors = Core.validateConfig(state.draft);
      if (errors.length) {
        showFeedback("Corrija os erros antes de baixar: " + errors[0], true);
        refreshConfigUI();
        return;
      }
      downloadText("agenda-config.js", Core.exportConfigJS(state.draft), "text/javascript;charset=utf-8");
      showFeedback("Arquivo agenda-config.js gerado. Substitua o arquivo no site para publicar as regras para todos os alunos.", false);
    });

    $("btnReset").addEventListener("click", function(){
      if (!window.confirm("Restaurar a configuração do arquivo agenda-config.js? As alterações salvas neste navegador e as não salvas serão descartadas.")) return;
      Core.resetConfig();
      const st = Core.loadConfigState();
      state.savedConfig = Core.normalizeConfig(st.config);
      state.draft = Core.clone(state.savedConfig);
      state.source = st.source;
      state.savedAt = st.savedAt || "";
      state.savedWindows = {};
      renderAllConfig();
      showFeedback("Configuração restaurada a partir do agenda-config.js.", false);
    });
  }

  /* =====================================================
     3. Abas
     ===================================================== */
  function selectTab(name, focusTab){
    const tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
    tabs.forEach(function(tab){
      const on = tab.dataset.tab === name;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
      const panel = $(tab.getAttribute("aria-controls"));
      if (panel) panel.hidden = !on;
      if (on && focusTab) tab.focus();
    });
    $("configBar").hidden = (name === "bookings");
    if (name === "bookings") {
      showFeedback("");
      renderBookings();
    }
  }

  function bindTabs(){
    const tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
    tabs.forEach(function(tab, i){
      tab.addEventListener("click", function(){ selectTab(tab.dataset.tab, false); });
      tab.addEventListener("keydown", function(e){
        if (["ArrowRight", "ArrowLeft", "Home", "End"].indexOf(e.key) === -1) return;
        e.preventDefault();
        let next = i;
        if (e.key === "ArrowRight") next = (i + 1) % tabs.length;
        else if (e.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = tabs.length - 1;
        selectTab(tabs[next].dataset.tab, true);
      });
    });
  }

  /* =====================================================
     4. Reservas
     ===================================================== */
  function statusLabel(status){
    return status === "confirmed" ? "Confirmada" : (status === "cancelled" ? "Cancelada" : "Pendente");
  }

  function showBookingsFeedback(msg, isError){
    const box = $("bookingsFeedback");
    box.textContent = msg || "";
    box.className = "admin-feedback" + (msg ? " show " + (isError ? "is-error" : "is-ok") : "");
  }

  function actionButton(text, cls, action, booking){
    const label = text + " — " + (booking.name || "sem nome") + ", " + Core.formatShortDate(booking.date) + " às " + Core.minToTime(booking.startMin);
    return el("button", {
      type: "button",
      class: "btn btn-small " + cls,
      "aria-label": label,
      dataset: { action: action, id: booking.id }
    }, text);
  }

  function buildBookingCard(b){
    const card = el("article", { class: "res-card status-" + b.status });
    const head = el("div", { class: "res-head" });
    const titleWrap = el("div", { class: "res-title" });
    titleWrap.appendChild(el("h3", { class: "res-when" }, Core.capitalize(Core.formatLong(b.date)) + " · " + Core.minToTime(b.startMin) + " – " + Core.minToTime(b.endMin)));
    titleWrap.appendChild(el("span", { class: "res-service" }, b.serviceName));
    head.appendChild(titleWrap);
    head.appendChild(el("span", { class: "status-badge status-" + b.status }, statusLabel(b.status)));
    card.appendChild(head);

    const meta = el("dl", { class: "res-meta" });
    function addMeta(label, value){
      const row = el("div", { class: "res-meta-row" });
      row.appendChild(el("dt", null, label));
      row.appendChild(el("dd", null, value || "—"));
      meta.appendChild(row);
    }
    addMeta("Aluno", b.name);
    addMeta("WhatsApp", b.contact);
    if (b.note) addMeta("Observação", b.note);
    const created = b.createdAt ? new Date(b.createdAt) : null;
    if (created && !isNaN(created.getTime())) {
      addMeta("Solicitada em", created.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }));
    }
    if (b.updatedAt) {
      const upd = new Date(b.updatedAt);
      if (!isNaN(upd.getTime())) addMeta("Atualizada em", upd.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }));
    }
    card.appendChild(meta);

    const actions = el("div", { class: "res-actions" });
    if (b.status === "pending") actions.appendChild(actionButton("Confirmar", "btn-primary", "confirm", b));
    if (b.status === "pending" || b.status === "confirmed") actions.appendChild(actionButton("Cancelar", "btn-secondary", "cancel", b));
    if (b.status === "confirmed") actions.appendChild(actionButton("Voltar para pendente", "btn-secondary", "pending", b));
    if (b.status === "cancelled") actions.appendChild(actionButton("Reabrir", "btn-secondary", "pending", b));
    actions.appendChild(actionButton("Excluir", "btn-danger", "delete", b));
    card.appendChild(actions);
    return card;
  }

  function renderBookings(){
    const all = Core.readBookings();
    const counts = { pending: 0, confirmed: 0, cancelled: 0 };
    all.forEach(function(b){ counts[b.status] = (counts[b.status] || 0) + 1; });
    $("bkCountPending").textContent = String(counts.pending);
    $("bkCountConfirmed").textContent = String(counts.confirmed);
    $("bkCountCancelled").textContent = String(counts.cancelled);

    const activeCount = counts.pending + counts.confirmed;
    const badge = $("bookingsBadge");
    badge.textContent = String(activeCount);
    badge.hidden = activeCount === 0;

    const filter = $("bkFilter").value;
    const list = all.filter(function(b){
      if (filter === "all") return true;
      if (filter === "active") return b.status !== "cancelled";
      return b.status === filter;
    }).sort(function(a, b){
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      if (a.startMin !== b.startMin) return a.startMin - b.startMin;
      if (a.createdAt === b.createdAt) return 0;
      return a.createdAt < b.createdAt ? -1 : 1;
    });

    const box = $("bookingsList");
    box.textContent = "";
    const empty = $("bookingsEmpty");
    empty.hidden = list.length > 0;
    if (!list.length) {
      empty.textContent = all.length === 0
        ? "Nenhuma reserva registrada neste navegador. Faça uma solicitação na página do aluno (neste mesmo navegador) para vê-la aqui."
        : "Nenhuma reserva com este filtro.";
    }
    list.forEach(function(b){ box.appendChild(buildBookingCard(b)); });
  }

  function bindBookings(){
    $("bkFilter").addEventListener("change", renderBookings);

    $("bookingsList").addEventListener("click", function(e){
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;
      const all = Core.readBookings();
      const b = all.find(function(x){ return x.id === id; });
      if (!b) {
        renderBookings();
        showBookingsFeedback("Reserva não encontrada. A lista foi atualizada.", true);
        return;
      }
      const who = b.name || "aluno";
      let res = null;
      if (action === "confirm") {
        res = Core.setBookingStatus(id, "confirmed");
        showBookingsFeedback("Reserva de " + who + " confirmada. O horário continua ocupado.", false);
      } else if (action === "cancel") {
        if (!window.confirm("Cancelar a reserva de " + who + " em " + Core.formatShortDate(b.date) + " às " + Core.minToTime(b.startMin) + "? O horário volta a ficar livre para os alunos.")) return;
        res = Core.setBookingStatus(id, "cancelled");
        showBookingsFeedback("Reserva de " + who + " cancelada. O horário voltou a ficar livre.", false);
      } else if (action === "pending") {
        const msg = b.status === "cancelled" ? "Reserva de " + who + " reaberta como pendente." : "Reserva de " + who + " voltou para pendente.";
        res = Core.setBookingStatus(id, "pending");
        showBookingsFeedback(msg, false);
      } else if (action === "delete") {
        if (!window.confirm("Excluir permanentemente a reserva de " + who + " em " + Core.formatShortDate(b.date) + " às " + Core.minToTime(b.startMin) + "?")) return;
        res = Core.deleteBooking(id);
        showBookingsFeedback("Reserva de " + who + " excluída.", false);
      }
      if (res && !res.ok) showBookingsFeedback(res.error || "Não foi possível concluir a ação.", true);
      renderBookings();
    });

    $("btnExportBookings").addEventListener("click", function(){
      downloadText("reservas-agenda.json", Core.exportBookingsJSON(), "application/json;charset=utf-8");
      showBookingsFeedback("Backup das reservas gerado.", false);
    });

    $("btnClearBookings").addEventListener("click", function(){
      const all = Core.readBookings();
      if (!all.length) { showBookingsFeedback("Não há reservas para apagar.", false); return; }
      if (!window.confirm("Apagar TODAS as " + all.length + " reserva(s) deste navegador? Esta ação não pode ser desfeita (baixe um backup antes se precisar).")) return;
      Core.clearBookings();
      renderBookings();
      showBookingsFeedback("Todas as reservas foram apagadas.", false);
    });

    // Mantém a lista sincronizada se uma reserva for criada em outra aba do mesmo navegador
    window.addEventListener("storage", function(e){
      if (e.key === Core.STORE_KEY || e.key === null) renderBookings();
    });
  }

  /* =====================================================
     5. Inicialização
     ===================================================== */
  function init(){
    const st = Core.loadConfigState();
    state.savedConfig = Core.normalizeConfig(st.config);
    state.draft = Core.clone(state.savedConfig);
    state.source = st.source;
    state.savedAt = st.savedAt || "";

    bindTabs();
    bindGeneral();
    bindWindows();
    bindBreaks();
    bindServices();
    bindBlocked();
    bindConfigActions();
    bindBookings();

    renderAllConfig();
    renderBookings();
    selectTab("schedule", false);

    if (!Core.storageOk()) {
      showFeedback("Este navegador está com o armazenamento local indisponível: as alterações não sobrevivem ao recarregar a página.", true);
    }
  }

  init();
})();
