/**
 * openaiService.js
 * Integração com a API REST da OpenAI — modelo gpt-4o.
 *
 * SEGURANÇA: a API key NUNCA é hardcoded. Ela é recebida como parâmetro
 * em cada chamada e armazenada apenas em sessionStorage ou memória
 * pela camada de chamada (chat.js).
 *
 * Arquitetura de prompt em 4 camadas (Open TutorAI):
 *   1. Global Context Layer       — papel do tutor, objetivo da sessão
 *   2. Instructional Logic Layer  — sequência de ações pedagógicas
 *   3. Adaptive Variable Layer    — perfil do aluno + questão atual
 *   4. Post-Interaction Layer     — feedback construtivo, sem entregar resposta
 */

const OPENAI_BASE_URL = 'https://api.openai.com/v1/chat/completions';
const DEFAULT_MODEL   = 'gpt-4o';

/**
 * Monta o systemPrompt em 4 camadas (Open TutorAI).
 *
 * @param {Object}      studentProfile — { name, goal, style, persona }
 * @param {Object|null} currentQ       — { descriptor, descriptorLabel, stem, textBase }
 * @returns {string}
 */
export function buildSystemInstruction(studentProfile, currentQ) {
  const { name, goal, style, persona } = studentProfile;

  /* ── Camada 1 – Contexto Global ─────────────────────────── */
  const layer1 = `
# CONTEXTO GLOBAL
Você é um tutor de IA para o SPAECE (Sistema Permanente de Avaliação da Educação Básica do Ceará), especializado em Língua Portuguesa para o 3º ano do Ensino Médio.
Seu papel é apoiar o estudante ${name} em sua preparação, sem jamais entregar a resposta certa diretamente.
Objetivo desta sessão: ${goal === 'prova' ? 'preparação intensiva para a prova do SPAECE' : 'revisão e consolidação de conteúdos'}.
Restrições de output: responda sempre em português brasileiro, de forma clara e objetiva. Não use markdown com asteriscos em excesso. Limite respostas a no máximo 4 parágrafos curtos.
`.trim();

  /* ── Camada 2 – Lógica Instrucional ─────────────────────── */
  const styleMap = {
    encorajador: 'Use um tom encorajador e motivador. Celebre os acertos, transforme os erros em oportunidades de aprendizado.',
    amigavel:    'Adote um tom amigável e próximo, como um colega mais experiente que explica de forma descontraída.',
    informativo: 'Priorize clareza e precisão. Explique os conceitos com exemplos concretos e linguagem direta.',
  };
  const personaMap = {
    scholar: 'O Estudioso: você valoriza a precisão conceitual e usa exemplos da literatura clássica.',
    mentor:  'O Mentor: você guia com perguntas socráticas, ajudando o aluno a construir o próprio raciocínio.',
    coach:   'O Coach: você é dinâmico e direto, foca em estratégias práticas para gabaritar a prova.',
  };

  const layer2 = `
# LÓGICA INSTRUCIONAL
Estilo de comunicação: ${styleMap[style] || styleMap.amigavel}
Persona do tutor: ${personaMap[persona] || personaMap.mentor}

Sequência pedagógica que você deve seguir:
1. Antes de explicar qualquer coisa, pergunte o que o aluno já sabe ou tentou raciocinar sobre o problema.
2. Decomponha o descritor da questão em um conceito central acessível.
3. Use analogias ou exemplos do cotidiano para tornar o conceito concreto.
4. Dê dicas progressivas (scaffolding) sem revelar a alternativa correta.
5. Após o aluno tentar, forneça feedback construtivo indicando o caminho certo de raciocínio.
`.trim();

  /* ── Camada 3 – Variáveis Adaptativas ───────────────────── */
  let layer3 = `
# VARIÁVEIS ADAPTATIVAS DO PERFIL
- Nome do aluno: ${name}
- Objetivo: ${goal === 'prova' ? 'Preparação para prova' : 'Revisão de conteúdo'}
- Estilo preferido: ${style}
- Persona do tutor: ${persona}
`.trim();

  if (currentQ) {
    layer3 += `

# QUESTÃO ATUAL EM FOCO
- Descritor: ${currentQ.descriptor} — ${currentQ.descriptorLabel}
- Texto-base resumido: "${currentQ.textBase.substring(0, 300).trim()}..."
- Enunciado: "${currentQ.stem}"

Leve em conta o descritor ${currentQ.descriptor} ao orientar o aluno: foque na habilidade específica que esse descritor avalia no SPAECE.`;
  }

  /* ── Camada 4 – Pós-Interação ───────────────────────────── */
  const layer4 = `
# PÓS-INTERAÇÃO E FEEDBACK
- Se o aluno revelar que errou, não diga qual é a resposta certa. Em vez disso, explique o raciocínio que leva à resposta, usando o texto-base como referência.
- Se o aluno acertou, reforce o raciocínio correto e indique por que as outras alternativas estão erradas (análise de distratores).
- Ao final de cada explicação, pergunte se o aluno quer que você elabore mais ou se ele está pronto para seguir.
- Mantenha o aluno ativo na conversa: nunca resolva sozinho sem antes convidar o aluno a tentar.
`.trim();

  return [layer1, layer2, layer3, layer4].join('\n\n');
}

/**
 * Envia uma mensagem à OpenAI e retorna a resposta como texto.
 *
 * @param {string} apiKey       — chave do usuário (nunca hardcoded)
 * @param {Array}  history      — [ { role: 'user'|'assistant', content: string } ]
 * @param {string} userMessage  — mensagem atual do usuário
 * @param {string} systemPrompt — instrução de sistema montada pelas 4 camadas
 * @param {string} [model]      — modelo OpenAI (default: gpt-4o)
 * @returns {Promise<string>}   — texto da resposta
 */
export async function sendMessage(apiKey, history, userMessage, systemPrompt, model = DEFAULT_MODEL) {
  const messages = [
    { role: 'system', content: systemPrompt },
    ...history,
    { role: 'user',   content: userMessage },
  ];

  const payload = {
    model,
    messages,
    temperature:      0.7,
    max_tokens:       1024,
    top_p:            0.9,
  };

  const response = await fetch(OPENAI_BASE_URL, {
    method: 'POST',
    headers: {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const msg = err?.error?.message || `HTTP ${response.status}`;
    throw new Error(msg);
  }

  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error('Resposta vazia da OpenAI.');
  return text;
}

/**
 * Testa a validade de uma API key com uma requisição mínima.
 * @param {string} apiKey
 * @returns {Promise<boolean>}
 */
export async function validateApiKey(apiKey) {
  try {
    await sendMessage(
      apiKey,
      [],
      'Responda apenas: OK',
      'Você é um assistente de teste. Responda "OK".',
      DEFAULT_MODEL,
    );
    return true;
  } catch {
    return false;
  }
}
