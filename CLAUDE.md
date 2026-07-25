# SKY STRIKE: RIVER FRONT

Arcade de combate aéreo com rolagem vertical, homenagem ao River Raid (Atari 2600, 1982).
Phaser 3 + ES Modules, **sem bundler e sem `package.json`** — é servido como arquivos estáticos.

## Rodar

```bash
./Jogar.command      # sobe servidor local (acha porta livre) e abre o navegador
```

ES Modules não funcionam via `file://`; abrir o `index.html` direto **não** funciona.
Não existe suíte de testes nem lint — validação é sintaxe (`node --check`) + jogar.

## Onde as coisas moram

- `src/config.js` — **todo** número de gameplay, texto-chave, biomas e presets. Ajuste de
  balanceamento começa e termina aqui; evite espalhar constantes pelo código.
  ⚠️ `GAME_CONFIG.width` significa **largura da coluna de jogo**, não da tela.
- `src/systems/Viewport.js` — tamanho lógico do mundo. **Toda** coordenada horizontal vem
  daqui (`viewport.W`, `playLeft`, `playRight`, `cx`), nunca de `GAME_CONFIG.width`.
- `src/systems/RiverPainter.js` — pintura do rio, uma versão por tema.
- `src/ui/ScreenEffects.js` — camada de tela por tema (CRT/scanlines vs. bloom/grade).
- `src/scenes/` — Boot → Preload → Menu → Game (+ Pause/Upgrade/GameOver como overlays).
  `GameScene` concentra as regras (pontos, dano, combustível, setor, missão).
- `src/systems/` — `LevelGenerator` (rio procedural), `EnemySpawner`, `DifficultyManager`,
  `CollisionSystem`, `SaveManager`, `AudioManager`, `ThemeManager`, `TextureFactory`.
- `src/entities/` — `Player`, `Enemy` (todos os tipos numa classe), `Boss`, `Bridge`,
  `Projectile`, `PowerUp`.
- `src/systems/textures/` — **toda a arte**, gerada em runtime: `retroArt.js` (pixel art) e
  `neonArt.js` (vetorial). Os dois módulos produzem **as mesmas chaves nos mesmos tamanhos**.

## Decisões de arquitetura que não são óbvias

- **A tela é mais larga que a coluna de jogo.** A altura lógica é fixa (960) e a largura
  acompanha a proporção da janela, então `Scale.FIT` preenche o navegador sem barras. A
  jogabilidade acontece numa **coluna central de 540 px** (`viewport.playLeft/playRight`):
  o rio deriva só ali dentro e o avião não sai dela, então o balanceamento é idêntico em
  qualquer resolução. A sobra nas laterais é terreno decorativo. Ao posicionar algo,
  pergunte: é jogabilidade (use a coluna) ou interface/cenário (use `viewport.W`)?
- **Dois estilos visuais** selecionáveis em jogo (`retro` / `neon`), ver `ThemeManager`.
  Ao criar qualquer textura nova, desenhe nos **dois** módulos de arte e registre a chave em
  `THEMED_TEXTURE_KEYS`. Trocar tema apaga e regenera as texturas e reinicia a cena.
- **Tema não é só sprite.** O bloco `world`/`screen`/`hud` de cada tema em `ThemeManager`
  comanda a pintura do rio, os efeitos de tela e o estilo da HUD. O rio ocupa quase toda a
  tela: diferenciar só os sprites não muda a leitura da imagem.
- **O retrô é a REFERÊNCIA e não se mexe.** Todos os efeitos do bloco `screen` do tema
  retrô são zero, e `paintRetro`/`drawBarPlain` reproduzem o desenho original. Se algo novo
  for adicionado ao neon, o retrô deve continuar exatamente como está.
- **Brilho no neon é assado na textura** (passadas de alpha), não em post-FX. `postFX` custa
  uma passada de render por objeto e não existe no fallback Canvas, então fica reservado a
  poucos alvos via `themeManager.applyGlow()` (jogador, núcleo do chefe, coletáveis).
- **Nada de `pixelArt` global no Phaser**: o filtro (NEAREST/LINEAR) é por tema, em
  `TextureFactory.applyFilter()` + `ThemeManager.applyToCamera()`. Fixar global serrilhava a
  arte vetorial e impedia trocar de estilo sem recarregar a página.
- **Colisão com margens é analítica**, via `LevelGenerator.getRiverBoundsAt(y)` — não há
  corpos físicos para o terreno. Ilhas aparecem em `bounds.island` e criam **dois canais**;
  use `channelsAt()` / `randomXInRiver()` para posicionar qualquer coisa dentro da água.
- **Todos os overlaps são registrados uma vez** em `CollisionSystem`, sobre grupos estáveis
  criados no `create`. Os callbacks só delegam para métodos da `GameScene`.
- **Reiniciar é sempre `scene.start('Game')`** — a cena inteira é recriada, então nada
  acumula entre partidas.
- **Arte retrô usa mapas de caracteres** (`f.pxMap`), com uma escala inteira por sprite.
  As linhas de cada mapa precisam ter **largura idêntica**.
- Sprites originais do Atari são carregados com prefixo `atari-` e só entram no tema retrô.

## Convenções

- Código e comentários em **português**; comentários explicam o *porquê*, não o *quê*.
- Pontuação sempre por `GameScene.addScore()` (é ele que concede avião extra).
- Ao mexer em tint de sprite que já tem cor base (rocha, ponte, chefe), restaure a cor base
  depois do flash de dano em vez de `clearTint()`.
