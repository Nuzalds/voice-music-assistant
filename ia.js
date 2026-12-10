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

// Instrução completa enviada ao modelo: as regras de texto simples MAIS
// a data de hoje por extenso. Sem a data, a IA só recebe a pergunta e
// responde perguntas de data ("que ano estamos?", "que dia é hoje?")
// com o conhecimento do treino dela, que para na casa de 2024 — a Zaza
// dizia que estávamos em 2024. A data é calculada no momento da
// pergunta (parâmetro `data` existe para os testes passarem uma data
// fixa) e formatada em pt-BR no fuso de São Paulo, ex.: "Hoje é
// quarta-feira, 9 de dezembro de 2026." A frase da data usa só
// palavras, vírgula, ponto e números — nada que a voz não possa ler.
export function instrucaoResposta(data = new Date()) {
  const hoje = data.toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return `${INSTRUCAO_RESPOSTA} Hoje é ${hoje}. Para perguntas sobre a data de hoje, o ano atual ou fatos atuais, use esta data como referência, e não o seu conhecimento de treino.`;
}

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
// próximo da cadeia é tentado e o primeiro que responder vence. A
// ordem é pelos modelos mais RÁPIDOS primeiro: em 09/12 os logs do
// Render mostraram que o gemini-3.8-flash é lento (44–75 s por
// pedido, às vezes 503) e o app desiste aos 60 s antes de tentar o
// próximo — por isso o gemini-3.5-flash-lite, que respondeu em 1–2 s
// nas vezes em que foi tentado, vem logo depois do principal, e o
// 3.8-flash fica em 3º. gemma-3-27b-it é de outra família (Gemma,
// pesos abertos), com cota própria; gemini-2.5-flash-lite fecha a
// cadeia — provavelmente 404 para chave nova ("no longer available
// to new users"), mas não custa nada tentar por último.
export const GEMINI_MODELOS = [
  "gemini-3-flash-preview",
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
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

// Tempo máximo por modelo na cadeia (10 s): um modelo saudável do
// Gemini responde em 1–3 s; se passar disso, está lento demais e
// não vale esperar — o próximo modelo é tentado. 10 s por modelo
// vezes 5 modelos = 50 s no pior caso, dentro do timeout de 60 s
// do app (que mostra "A Zaza demorou demais para responder"): a
// cadeia inteira cabe no orçamento da pergunta.
export const TEMPO_LIMITE_MODELO_MS = 10000;

async function perguntarAoModelo(modelo, pergunta, chave, fetchImpl, tempoLimiteMs) {
  const controlador = new AbortController();
  const limite = setTimeout(() => controlador.abort(), tempoLimiteMs);
  try {
    return await fetchImpl(`${urlGemini(modelo)}?key=${encodeURIComponent(chave)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controlador.signal,
      body: JSON.stringify({
        // A instrução de resposta simples vai como systemInstruction, sem
        // mudar o conteúdo da pergunta (os testes conferem o corpo).
        // A data de hoje é calculada aqui, no momento da pergunta.
        systemInstruction: { parts: [{ text: instrucaoResposta() }] },
        contents: [{ parts: [{ text: pergunta }] }],
      }),
    });
  } finally {
    clearTimeout(limite);
  }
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
// tempoLimiteMs é o tempo máximo por modelo (padrão
// TEMPO_LIMITE_MODELO_MS); os testes passam um valor menor para não
// esperar 10 s de verdade.
// Percorre a cadeia de modelos (GEMINI_MODELOS): quando um modelo
// devolve 404, 429 ou 503, ou demora demais (timeout por modelo),
// tenta o próximo; o primeiro que responder com sucesso vence e o
// nome dele é registrado no log do servidor (para conferir no Render
// qual modelo respondeu). Outros erros (401, 500) não tentam de
// novo: são problema da chave ou do serviço. Se nenhum modelo
// responder, lança o erro do último tentado.
export async function consultarGemini(
  pergunta,
  chave,
  fetchImpl = globalThis.fetch,
  tempoLimiteMs = TEMPO_LIMITE_MODELO_MS,
) {
  let ultimoErro = null;
  for (const modelo of GEMINI_MODELOS) {
    let resposta;
    try {
      resposta = await perguntarAoModelo(modelo, pergunta, chave, fetchImpl, tempoLimiteMs);
    } catch (erro) {
      // Timeout por modelo: o fetch foi abortado (AbortError) — o
      // modelo está lento demais, tenta o próximo em vez de travar
      // a pergunta inteira. Qualquer outro erro do fetch (rede,
      // por exemplo) continua sendo erro na hora, como antes.
      if (erro?.name === "AbortError") {
        console.warn(`Modelo ${modelo} demorou demais; tentando o próximo.`);
        ultimoErro = new Error(`Gemini demorou demais no modelo ${modelo}`);
        continue;
      }
      throw erro;
    }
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
