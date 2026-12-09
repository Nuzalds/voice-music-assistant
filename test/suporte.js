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

export function montarStubs({ comYT = false } = {}) {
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
  // 5 = em espera) para testar o autoplay e o botão de tocar.
  const ytChamadas = { players: [] };
  if (comYT) {
    class PlayerFalso {
      constructor(id, opts) {
        this.id = id;
        this.opts = opts;
        this.playerVars = opts?.playerVars || {};
        this.chamadas = [];
        ytChamadas.players.push(this);
        setTimeout(() => opts?.events?.onReady?.(), 0);
      }
      stopVideo() {
        this.chamadas.push("stopVideo");
      }
      loadPlaylist(args) {
        this.chamadas.push(["loadPlaylist", args]);
      }
      playVideo() {
        this.chamadas.push("playVideo");
      }
      simularEstado(estado) {
        this.opts?.events?.onStateChange?.({ data: estado });
      }
    }
    globalThis.window = globalThis.window || {};
    globalThis.window.YT = { Player: PlayerFalso };
  }

  const chamadasFetch = [];
  globalThis.document = {
    getElementById: (id) => elementos[id],
    createElement: (tag) => ({ tagName: String(tag).toUpperCase(), src: "" }),
    head: { appendChild() {} },
  };
  // Síntese de voz simulada: registra as falas (texto e idioma), quantas
  // vezes foi cancelada e quantas vezes foi retomada, para testar que a
  // resposta da IA é lida em voz alta em pt-BR. `paused` pode ser ligado
  // pelo teste para simular o iPhone pausando a síntese no meio da fala.
  const sinteseVoz = {
    paused: false,
    falas: [],
    cancels: 0,
    resumes: 0,
    getVoices() {
      return [{ lang: "pt-BR", name: "Voz de teste" }];
    },
    cancel() {
      this.cancels += 1;
    },
    speak(utter) {
      this.falas.push(utter);
      utter.onend?.();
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
  globalThis.fetch = async (url) => {
    chamadasFetch.push(String(url));
    return { ok: true, json: async () => ({ answer: "resposta de teste" }) };
  };

  return { elementos, chamadasFetch, ytChamadas, sinteseVoz };
}
