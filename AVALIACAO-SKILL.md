# Avaliação da skill `site-imersivo` — teste "FOGO" (história das armas de fogo)

Teste feito em 18/12/2026 seguindo a skill da Fase 0 à 5, com um tema bem diferente do projeto de origem (GINGA, uma bola 3D de produto). Resultado: `teste-armas/`, hero + 10 atos + final, protagonista que muda de forma a cada era, renderizado como gravura.

Briefing do usuário: tema "a história das armas de fogo" (geral, sem modelo específico), mistura de narrativo e lúdico, **sem som**, ver tudo no fim, protagonista "mecanismo que evolui", assinatura escolhida por mim ("o que for mais chamativo"), gravura de arquivo, duração longa.

## 1. Onde a skill ajudou

- **Briefing em rodadas com recomendação (Fase 0).** Duas chamadas de 4 perguntas bastaram. A regra "se o usuário disser 'decide você', decida e diga" cobriu "escolha o que for mais chamativo".
- **`ROTEIRO.md` como contrato (Fase 1).** Obrigou a fechar paleta, assinatura, interface fixa e restrições antes do código. As restrições (nada moderno modelado, nada de instrução de uso) vieram dele.
- **Catálogo de padrões (Fase 1).** Usei 6 padrões direto do catálogo, adaptados: morph de partículas (pólvora: três montes viram um), mergulho com paradas (close no fecho de cada era), vista explodida (Anatomia), galeria de closes renderizados (prancha final, gerada do próprio modelo), rótulos projetados do 3D (de "voo por cena") e evento final. Nenhum ato repete a sequência da GINGA.
- **Arquitetura do starter (Fases 2 a 4).** `anchor()`, geometria em cache, duas camadas sticky, `progressOf`, modos por seção com `damp`: tudo funcionou de primeira e escalou bem para 12 seções. É o que mais vale na skill.
- **Receita dos closes renderizados (técnica §5).** A prancha final saiu quase igual à receita (resize → render → `drawImage` → restaura).
- **Armadilhas listadas.** "Screenshot mostra o quadro anterior" e "o preview limita o fps" pouparam tempo de diagnóstico.

## 2. Onde faltou orientação

1. **Ordem do briefing quando o tema ainda não existe.** A rodada 1 pergunta protagonista junto com assunto, mas as opções de protagonista dependem do assunto. Tive de reordenar: assunto, clima, som e acompanhamento primeiro; protagonista, assinatura, visual e duração depois.
2. **Temas sensíveis.** Nada sobre armas, guerra, política, saúde, religião: tom, o que não mostrar, aviso no rodapé, limites de detalhe técnico. Decidi sozinho: tom de museu, factual, sem instruções de fabricação/uso, nada do séc. XX modelado, aviso no rodapé.
3. **Caminho "sem som".** Skill e starter assumem som (player, botão de mudo, `#audio`, analisador, `playTrack` no CTA). Não dizem o que remover. Removi `audio.js` (o build tem um stub, isso ajudou) e reescrevi o `app.js`.
4. **Estilo não fotorrealista.** A técnica só ensina `MeshPhysicalMaterial` + `RoomEnvironment` + ACES. Para "gravura de arquivo" escrevi do zero um shader de hachura (linhas no espaço do objeto, densidade pela luz) e contorno por casca invertida com espessura em pixels. Uma receita de "estilos" (hachura, toon, blueprint, papel recortado) abriria muito o leque.
5. **Protagonista que muda de forma entre atos.** `MODES` do starter só cobre posição, escala e explosão. Precisei de um registro de peças (pivô + grupo de ação), configuração por era e interpolação peça a peça (peças que somem encolhem, as novas crescem). É um padrão geral (produto com versões, edifício por fases, cidade por século) e não está no catálogo nem no starter.
6. **Texto em tempos dentro de um ato pinado.** Cada ato tem 3 parágrafos que se revezam pela rolagem, com marcadores. O starter só tem `data-reveal`, que não serve para seções pinadas. Escrevi `updateBeats()`.
7. **Rótulos com linha de chamada.** Citados em uma linha em "voo por cena". Precisei de pool de rótulos, SVG de linhas, projeção por quadro e limite de borda (no celular saíam da tela).
8. **Protagonista ampliado passando atrás do texto.** No close, a peça ocupa a tela toda e cruza os parágrafos. Resolvi com um véu de papel em gradiente atrás do texto. Falta como armadilha.
9. **Clique e arrastar no mesmo palco.** A assinatura é "clique para acionar", e arrastar gira. Precisei de limiar de movimento/tempo. O starter só arrasta.
10. **Ensinar o gesto.** Disparar a assinatura sozinha uma vez, na primeira chegada ao close, e mostrar a dica só até o primeiro uso funcionou bem e cabe no catálogo ("Controles por intenção" chega perto, mas não diz isso).
11. **Painel de preview oculto.** A skill diz que o preview "pode limitar a poucos fps". Neste teste ele ficou **oculto** e `requestAnimationFrame` parou de vez (0 quadros em 3 s), então nada animava e os screenshots mostravam o primeiro quadro. Resolvi com um passo manual em `?debug` (`__dbg.step(n)`), que avança o laço sem rAF. Isso deveria estar no starter e na seção de verificação.

