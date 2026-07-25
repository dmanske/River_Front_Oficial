# ✈️ SKY STRIKE: RIVER FRONT

<p align="center">
  <strong>Arcade de combate aéreo com rolagem vertical, direto no navegador.</strong><br>
  Homenagem ao <a href="https://en.wikipedia.org/wiki/River_Raid">River Raid</a> (Activision, Atari 2600, 1982) — criado por Carol Shaw.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/engine-Phaser%203.80-blue" alt="Phaser 3.80">
  <img src="https://img.shields.io/badge/language-JavaScript%20ES%20Modules-yellow" alt="JavaScript">
  <img src="https://img.shields.io/badge/bundler-nenhum-green" alt="Zero bundler">
  <img src="https://img.shields.io/badge/platform-Web%20%7C%20Mobile-purple" alt="Web + Mobile">
</p>

---

## Sobre o Jogo

Sky Strike: River Front reimagina a mecânica central do River Raid — voar, atirar e gerenciar combustível — em um pacote moderno com progressão roguelite, chefes multi-fase e dois estilos visuais completos.

O jogador pilota uma aeronave em rolagem vertical sobre um rio procedural, destruindo inimigos, coletando combustível e derrubando pontes para avançar de setor. A cada setor concluído, escolhe uma melhoria permanente para a partida.

---

## Features

### Gameplay
- **Rio procedural** com margens sinuosas, ilhas bifurcadas e rochas destrutíveis
- **6 biomas** que ciclam a cada setor (Floresta, Deserto, Ártico, Industrial, Vulcânico, Megacidade)
- **7 tipos de inimigos** com comportamentos distintos (Barco, Helicóptero, Torre, Lançador de Mísseis, Caça, Navio Blindado + Chefe)
- **Chefes multi-fase** a cada 3 setores com 3 variantes rotativas (Titan, Hydra, Leviathan)
- **Sistema de combos** — abates em sequência multiplicam os pontos (até 10×)
- **Melhorias roguelite** entre setores (8 upgrades empilháveis: dano, blindagem, cadência, tanque, etc.)
- **3 níveis de dificuldade**: Recruta, Piloto e Ás
- **Sistema de missões** por setor com recompensas
- **Bomba de área** para situações críticas

### Técnico
- **Dois estilos visuais** selecionáveis: Retrô 8-bit (pixel art) e Neon Moderno (vetorial)
- **Toda a arte gerada proceduralmente** em runtime — nenhuma spritesheet externa obrigatória
- **Áudio procedural** via Web Audio API (sintetizador embutido)
- **Suporte completo a mobile** com joystick virtual e botões touch
- **Persistência local** (LocalStorage) — salva progresso, configurações e high score
- **Zero dependências de build** — sem npm, sem bundler, sem transpilação
- **Responsivo** — adapta a qualquer resolução com Scale Manager do Phaser

---

## Como Jogar

### Requisitos
- Navegador moderno (Chrome, Firefox, Safari, Edge)
- Python 3 (para o servidor local — já vem no macOS/Linux)

### Instalação

```bash
git clone https://github.com/danielmanske/River_Front_Oficial.git
cd River_Front_Oficial
```

### Rodar

```bash
./start.sh
```

Ou no macOS, dê duplo clique em `Jogar.command`.

O navegador abre automaticamente em `http://localhost:8000`.

> **Nota:** ES Modules não funcionam via `file://` — é necessário um servidor HTTP.

---

## Controles

| Ação | Teclado | Mobile |
|------|---------|--------|
| Mover lateralmente | A / D ou ← / → | Joystick virtual |
| Acelerar | W ou ↑ | Joystick para cima |
| Desacelerar | S ou ↓ | Joystick para baixo |
| Atirar | Espaço | Botão TIRO |
| Bomba | Shift | Botão BOMBA |
| Pausar | ESC / P | Botão ❚❚ |
| Mutar som | M | — |
| Tela cheia | F | — |

---

## Arquitetura

