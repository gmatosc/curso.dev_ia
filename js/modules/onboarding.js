/**
 * onboarding.js
 * Gerencia o fluxo de onboarding em 3 passos:
 *   Step 1 — Nome + Objetivo
 *   Step 2 — Estilo de comunicação
 *   Step 3 — Persona/Avatar do tutor
 */

/** @type {Object} perfil do estudante preenchido durante o onboarding */
let profile = {
  name:    '',
  goal:    'prova',   // 'prova' | 'revisao'
  style:   'amigavel', // 'encorajador' | 'amigavel' | 'informativo'
  persona: 'mentor',   // 'scholar' | 'mentor' | 'coach'
};

let currentStep = 1;
const TOTAL_STEPS = 3;

/** Callback chamado quando o onboarding é concluído */
let onCompleteCallback = null;

export function initOnboarding(onComplete) {
  onCompleteCallback = onComplete;
  renderDots();
  bindStep1();
  bindStep2();
  bindStep3();
  goToStep(1);
}

export function getProfile() {
  return { ...profile };
}

/* ── Navegação ────────────────────────────────────────────── */
function goToStep(step) {
  currentStep = step;
  document.querySelectorAll('.onboarding-step').forEach(el => el.classList.remove('active'));
  const target = document.querySelector(`.onboarding-step[data-step="${step}"]`);
  if (target) target.classList.add('active');
  updateDots(step);
}

function renderDots() {
  const container = document.getElementById('step-dots');
  if (!container) return;
  container.innerHTML = '';
  for (let i = 1; i <= TOTAL_STEPS; i++) {
    const dot = document.createElement('div');
    dot.className = 'step-dot';
    dot.dataset.step = i;
    container.appendChild(dot);
  }
}

function updateDots(activeStep) {
  document.querySelectorAll('.step-dot').forEach(dot => {
    const s = parseInt(dot.dataset.step, 10);
    dot.classList.remove('active', 'done');
    if (s < activeStep)  dot.classList.add('done');
    if (s === activeStep) dot.classList.add('active');
  });
}

/* ── Step 1: Nome + Objetivo ─────────────────────────────── */
function bindStep1() {
  const nameInput  = document.getElementById('ob-name');
  const goalRadios = document.querySelectorAll('.radio-label[data-group="goal"]');
  const btn        = document.getElementById('ob-step1-next');

  if (!nameInput || !btn) return;

  nameInput.addEventListener('input', () => {
    profile.name = nameInput.value.trim();
    btn.disabled = profile.name.length < 2;
  });

  goalRadios.forEach(label => {
    label.addEventListener('click', () => {
      goalRadios.forEach(l => l.classList.remove('selected'));
      label.classList.add('selected');
      profile.goal = label.dataset.value;
    });
  });

  // pré-selecionar o default
  const defaultGoal = document.querySelector('.radio-label[data-group="goal"][data-value="prova"]');
  if (defaultGoal) defaultGoal.classList.add('selected');

  btn.addEventListener('click', () => {
    if (profile.name.length < 2) return;
    goToStep(2);
  });
}

/* ── Step 2: Estilo de Comunicação ───────────────────────── */
function bindStep2() {
  const styleLabels = document.querySelectorAll('.radio-label[data-group="style"]');
  const btn         = document.getElementById('ob-step2-next');

  if (!btn) return;

  styleLabels.forEach(label => {
    label.addEventListener('click', () => {
      styleLabels.forEach(l => l.classList.remove('selected'));
      label.classList.add('selected');
      profile.style = label.dataset.value;
    });
  });

  // pré-selecionar default
  const defaultStyle = document.querySelector('.radio-label[data-group="style"][data-value="amigavel"]');
  if (defaultStyle) defaultStyle.classList.add('selected');

  btn.addEventListener('click', () => goToStep(3));
}

/* ── Step 3: Persona ─────────────────────────────────────── */
function bindStep3() {
  const personaCards = document.querySelectorAll('.persona-card');
  const btn          = document.getElementById('ob-step3-start');

  if (!btn) return;

  personaCards.forEach(card => {
    card.addEventListener('click', () => {
      personaCards.forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      profile.persona = card.dataset.persona;
    });
  });

  // pré-selecionar default
  const defaultPersona = document.querySelector('.persona-card[data-persona="mentor"]');
  if (defaultPersona) defaultPersona.classList.add('selected');

  btn.addEventListener('click', () => {
    // garante que tudo está preenchido
    if (!profile.name) profile.name = 'Estudante';
    if (onCompleteCallback) onCompleteCallback(profile);
  });
}
