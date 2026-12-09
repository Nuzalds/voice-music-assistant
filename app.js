// app.js
import { calcular } from "./calcular.js";
import { rotear, limparNomeMusica } from "./rotear.js";

// Elementos do DOM
const output = document.getElementById("output");
const resetBtn = document.getElementById("reset-btn");
const musicOptions = document.getElementById("music-options");
const youtubeBtn = document.getElementById("youtube-btn");
const spotifyBtn = document.getElementById("spotify-btn");

// Campo único (pergunta, música ou conta) + microfone
const campo = document.getElementById("entrada");
const micBtn = document.getElementById("mic-btn");
const enviarBtn = document.getElementById("enviar-btn");

// Esfera tecnológica (canvas) e resposta da IA
const esferaContainer = document.getElementById("esfera-container");
const esferaCanvas = document.getElementById("esfera-canvas");
const esferaEstadoEl = document.getElementById("esfera-estado");
const esferaResposta = document.getElementById("esfera-resposta");

// ---------------------------------------------------------------------------
// Esfera tecnológica: um campo de energia desenhado em canvas — partículas
// em órbita, linhas de campo magnético e pulsos que se expandem. Nada de
// aspecto material: é energia em movimento. Estados: parada, ouvindo,
// pensando e respondendo. Cada estado muda a velocidade, o brilho e a
// frequência dos pulsos.
// ---------------------------------------------------------------------------

const ESFERA_ESTADOS = {
  parada: { rotulo: "Parada", velocidade: 0.35, brilho: 0.55, pulsoMs: 2400 },
  ouvindo: { rotulo: "Ouvindo...", velocidade: 1.4, brilho: 0.9, pulsoMs: 700 },
  pensando: { rotulo: "Pensando...", velocidade: 2.4, brilho: 1, pulsoMs: 320 },
  respondendo: { rotulo: "Respondendo...", velocidade: 0.9, brilho: 0.8, pulsoMs: 900 },
};

let estadoEsfera = "parada";

function definirEstadoEsfera(estado) {
  if (!ESFERA_ESTADOS[estado]) return;
  estadoEsfera = estado;
  esferaEstadoEl.innerText = ESFERA_ESTADOS[estado].rotulo;
  esferaContainer.className = `estado-${estado}`;
}

const esferaCtx = esferaCanvas.getContext("2d");
const TAMANHO = 220;
const CENTRO = TAMANHO / 2;

// Deixa o desenho nítido em telas de alta densidade.
const dpr = Math.min(window.devicePixelRatio || 1, 2);
esferaCanvas.width = TAMANHO * dpr;
esferaCanvas.height = TAMANHO * dpr;
esferaCtx.scale(dpr, dpr);

// Partículas que orbitam o núcleo em raios, velocidades e sentidos variados.
const particulas = Array.from({ length: 90 }, () => ({
  raio: 22 + Math.random() * 78,
  angulo: Math.random() * Math.PI * 2,
  velocidade: (0.15 + Math.random() * 0.5) * (Math.random() < 0.5 ? 1 : -1),
  tamanho: 0.8 + Math.random() * 1.8,
  matiz: 185 + Math.random() * 30,
  alfa: 0.35 + Math.random() * 0.6,
  xAnterior: null,
  yAnterior: null,
}));

// Linhas de campo magnético: elipses que giram devagar ao redor do núcleo.
const linhasCampo = [
  { raioX: 95, raioY: 38, rotacao: 0.4, velocidade: 0.00012 },
  { raioX: 95, raioY: 38, rotacao: 1.6, velocidade: -0.00009 },
  { raioX: 95, raioY: 38, rotacao: 2.6, velocidade: 0.00007 },
];

// Pulsos que nascem no núcleo e se expandem até sumir.
const pulsos = [];
let ultimoPulso = 0;