### Rodada 2: o que o usuário sentiu falta (e a skill não preveniu)
O usuário viu a primeira versão e disse que todas as transições eram iguais e que havia pouca interação. A culpa é em parte da skill:
- **A skill não fala de transições entre seções.** O modelo do `ROTEIRO.md` tem um campo "transição para o próximo", mas `padroes.md` e `tecnica.md` não oferecem nenhum repertório nem mecânica. Sem isso, a saída natural é a do esqueleto: o protagonista amortece de um estado para o outro enquanto a seção rola. Doze seções seguidas assim viram uma só.
- **"Uma interação-assinatura" foi lida como "uma interação só".** O princípio 4 ("melhor uma excelente que cinco medianas") empurrou para um clique que dispara em todos os atos. Num roteiro longo, a assinatura deveria ter uma variação própria por ato (segurar, arrastar até um alvo, dar corda, puxar e soltar, rajada, manejo).
- **O que precisei construir e que deveria estar no esqueleto:**
  - `trState()`: para cada par de seções vizinhas, devolve `c` (a seção que sai é coberta, 0→1) e `u` (a que entra é revelada, 0→1), a partir da geometria em cache.
  - uma camada SVG fixa acima de tudo (`#fx`), com filtro de turbulência para borda de tinta, onde cada transição desenha o seu véu (círculo, estrela, página em diagonal, disco, faixas, clarão);
  - um alvo de quadro que aceita "travar" (`lock`: sem amortecimento, para a rolagem controlar o movimento exatamente) e um "scrub" da ação (`scrubA`: a rolagem é o relógio do disparo, e os eventos continuam disparando ao cruzar os limiares);
  - o 3D devolve pontos de tela (boca do cano, roda, tambor, monte) para a camada 2D nascer do lugar certo;
  - deslocamentos por peça na transição (queda com atraso por peça, explosão);
  - gestos por ato (`GEST`) e dicas por gesto, que somem depois do primeiro uso.
- **Armadilhas que apareceram:** o screenshot do painel mostra o quadro anterior; tirar dois seguidos resolve. Texto que entra deslizando de cima pode cobrir o header (limitei a 12vh).

### Rodada 3: todos os atos tinham o mesmo formato
Mesmo com transições e gestos próprios, o usuário sentiu que "toda seção é igual". O esqueleto da skill só oferece um formato de ato pinado: texto à esquerda, protagonista à direita, zoom no meio e meia-volta no fim. Como cada ato novo é feito copiando o anterior, a página inteira herda esse formato. Faltou na skill:
- um **catálogo de formatos de ato** em `padroes.md`: panorama (peça atravessando a tela e texto em colunas), espelho, macro com ficha, câmera lenta (a rolagem como relógio de um evento, com contador), vitrine giratória (360° pela rolagem), bancada (desmontagem sequencial numerada), além da vista explodida e do mergulho que já existem;
- a regra "não repita o mesmo formato em dois atos seguidos", com o formato registrado por ato no `ROTEIRO.md`;
- no esqueleto, **formatos como classes** (`lay-*` no CSS) e modos que aceitam parâmetros (janelas de zoom e de giro). Aqui `eraMode(name, o)` passou a receber essas janelas e cada formato virou um modo próprio.
- Armadilha: o painel de preview tem cerca de 846 px de largura, abaixo do ponto de quebra do celular (900 px). Para ver o layout de desktop, foi preciso emular 1440×900. Um cache de "último estado" que não inclui o modo de layout faz o texto não se reorganizar depois de redimensionar a janela.

