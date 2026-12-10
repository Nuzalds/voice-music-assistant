// calcular.js
// Calculadora por voz: recebe o texto falado (em minúsculas) e devolve a
// resposta pronta para ser lida em voz alta. Não depende do DOM, por isso
// pode ser testada diretamente com Node.

// Calcula o resultado a partir do texto falado
export function calcular(texto) {
  try {
    // Aceita também expressões com símbolos ("5 + 3", "10 / 2"),
    // traduzindo os símbolos para as palavras que o cálculo já entende.
    const normalizado = (texto || "")
      .replace(/(\d)\s*\+\s*(?=\d)/g, "$1 mais ")
      .replace(/(\d)\s*-\s*(?=\d)/g, "$1 menos ")
      .replace(/(\d)\s*[x×*]\s*(?=\d)/g, "$1 vezes ")
      .replace(/(\d)\s*[\/÷]\s*(?=\d)/g, "$1 dividir ")
      // Decimal com vírgula (pt-BR): "2,5" vira "2.5" antes de extrair
      // os números, senão "2,5 + 2,5" seria lido como 2, 5, 2, 5 (= 14).
      .replace(/(\d),(\d)/g, "$1.$2");

    let numeros = (normalizado.match(/\d+(\.\d+)?/g) || []).map(Number);
    if (numeros.length === 0) return "Não consegui calcular.";

    if (normalizado.includes("mais") || normalizado.includes("somar")) {
      return `O resultado é ${numeros.reduce((a, b) => a + b, 0)}`;
    } else if (normalizado.includes("menos") || normalizado.includes("subtrair")) {
      return `O resultado é ${numeros.reduce((a, b) => a - b)}`;
    } else if (normalizado.includes("vezes") || normalizado.includes("multiplicar")) {
      return `O resultado é ${numeros.reduce((a, b) => a * b, 1)}`;
    } else if (normalizado.includes("dividir") || normalizado.includes("divisão")) {
      return `O resultado é ${numeros.reduce((a, b) => a / b)}`;
    } else {
      return "Não consegui calcular.";
    }
  } catch {
    return "Não consegui calcular.";
  }
}
