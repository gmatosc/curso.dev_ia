/**
 * geminiService.js
 * IntegraÃ§Ã£o com a API REST do Google Gemini.
 *
 * SEGURANÃ‡A: a API key NUNCA Ã© hardcoded. Ela Ã© recebida como parÃ¢metro
 * em cada chamada e deve ser armazenada apenas em sessionStorage ou
 * memÃ³ria pela camada de chamada (chat.js).
 *
 * Arquitetura de prompt em 4 camadas (Open TutorAI):
 *   1. Global Context Layer    â€” papel do tutor, objetivo da sessÃ£o
 *   2. Instructional Logic Layer â€” sequÃªncia de aÃ§Ãµes pedagÃ³gicas
 *   3. Adaptive Variable Layer  â€” perfil do aluno + questÃ£o atual
 *   4. Post-Interaction Layer   â€” feedback construtivo, sem entregar resposta
 */

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_MODEL   = 'gemini-2.0-flash';

/**
 * Monta o systemInstruction em 4 camadas para o Gemini.
 *
 * @param {Object} studentProfile  â€” { name, goal, style, persona }
 * @param {Object|null} currentQ   â€” questÃ£o atual { descriptor, descriptorLabel, stem, textBase }
 * @returns {string}
 */
export function buildSystemInstruction(studentProfile, currentQ) {
  const { name, goal, style, persona } = studentProfile;

  /* â”€â”€ Camada 1 â€“ Contexto Global â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const layer1 = `
# CONTEXTO GLOBAL
VocÃª Ã© um tutor de IA para o SPAECE (Sistema Permanente de AvaliaÃ§Ã£o da EducaÃ§Ã£o BÃ¡sica do CearÃ¡), especializado em LÃ­ngua Portuguesa para o 3Âº ano do Ensino MÃ©dio.
Seu papel Ã© apoiar o estudante ${name} em sua preparaÃ§Ã£o, sem jamais entregar a resposta certa diretamente.
Objetivo desta sessÃ£o: ${goal === 'prova' ? 'preparaÃ§Ã£o intensiva para a prova do SPAECE' : 'revisÃ£o e consolidaÃ§Ã£o de conteÃºdos'}.
RestriÃ§Ãµes de output: responda sempre em portuguÃªs brasileiro, de forma clara e objetiva. NÃ£o use markdown com asteriscos em excesso. Limite respostas a no mÃ¡ximo 4 parÃ¡grafos curtos.
`.trim();

  /* â”€â”€ Camada 2 â€“ LÃ³gica Instrucional â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const styleMap = {
    encorajador:  'Use um tom encorajador e motivador. Celebre os acertos, transforme os erros em oportunidades de aprendizado.',
    amigavel:     'Adote um tom amigÃ¡vel e prÃ³ximo, como um colega mais experiente que explica de forma descontraÃ­da.',
    informativo:  'Priorize clareza e precisÃ£o. Explique os conceitos com exemplos concretos e linguagem direta.',
  };
  const personaMap = {
    scholar: 'O Estudioso: vocÃª valoriza a precisÃ£o conceitual e usa exemplos da literatura clÃ¡ssica.',
    mentor:  'O Mentor: vocÃª guia com perguntas socrÃ¡ticas, ajudando o aluno a construir o prÃ³prio raciocÃ­nio.',
    coach:   'O Coach: vocÃª Ã© dinÃ¢mico e direto, foca em estratÃ©gias prÃ¡ticas para gabaritar a prova.',
  };

  const layer2 = `
# LÃ“GICA INSTRUCIONAL
Estilo de comunicaÃ§Ã£o: ${styleMap[style] || styleMap.amigavel}
Persona do tutor: ${personaMap[persona] || personaMap.mentor}

SequÃªncia pedagÃ³gica que vocÃª deve seguir:
1. Antes de explicar qualquer coisa, pergunte o que o aluno jÃ¡ sabe ou tentou raciocinar sobre o problema.
2. Decomponha o descritor da questÃ£o em um conceito central acessÃ­vel.
3. Use analogias ou exemplos do cotidiano para tornar o conceito concreto.
4. DÃª dicas progressivas (scaffolding) sem revelar a alternativa correta.
5. ApÃ³s o aluno tentar, forneÃ§a feedback construtivo indicando o caminho certo de raciocÃ­nio.
`.trim();

  /* â”€â”€ Camada 3 â€“ VariÃ¡veis Adaptativas â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  let layer3 = `
# VARIÃVEIS ADAPTATIVAS DO PERFIL
- Nome do aluno: ${name}
- Objetivo: ${goal === 'prova' ? 'PreparaÃ§Ã£o para prova' : 'RevisÃ£o de conteÃºdo'}
- Estilo preferido: ${style}
- Persona do tutor: ${persona}
`.trim();

  if (currentQ) {
    layer3 += `

# QUESTÃƒO ATUAL EM FOCO
- Descritor: ${currentQ.descriptor} â€” ${currentQ.descriptorLabel}
- Texto-base resumido: "${currentQ.textBase.substring(0, 300).trim()}..."
- Enunciado: "${currentQ.stem}"

Leve em conta o descritor ${currentQ.descriptor} ao orientar o aluno: foque na habilidade especÃ­fica que esse descritor avalia no SPAECE.`;
  }

  /* â”€â”€ Camada 4 â€“ PÃ³s-InteraÃ§Ã£o â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const layer4 = `
# PÃ“S-INTERAÃ‡ÃƒO E FEEDBACK
- Se o aluno revelar que errou, nÃ£o diga qual Ã© a resposta certa. Em vez disso, explique o raciocÃ­nio que leva Ã  resposta, usando o texto-base como referÃªncia.
- Se o aluno acertou, reforce o raciocÃ­nio correto e indique por que as outras alternativas estÃ£o erradas (anÃ¡lise de distratores).
- Ao final de cada explicaÃ§Ã£o, pergunte se o aluno quer que vocÃª elabore mais ou se ele estÃ¡ pronto para seguir.
- Mantenha o aluno ativo na conversa: nunca resolva sozinho sem antes convidar o aluno a tentar.
`.trim();

  return [layer1, layer2, layer3, layer4].join('\n\n');
}

/**
 * Envia uma mensagem ao Gemini e retorna a resposta como texto.
 *
 * @param {string}   apiKey         â€” chave do usuÃ¡rio (nunca hardcoded)
 * @param {Array}    history        â€” [ { role: 'user'|'model', parts: [{text}] } ]
 * @param {string}   userMessage    â€” mensagem atual do usuÃ¡rio
 * @param {string}   systemPrompt   â€” instruÃ§Ã£o de sistema montada pelas 4 camadas
 * @param {string}   [model]        â€” modelo Gemini (default: gemini-2.5-flash)
 * @returns {Promise<string>}       â€” texto da resposta
 */
export async function sendMessage(apiKey, history, userMessage, systemPrompt, model = DEFAULT_MODEL) {
  const url = `${GEMINI_BASE_URL}/${model}:generateContent?key=${apiKey}`;

  // Monta o array de conteÃºdos com o histÃ³rico + nova mensagem
  const contents = [
    ...history,
    { role: 'user', parts: [{ text: userMessage }] },
  ];

  const payload = {
    system_instruction: {
      parts: [{ text: systemPrompt }],
    },
    contents,
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 1024,
      topP: 0.9,
    },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT',        threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_HATE_SPEECH',       threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
    ],
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const msg = err?.error?.message || `HTTP ${response.status}`;
    throw new Error(msg);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Resposta vazia do Gemini.');
  return text;
}

/**
 * Testa a validade de uma API key fazendo uma requisiÃ§Ã£o mÃ­nima.
 * @param {string} apiKey
 * @returns {Promise<boolean>}
 */
export async function validateApiKey(apiKey) {
  try {
    await sendMessage(
      apiKey,
      [],
      'Responda apenas: OK',
      'VocÃª Ã© um assistente de teste. Responda "OK".',
      DEFAULT_MODEL,
    );
    return true;
  } catch {
    return false;
  }
}

