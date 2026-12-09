// app.js
import { calcular } from "./calcular.js";
import { rotear, limparNomeMusica } from "./rotear.js";

// Elementos do DOM
const output = document.getElementById("output");
const resetBtn = document.getElementById("reset-btn");

// Tocador embutido
const playerContainer = document.getElementById("player-container");
const playerEl = document.getElementById("player");
const tocandoAgora = document.getElementById("tocando-agora");
const tocarBtn = document.getElementById("tocar-btn");
const youtubeAbrirBtn = document.getElementById("youtube-abrir-btn");
const spotifyAbrirBtn = document.getElementById("spotify-abrir-btn");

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
  // "Ouvindo" é de longe o estado mais vibrante: o mais rápido, o mais
  // brilhante (brilho acima de 1 satura os alfas), pulsos mais frequentes,
  // partículas maiores, núcleo que respira mais fundo e cores rosa/violeta
  // bem saturadas — é óbvio à primeira vista que alguém está falando.
  // Os outros estados usam o azul/ciano calmo de antes, com o "pensando"
  // mais contido do que era para aumentar a diferença.
  parada: { rotulo: "Parada", velocidade: 0.35, brilho: 0.55, pulsoMs: 2400, matiz: 195, saturacao: 70, tamanhoParticula: 1, nucleo: ["190, 240, 255", "90, 200, 255", "60, 140, 255"] },
  ouvindo: { rotulo: "Ouvindo...", velocidade: 3.2, brilho: 1.4, pulsoMs: 240, matiz: 315, saturacao: 100, tamanhoParticula: 1.7, nucleo: ["255, 215, 245", "255, 45, 175", "150, 40, 255"] },
  pensando: { rotulo: "Pensando...", velocidade: 1.5, brilho: 0.85, pulsoMs: 550, matiz: 200, saturacao: 80, tamanhoParticula: 1, nucleo: ["190, 240, 255", "90, 200, 255", "60, 140, 255"] },
  respondendo: { rotulo: "Respondendo...", velocidade: 0.9, brilho: 0.8, pulsoMs: 900, matiz: 190, saturacao: 75, tamanhoParticula: 1, nucleo: ["190, 240, 255", "90, 200, 255", "60, 140, 255"] },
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
// O matiz de cada uma é um deslocamento sobre o matiz base do estado atual
// (rosa/violeta quando ouvindo, azul/ciano nos outros), por isso guardamos
// só o deslocamento aqui e somamos o matiz do estado na hora de desenhar.
const particulas = Array.from({ length: 90 }, () => ({
  raio: 22 + Math.random() * 78,
  angulo: Math.random() * Math.PI * 2,
  velocidade: (0.15 + Math.random() * 0.5) * (Math.random() < 0.5 ? 1 : -1),
  tamanho: 0.8 + Math.random() * 1.8,
  matizOffset: Math.random() * 30,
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

  // Núcleo de energia: brilho que respira (mais fundo quando ouvindo) e
  // usa as cores do estado — rosa/violeta vivo ao ouvir, azul nos outros.
  const pulsoNucleo = 1 + 0.18 * cfg.tamanhoParticula * Math.sin(tempo * 0.002 * cfg.velocidade);
  const raioNucleo = 24 * pulsoNucleo;
  const gradiente = esferaCtx.createRadialGradient(CENTRO, CENTRO, 0, CENTRO, CENTRO, raioNucleo * 1.6);
  gradiente.addColorStop(0, `rgba(${cfg.nucleo[0]}, ${0.85 * cfg.brilho})`);
  gradiente.addColorStop(0.35, `rgba(${cfg.nucleo[1]}, ${0.45 * cfg.brilho})`);
  gradiente.addColorStop(1, `rgba(${cfg.nucleo[2]}, 0)`);
  esferaCtx.fillStyle = gradiente;
  esferaCtx.beginPath();
  esferaCtx.arc(CENTRO, CENTRO, raioNucleo * 1.6, 0, Math.PI * 2);
  esferaCtx.fill();

  // Linhas de campo magnético, na cor do estado.
  esferaCtx.lineWidth = 1;
  for (const linha of linhasCampo) {
    linha.rotacao += linha.velocidade * cfg.velocidade * 16;
    esferaCtx.strokeStyle = `hsla(${cfg.matiz}, ${cfg.saturacao}%, 65%, ${0.22 * cfg.brilho})`;
    esferaCtx.beginPath();
    esferaCtx.ellipse(CENTRO, CENTRO, linha.raioX, linha.raioY, linha.rotacao, 0, Math.PI * 2);
    esferaCtx.stroke();
  }

  // Partículas em órbita, com rastro curto. O matiz segue o estado atual
  // (rosa/violeta ao ouvir) e o tamanho cresce no estado "ouvindo".
  for (const p of particulas) {
    p.angulo += p.velocidade * 0.02 * cfg.velocidade;
    const x = CENTRO + Math.cos(p.angulo) * p.raio;
    const y = CENTRO + Math.sin(p.angulo) * p.raio * 0.92;
    const matizParticula = cfg.matiz + p.matizOffset;
    if (p.xAnterior !== null) {
      esferaCtx.strokeStyle = `hsla(${matizParticula}, ${cfg.saturacao}%, 70%, ${p.alfa * 0.35 * cfg.brilho})`;
      esferaCtx.lineWidth = 1;
      esferaCtx.beginPath();
      esferaCtx.moveTo(p.xAnterior, p.yAnterior);
      esferaCtx.lineTo(x, y);
      esferaCtx.stroke();
    }
    esferaCtx.fillStyle = `hsla(${matizParticula}, ${cfg.saturacao}%, 72%, ${p.alfa * cfg.brilho})`;
    esferaCtx.beginPath();
    esferaCtx.arc(x, y, p.tamanho * cfg.tamanhoParticula, 0, Math.PI * 2);
    esferaCtx.fill();
    p.xAnterior = x;
    p.yAnterior = y;
  }

  // Pulsos: nascem no núcleo de tempos em tempos e se expandem. Ao ouvir
  // nascem bem mais vezes e com traço mais grosso.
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
    esferaCtx.strokeStyle = `hsla(${cfg.matiz}, ${cfg.saturacao}%, 70%, ${pulso.alfa * cfg.brilho})`;
    esferaCtx.lineWidth = 1.5 * cfg.tamanhoParticula;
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
  prepararVoz();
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
  // Se uma música pedida antes ficou bloqueada aguardando play, este
  // toque é um gesto novo: tenta tocar de novo antes de ligar o microfone.
  if (autoplayPendente) tentarTocar();
  if (ouvindo) {
    pararMicrofone();
  } else {
    ligarMicrofone();
  }
});

// Falar (com voz em português; cancela a fala anterior para não embolar).
// No iPhone/Safari a síntese tem três armadilhas: as vozes em pt-BR só
// ficam prontas depois (voiceschanged) — por isso a fala procura a voz
// pt-BR na hora e o app pré-carrega as vozes no gesto da usuária; um
// cancel() seguido de speak() no mesmo instante pode descartar a fala
// nova — por isso espera ~100 ms depois de cancelar; e falas longas
// podem pausar sozinhas no iOS — por isso a síntese é retomada sozinha
// de tempos em tempos até terminar.
let intervaloResumoVoz = null;

function pararResumoVoz() {
  if (intervaloResumoVoz !== null) {
    clearInterval(intervaloResumoVoz);
    intervaloResumoVoz = null;
  }
}

// Pré-carrega as vozes no gesto da usuária: no iPhone as vozes chegam
// depois e falar antes delas carregarem pode sair mudo.
function prepararVoz() {
  try {
    window.speechSynthesis?.getVoices?.();
  } catch {
    // Voz indisponível; a fala só não sai em voz alta.
  }
}

prepararVoz();
if (window.speechSynthesis?.addEventListener) {
  window.speechSynthesis.addEventListener("voiceschanged", prepararVoz);
}

function falar(texto, aoTerminar) {
  output.innerText = texto;
  const synth = window.speechSynthesis;
  if (!synth) return;
  pararResumoVoz();
  const utter = new SpeechSynthesisUtterance(texto);
  utter.lang = "pt-BR";
  const vozes = typeof synth.getVoices === "function" ? synth.getVoices() : [];
  const vozPtBr = vozes.find((v) => (v.lang || "").toLowerCase().startsWith("pt-br"));
  if (vozPtBr) utter.voice = vozPtBr;
  utter.onend = () => {
    pararResumoVoz();
    if (aoTerminar) aoTerminar();
  };
  utter.onerror = () => {
    pararResumoVoz();
    if (aoTerminar) aoTerminar();
  };
  synth.cancel();
  setTimeout(() => {
    intervaloResumoVoz = setInterval(() => {
      if (synth.paused) synth.resume();
    }, 5000);
    synth.speak(utter);
    setTimeout(() => {
      if (synth.paused) synth.resume();
    }, 250);
  }, 100);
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

// ---------------------------------------------------------------------------
// Tocador embutido (YouTube IFrame API, sem chave de API e sem login): a
// música toca direto no app e começa sozinha, sem apertar play. Pedir outra
// música para a anterior e toca a nova no mesmo tocador. Os botões "Abrir
// no YouTube" e "Abrir no Spotify" ficam visíveis junto ao tocador para
// quem preferir ouvir fora do app. Se a API do YouTube não carregar
// (ex.: sem internet), usa um iframe simples com a busca do YouTube, que
// também não precisa de chave.
// ---------------------------------------------------------------------------

let tocadorYT = null;
let tocadorPronto = false;
let musicaAtual = "";
let apiYouTubePromise = null;

function carregarApiYouTube() {
  if (window.YT && window.YT.Player) return Promise.resolve(true);
  if (apiYouTubePromise) return apiYouTubePromise;
  apiYouTubePromise = new Promise((resolve) => {
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
    window.onYouTubeIframeAPIReady = () => resolve(true);
    // Se a API não responder em 8s, desiste dela e usa o iframe simples.
    setTimeout(() => resolve(!!(window.YT && window.YT.Player)), 8000);
  });
  return apiYouTubePromise;
}

// Autoplay: a música deve começar a tocar sozinha quando pedida, sem
// apertar play. O navegador (principalmente o Safari do iPhone) pode
// bloquear o som se a tentativa ficar longe do toque da usuária: por
// isso o tocador já nasce pronto e o play é pedido logo ao carregar a
// busca. Se o navegador pausar mesmo assim, tenta de novo duas vezes;
// se continuar bloqueado, mostra o botão "Tocar" — o tocador nunca fica
// parado sem forma de tocar.
let autoplayPendente = false;
let tentativasAutoplay = 0;
const MAX_TENTATIVAS_AUTOPLAY = 2;

function mostrarBotaoTocar() {
  tocarBtn.style.display = "block";
}

function esconderBotaoTocar() {
  tocarBtn.style.display = "none";
}

function tentarTocar() {
  if (!tocadorYT || !tocadorPronto) return;
  try {
    tocadorYT.playVideo();
  } catch {
    mostrarBotaoTocar();
  }
}

function pedirAutoplay() {
  autoplayPendente = true;
  tentativasAutoplay = 0;
  tentarTocar();
}

function aoMudarEstadoPlayer(evento) {
  const estado = evento?.data;
  // Estados do YouTube: 1 = tocando, 2 = pausado, 5 = em espera
  // (vídeo carregado, parado).
  if (estado === 1) {
    autoplayPendente = false;
    esconderBotaoTocar();
    return;
  }
  if (!autoplayPendente) return;
  if (estado === 5) {
    // Vídeo carregado mas parado: pede o play de novo.
    tentarTocar();
    return;
  }
  if (estado === 2) {
    tentativasAutoplay += 1;
    if (tentativasAutoplay <= MAX_TENTATIVAS_AUTOPLAY) {
      setTimeout(tentarTocar, 400);
    } else {
      autoplayPendente = false;
      mostrarBotaoTocar();
    }
  }
}

// O botão "Tocar" só aparece se o navegador bloquear o autoplay: um
// toque nele é um gesto da usuária, então o play sempre funciona.
tocarBtn.addEventListener("click", () => {
  esconderBotaoTocar();
  autoplayPendente = false;
  tentarTocar();
});

// Cria o tocador do YouTube (ainda sem vídeo). Ele fica pronto antes da
// primeira música ser pedida: quando ela chega, basta carregar a busca
// e tocar — a tentativa de tocar fica perto do toque da usuária, e o
// navegador aceita o autoplay com som.
function criarTocador() {
  if (tocadorYT || !window.YT || !window.YT.Player) return;
  tocadorYT = new window.YT.Player("player", {
    height: "200",
    width: "100%",
    // autoplay: 1 pede o play automático; playsinline: 1 mantém o vídeo
    // dentro do app no iPhone, sem pular para tela cheia.
    playerVars: { autoplay: 1, playsinline: 1 },
    events: {
      onReady: () => {
        tocadorPronto = true;
        tocarBusca();
      },
      onStateChange: aoMudarEstadoPlayer,
    },
  });
}

// Pré-carrega a API do YouTube ao abrir o app e já deixa o tocador
// criado: a música começa a tocar sozinha quando pedida.
carregarApiYouTube().then((apiOk) => {
  if (apiOk) criarTocador();
});

// Para o que está tocando, carrega a busca da música atual no tocador e
// pede o play na hora: o loadPlaylist nem sempre dispara o play sozinho.
function tocarBusca() {
  if (!tocadorYT || !tocadorPronto || !musicaAtual) return;
  try {
    tocadorYT.stopVideo();
  } catch {
    // Não havia vídeo tocando; nada a parar.
  }
  tocadorYT.loadPlaylist({ listType: "search", list: musicaAtual });
  pedirAutoplay();
}

function usarIframeBusca(musica) {
  // #player ainda é a div original aqui: este caminho só roda quando a API
  // do YouTube não carregou, então nenhum tocador a substituiu.
  playerEl.innerHTML =
    `<iframe width="100%" height="200" src="https://www.youtube.com/embed?listType=search&list=${encodeURIComponent(musica)}&autoplay=1" ` +
    `frameborder="0" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
}

async function tocarNoApp(musica) {
  musicaAtual = musica;
  playerContainer.style.display = "block";
  tocandoAgora.innerText = `Tocando: ${musica}`;
  youtubeAbrirBtn.onclick = () => {
    window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(musica)}`, "_blank");
  };
  spotifyAbrirBtn.onclick = () => {
    window.open(`https://open.spotify.com/search/${encodeURIComponent(musica)}`, "_blank");
  };

  // A pergunta já foi atendida: o campo fica em branco depois que a
  // música começa a carregar (o placeholder volta a aparecer).
  campo.value = "";

  // Caminho rápido: tocador já pronto — carrega a busca AGORA, dentro do
  // gesto da usuária (toque em Enviar ou Enter), sem await no meio. Um
  // await quebra a cadeia do gesto e o Safari do iPhone bloqueia o som;
  // era isso que deixava a música parada no celular. Se o tocador ainda
  // não estiver pronto, cai no caminho com await de antes (o onReady
  // chama tocarBusca quando ele ficar pronto).
  if (tocadorYT && tocadorPronto) {
    tocarBusca();
    return;
  }

  try {
    const apiOk = await carregarApiYouTube();
    if (apiOk && window.YT && window.YT.Player) {
      if (!tocadorYT) {
        criarTocador();
        // O tocador acabou de ser criado: o onReady chama tocarBusca().
      } else if (tocadorPronto) {
        tocarBusca();
      }
      // Se o tocador existe mas ainda não está pronto, o onReady cuida
      // de tocar a busca quando ele ficar pronto.
    } else {
      usarIframeBusca(musica);
    }
  } catch (err) {
    console.error(err);
    usarIframeBusca(musica);
  }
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
    // A resposta chegou: o campo fica em branco (o placeholder volta).
    campo.value = "";
    definirEstadoEsfera("respondendo");
    falar(resposta, () => definirEstadoEsfera("parada"));
  } finally {
    enviarBtn.disabled = false;
  }
}

// Campo único: decide para onde vai o texto — música, conta ou pergunta.
function enviar() {
  prepararVoz();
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
      falar(`Tocando "${musica}".`);
      tocarNoApp(musica);
    }
  } else if (rota.tipo === "conta") {
    const resultado = calcular(rota.texto);
    falar(resultado);
    // O resultado saiu: o campo fica em branco (o placeholder volta).
    campo.value = "";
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
  esferaResposta.innerText = "Oi, eu sou a Zaza!";
  try {
    recognition?.stop();
  } catch {
    // O microfone não estava ligado; nada a fazer.
  }
  try {
    tocadorYT?.stopVideo();
  } catch {
    // Nenhum vídeo tocando; nada a parar.
  }
  playerContainer.style.display = "none";
  tocandoAgora.innerText = "";
});