### Rodada 4: fluidez e continuidade das transições
O usuário pediu para caçar bugs de continuidade nas transições. Fiz uma varredura automática ([varredura.js](varredura.js)): ela rola a página quadro a quadro, nos dois sentidos e em várias velocidades, e lista os saltos visíveis da peça (posição, escala, giro) e os atributos inválidos nos véus. Também medi o tempo de quadro com `requestAnimationFrame` em cada transição. Bugs encontrados e corrigidos:
1. **O fim de cada ato invadia a transição seguinte** (a causa principal). A transição começa a 45% de tela antes do fim da seção, mas o ato ainda fazia o zoom de saída e a meia-volta nesse trecho. Com a trava da transição ligada, isso virava um zoom brusco: na pederneira a escala caiu de 2,6 para 0,87 em 10 quadros. O mesmo valia para o começo do ato e a transição de entrada (a vitrine do revólver já girava enquanto ele entrava). Correção: `actP()`, o progresso do ato, vai de 0 a 1 só entre o fim da transição de entrada e o começo da de saída, e todos os modos usam esse progresso.
2. **Trava que saltava.** Ao ligar a trava, o estado amortecido pulava direto para o alvo (17 a 23% de escala num quadro). Agora o amortecimento acelera aos poucos (`lockW`), na entrada e na saída e nos dois sentidos da rolagem. Só o corte feito sob cobertura total salta.
3. **Véus que não cobriam a tela inteira** no momento do corte: a estrela da explosão (1,5 → 2,4 diagonais) e o cartucho (0,75 → 1,05) podiam deixar uma quina descoberta quando o ponto de origem ficava longe do centro.
4. **NaN/Infinity nos véus.** Com a câmera dentro do cano, a projeção da boca do cano degenerava e o SVG recebia `translate(Infinity NaN)`. Agora a projeção devolve `null` e o véu usa o último ponto válido.
5. **Custo:** o filtro `feTurbulence` + `feDisplacementMap` da borda de nanquim era refeito a cada quadro (de 7 para 11 ms em média, com picos de 21 ms). Troquei por contornos irregulares gerados uma vez e movidos só por `transform`. Os anéis tracejados gigantes do cano custavam cerca de 14 ms por quadro: viraram anéis lisos, só os que cabem na tela. O 3D não é desenhado enquanto o véu cobre a tela toda.
6. Zoom do ato em janelas mais longas, e giro da vitrine mais colado à rolagem.

Resultado: todas as 11 transições ficaram em cerca de 7 ms por quadro (a tela do painel roda a 144 Hz). A varredura não acusa saltos descendo a 12 px por quadro, nem no desktop nem no celular. A 24–40 px por quadro só sobram movimentos proporcionais e contínuos (os deslizes laterais e a volta da vitrine).

**O que a skill deveria trazer:** a regra de que o ato termina antes da transição (`actP` no esqueleto), o script de varredura de continuidade, o aviso de que filtros SVG animados e tracejados grandes são caros, e o "não desenhe o que está coberto".

### Rodada 5: transições "desconectadas", armas demais, linha do tempo
1. **Véu em duas metades com patamar deixa ver a costura.** A transição era "cobre (c) → corte → revela (u)", cada metade com o seu `smooth`: a velocidade zerava nas pontas, havia 0,4 tela de véu parado entre elas, e na revelação o centro e o raio saltavam (o disco do cano parava em (430, 445) e reaparecia em (423, 373)). O usuário via o fim de um efeito e o começo de outro. O que resolveu: **a mesma borda, atrasada no tempo**. A borda que cobre, as cópias que correm durante a cobertura e o furo que revela são `edge(t − atraso)` da mesma função; a borda cresce em exponencial (velocidade percebida constante); o centro só desliza com a tela toda coberta. Isso deveria estar em `padroes.md` (como padrão de transição) e em `tecnica.md` (com a função e as regras de cobertura).
2. **Muitos atos com o mesmo formato cansam**, mesmo com transições e gestos próprios. Cortar de oito para quatro armas, levando as outras para frases nos atos vizinhos, deixou a ideia mais clara. A skill poderia oferecer a **linha do tempo vertical com protagonista fixo e balões no DOM** (sem pin; cartões de texto real que rolam; ponto na peça projetado do 3D e traço até o cartão; geometria dos cartões medida uma vez) como alternativa ao ato pinado.
3. **Um comentário engoliu código.** `S.pitch` e `S.roll` estavam dentro de um comentário de fim de linha desde a rodada 4: todo pitch/roll de modos e transições era ignorado. Sem linter no starter, passou quatro rodadas. O starter deveria trazer pelo menos um `eslint` mínimo (no-unused-vars pegaria `S.pitch` nunca atualizado).
4. **Varredura nova.** `atravessar(dy)` confere as regras do véu (borda nunca recua, passo contínuo, centro parado com borda na tela, cobertura total na troca de seção, nada parado por mais de 0,1 tela). Resultado nesta rodada: 0 falhas nas 7 transições, descendo e subindo, em 1440×900 e 375×812; `varrer(12)` e `varrer(-12)` sem saltos; tempo de quadro ≈ 7 ms em todas as transições (tela a 144 Hz).

