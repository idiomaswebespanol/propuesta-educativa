/* ============ TESTE DE NÍVEL ============ */
(function levelTest(){
  const form = document.getElementById("levelTest");
  if (!form) return;
  const error = document.getElementById("quizError");
  const result = document.getElementById("quizResult");
  const resultLevel = document.getElementById("resultLevel");
  const resultText = document.getElementById("resultText");
  const resultNext = document.getElementById("resultNext");
  const resultWhats = document.getElementById("resultWhats");
  const total = 10;

  function band(score){
    if (score <= 2) return {
      level: "Ponto de partida · A1",
      text: "Você está no começo (ou recomeço) ideal: ainda não formou vícios de portunhol. Não existe atalho melhor do que construir a base certa desde a primeira conversa.",
      next: "começar pelo caminho A1 com o Pacote de 10. Se preferir validar seu plano antes, faça primeiro o Diagnóstico de 45 min."
    };
    if (score <= 4) return {
      level: "Base inicial · A1–A2",
      text: "Você já reconhece estruturas essenciais, mas o passado e os detalhes que diferenciam espanhol de português ainda estão em construção.",
      next: "fechar sua entrada exata entre A1 e A2 no Diagnóstico e já sair com o trecho de 10 aulas desenhado."
    };
    if (score <= 6) return {
      level: "Em desenvolvimento · A2–B1",
      text: "Você se vira no básico escrito. Nesta faixa, o que separa entendimento de fala é corrigir a interferência do português e ganhar segurança em conversa real.",
      next: "fazer o Diagnóstico para confirmar sua fala e mirar o B1 — é justamente o trecho “do portunhol ao espanhol correto”."
    };
    if (score <= 8) return {
      level: "Base sólida · B1–B2",
      text: "Sua base escrita já é boa. O próximo salto é fluência: argumentar, conectar ideias e soar natural com nativos — o espanhol que o trabalho pede.",
      next: "validar sua fala no Diagnóstico e desenhar um Pacote de 10 focado em fluência e situações reais do seu objetivo."
    };
    return {
      level: "Base avançada escrita · B2+",
      text: "Você domina inclusive estruturas avançadas no papel. Resta uma pergunta decisiva: sua fala e sua audição estão no mesmo nível? Isso só uma avaliação ao vivo confirma.",
      next: "fazer o Diagnóstico de 45 min para localizar os últimos gargalos e só então investir no pacote mais econômico para o seu caso."
    };
  }

  form.addEventListener("submit", function(e){
    e.preventDefault();
    let answered = 0, score = 0, firstMissing = null;
    for (let i = 1; i <= total; i++){
      const checked = form.querySelector('input[name="q' + i + '"]:checked');
      if (checked){ answered++; score += Number(checked.value) || 0; }
      else if (!firstMissing){ firstMissing = form.querySelector('input[name="q' + i + '"]'); }
    }
    if (answered < total){
      error.style.display = "block";
      result.classList.remove("show");
      if (firstMissing){ firstMissing.closest(".question").scrollIntoView({ behavior:"smooth", block:"center" }); firstMissing.focus({ preventScroll:true }); }
      return;
    }
    error.style.display = "none";
    const b = band(score);
    const name = document.getElementById("qName").value.trim();
    const goal = document.getElementById("qGoal").value;
    const freqRaw = document.getElementById("qFreq").value;
    const freq = freqRaw === "aindanãosei" ? "ainda não sei quantas" : freqRaw;

    resultLevel.textContent = b.level + " — " + score + "/10";
    resultText.textContent = b.text;
    resultNext.textContent = b.next;

    const msgs = [
      "Olá, Jonathan!" + (name ? " Sou " + name + "." : ""),
      "Fiz o teste gratuito no site: " + score + "/10 (" + b.level + ").",
      "Meu objetivo é " + goal + " e posso fazer " + freq + " aula(s) por semana.",
      "Pode me recomendar o plano e o pacote certos para mim?",
      "[origem: site-teste-nivel]"
    ];
    resultWhats.href = "https://wa.me/" + CONFIG.WHATSAPP_NUMBER + "?text=" + encodeURIComponent(msgs.join(" "));

    result.classList.add("show");
    track("teste_nivel_concluido", { pontuacao: score, faixa: b.level, objetivo: goal, frequencia: freqRaw });
    result.scrollIntoView({ behavior:"smooth", block:"center" });
    result.focus({ preventScroll:true });
  });

  document.getElementById("quizReset").addEventListener("click", function(){
    form.reset();
    error.style.display = "none";
    result.classList.remove("show");
    document.getElementById("teste").scrollIntoView({ behavior:"smooth" });
  });
})();
