/**
 * app.js
 * Orquestrador principal do SPAECE TutorAI.
 *
 * Responsabilidades:
 *  1. Inicializa o onboarding
 *  2. Ao concluir o onboarding, monta o shell da aplicação
 *  3. Conecta os módulos: quiz → chat (questão atual) → analytics
 *  4. Gerencia a navegação por abas
 */

import { initOnboarding, getProfile }     from './modules/onboarding.js';
import { initQuiz, renderLearningPath }   from './modules/quiz.js';
import { initChat, setCurrentQuestion }   from './modules/chat.js';
import { initAnalytics, recordAnswer, recordChatMessage } from './modules/analytics.js';

/* ── Boot ─────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  initOnboarding(handleOnboardingComplete);
});

/* ── Onboarding → App ──────────────────────────────────────── */
function handleOnboardingComplete(profile) {
  // Esconde overlay
  const overlay = document.getElementById('onboarding-overlay');
  if (overlay) overlay.style.display = 'none';

  // Mostra app
  const app = document.getElementById('app');
  if (app) app.classList.add('visible');

  // Preenche dados do estudante no painel
  populateStudentPanel(profile);

  // Inicia módulos
  initAnalytics();
  initChat(profile);
  initQuiz({
    onAnswer:   (qId, isCorrect, timeMs) => {
      recordAnswer(qId, isCorrect, timeMs);
    },
    onQuestion: (question) => {
      setCurrentQuestion(question);
    },
    onComplete: () => {
      showCompleteBanner(profile);
    },
  });

  // Tabs
  initTabs();

  // Header
  const headerTitle = document.getElementById('header-title');
  if (headerTitle) headerTitle.textContent = `Olá, ${profile.name}!`;
}

/* ── Painel do Estudante ────────────────────────────────────── */
function populateStudentPanel(profile) {
  const avatarEl   = document.getElementById('student-avatar');
  const nameEl     = document.getElementById('student-name-panel');
  const goalEl     = document.getElementById('student-goal-panel');
  const personaEl  = document.getElementById('student-persona-chip');

  const personaEmoji = { scholar: '🎓', mentor: '🧑‍🏫', coach: '⚡' };
  const goalLabels   = { prova: 'Preparação para prova', revisao: 'Revisão de conteúdos' };
  const personaLabels = { scholar: 'O Estudioso', mentor: 'O Mentor', coach: 'O Coach' };

  if (avatarEl)  avatarEl.textContent  = personaEmoji[profile.persona] || '👤';
  if (nameEl)    nameEl.textContent    = profile.name;
  if (goalEl)    goalEl.textContent    = goalLabels[profile.goal] || profile.goal;
  if (personaEl) {
    personaEl.textContent   = personaLabels[profile.persona] || profile.persona;
    personaEl.className     = `persona-chip ${profile.persona}`;
  }
}

/* ── Tabs ──────────────────────────────────────────────────── */
function initTabs() {
  const tabs   = document.querySelectorAll('.tab-btn');
  const panels = document.querySelectorAll('.tab-panel');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;

      tabs.forEach(t  => t.classList.remove('active'));
      panels.forEach(p => p.classList.remove('active'));

      tab.classList.add('active');
      const panel = document.getElementById(`panel-${target}`);
      if (panel) panel.classList.add('active');
    });
  });

  // Ativa a aba Quiz por padrão
  const defaultTab = document.querySelector('.tab-btn[data-tab="quiz"]');
  if (defaultTab) defaultTab.click();
}

/* ── Tela de conclusão ─────────────────────────────────────── */
function showCompleteBanner(profile) {
  // A tela de conclusão é renderizada pelo quiz.js (quiz-complete)
  // Aqui apenas garantimos que o painel de analytics está visível
  const analyticsTab = document.querySelector('.tab-btn[data-tab="quiz"]');
  if (analyticsTab) analyticsTab.click();
}
