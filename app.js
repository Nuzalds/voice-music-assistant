// app.js
import { calcular } from "./calcular.js";
import { temRaizQuadrada, calcularRaizQuadrada } from "./raiz-quadrada.js";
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
// pensando, respondendo e tocando (música tocando com som de verdade).
// Cada estado muda a velocidade, o brilho e a frequência dos pulsos.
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
  // "Tocando" é a música tocando COM SOM de verdade: mesma paleta calma
  // dos outros estados azuis. A esfera nunca diz "Parada" com música
  // tocando — o estado tem que refletir a realidade.
  tocando: { rotulo: "Tocando...", velocidade: 0.7, brilho: 0.7, pulsoMs: 1200, matiz: 190, saturacao: 75, tamanhoParticula: 1, nucleo: ["190, 240, 255", "90, 200, 255", "60, 140, 255"] },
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

// Estado inicial da esfera: parada. O HTML já traz "Parada", mas o app
// assume o estado explicitamente — sem depender do texto inicial do HTML.
definirEstadoEsfera("parada");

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
    if (estadoEsfera === "ouvindo") definirEstadoEsfera(estadoEsferaRepouso());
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
    if (estadoEsfera === "ouvindo") definirEstadoEsfera(estadoEsferaRepouso());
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
  // Toque no microfone é um gesto: desbloqueia a fala (ver
  // desbloquearFala) para as respostas que chegam depois.
  desbloquearFala();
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
  // Este toque é um gesto: tenta desbloquear o áudio do tocador — a
  // música pedida por voz chega fora do gesto, então o som precisa já
  // estar liberado (ou começar mudo e ganhar som ao tocar).
  desbloquearAudio();
  if (ouvindo) {
    pararMicrofone();
  } else {
    ligarMicrofone();
  }
});

// ---------------------------------------------------------------------------
// Limpeza de texto: a resposta da IA pode vir com markdown ou código, e a
// voz NUNCA pode ler símbolos — nada de asterisco, crase, cerquilha,
// colchetes, chaves, barras, underline ou código. Duas limpezas:
//   - limparParaExibir: tira a sintaxe e mantém as palavras (a tela mostra
//     texto limpo e legível, sem markdown cru).
//   - limparParaFala: além disso, tira blocos e trechos de código e todo
//     símbolo que não faz parte da fala normal — só sobram palavras e
//     pontuação comum. Se não sobrar nada, devolve "" (o chamador usa a
//     frase de fallback).
// ---------------------------------------------------------------------------

function limparParaExibir(texto) {
  let limpo = String(texto ?? "");
  // Blocos de código cercados: tira as cercas e o idioma, mantém o texto.
  limpo = limpo.replace(/```[^\n]*\n?([\s\S]*?)```/g, "$1");
  // Código em linha: tira as crases, mantém as palavras.
  limpo = limpo.replace(/`([^`]+)`/g, "$1");
  // Imagens: mantém o texto alternativo (ou some se não houver).
  limpo = limpo.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1");
  // Links: mantém só o texto do link.
  limpo = limpo.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  // Negrito/itálico/tachado: tira os marcadores, mantém as palavras.
  limpo = limpo.replace(/(\*\*|__)(.*?)\1/g, "$2");
  limpo = limpo.replace(/(\*|_)(.*?)\1/g, "$2");
  limpo = limpo.replace(/~~(.*?)~~/g, "$1");
  // Títulos: tira as cerquilhas do começo da linha.
  limpo = limpo.replace(/^#{1,6}\s+/gm, "");
  // Citações e marcadores de lista: tira o símbolo, mantém o texto.
  limpo = limpo.replace(/^\s*>\s?/gm, "");
  limpo = limpo.replace(/^\s*[-*+]\s+/gm, "");
  limpo = limpo.replace(/^\s*\d+[.)]\s+/gm, "");
  // Linhas de separação (---, ***) e tags HTML.
  limpo = limpo.replace(/^\s*([-*_]){3,}\s*$/gm, "");
  limpo = limpo.replace(/<[^>]+>/g, " ");
  // Espaços demais e quebras demais.
  limpo = limpo.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n");
  return limpo.trim();
}

function limparParaFala(texto) {
  let limpo = String(texto ?? "");
  // Blocos de código: fora por inteiro — código nunca é lido.
  limpo = limpo.replace(/```[\s\S]*?```/g, " ");
  // Código em linha: fora por inteiro (com o conteúdo).
  limpo = limpo.replace(/`[^`]*`/g, " ");
  // Markdown que sobrou (links, imagens, negrito, títulos, listas).
  limpo = limparParaExibir(limpo);
  // URLs soltas: fora por inteiro (a voz leria "h t t p s ...").
  limpo = limpo.replace(/https?:\/\/[^\s)]+/gi, " ");
  // Emojis e símbolos gráficos: fora.
  limpo = limpo.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, " ");
  // Símbolos que a voz leria como caracteres: fora. Só ficam letras
  // (com acento), números, espaços e pontuação comum de frase.
  limpo = limpo.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ0-9\s.,!?:;]/g, " ");
  limpo = limpo.replace(/\s+/g, " ").trim();
  return limpo;
}

// Falar (com voz em português; cancela a fala anterior para não embolar).
// No iPhone/Safari a síntese tem três armadilhas: as vozes em pt-BR só
// ficam prontas depois (voiceschanged) — por isso a fala procura a voz
// pt-BR na hora e o app pré-carrega as vozes no gesto da usuária; um
// cancel() seguido de speak() no mesmo instante pode descartar a fala
// nova — por isso espera ~100 ms depois de cancelar; e falas longas
// podem pausar sozinhas no iOS — por isso a síntese é retomada sozinha
// de tempos em tempos até terminar.
// Cada fala tem um número (geração): uma fala nova invalida a anterior.
// Sem isso, o setTimeout de 100 ms de uma fala antiga ainda falava depois
// que outra pergunta chegava — era assim que as respostas se juntavam.
// O intervalo de retomada tem prazo máximo e morre sozinho em todos os
// caminhos (fim, erro, cancelamento, reset): se o onend nunca disparar
// no iOS, ele não fica rodando para sempre e nunca reativa a voz sozinho.
// Exposto em zazaTeste só para os testes conferirem que não há fala ativa.
let idFala = 0;
let timeoutFala = null;
let intervaloResumoVoz = null;
let timeoutFimFala = null;
// Timer da vigia de fala engolida (ver tentarFala): precisa morrer no
// Reset e numa fala nova, como os outros timers de voz.
let timeoutVigiaFala = null;

