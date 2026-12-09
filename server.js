// server.js
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import OpenAI from "openai";
import path from "path";
import { fileURLToPath } from "url";
import { consultarGemini, provedorIA, INSTRUCAO_RESPOSTA, FRASE_FALLBACK } from "./ia.js";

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
// O provedor é o Google Gemini (plano gratuito, modelo gemini-3-flash-preview,
// com reserva gemini-3.8-flash se o principal devolver 404)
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
          { role: "system", content: INSTRUCAO_RESPOSTA },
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

// Só escuta quando executado direto (node server.js). Importado pelos
// testes, o app pode ser usado sem subir o servidor.
if (process.argv[1] === __filename) {
  app.listen(PORT, () => console.log(`Servidor rodando em http://localhost:${PORT}`));
}

export { app };