## 3. Onde puxou decisões do projeto de origem

- **O starter tem a cara da GINGA:** Space Grotesk + Manrope, título gigante com ponto colorido ("NOME."), "Linha · 01", ato de exemplo "Por dentro.", laranja/azul, material físico brilhante, sombra de contato, botões de mudo e tela cheia. Quem só troca os textos entrega uma GINGA genérica. Neste teste troquei tudo de propósito (IM Fell English + EB Garamond, papel/nanquim, moldura de prancha, sem ponto, sem sombra, sem material físico), mas foi esforço contra o starter.
- **Final com dois botões** ("Repetir" + "Voltar ao topo") e CTA "Começar" que liga a música: herança do caso GINGA. Ficou um botão só.
- **`exemplo-ginga.md` é o único exemplo.** O aviso "não use como modelo de seções" ajuda, mas um segundo exemplo contrastante mostraria melhor a amplitude.

## 4. Bugs e fragilidades do esqueleto `assets/starter/`

1. **Botões fixos no header desde o hero** (mudo e tela cheia), contrariando o princípio 3 da própria skill e a crítica "muito botão na tela".
2. **No ato de exemplo, a ~1000 px de largura, o protagonista explodido cobre o título** "Por dentro." (o palco à direita encosta no texto).
3. **Se o GSAP não carregar (CDN fora, bloqueador), a página inteira morre:** `gsap.registerPlugin` está sem guarda no topo, e o CSS deixa `[data-reveal]` com `opacity:0`. Resultado: textos invisíveis. Falta guarda e um fallback que mostre o conteúdo.
4. **`docH` é atribuído no callback do `ResizeObserver` antes da linha `let docH`.** Só funciona porque o callback é assíncrono. É frágil: qualquer reorganização produz erro de TDZ. E `measure()` não atualiza `docH`.
5. **O handler de `#btnReplay` usa `G` antes da declaração** (`G?.replay?.()`): funciona em tempo de clique, mas é o mesmo tipo de armadilha.
6. **`check.mjs` acusa `window.__dbg` mesmo quando ele só existe com `?debug`** (falso positivo). Ou o checker entende o guarda, ou o starter traz um padrão de depuração oficial que o checker reconheça.
7. **Sem modo de depuração para painel oculto** (ver item 2.11).

Bug meu, não do starter, mas que a skill poderia prevenir: eventos da ação disparados "ao cruzar o instante t" continuavam disparando depois da troca de ato, porque o estado anterior não era zerado (clarão fantasma na era seguinte). Uma receita de "linha do tempo de ação com eventos" evitaria isso.

## 5. O que ficou de fora ou sem verificação
- Rodada 2: as 11 transições e os gestos foram verificados quadro a quadro com `?debug` (desktop e 375×812), sem erros no console; a fluidez real com rolagem de roda do mouse e Lenis não foi medida, e o toque real no celular (arrastar a brasa, dar corda) só foi simulado com eventos de ponteiro.

- Desempenho real e animações em tempo real: o painel de preview ficou oculto, então tudo foi verificado com o passo manual. Não medi fps.
- `prefers-reduced-motion` e teclado conferidos só pelo código (Espaço/Enter aciona, setas giram), sem teste com leitor de tela.
- No celular, na Anatomia, os rótulos "chapa do fecho" e "coronha" ficam encostados.
