/**
 * analytics.js
 * Registra e exibe métricas básicas da sessão:
 *   - Questões respondidas
 *   - Taxa de acerto (%)
 *   - Tempo médio por questão (segundos)
 *   - Nível de engajamento (baseado em interações com o chat)
 *
 * Todos os dados ficam apenas em memória durante a sessão.
 */

const session = {
  startTime:         Date.now(),
  questionsAnswered: 0,
  correctAnswers:    0,
  totalTimeMs:       0,
  chatMessages:      0,
  scores:            [], // { questionId, correct, timeMs }
};

export function initAnalytics() {
  renderAnalytics();
  // Atualiza o tempo de sessão a cada 30 s
  setInterval(renderAnalytics, 30_000);
}

/** Chamado pelo quiz quando o aluno responde uma questão */
export function recordAnswer(questionId, isCorrect, timeMs) {
  session.questionsAnswered++;
  if (isCorrect) session.correctAnswers++;
  session.totalTimeMs += timeMs;
  session.scores.push({ questionId, correct: isCorrect, timeMs });
  renderAnalytics();
}

/** Chamado pelo chat quando uma mensagem é enviada */
export function recordChatMessage() {
  session.chatMessages++;
  renderAnalytics();
}

/** Retorna o score final formatado */
export function getFinalScore() {
  if (session.questionsAnswered === 0) return { rate: 0, correct: 0, total: 0 };
  const rate = Math.round((session.correctAnswers / session.questionsAnswered) * 100);
  return {
    rate,
    correct: session.correctAnswers,
    total:   session.questionsAnswered,
  };
}

/* ── Cálculos internos ────────────────────────────────────── */
function getAccuracyRate() {
  if (session.questionsAnswered === 0) return 0;
  return Math.round((session.correctAnswers / session.questionsAnswered) * 100);
}

function getAvgTimeSeconds() {
  if (session.questionsAnswered === 0) return 0;
  return Math.round(session.totalTimeMs / session.questionsAnswered / 1000);
}

function getSessionMinutes() {
  return Math.round((Date.now() - session.startTime) / 60_000);
}

/**
 * Nível de engajamento: escala simples de 1–5 baseada em:
 *   - Mensagens no chat (peso 2)
 *   - Questões respondidas (peso 1)
 */
function getEngagementLevel() {
  const score = session.chatMessages * 2 + session.questionsAnswered;
  if (score >= 15) return 5;
  if (score >= 10) return 4;
  if (score >= 6)  return 3;
  if (score >= 3)  return 2;
  return 1;
}

function getEngagementLabel(level) {
  return ['', 'Baixo', 'Regular', 'Bom', 'Alto', 'Excelente'][level] || 'Baixo';
}

/* ── Renderização ─────────────────────────────────────────── */
function renderAnalytics() {
  const accuracy     = getAccuracyRate();
  const avgTime      = getAvgTimeSeconds();
  const sessionMin   = getSessionMinutes();
  const engagement   = getEngagementLevel();
  const { questionsAnswered, correctAnswers } = session;

  setInnerText('stat-answered',  questionsAnswered.toString());
  setInnerText('stat-accuracy',  `${accuracy}%`);
  setInnerText('stat-avg-time',  `${avgTime}s`);
  setInnerText('stat-session',   `${sessionMin}min`);

  // Header badge de progresso
  setInnerText('header-progress-badge', `${questionsAnswered}/10`);

  // barra de progresso
  const progressFill = document.getElementById('progress-fill');
  const progressPct  = document.getElementById('progress-pct');
  const pct = Math.round((questionsAnswered / 10) * 100);
  if (progressFill) progressFill.style.width = `${pct}%`;
  if (progressPct)  progressPct.textContent   = `${questionsAnswered}/10`;

  // engajamento (dots)
  const engContainer = document.getElementById('engagement-dots');
  if (engContainer) {
    engContainer.innerHTML = '';
    for (let i = 1; i <= 5; i++) {
      const dot = document.createElement('div');
      dot.className = `eng-dot${i <= engagement ? ' active' : ''}`;
      engContainer.appendChild(dot);
    }
  }
  setInnerText('engagement-label', getEngagementLabel(engagement));

  // score ring (tela de conclusão)
  setInnerText('final-score-num',    `${accuracy}%`);
  setInnerText('final-correct-text', `${correctAnswers} de 10 acertos`);
}

/* ── Helpers ─────────────────────────────────────────────── */
function setInnerText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}