```
src/
├── config.js              # Toda configuração de gameplay centralizada
├── main.js                # Ponto de entrada (instância Phaser)
├── scenes/
│   ├── BootScene.js       # Inicialização mínima
│   ├── PreloadScene.js    # Geração de texturas
│   ├── MenuScene.js       # Menu principal
│   ├── GameScene.js       # Loop de jogo (regras, pontos, combustível)
│   ├── PauseScene.js      # Overlay de pausa
│   ├── UpgradeScene.js    # Seleção de melhorias entre setores
│   └── GameOverScene.js   # Tela de fim de partida
├── entities/
│   ├── Player.js          # Aeronave (movimento, vida, combustível)
│   ├── Enemy.js           # Todos os tipos de inimigo
│   ├── Boss.js            # Chefes multi-fase
│   ├── Bridge.js          # Ponte destrutível (fim de setor)
│   ├── Projectile.js      # Projéteis do jogador e inimigos
│   └── PowerUp.js         # Itens coletáveis
├── systems/
│   ├── LevelGenerator.js  # Rio procedural por segmentos
│   ├── EnemySpawner.js    # Spawn de ondas de inimigos
│   ├── DifficultyManager.js # Rampa de dificuldade progressiva
│   ├── CollisionSystem.js # Registro único de todos os overlaps
│   ├── AudioManager.js    # Gerenciador de áudio
│   ├── SynthAudio.js      # Sintetizador de efeitos sonoros
│   ├── ThemeManager.js    # Troca de estilo visual (retro/neon)
│   ├── TextureFactory.js  # Geração de texturas em runtime
│   ├── SaveManager.js     # Persistência em LocalStorage
│   └── textures/
│       ├── retroArt.js    # Toda arte pixel art 8-bit
│       └── neonArt.js     # Toda arte vetorial neon
└── ui/
    ├── HUD.js             # Interface in-game (vida, fuel, score)
    ├── MobileControls.js  # Joystick e botões touch
    └── textButton.js      # Componente de botão reutilizável
```

### Decisões-chave
- **Colisão com margens é analítica** — sem corpos físicos para o terreno
- **Texturas duplicadas por tema** — as mesmas chaves existem em `retroArt.js` e `neonArt.js`
- **Reiniciar é `scene.start('Game')`** — a cena inteira é recriada, zero acúmulo entre partidas
- **Config centralizada** — todo número de balanceamento vive em `src/config.js`

---

## Tecnologias

| Tecnologia | Uso |
|-----------|-----|
| [Phaser 3.80](https://phaser.io/) | Engine de jogo (renderização, física, input) |
| JavaScript ES Modules | Código-fonte sem transpilação |
| HTML5 Canvas (WebGL) | Renderização com fallback Canvas |
| Web Audio API | Efeitos sonoros procedurais |
| LocalStorage | Persistência de save e configurações |
| Python 3 `http.server` | Servidor de desenvolvimento |

---

## Roadmap

- [ ] Modo campanha com narrativa entre missões
- [ ] Leaderboard online
- [ ] Mais variantes de chefe
- [ ] Novos power-ups (escudo, disparo triplo, bomba napalm)
- [ ] PWA (instalável como app)
- [ ] Modo cooperativo local (split-screen ou compartilhado)

---

## Contribuindo

Contribuições são bem-vindas! O projeto não usa npm nem linting automatizado — a validação é por sintaxe (`node --check src/**/*.js`) e teste manual jogando.

1. Fork o repositório
2. Crie um branch para sua feature (`git checkout -b feature/minha-feature`)
3. Commit suas mudanças (`git commit -m 'feat: minha feature'`)
4. Push para o branch (`git push origin feature/minha-feature`)
5. Abra um Pull Request

---

## Licença

Projeto pessoal / educacional. Uso livre para fins de estudo e aprendizado.

---

<p align="center">
  <em>Homenagem a Carol Shaw e ao River Raid original (1982).</em>
</p>
