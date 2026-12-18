# FOGO — roteiro

Conceito em uma frase: setecentos anos de armas de fogo contados por uma única pergunta, "como acender a pólvora?", numa gravura de museu que se transforma enquanto a pessoa rola.

Protagonista: uma arma 3D procedural genérica (nenhum modelo real específico), montada por código com cilindros, extrusões e tubos, que **muda de forma a cada era**: mecha → pederneira → revólver → ferrolho (rodada 5: lança, canhão, roda e espoleta saíram como seções e viraram frases nos atos vizinhos). Renderizada como **gravura**: shader de hachura em nanquim (linhas que seguem a forma no espaço do objeto, mais densas onde é escuro) e contorno por casca invertida. Sem material físico, sem brilho de produto.

Identidade
- Paleta: papel `#EFE6D2`, nanquim `#1E1A16`, sépia `#7A5C3E`, vermelho-pólvora `#A8321F` (só faísca, clarão e barra de progresso), seção escura `#191613` com texto `#EAE0CB`.
- Tipografia: IM Fell English (títulos e anos, ar de impressão antiga) + EB Garamond (texto).
- Textura: granulado de papel em toda a página; fios finos e numeração de prancha ("Pr. IV").
- Tom de voz: museu, sóbrio, factual. Explica mecanismo e consequência; não glamoriza, não ensina a fabricar nem a usar.
- Referências: pranchas de enciclopédia do séc. XVIII, catálogos de museu.

Interação-assinatura: **acionar o mecanismo**. Em cada era, clicar (ou Espaço/Enter com o foco no protagonista) dispara a ignição daquela era em câmera lenta: a mecha desce na caçoleta, a pederneira raspa o fuzil e solta faíscas, o tambor gira, o ferrolho abre e ejeta o estojo. Fumaça desenhada a nanquim sai pela boca do cano. Na primeira vez que a pessoa chega ao close do fecho, a ignição roda sozinha uma vez para ensinar o gesto. Apoio: arrastar gira a peça (volta à pose do ato ao soltar).

Som: nenhum (decisão do briefing).

## Atos (rodada 5: oito pranchas, hero + 6 atos + final; a lista abaixo é a original, substituída na rodada 5)
Cada era é um ato pinado de ~340vh com três tempos: (1) a peça inteira de perfil + "o que é"; (2) close no fecho, rótulos das partes, ignição + "como acende"; (3) recua em 3/4 + "o que mudou".

0. **Hero — Fogo.** Pederneira flutuando sobre "Fogo." gigante; uma frase; dica de rolagem. Arrastar gira.
1. **Pólvora (c. 850, China)** — fundo escuro. Protagonista some; nuvem de grãos (partículas) em três montes: salitre 75%, carvão 15%, enxofre 10%; a rolagem mistura os montes num só e termina num clarão. Padrões: manifesto tipográfico + morph de partículas.
2. **Lança de fogo (c. 950)** — tubo de bambu amarrado a uma lança. Ignição: pavio queima, jorro de fagulhas.
3. **Canhão de mão (c. 1280)** — tubo de metal numa haste; ignição pelo ouvido com um bota-fogo seguro à mão.
4. **Mecha (c. 1450)** — surge a coronha; serpentina com mecha acesa desce na caçoleta.
5. **Roda (c. 1500)** — roda serrilhada gira contra a pirita; nasce a pistola.
6. **Pederneira (c. 1610)** — cão com pederneira bate no fuzil; padrão por 200 anos.
7. **Anatomia** — vista explodida da pederneira: cano, coronha, fecho, vareta, gatilho, guarda-mato com nomes.
8. **Espoleta (c. 1820)** — o cão estala uma cápsula de fulminato; chuva deixa de importar.
9. **Cartucho e revólver (1836)** — tambor de seis câmaras gira a cada armar do cão.
10. **Ferrolho (1886)** — ferrolho abre, cápsula vazia salta, pólvora sem fumaça (a fumaça some da ignição).

## Rodada 2: transições próprias e um gesto por ato (substituída na rodada 5)
Pedido do usuário: "a transição de todas as seções é a mesma… quero muito mais dinâmico… senti muito pouca interação".

