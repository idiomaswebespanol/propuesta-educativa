/* =========================================================
   CONFIGURAÇÃO DA AGENDA — Programas de Español
   ---------------------------------------------------------
   Fonte padrão das regras da agenda (arquivo do site).

   A página do aluno (agenda.html) e o painel administrativo
   (admin.html) leem esta configuração através do AgendaCore.

   No protótipo local, o painel pode salvar uma versão própria
   no localStorage do navegador e gerar um novo agenda-config.js
   para publicar. Na fase 2 (Supabase), a configuração passará
   a vir do banco e este arquivo será apenas o valor inicial.

   Regras atuais:
   - Segunda a sexta, 07:00–18:00 (sábado e domingo fechados)
   - Aula de 60 min; a próxima começa 30 min depois do fim
   - Pausa das 12:00 às 14:00
   - 6 horários por dia: 07:00, 08:30, 10:00, 14:00, 15:30, 17:00
   - Reservas com 12 h de antecedência mínima, até 30 dias à frente
   - Todos os horários no fuso America/Sao_Paulo (GMT-3)
   ========================================================= */
window.AGENDA_CONFIG_DEFAULT = {
  timezone: "America/Sao_Paulo",

  // Antecedência mínima (horas) e quantos dias à frente mostrar
  leadTimeHours: 12,
  horizonDays: 30,

  // Duração da aula e intervalo entre o fim de uma e o início da seguinte
  durationMin: 60,
  bufferMin: 30,

  // Pausa no meio do dia; a contagem de horários recomeça no fim da pausa
  breaks: [{ start: "12:00", end: "14:00" }],

  // Franjas por dia da semana: 0 = domingo, 1 = segunda, ... 6 = sábado
  // Para abrir o fim de semana, basta adicionar franjas a 6 e 0.
  windows: {
    0: [],
    1: [{ start: "07:00", end: "18:00" }],
    2: [{ start: "07:00", end: "18:00" }],
    3: [{ start: "07:00", end: "18:00" }],
    4: [{ start: "07:00", end: "18:00" }],
    5: [{ start: "07:00", end: "18:00" }],
    6: []
  },

  // Datas bloqueadas manualmente (feriados, férias, viagens)
  // Formato: "AAAA-MM-DD", ex.: ["2026-12-25", "2027-01-01"]
  blockedDates: [],

  // Serviços exibidos no formulário
  services: [
    { id: "aula", name: "Aula particular", durationMin: 60, detail: "60 min · R$ 50" },
    { id: "diagnostico", name: "Diagnóstico de nível", durationMin: 45, detail: "45 min · R$ 50" }
  ]
};

// Compatibilidade: a configuração efetiva é lida via AgendaCore.loadConfig()
window.AGENDA_CONFIG = window.AGENDA_CONFIG_DEFAULT;