function desenharEsfera(tempo) {
  const cfg = ESFERA_ESTADOS[estadoEsfera];
  esferaCtx.clearRect(0, 0, TAMANHO, TAMANHO);

  // Núcleo de energia: brilho que respira (mais rápido quando pensa).
  const pulsoNucleo = 1 + 0.18 * Math.sin(tempo * 0.002 * cfg.velocidade);
  const raioNucleo = 24 * pulsoNucleo;
  const gradiente = esferaCtx.createRadialGradient(CENTRO, CENTRO, 0, CENTRO, CENTRO, raioNucleo * 1.6);
  gradiente.addColorStop(0, `rgba(190, 240, 255, ${0.85 * cfg.brilho})`);
  gradiente.addColorStop(0.35, `rgba(90, 200, 255, ${0.45 * cfg.brilho})`);
  gradiente.addColorStop(1, "rgba(60, 140, 255, 0)");
  esferaCtx.fillStyle = gradiente;
  esferaCtx.beginPath();
  esferaCtx.arc(CENTRO, CENTRO, raioNucleo * 1.6, 0, Math.PI * 2);
  esferaCtx.fill();

  // Linhas de campo magnético.
  esferaCtx.lineWidth = 1;
  for (const linha of linhasCampo) {
    linha.rotacao += linha.velocidade * cfg.velocidade * 16;
    esferaCtx.strokeStyle = `rgba(90, 200, 255, ${0.22 * cfg.brilho})`;
    esferaCtx.beginPath();
    esferaCtx.ellipse(CENTRO, CENTRO, linha.raioX, linha.raioY, linha.rotacao, 0, Math.PI * 2);
    esferaCtx.stroke();
  }

  // Partículas em órbita, com rastro curto.
  for (const p of particulas) {
    p.angulo += p.velocidade * 0.02 * cfg.velocidade;
    const x = CENTRO + Math.cos(p.angulo) * p.raio;
    const y = CENTRO + Math.sin(p.angulo) * p.raio * 0.92;
    if (p.xAnterior !== null) {
      esferaCtx.strokeStyle = `hsla(${p.matiz}, 100%, 70%, ${p.alfa * 0.35 * cfg.brilho})`;
      esferaCtx.lineWidth = 1;
      esferaCtx.beginPath();
      esferaCtx.moveTo(p.xAnterior, p.yAnterior);
      esferaCtx.lineTo(x, y);
      esferaCtx.stroke();
    }
    esferaCtx.fillStyle = `hsla(${p.matiz}, 100%, 72%, ${p.alfa * cfg.brilho})`;
    esferaCtx.beginPath();
    esferaCtx.arc(x, y, p.tamanho, 0, Math.PI * 2);
    esferaCtx.fill();
    p.xAnterior = x;
    p.yAnterior = y;
  }

  // Pulsos: nascem no núcleo de tempos em tempos e se expandem.
  if (tempo - ultimoPulso > cfg.pulsoMs) {
    pulsos.push({ raio: raioNucleo, alfa: 0.7 });
    ultimoPulso = tempo;
  }
  for (let i = pulsos.length - 1; i >= 0; i--) {
    const pulso = pulsos[i];
    pulso.raio += 1.1 * cfg.velocidade;
    pulso.alfa -= 0.006 * cfg.velocidade;
    if (pulso.alfa <= 0 || pulso.raio > 115) {
      pulsos.splice(i, 1);
      continue;
    }
    esferaCtx.strokeStyle = `rgba(120, 215, 255, ${pulso.alfa * cfg.brilho})`;
    esferaCtx.lineWidth = 1.5;
    esferaCtx.beginPath();
    esferaCtx.arc(CENTRO, CENTRO, pulso.raio, 0, Math.PI * 2);
    esferaCtx.stroke();
  }

  requestAnimationFrame(desenharEsfera);
}

requestAnimationFrame(desenharEsfera);

// ---------------------------------------------------------------------------
// Microfone com transcrição ao vivo: o que você fala vai sendo escrito no
// campo em tempo real (resultados intermediários) e, quando você termina de
// falar (pausa), o conteúdo do campo é enviado sozinho. Clicar no microfone
// de novo também para a escuta e envia o que já foi transcrito.
// ---------------------------------------------------------------------------

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let ouvindo = false;
let textoBase = ""; // o que já estava no campo quando o microfone ligou
let transcricaoFinal = "";

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = "pt-BR";
  recognition.continuous = true;
  recognition.interimResults = true;

  recognition.onresult = (event) => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const resultado = event.results[i];
      if (resultado.isFinal) {
        transcricaoFinal += resultado[0].transcript;
      } else {
        interim += resultado[0].transcript;
      }
    }
    // Escreve no campo em tempo real: texto anterior + o que já ficou
    // pronto + o trecho que ainda está sendo falado.
    campo.value = textoBase + transcricaoFinal + interim;
    campo.focus();
    campo.setSelectionRange(campo.value.length, campo.value.length);
  };

  recognition.onend = () => {
    const estavaOuvindo = ouvindo;
    ouvindo = false;
    micBtn.classList.remove("ouvindo");
    micBtn.innerText = "🎙️";
    if (estadoEsfera === "ouvindo") definirEstadoEsfera("parada");
    // Terminou de falar e tem texto transcrito: envia sozinho.
    if (estavaOuvindo && transcricaoFinal.trim()) {
      setTimeout(() => {
        if (campo.value.trim()) enviar();
      }, 500);
    }
  };

  recognition.onerror = (event) => {
    console.error("Erro no reconhecimento de voz:", event.error);
    ouvindo = false;
    micBtn.classList.remove("ouvindo");
    micBtn.innerText = "🎙️";
    if (estadoEsfera === "ouvindo") definirEstadoEsfera("parada");
    if (event.error === "not-allowed") {
      output.innerText = "Permita o uso do microfone no navegador para falar com o assistente.";
    } else if (event.error === "no-speech") {
      output.innerText = "Não ouvi nada. Clique no microfone e tente novamente.";
    }
  };

  recognition.onspeechend = () => {
    // Uma pausa encerra a escuta; o onend cuida de enviar o texto.
    try {
      recognition.stop();
    } catch {
      // O microfone já estava parado; nada a fazer.
    }
  };
} else {
  // Navegador sem suporte a reconhecimento de voz (ex.: Firefox, Safari)
  output.innerText = "Seu navegador não suporta reconhecimento de voz. Use o Chrome ou o Edge para falar com o assistente.";
  micBtn.disabled = true;
}