| Fronteira | Transição | Gesto do ato que entra |
|---|---|---|
| Hero → Pólvora | **Tiro**: o hero fica pinado, a arma mira, dispara com a rolagem e uma mancha de nanquim cresce da boca do cano até virar o fundo escuro | Hero: a arma acompanha o cursor |
| Pólvora → Lança | **Clarão**: um círculo de papel com borda queimada em vermelho se abre do monte que explodiu | Pólvora: o cursor/dedo espalha os grãos |
| Lança → Canhão | **Arremesso**: a lança voa girando para a direita soltando faíscas; o canhão entra rolando pela esquerda; o texto desliza junto | Lança: segurar mantém o jato de fogo |
| Canhão → Mecha | **Queda**: o canhão desmonta e cai peça por peça; o arcabuz despenca do alto e se monta | Canhão: arrastar a brasa até o ouvido |
| Mecha → Roda | **Cano**: a arma vira a boca para a câmera e a gente mergulha no cano (raiamento girando); o túnel se fecha na roda do fecho seguinte | Mecha: no 3º tempo começa a chover, a mecha vira cinza e o tiro falha ("A chuva apagou a mecha") |
| Roda → Pederneira | **Faíscas**: a roda gira solta com a rolagem, chuva de faíscas e clarão branco | Roda: arrastar dá corda, soltar dispara (mais corda, mais giro e faísca) |
| Pederneira → Anatomia | **Explosão**: a rolagem dispara a pederneira e o tiro explode a arma (×2,8) numa estrela de nanquim; ela se assenta na vista explodida | Pederneira: puxar o cão arrastando; a tensão define a velocidade |
| Anatomia → Espoleta | **Página**: a prancha escura vira na diagonal como folha de livro | Anatomia: passar o cursor (ou tocar) nos nomes levanta a peça |
| Espoleta → Revólver | **Tambor**: a arma longa sai pela esquerda; o revólver entra pela direita com o tambor girando | Espoleta: atirar na chuva funciona (o contraste com a mecha) |
| Revólver → Ferrolho | **Cartucho**: a base de latão de um cartucho, com a espoleta no centro, cresce até cobrir a tela e encolhe revelando o ferrolho | Revólver: seis tiros rápidos com contador; recarrega sozinho |
| Ferrolho → Final | **Linha**: o último tiro traça uma linha vermelha até a borda e o papel se fecha sobre ela | Ferrolho: arrastar maneja o ferrolho (abre, recua, ejeta o estojo, fecha e dispara) |

## Rodada 3: cada ato com um formato próprio (substituída na rodada 5)
Pedido do usuário: "toda seção é igual. Varie em algumas seções, podemos por exemplo ter uma arma que desmonta com o scroll".

| Ato | Formato | O que muda |
|---|---|---|
| Lança de fogo | **Panorama** | A lança atravessa a tela inteira na metade de baixo; os três tempos do texto ficam lado a lado em colunas e o atual acende |
| Canhão de mão | **Espelho** | Texto à direita, peça à esquerda (o arremesso chega pela esquerda) |
| Mecha | Padrão + chuva | Mantido como referência |
| Fecho de roda | **Macro** | A roda ocupa a tela e gira com a rolagem; o texto vira uma ficha de museu no canto; no fim a câmera recua e mostra a pistola |
| Pederneira | **Câmera lenta** | No meio do ato a rolagem vira o relógio do tiro: um contador em milissegundos (0 a 60 ms) e a fase ("o cão cai", "a pedra risca o fuzil", "a escorva acende", "a carga dispara") |
| Anatomia | Vista explodida | Mantida |
| Espoleta | Padrão + chuva | Mantido |
| Revólver | **Vitrine giratória** | Peça no centro, texto embaixo, centralizado; a rolagem dá uma volta completa de 360° na peça |
| Ferrolho | **Bancada** | A rolagem desmonta a arma peça por peça (ferrolho, depósito, gatilho, guarda-mato, culatra, cano, coronha), cada uma pousa numerada na mesa; depois remonta e dá close no ferrolho para o gesto |