export const zazaTeste = {
  // Tempo máximo de espera pela IA (o Render gratuito dorme e a primeira
  // pergunta pode demorar ~1 min para acordar). Os testes encurtam.
  tempoMaximoIAMs: 60000,
  // Tempo máximo para o servidor resolver a busca de música num videoId.
  // O Render gratuito dorme após 15 min sem uso e demora ~30–60 s para
  // acordar: a primeira busca acorda o servidor, mas pode estourar o
  // tempo — por isso a busca tenta de novo uma vez (ver
  // buscarVideoNoServidor) antes de desistir. Os testes encurtam.
  tempoMaximoBuscarMs: 20000,
  // Espera entre a 1ª tentativa da busca e a retentativa (dá tempo de o
  // servidor terminar de acordar). Os testes encurtam.
  esperaRetentativaBuscarMs: 1000,
  // Tempo máximo para o vídeo começar a tocar depois do play pedido:
  // passou disso sem tocar, o botão "Tocar" aparece sozinho.
  tempoMaximoPlayMs: 6000,
  // Tempo máximo para o tocador ficar pronto depois de criado e para a
  // API do YouTube carregar.
  tempoMaximoTocadorProntoMs: 8000,
  tempoMaximoApiYouTubeMs: 8000,
  // Intervalo entre as tentativas de tirar o mudo e prazo máximo para o
  // som voltar sozinho depois que o vídeo carrega.
  intervaloConfirmarSomMs: 500,
  tempoMaximoSomMs: 10000,
  falaAtiva: () => timeoutFala !== null || intervaloResumoVoz !== null,
};

function pararResumoVoz() {
  if (intervaloResumoVoz !== null) {
    clearInterval(intervaloResumoVoz);
    intervaloResumoVoz = null;
  }
  if (timeoutFimFala !== null) {
    clearTimeout(timeoutFimFala);
    timeoutFimFala = null;
  }
}

