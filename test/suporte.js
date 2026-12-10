// suporte.js
// Stubs de DOM/navegador para os testes do frontend. Devem ser montados
// ANTES de importar o app.js, que lê tudo isso ao carregar.
// Uso: const ctx = montarStubs({ comYT: true }); await import("../app.js");

function criarElemento() {
  const el = {
    innerText: "",
    innerHTML: "",
    value: "",
    disabled: false,
    style: {},
    classList: { add() {}, remove() {} },
    _ouvintes: {},
    addEventListener(tipo, fn) {
      (el._ouvintes[tipo] ??= []).push(fn);
    },
    click() {
      (el._ouvintes.click || []).forEach((fn) => fn());
    },
    tecla(tecla) {
      (el._ouvintes.keydown || []).forEach((fn) => fn({ key: tecla }));
    },
    focus() {},
    setSelectionRange() {},
  };
  return el;
}

export function montarStubs({ comYT = false, respostaIA = "resposta de teste", respostaBuscar = null, onReadyAutomatico = true } = {}) {
  // Contexto 2D do canvas: qualquer método vira um no-op.
  const proxyCtx = new Proxy({}, { get: () => () => proxyCtx });

  const elementos = {};
  for (const id of [
    "output",
    "reset-btn",
    "music-options",
    "youtube-btn",
    "spotify-btn",
    "entrada",
    "mic-btn",
    "enviar-btn",
    "esfera-container",
    "esfera-canvas",
    "esfera-estado",
    "esfera-resposta",
    "player-container",
    "player",
    "tocar-btn",
    "tocando-agora",
    "youtube-abrir-btn",
    "spotify-abrir-btn",
  ]) {
    elementos[id] = criarElemento();
  }
  elementos["esfera-canvas"].getContext = () => proxyCtx;

  // Tocador falso do YouTube: registra os tocadores criados e as chamadas,
  // guarda os playerVars e dispara onReady como a API real faria.
  // simularEstado(estado) dispara onStateChange (1 = tocando, 2 = pausado,
  // 5 = em espera) e simularErro(codigo) dispara onError, para testar o
  // autoplay e o botão de tocar.
  // mute()/unMute()/isMuted() simulam o som do tocador; com
  // onReadyAutomatico: false, o onReady não dispara sozinho (o teste
  // dispara chamando players[0].opts.events.onReady()).
  // getPlayerState()/getCurrentTime() devolvem o último estado simulado e
  // o tempo do vídeo — o teste avança `tempoAtual` para simular o vídeo
  // (ou o anúncio pré-roll) tocando sem o estado 1 chegar.
  const ytChamadas = { players: [] };
  if (comYT) {
    class PlayerFalso {
      constructor(id, opts) {
        this.id = id;
        this.opts = opts;
        this.playerVars = opts?.playerVars || {};
        this.chamadas = [];
        this.muted = false;
        this.falharUnMute = false;
        this.estadoAtual = -1;
        this.tempoAtual = 0;
        ytChamadas.players.push(this);
        if (onReadyAutomatico) setTimeout(() => opts?.events?.onReady?.(), 0);
      }
      stopVideo() {
        this.chamadas.push("stopVideo");
      }
      loadVideoById(videoId) {
        this.chamadas.push(["loadVideoById", videoId]);
      }
      playVideo() {
        this.chamadas.push("playVideo");
      }
      mute() {
        this.muted = true;
        this.chamadas.push("mute");
      }
      unMute() {
        // Com falharUnMute ligado, o unMute não tira o mudo de verdade —
        // simula o iPhone recusando tirar o mudo fora do gesto.
        if (!this.falharUnMute) this.muted = false;
        this.chamadas.push("unMute");
      }
      isMuted() {
        return this.muted;
      }
      getPlayerState() {
        return this.estadoAtual;
      }
      getCurrentTime() {
        return this.tempoAtual;
      }
      simularEstado(estado) {
        this.estadoAtual = estado;
        this.opts?.events?.onStateChange?.({ data: estado });
      }
      simularErro(codigo) {
        this.opts?.events?.onError?.({ data: codigo });
      }
    }
    globalThis.window = globalThis.window || {};
    globalThis.window.YT = { Player: PlayerFalso };
  }

  const chamadasFetch = [];
  globalThis.document = {
    getElementById: (id) => elementos[id],
    createElement: (tag) => ({ tagName: String(tag).toUpperCase(), src: "" }),
    // `filhos` registra as tags anexadas ao head (ex.: o script da API do
    // YouTube pré-carregado ao abrir a página).
    head: { filhos: [], appendChild(el) { this.filhos.push(el); } },
  };
  // Síntese de voz simulada: registra as falas (texto e idioma), quantas
  // vezes foi cancelada e quantas vezes foi retomada, para testar que a
  // resposta da IA é lida em voz alta em pt-BR. `paused` pode ser ligado
  // pelo teste para simular o iPhone pausando a síntese no meio da fala.
  // `speaking` diz se há fala em andamento. Com terminarAutomatico: false,
  // speak() não dispara onend sozinho: o teste encerra a fala com
  // terminarFala() — simula a fala longa do iPhone, em que o onend pode
  // demorar ou nunca chegar.
  const sinteseVoz = {
    paused: false,
    speaking: false,
    terminarAutomatico: true,
    falas: [],
    // Falas de desbloqueio (só um espaço, volume 0): liberam a síntese
    // dentro do gesto, não são falas de verdade — contam à parte.
    desbloqueios: 0,
    // Quando ligado, o próximo speak() é engolido em silêncio (não
    // entra na fila, não fala e não dispara onend nem onerror) — simula
    // o iOS ignorando o speak(); o flag se desliga sozinho.
    engolirFala: false,
    cancels: 0,
    resumes: 0,
    getVoices() {
      return [{ lang: "pt-BR", name: "Voz de teste" }];
    },
    cancel() {
      this.cancels += 1;
      this.speaking = false;
      this.paused = false;
    },
    speak(utter) {
      // Fala de desbloqueio (só um espaço, volume 0): libera a síntese
      // dentro do gesto, não é uma fala de verdade — conta à parte e
      // não mexe em speaking nem dispara onend.
      if (!utter.text || !utter.text.trim()) {
        this.desbloqueios += 1;
        return;
      }
      // Fala engolida (simula o iOS ignorando o speak() em silêncio):
      // não entra na fila, não fala e não dispara onend nem onerror.
      if (this.engolirFala) {
        this.engolirFala = false;
        return;
      }
      this.falas.push(utter);
      this.speaking = true;
      this.paused = false;
      if (this.terminarAutomatico) {
        this.speaking = false;
        utter.onend?.();
      }
    },
    terminarFala() {
      const utter = this.falas[this.falas.length - 1];
      this.speaking = false;
      utter?.onend?.();
    },
    resume() {
      this.resumes += 1;
      this.paused = false;
    },
  };
  globalThis.window = {
    ...(globalThis.window || {}),
    SpeechRecognition: undefined,
    webkitSpeechRecognition: undefined,
    devicePixelRatio: 1,
    location: { hostname: "localhost" },
    speechSynthesis: sinteseVoz,
    open: () => {},
  };
  globalThis.requestAnimationFrame = () => 0;
  globalThis.SpeechSynthesisUtterance = class {
    constructor(texto) {
      this.text = texto;
    }
  };
  // Fetch falso: /ai devolve a resposta configurada em `respostaIA`
  // (texto ou função (url, opts) => texto|Promise<texto>). /buscar
  // devolve o vídeo configurado em `respostaBuscar` — objeto
  // { videoId, titulo } (embrulhado numa resposta ok), função
  // (url, opts) => resposta, ou uma resposta pronta (ex.: ok: false
  // para simular "não encontrou"). O padrão é um vídeo de teste.
  const buscarPadrao = { videoId: "AAAAAAAAAAA", titulo: "Vídeo de teste" };
  globalThis.fetch = async (url, opts) => {
    chamadasFetch.push(String(url));
    if (String(url).includes("/buscar")) {
      const fonte = respostaBuscar ?? buscarPadrao;
      const resposta = typeof fonte === "function" ? await fonte(url, opts) : fonte;
      if (resposta && typeof resposta === "object" && "videoId" in resposta) {
        return { ok: true, json: async () => resposta };
      }
      return resposta;
    }
    const resposta = typeof respostaIA === "function" ? await respostaIA(url, opts) : respostaIA;
    // A função pode devolver o texto da resposta ou um objeto de
    // resposta inteiro ({ ok, status, json }) para simular erro 500.
    if (resposta && typeof resposta === "object") return resposta;
    return { ok: true, json: async () => ({ answer: resposta }) };
  };

  return { elementos, chamadasFetch, ytChamadas, sinteseVoz, documento: globalThis.document };
}