function ligarMicrofone() {
  if (!recognition || ouvindo) return;
  textoBase = campo.value ? campo.value.trimEnd() + " " : "";
  transcricaoFinal = "";
  ouvindo = true;
  micBtn.classList.add("ouvindo");
  micBtn.innerText = "⏹️";
  definirEstadoEsfera("ouvindo");
  output.innerText = "Ouvindo... fale agora.";
  try {
    recognition.start();
  } catch {
    // Já estava ouvindo; ignora o segundo clique.
    ouvindo = false;
    micBtn.classList.remove("ouvindo");
    micBtn.innerText = "🎙️";
  }
}

function pararMicrofone() {
  if (!recognition || !ouvindo) return;
  try {
    recognition.stop();
  } catch {
    // O microfone já estava parado; o onend resolve o resto.
  }
}

micBtn.addEventListener("click", () => {
  if (ouvindo) {
    pararMicrofone();
  } else {
    ligarMicrofone();
  }
});

// Falar (com voz em português; cancela a fala anterior para não embolar)
function falar(texto, aoTerminar) {
  output.innerText = texto;
  const synth = window.speechSynthesis;
  const utter = new SpeechSynthesisUtterance(texto);
  utter.lang = "pt-BR";
  if (aoTerminar) utter.onend = aoTerminar;
  synth.cancel();
  synth.speak(utter);
}

// Endereço da API: em localhost usa o servidor local; na demo (GitHub Pages)
// usa o backend gratuito hospedado no Render.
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

// Pergunta para a IA: a esfera entra no estado "pensando", mostra a resposta
// em destaque e lê em voz alta. Sem backend, mostra a mesma mensagem
// amigável de "backend não configurado" que consultarIA já devolve.
async function perguntarEsfera(pergunta) {
  const texto = (pergunta || "").trim();
  if (!texto) {
    esferaResposta.innerText = "Digite ou fale uma pergunta no campo.";
    return;
  }
  definirEstadoEsfera("pensando");
  esferaResposta.innerText = "";
  enviarBtn.disabled = true;
  try {
    const resposta = await consultarIA(texto);
    esferaResposta.innerText = resposta;
    definirEstadoEsfera("respondendo");
    falar(resposta, () => definirEstadoEsfera("parada"));
  } finally {
    enviarBtn.disabled = false;
  }
}

// Campo único: decide para onde vai o texto — música, conta ou pergunta.
function enviar() {
  const texto = campo.value.trim();
  if (!texto) {
    output.innerText = "Digite ou fale alguma coisa no campo.";
    return;
  }
  const rota = rotear(texto);

  if (rota.tipo === "musica") {
    const musica = limparNomeMusica(rota.texto);
    if (!musica) {
      falar("Qual música você quer ouvir?");
    } else {
      falar(`Você quer ouvir "${musica}" no YouTube ou Spotify?`);
      mostrarOpcoesMusica(musica);
    }
  } else if (rota.tipo === "conta") {
    const resultado = calcular(rota.texto);
    falar(resultado);
  } else {
    perguntarEsfera(rota.texto);
  }
}

enviarBtn.addEventListener("click", enviar);

campo.addEventListener("keydown", (event) => {
  if (event.key === "Enter") enviar();
});

resetBtn.addEventListener("click", () => {
  output.innerText = "";
  campo.value = "";
  textoBase = "";
  transcricaoFinal = "";
  definirEstadoEsfera("parada");
  esferaResposta.innerText = "";
  try {
    recognition?.stop();
  } catch {
    // O microfone não estava ligado; nada a fazer.
  }
  musicOptions.style.display = "none";
});
