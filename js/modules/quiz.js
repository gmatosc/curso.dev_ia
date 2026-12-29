/**
 * quiz.js
 * Gerencia o Quiz Adaptativo: exibe 1 questão por vez,
 * registra acertos/erros e publica eventos para analytics.
 */

import { mockQuestions, TOTAL_QUESTIONS } from '../data/mockQuestions.js';

let currentIndex   = 0;
let selectedAnswer = null;
let answered       = false;

/** status de cada questão: 'pending' | 'done' | 'active' */
const questionStatus = new Array(TOTAL_QUESTIONS).fill('pending');

/** callbacks externos */
let onAnswerCallback    = null; // (questionId, isCorrect, timeMs) => void
let onQuestionCallback  = null; // (question) => void  — chamado ao trocar questão
let onCompleteCallback  = null; // () => void

let questionStartTime = Date.now();

/** Deve ser chamado antes de usar o módulo. */
export function initQuiz({ onAnswer, onQuestion, onComplete }) {
  onAnswerCallback   = onAnswer;
  onQuestionCallback = onQuestion;
  onCompleteCallback = onComplete;

  bindQuizActions();
  renderQuestion(0);
}

export function getCurrentQuestion() {
  return mockQuestions[currentIndex] ?? null;
}

export function getQuestionStatus() {
  return [...questionStatus];
}

export function goToQuestion(index) {
  if (index < 0 || index >= TOTAL_QUESTIONS) return;
  currentIndex = index;
  renderQuestion(index);
}

/* ── Renderização ─────────────────────────────────────────── */
function renderQuestion(index) {
  const q = mockQuestions[index];
  if (!q) return;

  questionStatus[index] = 'active';
  selectedAnswer = null;
  answered       = false;
  questionStartTime = Date.now();

  // header
  el('quiz-q-num').textContent       = `Questão ${index + 1} de ${TOTAL_QUESTIONS}`;
  el('quiz-descriptor').textContent  = q.descriptor;
  el('quiz-descriptor').title        = q.descriptorLabel;

  // text base
  el('quiz-text-base').textContent = q.textBase;
  el('quiz-source').textContent    = q.source;

  // enunciado
  el('quiz-stem').textContent = q.stem;

  // alternativas
  const container = el('quiz-alternatives');
  container.innerHTML = '';
  q.alternatives.forEach(alt => {
    const btn = document.createElement('button');
    btn.className = 'alternative-btn';
    btn.dataset.letter = alt.letter;
    btn.innerHTML = `<span class="alt-letter">${alt.letter}</span><span>${alt.text}</span>`;
    btn.addEventListener('click', () => selectAlternative(alt.letter));
    container.appendChild(btn);
  });

  // feedback + botões
  hideFeedback();
  el('btn-next-q').disabled = true;

  // nav counter
  el('quiz-nav-label').textContent = `${index + 1} / ${TOTAL_QUESTIONS}`;

  // notifica módulos externos (chat, analytics)
  if (onQuestionCallback) onQuestionCallback(q);

  // learning path
  renderLearningPath();
}

function selectAlternative(letter) {
  if (answered) return;

  const q = mockQuestions[currentIndex];
  selectedAnswer = letter;

  // limpar seleção visual anterior
  document.querySelectorAll('.alternative-btn').forEach(btn => {
    btn.classList.remove('selected', 'correct', 'wrong');
  });

  // marcar selecionada
  const selectedBtn = document.querySelector(`.alternative-btn[data-letter="${letter}"]`);
  if (selectedBtn) selectedBtn.classList.add('selected');
}

function confirmAnswer() {
  if (!selectedAnswer || answered) return;

  const q       = mockQuestions[currentIndex];
  const correct = selectedAnswer === q.correct;
  const timeMs  = Date.now() - questionStartTime;

  answered = true;

  // estilo visual
  document.querySelectorAll('.alternative-btn').forEach(btn => {
    btn.disabled = true;
    btn.classList.remove('selected');
    if (btn.dataset.letter === q.correct) btn.classList.add('correct');
    else if (btn.dataset.letter === selectedAnswer && !correct) btn.classList.add('wrong');
  });

  // feedback rápido
  showFeedback(correct, q.correct);

  // status
  questionStatus[currentIndex] = 'done';
  renderLearningPath();

  // libera próxima
  el('btn-next-q').disabled = (currentIndex >= TOTAL_QUESTIONS - 1);

  // notifica analytics
  if (onAnswerCallback) onAnswerCallback(q.id, correct, timeMs);
}