// Para TUDO que tem a ver com fala: invalida falas agendadas, limpa os
// timers do resumo e cancela a síntese. Usado pelo Reset e por falar().
function pararFalaAgora() {
  idFala++;
  if (timeoutFala !== null) {
    clearTimeout(timeoutFala);
    timeoutFala = null;
  }
  if (timeoutVigiaFala !== null) {
    clearTimeout(timeoutVigiaFala);
    timeoutVigiaFala = null;
  }
  pararResumoVoz();
  try {
    window.speechSynthesis?.cancel();
    // Acorda a síntese de novo: no iOS, um cancel() pode deixar a
    // síntese travada até um resume() — sem isso a próxima fala depois
    // do Reset podia sair muda.
    window.speechSynthesis?.resume?.();
  } catch {
    // Voz indisponível; nada a cancelar.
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

// Desbloqueio da fala dentro do gesto: no iOS/Safari, a síntese só
// aceita falar depois de um speak() de verdade dentro de um toque da
// usuária — só pré-carregar as vozes (getVoices) NÃO desbloqueia. A
// resposta da IA chega por fetch, segundos depois do toque, fora do
// gesto: sem desbloqueio, o speak() dela é ignorado em silêncio (foi
// assim que a voz parou de falar no iPhone). Por isso, no clique em
// Enviar (e no toque no microfone), dispara uma fala mínima e
// silenciosa (só um espaço, volume 0): não se ouve nada, mas a
// síntese passa a aceitar as falas de depois. Não usa falar() nem mexe
// na geração: é só o desbloqueio, sem texto e sem timers.
function desbloquearFala() {
  const synth = window.speechSynthesis;
  if (!synth || typeof synth.speak !== "function") return;
  try {
    const desbloqueio = new SpeechSynthesisUtterance(" ");
    desbloqueio.volume = 0;
    synth.speak(desbloqueio);
  } catch {
    // Voz indisponível; a fala só não sai em voz alta.
  }
}

// Número máximo de tentativas de uma mesma fala: no iOS, um speak()
// pode ser engolido em silêncio (sem onend e sem erro) — a vigia
// confere pouco depois se a síntese está falando e, se não estiver,
// tenta de novo. Sem ela, uma fala engolida ficava muda para sempre.
const MAX_TENTATIVAS_FALA = 3;

// Uma tentativa de falar o texto (cria uma fala nova a cada tentativa:
// uma fala que falhou pode não ser reutilizável no iOS). A vigia
// confere ~500 ms depois se a fala começou de verdade — se a síntese
// não está falando nem com fala na fila e a fala não terminou, a fala
// foi engolida e tenta de novo (até o máximo). O intervalo de retomada
// é recriado a cada tentativa (o anterior morre junto, para não haver
// dois intervalos vivos nem um intervalo velho matando o novo).
function tentarFalar(textoFinal, minhaFala, aoTerminar, tentativa) {
  if (minhaFala !== idFala) return;
  const synth = window.speechSynthesis;
  if (!synth) {
    if (aoTerminar) aoTerminar();
    return;
  }
  pararResumoVoz();
  const utter = new SpeechSynthesisUtterance(textoFinal);
  utter.lang = "pt-BR";
  const vozes = typeof synth.getVoices === "function" ? synth.getVoices() : [];
  const vozPtBr = vozes.find((v) => (v.lang || "").toLowerCase().startsWith("pt-br"));
  if (vozPtBr) utter.voice = vozPtBr;
  // Terminou de verdade (onend) ou desistiu (última tentativa com
  // erro): só aí a fala acaba. Sem esse guarda, a vigia confundiria
  // uma fala curta que já terminou com uma fala engolida e falaria
  // duas vezes.
  let terminou = false;
  // Uma só reagenda a próxima tentativa: o erro e a vigia podem
  // disparar juntos, e sem o guarda a fala tentaria duas vezes.
  let reagendado = false;
  const agendarNovaTentativa = () => {
    if (reagendado || tentativa >= MAX_TENTATIVAS_FALA) return;
    reagendado = true;
    timeoutVigiaFala = setTimeout(() => {
      timeoutVigiaFala = null;
      tentarFalar(textoFinal, minhaFala, aoTerminar, tentativa + 1);
    }, 300);
  };
  utter.onend = () => {
    if (minhaFala !== idFala) return;
    terminou = true;
    pararResumoVoz();
    if (aoTerminar) aoTerminar();
  };
  utter.onerror = () => {
    if (minhaFala !== idFala) return;
    // A fala falhou: tenta de novo, se ainda houver tentativa.
    if (tentativa < MAX_TENTATIVAS_FALA) {
      agendarNovaTentativa();
      return;
    }
    terminou = true;
    pararResumoVoz();
    if (aoTerminar) aoTerminar();
  };
  // Retoma a fala se ela pausar sozinha no iOS — mas com prazo máximo
  // (pelo tamanho do texto, entre 20 s e 2 min) e com uma checagem a
  // cada 5 s: se a síntese não está mais falando nem pausada, acabou
  // (cobre o onend que nunca dispara no iOS) e o intervalo morre.
  const duracaoMaximaMs = Math.min(120000, Math.max(20000, textoFinal.length * 250));
  intervaloResumoVoz = setInterval(() => {
    if (minhaFala !== idFala) {
      pararResumoVoz();
      return;
    }
    if (!synth.speaking && !synth.paused) {
      pararResumoVoz();
      return;
    }
    if (synth.paused) synth.resume();
  }, 5000);
  timeoutFimFala = setTimeout(pararResumoVoz, duracaoMaximaMs);
  try {
    synth.resume();
  } catch {
    // Sem resume, a fala segue do mesmo jeito.
  }
  synth.speak(utter);
  // Vigia da fala engolida: ~500 ms depois, se a síntese não está
  // falando nem com fala na fila e a fala não terminou, o speak() foi
  // ignorado em silêncio — tenta de novo.
  timeoutVigiaFala = setTimeout(() => {
    timeoutVigiaFala = null;
    if (minhaFala !== idFala || terminou) return;
    if (synth.speaking || synth.pending) return;
    agendarNovaTentativa();
  }, 500);
  setTimeout(() => {
    // Só retoma se ainda estiver falando e pausada: depois do fim
    // (onend), speaking é falso e nada deve recomeçar sozinho.
    if (minhaFala === idFala && synth.speaking && synth.paused) synth.resume();
  }, 250);
}

function falar(texto, aoTerminar) {
  // A voz só lê palavras limpas: nunca símbolos, markdown ou código. Se
  // não sobrar nada depois da limpeza, fala a frase de fallback.
  const limpo = limparParaFala(texto);
  const textoFinal = limpo || "Desculpe, não entendi a sua pergunta";
  output.innerText = textoFinal;
  const synth = window.speechSynthesis;
  const minhaFala = ++idFala;
  pararResumoVoz();
  if (timeoutFala !== null) {
    clearTimeout(timeoutFala);
    timeoutFala = null;
  }
  if (timeoutVigiaFala !== null) {
    clearTimeout(timeoutVigiaFala);
    timeoutVigiaFala = null;
  }
  if (!synth) {
    // Sem voz no navegador, a resposta fica só no texto — mas a esfera
    // volta ao estado parada (antes ficava presa em "respondendo").
    if (aoTerminar) aoTerminar();
    return;
  }
  // Se a síntese está falando ou com fala na fila, cancela antes da
  // nova — sem isso as respostas se juntavam. Se está parada, NÃO
  // cancela: no iOS, um cancel() sem nada falando quebra a próxima
  // fala (o speak() seguinte é ignorado em silêncio). Depois do
  // cancel(), um resume() acorda a síntese de novo.
  let cancelou = false;
  try {
    if (synth.speaking || synth.pending) {
      synth.cancel();
      cancelou = true;
    }
  } catch {
    // Voz indisponível; a fala só não sai em voz alta.
  }
  if (cancelou) {
    try {
      synth.resume();
    } catch {
      // Sem resume, a fala segue do mesmo jeito.
    }
  }
  // A fala sai ~100 ms depois do cancel() (quando houve cancelamento):
  // falar no mesmo instante descarta a fala nova no iOS. Sem
  // cancelamento, sai na hora.
  timeoutFala = setTimeout(() => {
    timeoutFala = null;
    if (minhaFala !== idFala) return;
    tentarFalar(textoFinal, minhaFala, aoTerminar, 1);
  }, cancelou ? 100 : 0);
}

// Endereço da API: em localhost usa o servidor local; na demo (GitHub Pages)
// usa o backend gratuito hospedado no Render.
// Se o nome do serviço mudar no Render, corrija só esta constante.
const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ? 'http://localhost:5000'
  : 'https://voice-music-assistant.onrender.com';

// Consultar IA — com tempo máximo: o backend gratuito dorme após 15 min
// sem uso e a primeira pergunta pode demorar ~1 min para acordar; sem
// timeout o fetch ficava pendurado e o app parecia travado. Se demorar
// demais, avisa com uma mensagem amigável (e a segunda tentativa já
// encontra o serviço acordado). Sem resposta usável (erro ou resposta
// vazia), devolve a frase de fallback — nunca silêncio e nunca a
// mensagem genérica de erro.
async function consultarIA(texto, signalExterno) {
  output.innerText = "Pensando...";
  const controle = new AbortController();
  const tempoEsgotado = setTimeout(() => controle.abort(), zazaTeste.tempoMaximoIAMs);
  const aoAbortarExterno = () => controle.abort();
  signalExterno?.addEventListener("abort", aoAbortarExterno, { once: true });
  try {
    const response = await fetch(`${API_BASE}/ai?question=${encodeURIComponent(texto)}`, {
      signal: controle.signal,
    });
    if (!response.ok) throw new Error("Erro na requisição");
    const data = await response.json();
    const resposta = (data?.answer || "").trim();
    return resposta || "Desculpe, não entendi a sua pergunta";
  } catch (err) {
    console.error(err);
    // Abortado pelo nosso tempo máximo (e não por uma pergunta nova):
    // a Zaza está acordando; pede para tentar de novo.
    if (err?.name === "AbortError" && !signalExterno?.aborted) {
      return "A Zaza demorou demais para responder. Toque em Enviar de novo em instantes.";
    }
    return "Desculpe, não entendi a sua pergunta";
  } finally {
    clearTimeout(tempoEsgotado);
    signalExterno?.removeEventListener("abort", aoAbortarExterno);
  }
}

// ---------------------------------------------------------------------------
// Tocador embutido (YouTube IFrame API, sem chave de API e sem login): a
// música toca direto no app e começa sozinha, sem apertar play. Pedir outra
// música para a anterior e toca a nova no mesmo tocador. Os botões "Abrir
// no YouTube" e "Abrir no Spotify" ficam visíveis junto ao tocador para
// quem preferir ouvir fora do app. Se a API do YouTube não carregar
// (ex.: sem internet), usa um iframe simples com o vídeo, que também não
// precisa de chave.
//
// ATENÇÃO — a busca por lista do tocador (loadPlaylist com listType:
// "search") foi descontinuada pelo YouTube em 15/11/2020: a chamada
// devolve 404/410 e nunca carrega vídeo nenhum. Foi isso que deixava o
// tocador preto e parado. Por isso o app resolve a busca num videoId no
// servidor (rota /buscar) e carrega o vídeo por id (loadVideoById).
// E o app nunca mais afirma que está tocando antes do vídeo começar de
// verdade (estado 1): enquanto procura, o texto diz "Procurando..."; se
// o vídeo não começar em alguns segundos, o botão "Tocar" aparece
// sozinho com uma mensagem honesta.
// ---------------------------------------------------------------------------

let tocadorYT = null;
let tocadorPronto = false;
let musicaAtual = "";
let musicaCarregada = false;
let apiYouTubePromise = null;
// Vídeo resolvido pelo servidor para a música atual ({ videoId, titulo }).
let videoAtual = null;
// Verdadeiro quando o vídeo está num iframe simples (a API do YouTube
// não carregou ou o tocador nunca ficou pronto): o botão "Tocar"
// recarrega o iframe com som em vez de usar a API.
let iframeEmbutido = false;
let timeoutVigiaPlay = null;
// Quem está esperando o tocador ficar pronto (onReady).
let aguardandoPronto = [];
// Para não carregar o mesmo vídeo duas vezes no mesmo pedido (o onReady
// e a espera pelo pronto podem chamar tocarVideo juntos).
let idVideoCarregado = 0;

let apiYouTubeScriptAnexado = false;

function carregarApiYouTube() {
  if (window.YT && window.YT.Player) return Promise.resolve(true);
  if (apiYouTubePromise) return apiYouTubePromise;
  apiYouTubePromise = new Promise((resolve) => {
    if (!apiYouTubeScriptAnexado) {
      apiYouTubeScriptAnexado = true;
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(tag);
    }
    window.onYouTubeIframeAPIReady = () => resolve(true);
    // Se a API não responder em 8s, desiste dela e usa o iframe simples.
    setTimeout(() => resolve(!!(window.YT && window.YT.Player)), zazaTeste.tempoMaximoApiYouTubeMs);
  });
  return apiYouTubePromise;
}

// Pré-carrega a API do YouTube ao abrir a página: sem isso, o tocador só
// é criado depois da busca (fora do gesto), e o som pedido depois já não
// está mais dentro do toque da usuária. Só anexa a tag do script — a
// promessa (e o prazo) continua sendo criada na hora do pedido, para os
// testes poderem encurtar o prazo sem o timer antigo ficar pendurado.
function precarregarApiYouTube() {
  if (apiYouTubeScriptAnexado) return;
  apiYouTubeScriptAnexado = true;
  try {
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  } catch {
    // Sem DOM pronto; a carga preguiçosa cobre na hora do pedido.
  }
}

precarregarApiYouTube();

// Autoplay: a música deve começar a tocar sozinha quando pedida, sem
// apertar play. O navegador (principalmente o Safari do iPhone) só deixa
// um vídeo começar COM SOM dentro do toque da usuária — e o pedido por
// voz chega fora do gesto, quando a transcrição termina. Por isso o
// tocador começa sempre MUDO: tocar mudo é permitido a qualquer momento,
// até fora do gesto. Quando o vídeo começa a tocar de verdade (estado 1),
// o som volta sozinho. Se o iPhone não deixar tirar o mudo, o botão
// "Tocar" aparece — um toque nele é um gesto, então sempre funciona.
let autoplayPendente = false;
let tentativasAutoplay = 0;
const MAX_TENTATIVAS_AUTOPLAY = 2;
let idMusica = 0;
let tocadorTocando = false;
// Som confirmado: verdadeiro só depois de ver o vídeo tocando COM SOM
// (estado 1, ou o tempo do vídeo andando — que é como o anúncio
// pré-roll aparece). Sem ele, nada afirma que está tocando.
let somConfirmado = false;
// Último estado avisado pelo tocador (-1, 0, 1, 2, 3 ou 5).
let ultimoEstadoPlayer = -1;
// Tentativa de som: intervalo que pede o unMute de tempos em tempos e o
// prazo máximo para o som voltar sozinho depois que o vídeo carrega.
let intervaloSom = null;
let tempoLimiteSom = null;
let timeoutBotaoTocar = null;
// A vigia do play pode se rearmar uma vez enquanto o som ainda está
// sendo tentado, para não dizer que falhou antes da hora.
let vigiaRearmada = false;

// Estado de repouso da esfera: "tocando" enquanto a música toca com som,
// "parada" no resto. Usado quando a assistente termina de responder ou
// de ouvir, para a esfera não mentir que está parada com música tocando.
function estadoEsferaRepouso() {
  return somConfirmado && tocadorTocando ? "tocando" : "parada";
}

function limparVigiaSom() {
  if (intervaloSom !== null) {
    clearInterval(intervaloSom);
    intervaloSom = null;
  }
  if (tempoLimiteSom !== null) {
    clearTimeout(tempoLimiteSom);
    tempoLimiteSom = null;
  }
  if (timeoutBotaoTocar !== null) {
    clearTimeout(timeoutBotaoTocar);
    timeoutBotaoTocar = null;
  }
}

// Verdadeiro quando o vídeo está tocando COM SOM de verdade: não mudo e
// com sinal de reprodução — estado 1, ou o tempo do vídeo andando.
// Durante o anúncio pré-roll o tocador não avisa o estado 1 (teste real:
// 35 s de anúncio sem estado 1), mas o tempo anda — é assim que se sabe
// que há som e imagem de verdade, e não só um tocador carregado.
function videoTocandoComSom() {
  if (!tocadorYT || !tocadorPronto) return false;
  try {
    if (tocadorYT.isMuted?.()) return false;
  } catch {
    return false;
  }
  let estado;
  try {
    estado = tocadorYT.getPlayerState?.();
  } catch {
    estado = undefined;
  }
  if (estado === undefined || estado === null) estado = ultimoEstadoPlayer;
  if (estado === 1) return true;
  let tempo = 0;
  try {
    tempo = tocadorYT.getCurrentTime?.() || 0;
  } catch {
    tempo = 0;
  }
  return tempo > 0;
}

// Tenta o som e confirma se ele voltou: tira o mudo na hora e, se o vídeo
// estiver tocando com som, o texto diz "Tocando:", a esfera mostra
// "Tocando..." e o botão some. Se ainda estiver mudo, agenda novas
// tentativas de tempos em tempos até o prazo máximo — o unMute NÃO pode
// depender só do estado 1 (o anúncio pré-roll não avisa o estado 1) nem
// de uma única chamada (fora do gesto, o navegador pode recusar a
// primeira). Se o vídeo já estiver tocando (estado 1) e continuar mudo
// depois da tentativa, o botão aparece em 300 ms — um toque nele é um
// gesto e sempre funciona.
function confirmarSom() {
  if (!tocadorYT || !tocadorPronto || !musicaCarregada) return;
  const minhaMusica = idMusica;
  try {
    if (tocadorYT.isMuted?.()) tocadorYT.unMute();
  } catch {
    // Sem unMute, o som fica mudo e o botão cobre.
  }
  if (videoTocandoComSom()) {
    somConfirmado = true;
    limparVigiaSom();
    limparVigiaPlay();
    definirStatusMusica(`Tocando: ${musicaAtual}`);
    if (estadoEsfera === "parada" || estadoEsfera === "tocando") definirEstadoEsfera("tocando");
    esconderBotaoTocar();
    return;
  }
  if (ultimoEstadoPlayer === 1) agendarBotaoSeMudo();
  if (intervaloSom !== null) return;
  intervaloSom = setInterval(() => {
    if (minhaMusica !== idMusica) {
      limparVigiaSom();
      return;
    }
    confirmarSom();
  }, zazaTeste.intervaloConfirmarSomMs);
  tempoLimiteSom = setTimeout(() => {
    limparVigiaSom();
    if (minhaMusica !== idMusica) return;
    if (somConfirmado) return;
    // Esgotou: o som não voltou sozinho — o botão cobre.
    definirStatusMusica("A música não começou sozinha. Toque em Tocar para ouvir.");
    mostrarBotaoTocar();
  }, zazaTeste.tempoMaximoSomMs);
}

function agendarBotaoSeMudo() {
  if (timeoutBotaoTocar !== null) clearTimeout(timeoutBotaoTocar);
  const minhaMusica = idMusica;
  timeoutBotaoTocar = setTimeout(() => {
    timeoutBotaoTocar = null;
    if (minhaMusica !== idMusica || somConfirmado) return;
    try {
      if (ultimoEstadoPlayer === 1 && tocadorYT?.isMuted?.()) mostrarBotaoTocar();
    } catch {
      // Sem leitura do mudo, o botão fica escondido até a vigia.
    }
  }, 300);
}

// Aquecimento dentro do gesto: o som só sai com certeza quando o play (ou
// o unMute) acontece dentro do toque da usuária — e a busca no servidor
// leva segundos, fora do gesto. Por isso, no clique em Enviar, o tocador
// já é criado na hora (a API é pré-carregada ao abrir a página) e, se já
// houver um vídeo carregado, ele volta a tocar COM SOM dentro do gesto.
// Isso desbloqueia o áudio do tocador: os plays e os unMute de depois
// (fora do gesto) têm muito mais chance de sair com som. Sem vídeo
// carregado, o play não faz nada — o som fica para o unMute logo após o
// carregamento (ver confirmarSom), que cai bem mais perto do gesto porque
// a API já estava carregada e o tocador já estava criado.
function aquecerAudioNoGesto() {
  if (!tocadorYT && window.YT && window.YT.Player) criarTocador();
  if (!tocadorYT || !tocadorPronto) return;
  if (!musicaCarregada) return;
  try {
    tocadorYT.unMute();
    tocadorYT.playVideo();
  } catch {
    // O tocador não aceitou o play no gesto; o botão "Tocar" cobre.
  }
}

// Desbloqueia o áudio dentro do gesto da usuária (toque no microfone):
// começa a tocar mudo o que já estiver carregado, para o som já estar
// liberado quando a música pedida por voz chegar.
function desbloquearAudio() {
  if (!tocadorYT || !tocadorPronto || tocadorTocando || !musicaCarregada) return;
  try {
    tocadorYT.mute();
    tocadorYT.playVideo();
  } catch {
    // O tocador não está pronto para tocar; o botão "Tocar" cobre.
  }
}

function mostrarBotaoTocar() {
  tocarBtn.style.display = "block";
}

function esconderBotaoTocar() {
  tocarBtn.style.display = "none";
}

// O texto do tocador só diz "Tocando" quando o vídeo começou de verdade.
function definirStatusMusica(texto) {
  tocandoAgora.innerText = texto;
}

function limparVigiaPlay() {
  if (timeoutVigiaPlay !== null) {
    clearTimeout(timeoutVigiaPlay);
    timeoutVigiaPlay = null;
  }
}

// Vigia do autoplay: se o vídeo não começar a tocar com som em alguns
// segundos, o botão "Tocar" aparece sozinho com uma mensagem honesta.
// Antes o app ficava parado e em silêncio, sem botão nenhum, porque nada
// avisava que o play não tinha acontecido — o play era pedido e esquecido.
// Se o som ainda estiver sendo tentado, a vigia se rearma uma vez, para
// não dizer que falhou antes da hora; depois disso, o botão aparece.
function armarVigiaPlay() {
  limparVigiaPlay();
  const minhaMusica = idMusica;
  timeoutVigiaPlay = setTimeout(() => {
    timeoutVigiaPlay = null;
    if (minhaMusica !== idMusica) return;
    if (tocadorTocando) return;
    if (somConfirmado) return;
    if (intervaloSom !== null && !vigiaRearmada) {
      vigiaRearmada = true;
      armarVigiaPlay();
      return;
    }
    autoplayPendente = false;
    definirStatusMusica("A música não começou sozinha. Toque em Tocar para ouvir.");
    mostrarBotaoTocar();
  }, zazaTeste.tempoMaximoPlayMs);
}

function tentarTocar() {
  if (!tocadorYT || !tocadorPronto) return;
  try {
    // Começa mudo: tocar mudo é permitido a qualquer momento, até fora
    // do gesto (pedido por voz). O som volta quando o vídeo começa a
    // tocar de verdade (estado 1).
    tocadorYT.mute();
    tocadorYT.playVideo();
  } catch {
    mostrarBotaoTocar();
  }
}

function pedirAutoplay() {
  autoplayPendente = true;
  tentativasAutoplay = 0;
  vigiaRearmada = false;
  tentarTocar();
  armarVigiaPlay();
}

function aoMudarEstadoPlayer(evento) {
  const estado = evento?.data;
  ultimoEstadoPlayer = estado;
  // Estados do YouTube: 0 = terminou, 1 = tocando, 2 = pausado,
  // 3 = carregando, 5 = em espera (vídeo carregado, parado). O estado 1
  // pode nunca chegar durante o anúncio pré-roll — por isso o som é
  // confirmado em TODA mudança de estado (ver confirmarSom), e não só
  // no estado 1: o tempo do vídeo andando também prova que está tocando
  // com som de verdade.
  if (estado === 1) {
    tocadorTocando = true;
    autoplayPendente = false;
    limparVigiaPlay();
    confirmarSom();
    return;
  }
  if (estado === 0) {
    tocadorTocando = false;
    somConfirmado = false;
    limparVigiaSom();
    definirStatusMusica("A música terminou.");
    definirEstadoEsfera(estadoEsferaRepouso());
    return;
  }
  if (estado === 2) {
    tocadorTocando = false;
    if (!autoplayPendente) {
      // Pausado nos controles do tocador: não está mais tocando.
      definirEstadoEsfera(estadoEsferaRepouso());
      return;
    }
    tentativasAutoplay += 1;
    if (tentativasAutoplay <= MAX_TENTATIVAS_AUTOPLAY) {
      // A retentativa só vale para este pedido: se o Reset (ou outra
      // música) chegar antes dos 400 ms, ela não pode tocar o vídeo
      // depois — era um dos caminhos que deixavam o vídeo tocando
      // invisível depois do Reset.
      const minhaMusica = idMusica;
      setTimeout(() => {
        if (minhaMusica !== idMusica) return;
        tentarTocar();
        confirmarSom();
      }, 400);
    } else {
      autoplayPendente = false;
      limparVigiaPlay();
      definirStatusMusica("A música não começou sozinha. Toque em Tocar para ouvir.");
      mostrarBotaoTocar();
    }
    return;
  }
  if (estado === 5) {
    // Vídeo carregado mas parado: pede o play de novo e tenta o som.
    if (!autoplayPendente) return;
    tentarTocar();
    confirmarSom();
    return;
  }
  // Outros estados (-1, 3): o vídeo está carregando ou em anúncio —
  // o som é tentado aqui também, não só no estado 1.
  if (autoplayPendente || musicaCarregada) confirmarSom();
}

// Erro do tocador (ex.: vídeo bloqueado pelo dono): nada toca, então o
// botão "Tocar" aparece e o texto diz o que aconteceu — nunca finge que
// está tocando.
function aoErrarPlayer(evento) {
  console.error("Erro no tocador do YouTube:", evento?.data);
  autoplayPendente = false;
  somConfirmado = false;
  limparVigiaSom();
  limparVigiaPlay();
  definirStatusMusica("Não consegui tocar esse vídeo. Toque em Tocar para tentar de novo.");
  mostrarBotaoTocar();
}

// O botão "Tocar" aparece sempre que o vídeo não está tocando: se o
// navegador bloquear o autoplay, se a busca não encontrar nada, se o
// tocador der erro ou se o vídeo não começar sozinho. Um toque nele é
// um gesto da usuária, então tira o mudo e toca com som.
tocarBtn.addEventListener("click", () => {
  esconderBotaoTocar();
  autoplayPendente = false;
  limparVigiaPlay();
  if (iframeEmbutido && videoAtual) {
    // Sem a API do YouTube: recarrega o vídeo com som. O iframe não
    // confirma que começou a tocar, então o texto diz que está
    // carregando, nunca "Tocando:".
    embutirVideoIframe(videoAtual.videoId, false);
    definirStatusMusica(`Carregando: ${musicaAtual}`);
    return;
  }
  if (!videoAtual) {
    // A busca falhou antes: tenta de novo do zero.
    tocarNoApp(musicaAtual);
    return;
  }
  try {
    if (!musicaCarregada) {
      tocarVideo();
    } else {
      tocadorYT?.unMute();
      tocadorYT?.playVideo();
      armarVigiaPlay();
      // Um toque no botão é um gesto: o som volta na hora e o texto
      // acompanha — mesmo sem vir outro estado do tocador.
      confirmarSom();
    }
  } catch {
    mostrarBotaoTocar();
  }
});

// Cria o tocador do YouTube (ainda sem vídeo). Ele é criado quando a
// primeira música é pedida: quando ela chega, basta carregar o vídeo
// por id e tocar.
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
        // O tocador nasce mudo: qualquer play pedido depois começa mudo
        // (sempre permitido) e o som volta quando o vídeo tocar.
        try {
          tocadorYT.mute();
        } catch {
          // Sem mute, o autoplay com som pode ser bloqueado.
        }
        avisarTocadorPronto();
        if (videoAtual) tocarVideo();
      },
      onStateChange: aoMudarEstadoPlayer,
      onError: aoErrarPlayer,
    },
  });
}

