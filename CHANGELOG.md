# Changelog

## 2.1.0

- Nova seção **Cena** em todas as telas: "Levar todos para a cena" ativa a cena escolhida, como o menu de cenas, e leva todos os conectados para ela.
- "Quando trocar": **Por trás da tela** (padrão) troca com a tela cobrindo tudo, e a saída de cada jogador espera a cena nova terminar de carregar, até 20 s. **Depois que a tela sumir** troca quando a saída acaba.
- Se a cena já está ativa, só quem está olhando outra cena é levado de volta.
- "Encerrar para todos" no meio da entrada não mostra a troca: a entrada termina, a cena troca e a tela sai quando a cena nova está pronta. "Esconder só para mim" (Esc) continua saindo na hora.
- A cena de destino não fica salva entre sessões (para ninguém trocar de cena sem querer); os favoritos guardam a cena.
- Um aviso perto dos botões mostra para qual cena todos vão.
- API: `play(efeito, { cena: "Nome ou id", cenaQuando: "coberta" | "depois" })`.

## 2.0.0

- O módulo não precisa mais de macro. A tela da macro antiga virou a tela "Take Your Time", editável no painel.
- Painel do mestre: lista de telas com busca, prévia ao vivo, escolha de quem vê, "Prévia só para mim", "Mostrar para todos" e "Encerrar para todos".
- 20 telas: Take Your Time, Porta rangendo, Portal dimensional, Corredor, Nave cruzando, Salto no hiperespaço, Barco navegando, Barco voador, Viagem no mapa, Sinal e transmissão, Fogueira de acampamento, Ampulheta e relógio, Passagem do tempo, Clima, Névoa, Revoada, Cortina de teatro, Mancha de tinta, Mosaico, Livro de capítulos.
- Tempo ajustável em todas as telas: duração total, "fica até eu encerrar" e ritmo da entrada e da saída.
- Os valores de cada tela ficam salvos no mundo. Favoritos com nome.
- Durante a tela, o mestre pode esconder só para si (Esc) ou encerrar para todos.
- Os jogadores veem o mesmo cenário sorteado na prévia.
- Sons de porta do Foundry na Porta rangendo.
- Botão nos controles de token, item nas configurações e dois atalhos de teclado (abrir o painel, encerrar para todos).
- API para macros: `play`, `preview`, `stop`, `open`, `effects`, e `broadcast` para a macro da versão 1.
- Removidos `macro-take-your-time.js` e o antigo `scripts/overlay.mjs`.

## 1.0.1

- Compatível com Foundry v13.

## 1.0.0

- Primeira versão: macro que mostra a tela de loading para todos.