function nextQuestion() {
  if (currentIndex >= TOTAL_QUESTIONS - 1) {
    // Todas as questões respondidas → tela de conclusão
    if (onCompleteCallback) onCompleteCallback();
    showCompleteState();
    return;
  }
  currentIndex++;
  renderQuestion(currentIndex);
}

/* ── Feedback ─────────────────────────────────────────────── */
function showFeedback(correct, correctLetter) {
  const fb = el('quiz-feedback');
  fb.classList.remove('correct', 'wrong');
  fb.classList.add(correct ? 'correct' : 'wrong', 'visible');
  fb.textContent = correct
    ? '✓ Resposta correta! Ótimo raciocínio.'
    : `✗ Resposta incorreta. A alternativa correta era ${correctLetter}. Peça ajuda ao tutor para entender o raciocínio!`;
}

function hideFeedback() {
  const fb = el('quiz-feedback');
  fb.classList.remove('visible', 'correct', 'wrong');
  fb.textContent = '';
}

/* ── Estado de conclusão ──────────────────────────────────── */
function showCompleteState() {
  const quizContent = document.getElementById('quiz-content');
  const quizActions = document.getElementById('quiz-actions-bar');
  const complete    = document.getElementById('quiz-complete');
  if (quizContent) quizContent.style.display = 'none';
  if (quizActions) quizActions.style.display = 'none';
  if (complete) complete.classList.add('visible');
}

/* ── Learning Path Sidebar ────────────────────────────────── */
export function renderLearningPath() {
  const container = document.getElementById('learning-path-list');
  if (!container) return;

  container.innerHTML = '';
  mockQuestions.forEach((q, i) => {
    const status  = questionStatus[i];
    const isLast  = i === mockQuestions.length - 1;

    const item = document.createElement('div');
    item.className = `path-item${status === 'active' ? ' active' : ''}`;
    item.dataset.index = i;

    // dot
    const dotClass = status === 'done' ? 'done' : status === 'active' ? 'active' : 'pending';
    const dotIcon  = status === 'done' ? '✓' : (i + 1).toString();

    item.innerHTML = `
      <div class="path-connector">
        <div class="path-dot ${dotClass}">${dotIcon}</div>
        ${!isLast ? '<div class="path-line"></div>' : ''}
      </div>
      <div class="path-info">
        <div class="path-descriptor">${q.descriptor}</div>
        <div class="path-label">Questão ${i + 1}</div>
        <div class="path-status ${dotClass}">${
          status === 'done' ? 'Concluída' :
          status === 'active' ? 'Em andamento' : 'Pendente'
        }</div>
      </div>
    `;

    item.addEventListener('click', () => goToQuestion(i));
    container.appendChild(item);
  });
}

/* ── Bindings ─────────────────────────────────────────────── */
function bindQuizActions() {
  el('btn-confirm-q')?.addEventListener('click', confirmAnswer);
  el('btn-next-q')?.addEventListener('click', nextQuestion);
  el('btn-ask-tutor')?.addEventListener('click', () => {
    // muda para a aba de chat
    const chatTab = document.querySelector('.tab-btn[data-tab="chat"]');
    if (chatTab) chatTab.click();
    // pré-preenche uma mensagem sugestiva
    const textarea = document.getElementById('chat-input');
    if (textarea) {
      const q = getCurrentQuestion();
      textarea.value = q
        ? `Preciso de ajuda para entender a questão ${currentIndex + 1} (${q.descriptor}). Pode me dar uma dica?`
        : 'Preciso de ajuda com a questão atual.';
      textarea.focus();
    }
  });
}

/* ── Helpers ─────────────────────────────────────────────── */
function el(id) { return document.getElementById(id); }