// Espera o tocador ficar pronto (onReady) — resolve true na hora, ou
// false se passar do tempo máximo. Vários pedidos podem esperar juntos.
function aguardarTocadorPronto() {
  if (tocadorPronto) return Promise.resolve(true);
  return new Promise((resolver) => {
    const espera = { resolver, tempo: null };
    espera.tempo = setTimeout(() => {
      aguardandoPronto = aguardandoPronto.filter((e) => e !== espera);
      resolver(false);
    }, zazaTeste.tempoMaximoTocadorProntoMs);
    aguardandoPronto.push(espera);
  });
}

function avisarTocadorPronto() {
  const esperando = aguardandoPronto;
  aguardandoPronto = [];
  for (const espera of esperando) {
    clearTimeout(espera.tempo);
    espera.resolver(true);
  }
}

// Para o que está tocando, carrega o vídeo resolvido pelo servidor e
// pede o play na hora. O vídeo vai por id (loadVideoById): a busca por
// lista do tocador (loadPlaylist com listType "search") foi
// descontinuada pelo YouTube em 15/11/2020 e nunca carrega nada.
function tocarVideo() {
  if (!tocadorYT || !tocadorPronto || !videoAtual) return;
  if (idVideoCarregado === idMusica) return;
  idVideoCarregado = idMusica;
  try {
    tocadorYT.stopVideo();
  } catch {
    // Não havia vídeo tocando; nada a parar.
  }
  try {
    tocadorYT.loadVideoById(videoAtual.videoId);
  } catch (err) {
    console.error(err);
    usarIframeBusca(videoAtual);
    return;
  }
  musicaCarregada = true;
  // O vídeo está carregando (pode ser um anúncio pré-roll antes da
  // música): o texto diz isso, sem afirmar que está tocando. O som é
  // pedido na hora — sem esperar o estado 1, que pode nunca chegar
  // durante o anúncio — e tentado de novo até confirmar.
  definirStatusMusica(`Carregando: ${musicaAtual}`);
  pedirAutoplay();
  confirmarSom();
}

