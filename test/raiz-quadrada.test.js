import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { temRaizQuadrada, calcularRaizQuadrada } from "../raiz-quadrada.js";
import { rotear } from "../rotear.js";
import { montarStubs } from "./suporte.js";

// Testa a raiz quadrada na calculadora — roteiro da usuária (2026-12-09):
// cinco somas com raiz quadrada. O suporte fica num módulo separado
// (raiz-quadrada.js) e NÃO toca na correção da vírgula do calcular.js,
// que segue aguardando aprovação para publicar.

describe("raiz quadrada", () => {
  it("as cinco somas do roteiro", () => {
    assert.equal(
      calcularRaizQuadrada("raiz quadrada de 9 + raiz quadrada de 16"),
      "O resultado é 7",
    );
    assert.equal(
      calcularRaizQuadrada("raiz quadrada de 25 + raiz quadrada de 36"),
      "O resultado é 11",
    );
    assert.equal(
      calcularRaizQuadrada("raiz quadrada de 49 + raiz quadrada de 64"),
      "O resultado é 15",
    );
    assert.equal(
      calcularRaizQuadrada("raiz quadrada de 81 + raiz quadrada de 100"),
      "O resultado é 19",
    );
    assert.equal(
      calcularRaizQuadrada("raiz quadrada de 4 + raiz quadrada de 1"),
      "O resultado é 3",
    );
  });

  it("raiz sozinha e com a palavra mais", () => {
    assert.equal(calcularRaizQuadrada("raiz quadrada de 9"), "O resultado é 3");
    assert.equal(
      calcularRaizQuadrada("qual é a raiz quadrada de 9?"),
      "O resultado é 3",
    );
    assert.equal(
      calcularRaizQuadrada("raiz quadrada de 9 mais raiz quadrada de 16"),
      "O resultado é 7",
    );
    assert.equal(
      calcularRaizQuadrada("raiz quadrada de 16 menos raiz quadrada de 9"),
      "O resultado é 1",
    );
    assert.equal(
      calcularRaizQuadrada("raiz de 25 + raiz de 36"),
      "O resultado é 11",
    );
  });

  it("raiz não exata arredonda para 2 casas (a voz não lê decimal gigante)", () => {
    assert.equal(calcularRaizQuadrada("raiz quadrada de 2"), "O resultado é 1.41");
    assert.equal(
      calcularRaizQuadrada("raiz quadrada de 2 + raiz quadrada de 9"),
      "O resultado é 4.41",
    );
  });

  it("sem raiz quadrada, devolve null (quem chamou usa a calculadora normal)", () => {
    assert.equal(temRaizQuadrada("quanto é 5 mais 3"), false);
    assert.equal(calcularRaizQuadrada("quanto é 5 mais 3"), null);
    assert.equal(temRaizQuadrada("qual é a capital do Brasil?"), false);
  });

  it("o roteador manda raiz quadrada para a conta, e pergunta comum para a IA", () => {
    assert.equal(rotear("raiz quadrada de 9 + raiz quadrada de 16").tipo, "conta");
    assert.equal(rotear("qual é a raiz quadrada de 9?").tipo, "conta");
    assert.equal(rotear("qual é a capital do Brasil?").tipo, "pergunta");
    assert.equal(rotear("quanto é 5 mais 3").tipo, "conta");
  });
});

// Integração no app: a conta com raiz sai no texto e na voz, e o campo
// fica em branco depois.
const { elementos, sinteseVoz } = montarStubs({});

await import("../app.js");

const campo = elementos["entrada"];
const output = elementos["output"];

describe("raiz quadrada no app", () => {
  it("soma com raiz quadrada sai no texto e na voz", async () => {
    const falasAntes = sinteseVoz.falas.length;
    campo.value = "raiz quadrada de 9 + raiz quadrada de 16";
    campo.tecla("Enter");
    assert.equal(output.innerText, "O resultado é 7");
    assert.equal(campo.value, "");
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(sinteseVoz.falas.length, falasAntes + 1);
    assert.equal(sinteseVoz.falas[sinteseVoz.falas.length - 1].text, "O resultado é 7");
  });

  it("outra soma do roteiro no app", () => {
    campo.value = "raiz quadrada de 25 + raiz quadrada de 36";
    campo.tecla("Enter");
    assert.equal(output.innerText, "O resultado é 11");
    assert.equal(campo.value, "");
  });
});
