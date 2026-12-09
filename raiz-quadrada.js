// raiz-quadrada.js
// Suporte a "raiz quadrada de N" na calculadora — módulo SEPARADO do
// calcular.js, para não tocar na correção da vírgula (que segue
// aguardando aprovação para publicar). Resolve cada "raiz quadrada de N"
// no valor da raiz e entrega a expressão para o calcular() resolver a
// conta (mais, menos, vezes, dividir). Sem "raiz quadrada" no texto,
// devolve null e quem chamou usa o calcular() normal. A resposta sai no
// mesmo formato do calcular() ("O resultado é N"), pronta para ser lida
// em voz alta. Não depende do DOM, por isso pode ser testada diretamente
// com Node.

import { calcular } from "./calcular.js";

// "raiz quadrada de 9" e o atalho "raiz de 9", com decimal em ponto ou
// vírgula ("raiz quadrada de 2,5" — a vírgula vira ponto aqui mesmo, sem
// depender da correção da vírgula do calcular()).
const RAIZ_TEXTO = "raiz(?:\\s+quadrada)?\\s+de\\s+(\\d+(?:[.,]\\d+)?)";

export function temRaizQuadrada(texto) {
  return new RegExp(RAIZ_TEXTO, "i").test(texto || "");
}

function raizDe(valorTexto) {
  const numero = Number(String(valorTexto).replace(",", "."));
  if (!Number.isFinite(numero) || numero < 0) return null;
  const raiz = Math.sqrt(numero);
  // Raiz não exata (ex.: raiz de 2): arredonda para 2 casas, senão a voz
  // leria um decimal gigante.
  return Math.round(raiz * 100) / 100;
}

export function calcularRaizQuadrada(texto) {
  const original = texto || "";
  if (!temRaizQuadrada(original)) return null;
  let invalida = false;
  const substituido = original.replace(new RegExp(RAIZ_TEXTO, "gi"), (_, valor) => {
    const raiz = raizDe(valor);
    if (raiz === null) {
      invalida = true;
      return "0";
    }
    return String(raiz);
  });
  if (invalida) return "Não consegui calcular.";
  // Tem operação (símbolo ou palavra)? Deixa o calcular() resolver
  // ("3 + 4" -> 7, "3 mais 4" -> 7).
  if (/mais|menos|vezes|dividir|somar|subtrair|multiplicar|divisão|divisao|[+\-x×*\/÷]/.test(substituido)) {
    return calcular(substituido);
  }
  // Só a raiz, sem operação ("raiz quadrada de 9", "qual é a raiz
  // quadrada de 9?"): o valor é a própria raiz.
  const numeros = substituido.match(/\d+(?:\.\d+)?/g) || [];
  if (numeros.length === 1) return `O resultado é ${numeros[0]}`;
  if (numeros.length === 0) return "Não consegui calcular.";
  return calcular(substituido);
}