// Resolve a busca de música num videoId no servidor (rota /buscar).
// O servidor gratuito dorme e a primeira chamada acorda ele, mas pode
// estourar o tempo — por isso, numa falha passageira (tempo esgotado,
// erro de rede ou 5xx), tenta DE NOVO uma vez, com uma espera curta
// entre as tentativas, antes de desistir. 404 é "a música não existe":
// não adianta tentar de novo, volta null na hora. O callback
// aoRetentar (opcional) avisa quem chamou que vai tentar de novo — o
// app usa para dizer que o servidor está acordando.
async function buscarVideoNoServidor(musica, aoRetentar) {
  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    const controle = new AbortController();
    const tempoEsgotado = setTimeout(() => controle.abort(), zazaTeste.tempoMaximoBuscarMs);
    try {
      const response = await fetch(`${API_BASE}/buscar?musica=${encodeURIComponent(musica)}`, {
        signal: controle.signal,
      });
      if (response.ok) {
        const data = await response.json();
        return data && data.videoId ? data : null;
      }
      // 404 = a música não existe: tentar de novo não muda nada.
      if (response.status === 404) return null;
      // Outro erro do servidor (5xx): pode ser o servidor acordando.
      console.error("buscar falhou com status", response.status);
    } catch (err) {
      // Erro de rede ou tempo esgotado (servidor dormindo).
      console.error(err);
    } finally {
      clearTimeout(tempoEsgotado);
    }
    if (tentativa === 1) {
      aoRetentar?.();
      await new Promise((r) => setTimeout(r, zazaTeste.esperaRetentativaBuscarMs));
    }
  }
  return null;
}