## Rodada 5: menos armas, transições que atravessam, linha do tempo
Pedido do usuário: as transições revólver → ferrolho e mecha → roda pareciam "desconectadas" (dava para ver a hora em que um efeito terminava e o outro começava); o projeto estava repetitivo, com armas demais; e uma seção nova em que a rolagem desmonta a arma, aproxima as peças, monta de novo, vira a arma para a pessoa e atira, sem travar a rolagem, como uma linha do tempo vertical com balões ligados às peças.

| # | Seção | Prancha | Formato | Gesto | Transição de saída |
|---|---|---|---|---|---|
| 0 | Hero | I | hero | clicar; a arma acompanha o cursor | **Tiro**: onda de nanquim da boca do cano |
| 1 | Pólvora (c. 850) | II | partículas, fundo escuro (cita a lança de fogo e o canhão de mão) | mexer os grãos | **Clarão**: onda de papel com borda queimada, do monte |
| 2 | Mecha (c. 1450) | III | espelho + chuva | clicar; na chuva, falha | **Cano**: mergulho na boca do cano; túnel; luz no fim |
| 3 | Pederneira (c. 1610) | IV | câmera lenta com relógio (cita o fecho de roda) | puxar o cão | **Página**: folha escura varre na diagonal |
| 4 | Peça por peça (nova) | V | linha do tempo vertical, sem pin, fundo escuro | rolar; cursor no cartão levanta a peça | **Disparo**: estrela de papel com borda vermelha, da boca virada para a pessoa |
| 5 | Revólver (1836) | VI | vitrine giratória (abre com a espoleta e a chuva) | seis tiros | **Cartucho**: onda de latão; o furo abre pela espoleta |
| 6 | Ferrolho (1886) | VII | panorama, tempos em colunas | manejar o ferrolho | **Linha**: fenda horizontal no traço vermelho |
| 7 | Final | VIII | prancha de conjunto com 4 pranchas | — | — |

**Transições que atravessam.** Todas usam o mesmo motor: a borda que cobre, as cópias que correm durante a cobertura e o furo que revela são a mesma borda, atrasada no tempo (furo = atraso de T_C2; cópias = atrasos intermediários). A borda radial cresce em exponencial (velocidade percebida constante) e cobre a tela em T_C1; o centro só desliza enquanto a tela está toda coberta. Nada esmaece nem encolhe de volta. Nenhum patamar: sempre há uma cópia em movimento.

**Peça por peça.** A seção não é pinada: dez cartões rolam numa coluna alternada (no celular, uma coluna só, embaixo do modelo), e o cartão que cruza a linha de foco define tau. A pederneira fica no centro: explode no primeiro cartão, cada peça se aproxima quando o seu cartão passa (ponto na peça, traço até o cartão), remonta em "De volta ao lugar", vira a boca para a pessoa em "Pronta" e atira em "Fogo", que é a transição para o Revólver.

## Final: a recompensa
(Rodada 5: quatro pranchas, "Quatro respostas".) "Prancha." — as oito eras capturadas do próprio modelo aparecem uma a uma numa prancha de museu (galeria renderizada), com ano e nome. Texto de fecho sóbrio sobre o que cada passo mudou (mais rápido, mais certeiro, mais fácil) e o custo humano. Botão "Repetir a viagem".

## Interface fixa (o mínimo)
- Marca "FOGO" à esquerda; à direita, o **ano corrente** ("c. 1450") que corre com a rolagem: é a linha do tempo, sem botões.
- Barra de progresso fina vermelho-pólvora.
- Dica "clique para acionar" aparece só no close do fecho e some depois do primeiro uso.
- Nenhum botão fixo (sem som, sem tela cheia).

## Restrições
- Nenhum modelo, marca ou fabricante real reproduzido; formas genéricas e estilizadas.
- Nada de instruções de fabricação, carga, munição ou uso. Datas aproximadas, linguagem histórica.
- Nada de armas modernas modeladas: o séc. XX aparece só no texto final.
- Rodapé: "Projeto educativo e conceitual. Ilustrações geradas por código; datas aproximadas."
