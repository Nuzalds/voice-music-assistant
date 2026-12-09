// server.js
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import OpenAI from "openai";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

// Serve a página e os arquivos do projeto (index.html, app.js, style.css).
// Arquivos que começam com "." (como o .env) não são servidos.
app.use(express.static(__dirname));

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Rota para consultar IA
app.get("/ai", async (req, res) => {
  try {
    const question = req.query.question || "Olá!";
    const response = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: question }],
    });

    res.json({ answer: response.choices[0].message.content });
  } catch (err) {
    console.error("Erro na API da OpenAI:", err);
    res.status(500).json({ error: "Erro ao consultar IA" });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Servidor rodando em http://localhost:${PORT}`));
