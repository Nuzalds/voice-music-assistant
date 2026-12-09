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
  globalThis.window = {
    ...(globalThis.window || {}),
    SpeechRecognition: undefined,
    webkitSpeechRecognition: undefined,
    devicePixelRatio: 1,
    location: { hostname: "localhost" },
    speechSynthesis: {
      cancel() {},
      speak(utter) {
        utter.onend?.();
      },
    },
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

  return { elementos, chamadasFetch, ytChamadas };
}