// Embute o vídeo direto pelo id num iframe simples. Se o tocador da
// API já foi criado, o div original já foi trocado pelo iframe dele:
// reaproveita esse iframe trocando o endereço, sem passar pela API.
function embutirVideoIframe(videoId, mudo) {
  const src = `https://www.youtube.com/embed/${videoId}?autoplay=1${mudo ? "&mute=1" : ""}&playsinline=1`;
  const alvo = document.getElementById("player");
  if (alvo && alvo.tagName === "IFRAME") {
    alvo.src = src;
    return;
  }
  playerEl.innerHTML =
    `<iframe width="100%" height="200" src="${src}" ` +
    `frameborder="0" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
}

function usarIframeBusca(video) {
  // A API do YouTube não carregou (ou o tocador nunca ficou pronto):
  // embute o vídeo direto pelo id. Sem a API não dá para confirmar que
  // está tocando, então o botão "Tocar" fica visível e um toque nele
  // recarrega o vídeo com som.
  iframeEmbutido = true;
  embutirVideoIframe(video.videoId, true);
  // Sem a API não dá para confirmar que está tocando: o texto diz que
  // está carregando, nunca "Tocando:".
  definirStatusMusica(`Carregando: ${musicaAtual} — toque em Tocar se não ouvir nada.`);
  mostrarBotaoTocar();
}

async function tocarNoApp(musica) {
  musicaAtual = musica;
  const minhaMusica = ++idMusica;
  videoAtual = null;
  iframeEmbutido = false;
  musicaCarregada = false;
  tocadorTocando = false;
  autoplayPendente = false;
  somConfirmado = false;
  limparVigiaSom();
  limparVigiaPlay();
  playerContainer.style.display = "block";
  definirStatusMusica(`Procurando: ${musica}`);
  esconderBotaoTocar();
  youtubeAbrirBtn.onclick = () => {
    window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(musica)}`, "_blank");
  };
  spotifyAbrirBtn.onclick = () => {
    window.open(`https://open.spotify.com/search/${encodeURIComponent(musica)}`, "_blank");
  };

  // A pergunta já foi atendida: o campo fica em branco depois que a
  // música começa a carregar (o placeholder volta a aparecer).
  campo.value = "";

  // Resolve a busca num videoId no servidor: a busca por lista do
  // tocador (loadPlaylist com listType "search") foi descontinuada pelo
  // YouTube em 15/11/2020 e nunca carrega vídeo nenhum — era isso que
  // deixava o tocador preto e parado, com o texto "Tocando" mentindo.
  // Se a 1ª tentativa falhar (servidor dormindo), a busca tenta de novo
  // sozinha — o texto avisa que o servidor está acordando, sem fingir
  // que já está tocando.
  const video = await buscarVideoNoServidor(musica, () => {
    definirStatusMusica("Acordando o servidor, tentando de novo...");
  });
  if (minhaMusica !== idMusica) return;
  if (!video) {
    definirStatusMusica("Não encontrei essa música. Toque em Tocar para tentar de novo.");
    falar("Desculpe, não encontrei essa música.");
    mostrarBotaoTocar();
    return;
  }
  videoAtual = video;
  falar(`Tocando "${musica}".`);

  if (tocadorYT && tocadorPronto) {
    tocarVideo();
    return;
  }

  try {
    const apiOk = await carregarApiYouTube();
    if (minhaMusica !== idMusica) return;
    if (apiOk && window.YT && window.YT.Player) {
      if (!tocadorYT) criarTocador();
      if (tocadorPronto) {
        tocarVideo();
        return;
      }
      // O tocador foi criado mas ainda não ficou pronto: espera um
      // pouco; se nunca ficar pronto, usa o iframe com o vídeo.
      const pronto = await aguardarTocadorPronto();
      if (minhaMusica !== idMusica) return;
      if (pronto) {
        tocarVideo();
        return;
      }
    }
  } catch (err) {
    console.error(err);
  }
  if (minhaMusica !== idMusica) return;
  usarIframeBusca(video);
}

