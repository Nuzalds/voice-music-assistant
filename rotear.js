// rotear.js
// Roteamento do campo único: decide o que fazer com o texto digitado ou
// falado (pergunta para a IA, busca de música ou conta). Não depende do
// DOM, por isso pode ser testado diretamente com Node.
//
// Regras, nesta ordem:
//   1. Música — o texto pede para tocar/ouvir uma música
//      ("tocar ...", "ouvir ...", "música ...").
//   2. Conta — o texto tem números e uma operação em palavras
//      ("quanto é 5 mais 3"), uma expressão com símbolos ("5 + 3") ou
//      uma raiz quadrada ("raiz quadrada de 9").
//   3. Pergunta — todo o resto vai para a IA.

export function rotear(texto) {
  const normalizado = (texto || "").toLowerCase().trim();

  if (ehMusica(normalizado)) {
    return { tipo: "musica", texto: normalizado };
  }
  if (ehConta(normalizado)) {
    return { tipo: "conta", texto: normalizado };
  }
  return { tipo: "pergunta", texto: normalizado };
}

function ehMusica(texto) {
  return /\b(tocar|toque|toca|ouvir|ouve|reproduzir|reproduz|canta|cantar|m[uú]sica|ponha|coloca|colocar|põe|poe|bota|escuta|escutar)\b/.test(texto);
}

function ehConta(texto) {
  if (!/\d/.test(texto)) return false;
  const palavraMatematica =
    /\b(mais|somar|soma|menos|subtrair|subtração|subtracao|vezes|multiplicar|multiplicação|multiplicacao|dividir|divisão|divisao|raiz)\b/;
  const expressaoComSimbolos = /\d+\s*[+\-x×*\/÷]\s*\d+/;
  return palavraMatematica.test(texto) || expressaoComSimbolos.test(texto);
}

// Extrai o nome da música do comando, sem os verbos ("tocar", "toque",
// "ouvir") e sem artigos no começo. A palavra "música" FICA: ela faz
// parte da busca ("toque uma música relaxante" -> "música relaxante").
// Antes ela era tirada e sobrava "toque uma relaxante", que não quer
// dizer nada para a busca.
export function limparNomeMusica(transcript) {
  let nome = (transcript || "").toLowerCase().trim();
  nome = nome
    .replace(/^(tocar|toque|toca|ouvir|ouve|reproduzir|reproduz|cantar|canta|buscar|busca|colocar|coloca|ponha|põe|poe|bota|escutar|escuta)\s+/g, "")
    .replace(/^(a|o|as|os|de|do|da|dos|das|uma|um|umas|uns)\s+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return nome;
}
