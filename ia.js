// ia.js
// Provedor de IA do Zaza: o Google Gemini (plano gratuito) é o principal,
// com fallback para a OpenAI quando não há chave do Gemini.
// A chamada ao Gemini é REST pura com o fetch nativo — sem dependência nova.

// A resposta da IA é lida em voz alta no celular, e a voz NUNCA pode ler
// símbolos — nada de markdown, asteriscos, crases, cerquilha, colchetes,
// chaves, barras ou blocos de código. Por isso a IA é instruída (via
// systemInstruction no Gemini e mensagem de sistema na OpenAI) a responder
// sempre em texto simples, e o frontend ainda limpa o texto antes de
// mostrar e de falar (ver limparParaExibir/limparParaFala no app.js).
export const INSTRUCAO_RESPOSTA =
  "Responda sempre em português, em texto simples e curto, sem usar markdown, asteriscos, crases, cerquilha, colchetes, chaves, barras, links ou blocos de código. Use só palavras e pontuação comum.";

// Frase que a Zaza FALA (em voz alta, além de mostrar o texto) quando não
// entende a pergunta ou a IA não devolve resposta — nunca silêncio e nunca
// a mensagem genérica de erro.
export const FRASE_FALLBACK = "Desculpe, não entendi a sua pergunta";

// Modelo principal: gemini-3-flash-preview — o modelo Flash atual da
// geração 3 na v1beta, confirmado na documentação oficial
// (https://ai.google.dev/gemini-api/docs/models) e num teste ao vivo
// relatado no fórum do Google AI Dev. O nome gemini-3.0-flash não
// existe na v1beta (404) e o gemini-2.0-flash foi descontinuado.
// Modelo reserva (estável): gemini-3.8-flash — tentado só quando o
// principal devolve 404, para o app não parar se o Google renomear
// o modelo principal de novo.
export const GEMINI_MODEL = "gemini-3-flash-preview";
export const GEMINI_MODELO_RESERVA = "gemini-3.8-flash";

function urlGemini(modelo) {
  return `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`;
}

// Qual provedor usar, pela presença das chaves. O Gemini ganha sempre que
// a chave dele existe; a OpenAI só entra se não houver chave do Gemini.
export function provedorIA({ geminiKey, openaiKey } = {}) {
  if (geminiKey) return "gemini";
  if (openaiKey) return "openai";
  return "nenhum";
}

async function perguntarAoModelo(modelo, pergunta, chave, fetchImpl) {
  return fetchImpl(`${urlGemini(modelo)}?key=${encodeURIComponent(chave)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      // A instrução de resposta simples vai como systemInstruction, sem
      // mudar o conteúdo da pergunta (os testes conferem o corpo).
      systemInstruction: { parts: [{ text: INSTRUCAO_RESPOSTA }] },
      contents: [{ parts: [{ text: pergunta }] }],
    }),
  });
}

function extrairTexto(dados) {
  const texto = (dados?.candidates?.[0]?.content?.parts || [])
    .map((parte) => parte.text || "")
    .join("");
  // Sem texto, devolve "" em vez de lançar erro: o servidor mapeia para
  // a frase de fallback ("Desculpe, não entendi a sua pergunta"), que é
  // falada em voz alta no app.
  return texto;
}

async function erroGemini(resposta) {
  const detalhe = await resposta.text().catch(() => "");
  return new Error(`Gemini retornou ${resposta.status}: ${detalhe}`);
}

// Pergunta ao Gemini e devolve o texto da resposta.
// fetchImpl existe para os testes passarem um fetch falso.
// Se o modelo principal devolver 404 (não encontrado), tenta uma vez
// o modelo reserva; outros erros (401, 429, 500) não tentam de novo.
export async function consultarGemini(pergunta, chave, fetchImpl = globalThis.fetch) {
  const respostaPrincipal = await perguntarAoModelo(GEMINI_MODEL, pergunta, chave, fetchImpl);
  if (respostaPrincipal.ok) return extrairTexto(await respostaPrincipal.json());
  if (respostaPrincipal.status !== 404) throw await erroGemini(respostaPrincipal);
  const respostaReserva = await perguntarAoModelo(
    GEMINI_MODELO_RESERVA,
    pergunta,
    chave,
    fetchImpl,
  );
  if (!respostaReserva.ok) throw await erroGemini(respostaReserva);
  return extrairTexto(await respostaReserva.json());
}