// Pergunta para a IA: a esfera entra no estado "pensando", mostra a resposta
// em destaque e lê em voz alta. Cada pergunta tem um número: se outra
// pergunta chegar enquanto esta ainda está a caminho, a resposta antiga é
// descartada — a resposta que aparece e é falada é sempre a da última
// pergunta (era assim que as respostas se juntavam). O botão volta a
// funcionar e a esfera volta ao estado parada em todos os caminhos.
let idPergunta = 0;
let controlePergunta = null;

async function perguntarEsfera(pergunta) {
  const texto = (pergunta || "").trim();
  if (!texto) {
    esferaResposta.innerText = "Digite ou fale uma pergunta no campo.";
    return;
  }
  const minhaPergunta = ++idPergunta;
  if (controlePergunta) controlePergunta.abort();
  controlePergunta = new AbortController();
  definirEstadoEsfera("pensando");
  esferaResposta.innerText = "";
  enviarBtn.disabled = true;
  try {
    const resposta = await consultarIA(texto, controlePergunta.signal);
    // Chegou outra pergunta depois desta: descarta esta resposta.
    if (minhaPergunta !== idPergunta) return;
    // Se depois da limpeza não sobrar nada falável (a resposta era só
    // código/símbolos), a tela também mostra o fallback — a resposta
    // não pode sair como código nem na tela nem na voz. A voz recebe a
    // resposta ORIGINAL (não a versão exibida): a limpeza de exibição
    // tira as cercas de código e a de fala precisa delas para saber o
    // que é código e descartar.
    const limpa = limparParaExibir(resposta);
    const falavel = limparParaFala(resposta);
    const textoFinal = falavel
      ? limpa
      : "Desculpe, não entendi a sua pergunta";
    esferaResposta.innerText = textoFinal;
    // A resposta chegou: o campo fica em branco (o placeholder volta).
    campo.value = "";
    definirEstadoEsfera("respondendo");
    falar(falavel || "Desculpe, não entendi a sua pergunta", () => {
      if (minhaPergunta === idPergunta) definirEstadoEsfera(estadoEsferaRepouso());
    });
  } finally {
    if (minhaPergunta === idPergunta) enviarBtn.disabled = false;
  }
}

