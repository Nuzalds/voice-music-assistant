// calcular.js
// Calculadora por voz: recebe o texto falado (em minúsculas) e devolve a
// resposta pronta para ser lida em voz alta. Não depende do DOM, por isso
// pode ser testada diretamente com Node.

// Calcula o resultado a partir do texto falado
export function calcular(texto) {
  try {
    let numeros = (texto.match(/\d+(\.\d+)?/g) || []).map(Number);
    if (numeros.length === 0) return "Não consegui calcular.";

    if (texto.includes("mais") || texto.includes("somar")) {
      return `O resultado é ${numeros.reduce((a, b) => a + b, 0)}`;
    } else if (texto.includes("menos") || texto.includes("subtrair")) {
      return `O resultado é ${numeros.reduce((a, b) => a - b)}`;
    } else if (texto.includes("vezes") || texto.includes("multiplicar")) {
      return `O resultado é ${numeros.reduce((a, b) => a * b, 1)}`;
    } else if (texto.includes("dividir") || texto.includes("divisão")) {
      return `O resultado é ${numeros.reduce((a, b) => a / b)}`;
    } else {
      return "Não consegui calcular.";
    }
  } catch {
    return "Não consegui calcular.";
  }
}
