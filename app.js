// app.js
import { calcular } from "./calcular.js";

// Elementos do DOM
const startBtn = document.getElementById("start-btn");
const output = document.getElementById("output");
const playBtn = document.getElementById("play-btn");
const songInput = document.getElementById("song-input");
const resetBtn = document.getElementById("reset-btn");
const musicOptions = document.getElementById("music-options");
const youtubeBtn = document.getElementById("youtube-btn");
const spotifyBtn = document.getElementById("spotify-btn");

// Esfera "Me pergunte" (bola mágica da IA)
const esfera = document.getElementById("esfera");
const esferaTexto = document.getElementById("esfera-texto");
const esferaResposta = document.getElementById("esfera-resposta");
const perguntaInput = document.getElementById("pergunta-input");
const perguntarBtn = document.getElementById("perguntar-btn");
const falarPerguntaBtn = document.getElementById("falar-pergunta-btn");

// Verdadeiro enquanto o microfone escuta uma pergunta para a esfera
let ouvindoPergunta = false;

// Reconhecimento de voz (só existe no Chrome e no Edge)
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = "pt-BR";

  recognition.onresult = async (event) => {
    const transcript = event.results[0][0].transcript.toLowerCase();
    if (ouvindoPergunta) {
      // A pergunta foi falada para a esfera "Me pergunte"
      ouvindoPergunta = false;
      perguntaInput.value = transcript;
      perguntarEsfera(transcript);
      return;
    }
    output.innerText = "Você disse: " + transcript;

    try {
      if (
        transcript.includes("somar") || transcript.includes("mais") ||
        transcript.includes("menos") || transcript.includes("vezes") ||
        transcript.includes("dividir")
      ) {
        const resultado = calcular(transcript);
        falar(resultado);

      } else if (
        transcript.includes("tempo") || transcript.includes("clima") ||
        transcript.includes("notícia") || transcript.includes("noticias")
      ) {
        const respostaIA = await consultarIA(transcript);
        falar(respostaIA);

      } else if (transcript.includes("tocar") || transcript.includes("música")) {
        const songName = limparNomeMusica(transcript);
        if (!songName) {
          falar("Qual música você quer ouvir?");
        } else {
          falar(`Você quer ouvir "${songName}" no YouTube ou Spotify?`);
          mostrarOpcoesMusica(songName);
        }

      } else {
        falar("Desculpe, não entendi.");
      }
    } catch (err) {
      console.error(err);
      falar("Ocorreu um erro. Tente novamente.");
    }
  };

  recognition.onerror = (event) => {
    console.error("Erro no reconhecimento de voz:", event.error);
    ouvindoPergunta = false;
    output.innerText = "Erro no reconhecimento de voz. Clique em 'Falar' para tentar novamente.";
  };

  recognition.onspeechend = () => {
    try {
      recognition.stop();
    } catch {
      // O microfone já estava parado; nada a fazer.
    }
  };
} else {
  // Navegador sem suporte a reconhecimento de voz (ex.: Firefox, Safari)
  output.innerText = "Seu navegador não suporta reconhecimento de voz. Use o Chrome ou o Edge para falar com o assistente.";
  startBtn.disabled = true;
  falarPerguntaBtn.disabled = true;
}

startBtn.addEventListener("click", () => {
  if (!recognition) return;
  output.innerText = "Ouvindo...";
  try {
    recognition.start();
  } catch {
    // Já estava ouvindo; ignora o segundo clique.
  }
});

// Falar (com voz em português; cancela a fala anterior para não embolar)
function falar(texto) {
  output.innerText = texto;
  const synth = window.speechSynthesis;
  const utter = new SpeechSynthesisUtterance(texto);
  utter.lang = "pt-BR";
  synth.cancel();
  synth.speak(utter);
}

// Endereço da API: em localhost usa o servidor local; na demo (GitHub Pages)
// usa o backend gratuito hospedado no Render (serviço a ser criado).
// Se o nome do serviço mudar no Render, corrija só esta constante.
const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ? 'http://localhost:5000'
  : 'https://voice-music-assistant.onrender.com';

// Consultar IA
async function consultarIA(texto) {
  output.innerText = "Pensando...";
  try {
    const response = await fetch(`${API_BASE}/ai?question=${encodeURIComponent(texto)}`);
    if (!response.ok) throw new Error("Erro na requisição");
    const data = await response.json();
    return data.answer;
  } catch (err) {
    console.error(err);
    return "Não consegui obter resposta da IA (backend não configurado).";
  }
}

// Extrai o nome da música do comando falado, sem a palavra "música" e
// sem artigos no começo (ex.: "tocar música garota de ipanema" -> "garota de ipanema")
function limparNomeMusica(transcript) {
  let nome = transcript.includes("tocar ")
    ? transcript.split("tocar ")[1]
    : transcript;
  nome = nome
    .replace(/\bm[uú]sica\b/g, "")
    .replace(/^(a|o|as|os|de|do|da|dos|das|uma|um|umas|uns)\s+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return nome;
}

// Música
function mostrarOpcoesMusica(musica) {
  musicOptions.style.display = "block";

  youtubeBtn.onclick = () => {
    window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(musica)}`, "_blank");
    musicOptions.style.display = "none";
  };

  spotifyBtn.onclick = () => {
    window.open(`https://open.spotify.com/search/${encodeURIComponent(musica)}`, "_blank");
    musicOptions.style.display = "none";
  };
}

// Esfera "Me pergunte": envia a pergunta para a IA, mostra a resposta
// em destaque e lê em voz alta. Sem backend, mostra a mesma mensagem
// amigável de "backend não configurado" que consultarIA já devolve.
async function perguntarEsfera(pergunta) {
  const texto = (pergunta || "").trim();
  if (!texto) {
    esferaResposta.innerText = "Digite ou fale uma pergunta para a esfera.";
    return;
  }
  esfera.classList.add("pensando");
  esferaTexto.innerText = "Pensando...";
  esferaResposta.innerText = "";
  perguntarBtn.disabled = true;
  try {
    const resposta = await consultarIA(texto);
    esferaResposta.innerText = resposta;
    falar(resposta);
  } finally {
    esfera.classList.remove("pensando");
    esferaTexto.innerText = "🔮";
    perguntarBtn.disabled = false;
  }
}

perguntarBtn.addEventListener("click", () => perguntarEsfera(perguntaInput.value));

perguntaInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") perguntarEsfera(perguntaInput.value);
});

falarPerguntaBtn.addEventListener("click", () => {
  if (!recognition) return;
  ouvindoPergunta = true;
  esferaResposta.innerText = "Ouvindo sua pergunta...";
  try {
    recognition.start();
  } catch {
    // Já estava ouvindo; a pergunta segue para a esfera.
    ouvindoPergunta = false;
  }
});

playBtn.addEventListener("click", () => {
  const musica = songInput.value.trim();
  if (musica) {
    falar(`Escolha onde tocar a música.`);
    mostrarOpcoesMusica(musica);
  }
});

resetBtn.addEventListener("click", () => {
  output.innerText = "";
  songInput.value = "";
  esfera.classList.remove("pensando");
  esferaTexto.innerText = "🔮";
  esferaResposta.innerText = "";
  perguntaInput.value = "";
  try {
    recognition?.stop();
  } catch {
    // O microfone não estava ligado; nada a fazer.
  }
  musicOptions.style.display = "none";
});
