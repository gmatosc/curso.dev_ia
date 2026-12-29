/**
 * chat.js
 * Gerencia a interface de chat com o Tutor de IA (OpenAI gpt-4o).
 *
 * SEGURANÇA:
 *   - A API key é armazenada SOMENTE em sessionStorage['spaece_ak']
 *     e em memória local (variável apiKey). Nunca vai ao código-fonte.
 *   - sessionStorage é limpo ao fechar a aba; não persiste entre sessões.
 */

import { sendMessage, validateApiKey, buildSystemInstruction } from '../services/openaiService.js';
import { recordChatMessage } from './analytics.js';

/** Histórico de mensagens no formato esperado pela OpenAI */
let conversationHistory = [];

/** Chave em memória — nunca exposta em código */
let apiKey    = null;
let connected = false;

/** Perfil e questão injetados pelo app.js */
let studentProfile  = null;
let currentQuestion = null;

export function initChat(profile) {
  studentProfile = profile;
  bindApiKeyUI();
  bindChatInput();
  loadApiKeyFromSession();
  addSystemMessage(
    `Olá, ${profile.name}! 👋 Sou seu tutor para a preparação do SPAECE. ` +
    `Estou aqui para te ajudar com as questões de Língua Portuguesa. ` +
    `Configure sua API Key da OpenAI acima para começarmos!`
  );
}

/** Atualiza a questão em foco (chamado pelo quiz quando muda de questão) */
export function setCurrentQuestion(question) {
  currentQuestion = question;
}

/* ── API Key ──────────────────────────────────────────────── */
function loadApiKeyFromSession() {
  const stored = sessionStorage.getItem('spaece_ak');
  if (stored) {
    apiKey = stored;
    updateConnectionUI(true);
  }
}

function bindApiKeyUI() {
  const keyInput   = document.getElementById('api-key-input');
  const connectBtn = document.getElementById('btn-connect-api');

  if (!keyInput || !connectBtn) return;

  connectBtn.addEventListener('click', async () => {
    const key = keyInput.value.trim();
    if (!key) return;

    connectBtn.textContent = 'Validando...';
    connectBtn.disabled    = true;

    const valid = await validateApiKey(key);

    if (valid) {
      apiKey    = key;
      connected = true;
      sessionStorage.setItem('spaece_ak', key);
      keyInput.value = '';
      updateConnectionUI(true);
      addSystemMessage('✓ API Key conectada com sucesso! Agora podemos conversar em tempo real.');
    } else {
      connectBtn.textContent = 'Conectar';
      connectBtn.disabled    = false;
      updateConnectionUI(false, 'API Key inválida ou sem créditos. Verifique em platform.openai.com e tente novamente.');
    }
  });

  keyInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') connectBtn.click();
  });
}

function updateConnectionUI(isConnected, errorMsg = '') {
  const banner     = document.getElementById('api-key-banner');
  const keyInput   = document.getElementById('api-key-input');
  const connectBtn = document.getElementById('btn-connect-api');
  const bannerText = document.getElementById('api-banner-text');

  if (!banner) return;
  connected = isConnected;

  if (isConnected) {
    banner.classList.add('connected');
    if (keyInput)   keyInput.style.display  = 'none';
    if (connectBtn) connectBtn.style.display = 'none';
    if (bannerText) bannerText.textContent   = '✓ OpenAI gpt-4o conectado — tutor de IA ativo';
  } else {
    banner.classList.remove('connected');
    if (keyInput)   keyInput.style.display   = '';
    if (connectBtn) {
      connectBtn.style.display = '';
      connectBtn.textContent   = 'Conectar';
      connectBtn.disabled      = false;
    }
    if (bannerText) {
      bannerText.textContent = errorMsg || '⚠ Insira sua API Key da OpenAI para ativar o tutor de IA';
    }
  }
}

