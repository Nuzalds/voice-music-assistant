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

// Cadeia de modelos do Gemini (plano gratuito): o modelo principal é
// gemini-3-flash-preview — o modelo Flash atual da geração 3 na v1beta,
// confirmado na documentação oficial
// (https://ai.google.dev/gemini-api/docs/models) e num teste ao vivo
// relatado no fórum do Google AI Dev. O nome gemini-3.0-flash não
// existe na v1beta (404) e o gemini-2.0-flash foi descontinuado.
// Cada modelo tem a sua própria cota diária no Free Tier (20
// requisições/dia por modelo, erro 429 RESOURCE_EXHAUSTED) — por isso,
// quando um modelo esgota a cota (429) ou não existe mais (404), o
// próximo da cadeia é tentado e o primeiro que responder vence. Ordem
// pela chance de funcionar com uma chave nova: gemini-3.8-flash é o
// Flash atual estável; gemini-3.5-flash-lite é o leve da geração 3
// (o Google recomenda ele no lugar do 2.5-flash-lite, que devolve 404
// "no longer available to new users" para chaves novas); gemma-3-27b-it
// é de outra família (Gemma, pesos abertos), com cota própria;
// gemini-2.5-flash-lite fecha a cadeia — provavelmente 404 para chave
// nova, mas não custa nada tentar por último.
export const GEMINI_MODELOS = [
  "gemini-3-flash-preview",
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemma-3-27b-it",
  "gemini-2.5-flash-lite",
];
export const GEMINI_MODEL = GEMINI_MODELOS[0];
export const GEMINI_MODELO_RESERVA = GEMINI_MODELOS[GEMINI_MODELOS.length - 1];

// Status em que vale tentar o próximo modelo da cadeia: 404 (modelo
// não encontrado), 429 (cota diária esgotada) e 503 (modelo
// sobrecarregado no momento). Outros erros (401, 500) são problema da
// chave ou do serviço, não do modelo — não adianta trocar de modelo.
const STATUS_TENTAR_PROXIMO_MODELO = new Set([404, 429, 503]);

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
// Percorre a cadeia de modelos (GEMINI_MODELOS): quando um modelo
// devolve 404, 429 ou 503, tenta o próximo; o primeiro que responder
// com sucesso vence e o nome dele é registrado no log do servidor
// (para conferir no Render qual modelo respondeu). Outros erros
// (401, 500) não tentam de novo: são problema da chave ou do serviço.
// Se nenhum modelo responder, lança o erro do último tentado.
export async function consultarGemini(pergunta, chave, fetchImpl = globalThis.fetch) {
  let ultimoErro = null;
  for (const modelo of GEMINI_MODELOS) {
    const resposta = await perguntarAoModelo(modelo, pergunta, chave, fetchImpl);
    if (resposta.ok) {
      console.log(`IA respondeu com o modelo ${modelo}`);
      return extrairTexto(await resposta.json());
    }
    if (!STATUS_TENTAR_PROXIMO_MODELO.has(resposta.status)) {
      throw await erroGemini(resposta);
    }
    console.warn(`Modelo ${modelo} falhou (${resposta.status}); tentando o próximo.`);
    ultimoErro = await erroGemini(resposta);
  }
  throw ultimoErro;
}
