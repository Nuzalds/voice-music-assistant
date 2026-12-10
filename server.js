// server.js
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import OpenAI from "openai";
import path from "path";
import { fileURLToPath } from "url";
import { consultarGemini, provedorIA, instrucaoResposta, FRASE_FALLBACK } from "./ia.js";
import { buscarVideo } from "./buscar.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

// Serve a página e os arquivos do projeto (index.html, app.js, style.css).
// Arquivos que começam com "." (como o .env) não são servidos.
app.use(express.static(__dirname));

// Cliente da OpenAI, criado só se o fallback for usado (lazy).
let clienteOpenAI = null;
function obterClienteOpenAI() {
  if (!clienteOpenAI) {
    clienteOpenAI = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return clienteOpenAI;
}

// Rota para consultar IA — contrato: GET /ai?question=... devolve
// { answer } ou, em caso de erro, 500 com { error: "Erro ao consultar IA" }.
// O provedor é o Google Gemini (plano gratuito, cadeia de modelos em
// ia.js: gemini-3-flash-preview primeiro; se um modelo devolver 404,
// 429 (cota diária esgotada) ou 503, ou demorar demais (timeout por
// modelo de 10 s), o próximo da cadeia é tentado)
// quando GEMINI_API_KEY existe; sem ela, usa a OpenAI (gpt-4o-mini) se
// OPENAI_API_KEY existir; sem nenhuma das duas, devolve o erro amigável.
app.get("/ai", async (req, res) => {
  try {
    const question = req.query.question || "Olá!";
    const provedor = provedorIA({
      geminiKey: process.env.GEMINI_API_KEY,
      openaiKey: process.env.OPENAI_API_KEY,
    });
    let answer;
    if (provedor === "gemini") {
      answer = await consultarGemini(question, process.env.GEMINI_API_KEY);
    } else if (provedor === "openai") {
      const response = await obterClienteOpenAI().chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: instrucaoResposta() },
          { role: "user", content: question },
        ],
      });
      answer = response.choices[0].message.content;
    } else {
      throw new Error("Nenhuma chave de IA configurada (GEMINI_API_KEY ou OPENAI_API_KEY)");
    }
    // Resposta vazia (a IA não entendeu / não devolveu texto): vira a
    // frase de fallback, que o app mostra e FALA em voz alta — nunca
    // silêncio e nunca a mensagem genérica de erro.
    if (!answer || !answer.trim()) answer = FRASE_FALLBACK;
    res.json({ answer });
  } catch (err) {
    console.error("Erro ao consultar IA:", err);
    res.status(500).json({ error: "Erro ao consultar IA" });
  }
});

const PORT = process.env.PORT || 5000;

// Rota para buscar música — contrato: GET /buscar?musica=... devolve
// { videoId, titulo } ou 404 com { error: "nao_encontrado" }.
// O tocador do YouTube não aceita mais busca por lista (listType:
// "search" foi descontinuado em 15/11/2020), então o servidor resolve
// a busca num videoId e o app carrega o vídeo por id.
app.get("/buscar", async (req, res) => {
  try {
    const video = await buscarVideo(req.query.musica || "");
    if (!video) return res.status(404).json({ error: "nao_encontrado" });
    res.json(video);
  } catch (err) {
    console.error("Erro ao buscar música:", err);
    res.status(500).json({ error: "Erro ao buscar música" });
  }
});

// Só escuta quando executado direto (node server.js). Importado pelos
// testes, o app pode ser usado sem subir o servidor.
if (process.argv[1] === __filename) {
  app.listen(PORT, () => console.log(`Servidor rodando em http://localhost:${PORT}`));
}

export { app };