/* ── Chat ──────────────────────────────────────────────────── */
function bindChatInput() {
  const textarea = document.getElementById('chat-input');
  const sendBtn  = document.getElementById('btn-send-chat');

  if (!textarea || !sendBtn) return;

  textarea.addEventListener('input', () => {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
  });

  sendBtn.addEventListener('click', () => submitMessage());

  textarea.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitMessage();
    }
  });
}

async function submitMessage() {
  const textarea = document.getElementById('chat-input');
  if (!textarea) return;

  const text = textarea.value.trim();
  if (!text) return;

  textarea.value = '';
  textarea.style.height = 'auto';

  addMessage('user', text);
  recordChatMessage();

  if (!connected || !apiKey) {
    addMessage('assistant',
      'Para receber ajuda do tutor de IA, insira sua API Key da OpenAI no campo acima. ' +
      'Você pode obter uma em platform.openai.com.'
    );
    return;
  }

  const typingId = addTypingIndicator();

  try {
    const systemPrompt = buildSystemInstruction(studentProfile, currentQuestion);
    const response     = await sendMessage(apiKey, conversationHistory, text, systemPrompt);

    removeTypingIndicator(typingId);
    addMessage('assistant', response);

    // Histórico no formato OpenAI: role 'user' | 'assistant'
    conversationHistory.push({ role: 'user',      content: text });
    conversationHistory.push({ role: 'assistant', content: response });

    // Mantém as últimas 20 trocas (40 mensagens)
    if (conversationHistory.length > 40) {
      conversationHistory = conversationHistory.slice(-40);
    }
  } catch (err) {
    removeTypingIndicator(typingId);
    addMessage('assistant', `Erro ao contatar a OpenAI: ${err.message}. Verifique sua API Key e tente novamente.`);
  }
}

/* ── Helpers de UI ────────────────────────────────────────── */
function addMessage(role, text) {
  const area = document.getElementById('messages-area');
  if (!area) return;

  const personaEmoji = { scholar: '🎓', mentor: '🧑‍🏫', coach: '⚡' };
  const emoji = (role === 'assistant' && studentProfile?.persona)
    ? (personaEmoji[studentProfile.persona] || '🤖')
    : (role === 'user' ? '👤' : '🤖');

  const wrap = document.createElement('div');
  wrap.className = `message ${role}`;

  const now = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  wrap.innerHTML = `
    <div class="msg-avatar">${emoji}</div>
    <div>
      <div class="msg-bubble">${escapeHtml(text)}</div>
      <div class="msg-time">${now}</div>
    </div>
  `;

  area.appendChild(wrap);
  area.scrollTop = area.scrollHeight;
  return wrap;
}

function addSystemMessage(text) {
  const area = document.getElementById('messages-area');
  if (!area) return;

  const wrap = document.createElement('div');
  wrap.className = 'message system';
  wrap.innerHTML = `<div class="msg-bubble">${escapeHtml(text)}</div>`;
  area.appendChild(wrap);
  area.scrollTop = area.scrollHeight;
}

function addTypingIndicator() {
  const area = document.getElementById('messages-area');
  if (!area) return null;

  const id   = `typing-${Date.now()}`;
  const wrap = document.createElement('div');
  wrap.className = 'message assistant';
  wrap.id = id;

  const personaEmoji = { scholar: '🎓', mentor: '🧑‍🏫', coach: '⚡' };
  const emoji = (studentProfile?.persona && personaEmoji[studentProfile.persona]) || '🤖';

  wrap.innerHTML = `
    <div class="msg-avatar">${emoji}</div>
    <div>
      <div class="msg-bubble">
        <div class="typing-indicator">
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
        </div>
      </div>
    </div>
  `;
  area.appendChild(wrap);
  area.scrollTop = area.scrollHeight;
  return id;
}

function removeTypingIndicator(id) {
  if (!id) return;
  const el = document.getElementById(id);
  if (el) el.remove();
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br>');
}
