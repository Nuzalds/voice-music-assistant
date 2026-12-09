// ia.js
// Provedor de IA do Zaza: o Google Gemini (plano gratuito) é o principal,
// com fallback para a OpenAI quando não há chave do Gemini.
// A chamada ao Gemini é REST pura com o fetch nativo — sem dependência nova.

export const GEMINI_MODEL = "gemini-3.0-flash";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

// Qual provedor usar, pela presença das chaves. O Gemini ganha sempre que
// a chave dele existe; a OpenAI só entra se não houver chave do Gemini.
export function provedorIA({ geminiKey, openaiKey } = {}) {
  if (geminiKey) return "gemini";
  if (openaiKey) return "openai";
  return "nenhum";
}

// Pergunta ao Gemini e devolve o texto da resposta.
// fetchImpl existe para os testes passarem um fetch falso.
export async function consultarGemini(pergunta, chave, fetchImpl = globalThis.fetch) {
  const resposta = await fetchImpl(`${GEMINI_URL}?key=${encodeURIComponent(chave)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: pergunta }] }],
    }),
  });
  if (!resposta.ok) {
    const detalhe = await resposta.text().catch(() => "");
    throw new Error(`Gemini retornou ${resposta.status}: ${detalhe}`);
  }
  const dados = await resposta.json();
  const texto = (dados?.candidates?.[0]?.content?.parts || [])
    .map((parte) => parte.text || "")
    .join("");
  if (!texto) throw new Error("Gemini não devolveu texto na resposta");
  return texto;
}
