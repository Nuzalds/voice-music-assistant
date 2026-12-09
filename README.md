# Voice Music Assistant

Assistente de voz e música em português, feito com JavaScript, Node.js e a API gratuita do Google Gemini.

Fale com o assistente (ou digite o nome de uma música) e ele responde em voz alta, em português.

## Demonstração ao vivo

🌐 https://nuzalds.github.io/voice-music-assistant/

Na demonstração funcionam a calculadora por voz, a busca de músicas e as perguntas à IA, que usam o backend gratuito hospedado no Render. O serviço gratuito pode demorar alguns segundos para responder na primeira pergunta, após um tempo sem uso.

## O que ele faz

Tudo acontece em um único campo: digite ou fale — o assistente entende o que você quer.

- **Campo único com microfone ao vivo** — pergunte qualquer coisa à IA, peça uma música ("tocar Garota de Ipanema") ou faça uma conta ("quanto é 5 mais 3", "10 / 2"). O microfone escreve o que você fala no campo em tempo real e envia sozinho quando você termina de falar.
- **Esfera tecnológica** — um campo de energia animado (partículas em órbita, linhas de campo magnético e pulsos), que mostra o estado do assistente: parada, ouvindo, pensando ou respondendo.
- **Perguntas à IA** — qualquer pergunta vai para o Google Gemini (modelo `gemini-3-flash-preview`, plano gratuito, sem cartão); se a cota diária dele acabar (só 20 perguntas/dia por modelo no plano gratuito), o servidor tenta sozinho os outros modelos gratuitos da cadeia (`gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemma-3-27b-it`, `gemini-2.5-flash-lite`); a resposta aparece em destaque e é lida em voz alta. A OpenAI (`gpt-4o-mini`) continua como fallback, só se a chave do Gemini não estiver configurada.
- **Calculadora por voz** — diga, por exemplo, "somar 2 mais 3", "10 menos 4", "3 vezes 4" ou "10 dividir 2".
- **Tocar música direto no app** — peça "tocar música Garota de Ipanema" e ela toca ali mesmo, no tocador embutido do YouTube (sem precisar de login). Pedir outra música para a anterior e toca a nova. Se preferir ouvir fora do app, os botões "Abrir no YouTube" e "Abrir no Spotify" ficam visíveis junto ao tocador. O servidor resolve a busca num videoId (rota `/buscar`), porque o YouTube não aceita mais busca por lista no tocador.
- **Respostas faladas** — tudo o que ele responde também é lido em voz alta, em português.

O reconhecimento de voz funciona no Chrome e no Edge. Em outros navegadores, o botão de microfone fica desabilitado e aparece um aviso.

## Como rodar

```bash
npm install
```

Crie um arquivo `.env` na raiz do projeto com a sua chave gratuita do Google Gemini (crie em https://aistudio.google.com/apikey — não precisa de cartão; veja o `.env.example`):

```
GEMINI_API_KEY=sua_chave_aqui
```

Sem a chave do Gemini, o servidor usa a OpenAI (`OPENAI_API_KEY`) como fallback, se ela estiver configurada.

Depois, suba o servidor:

```bash
npm start
```

E abra no navegador:

```
http://localhost:5000
```

O servidor serve a página e responde às perguntas da IA na rota `/ai`, e resolve a busca de música num videoId na rota `/buscar`.

## Testes

```bash
npm test
```

Os testes usam o test runner nativo do Node e cobrem a calculadora por voz (`calcular.js`), o roteamento do campo único (`rotear.js`), o envio digitado (`test/digitacao.test.js`), o tocador embutido (`test/player.test.js`) e o provedor de IA (`test/ia.test.js` — caminho do Gemini com fetch falso e a rota `/ai`).

## Tecnologias

- Node.js + Express (servidor)
- Google Gemini API (`gemini-3-flash-preview`, plano gratuito, com cadeia de modelos gratuitos de reserva), com fallback para a OpenAI API (`gpt-4o-mini`)
- Web Speech API (reconhecimento de voz e síntese de fala, em pt-BR)
- HTML, CSS e JavaScript puro (frontend)
