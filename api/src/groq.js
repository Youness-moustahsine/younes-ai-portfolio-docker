// Client minimal pour l'API Groq (compatible OpenAI) — utilise fetch natif de Node 20
const GROQ_URL = process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1/chat/completions';

function isConfigured() {
  const k = process.env.GROQ_API_KEY || '';
  return k.startsWith('gsk_') && !k.includes('votre_cle');
}

async function groqChat({ messages, tools, temperature = 0.6, maxTokens = 700 }) {
  const body = {
    model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    messages,
    temperature,
    max_tokens: maxTokens,
  };
  if (tools) {
    body.tools = tools;
    body.tool_choice = 'auto';
  }

  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Groq ${res.status}: ${txt.slice(0, 300)}`);
  }
  const data = await res.json();
  return data.choices[0].message;
}

module.exports = { groqChat, isConfigured };