// Campo único: decide para onde vai o texto — música, conta ou pergunta.
function enviar() {
  prepararVoz();
  // Clique em Enviar é um gesto: desbloqueia a fala (ver
  // desbloquearFala) para as respostas que chegam por fetch, fora do
  // gesto — sem isso o iOS ignora o speak() em silêncio.
  desbloquearFala();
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
      // Dentro do gesto: aquece o áudio do tocador antes da busca, que
      // leva segundos fora do gesto (ver aquecerAudioNoGesto).
      aquecerAudioNoGesto();
      // A voz ("Tocando...") e o texto saem quando o vídeo é
      // encontrado; se não encontrar, a Zaza avisa e o botão Tocar
      // aparece — nada de afirmar que está tocando antes da hora.
      tocarNoApp(musica);
    }
  } else if (rota.tipo === "conta") {
    // Com raiz quadrada, o módulo separado resolve ("raiz quadrada de 9
    // + raiz quadrada de 16" -> 7); sem raiz, a calculadora normal.
    const resultado = temRaizQuadrada(rota.texto)
      ? calcularRaizQuadrada(rota.texto)
      : calcular(rota.texto);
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
  // O Reset para TUDO na hora: cancela a fala (e os timers de retomada),
  // invalida qualquer pergunta da IA a caminho e aborta o fetch dela.
  pararFalaAgora();
  idPergunta++;
  if (controlePergunta) controlePergunta.abort();
  limparVigiaSom();
  limparVigiaPlay();
  // Invalida pedidos de música a caminho (busca no servidor, espera
  // pelo tocador pronto, retentativa de play): sem isso, um vídeo
  // pedido antes do Reset começava a tocar depois dele, invisível.
  idMusica++;
  videoAtual = null;
  autoplayPendente = false;
  somConfirmado = false;
  tocadorTocando = false;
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
  // O stopVideo() só alcança o tocador da API: o iframe de fallback
  // (ver descarregarIframeFallback) é descarregado à parte — esconder
  // o container não para o áudio dele. Só depois de descarregar é que
  // o marcador do fallback é zerado (o helper depende dele).
  descarregarIframeFallback();
  iframeEmbutido = false;
  playerContainer.style.display = "none";
  tocandoAgora.innerText = "";
});

// Descarrega o iframe de fallback (o vídeo embutido direto, sem a API
// do YouTube): esconder o container com display:none NÃO para o áudio
// dele — o iframe continua tocando invisível — e o stopVideo() da API
// não alcança esse iframe (o endereço dele foi trocado direto, sem
// enablejsapi). Por isso o Reset descarrega o vídeo: se a API criou o
// iframe, troca o endereço por about:blank (o elemento fica, e o
// próximo pedido recria o tocador nele); se é um iframe simples dentro
// do div, remove por inteiro. O tocador da API fica dessincronizado
// do iframe descarregado, então o próximo pedido o recria do zero.
function descarregarIframeFallback() {
  if (!iframeEmbutido) return;
  const alvo = document.getElementById("player");
  if (alvo && alvo.tagName === "IFRAME") {
    try {
      alvo.src = "about:blank";
    } catch {
      // Sem acesso ao iframe; o áudio pode continuar — o container
      // escondido é o último recurso.
    }
  } else if (playerEl) {
    playerEl.innerHTML = "";
  }
  tocadorYT = null;
  tocadorPronto = false;
}
