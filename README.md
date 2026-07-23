# SKY STRIKE: RIVER FRONT

🎮 Arcade de combate aéreo com rolagem vertical, direto no navegador.

**Inspirado em [River Raid](https://en.wikipedia.org/wiki/River_Raid)** — o clássico da Activision para Atari 2600 (1982), criado por Carol Shaw.

## Como jogar

1. Clone o repositório
2. Rode o servidor local:
   ```bash
   ./start.sh
   ```
   (requer Python 3 — já vem no macOS/Linux)
3. O navegador abre automaticamente em `http://localhost:8000`

### Controles

| Ação | Teclado | Mobile |
|------|---------|--------|
| Mover | WASD / Setas | Joystick virtual |
| Atirar | Espaço | Botão TIRO |
| Bomba | Shift | Botão BOMBA |
| Pausar | ESC / P | Botão ❚❚ |
| Mutar som | M | — |

## Sobre

Sky Strike: River Front é um jogo web feito com [Phaser 3](https://phaser.io/), sem dependências de build — basta um servidor HTTP estático.

O jogo reimagina a mecânica central do River Raid (voar, atirar, gerenciar combustível) com:
- Inimigos variados (barcos, helicópteros, torres, lançadores de mísseis, navio blindado)
- Sistema de combos por abates em sequência
- Chefes a cada 3 setores
- Melhorias entre setores (dano, blindagem, cadência, tanque, etc.)
- Suporte a touch/mobile com controles virtuais
- Pixel art procedural e efeitos de partículas

## Tecnologias

- Phaser 3.80
- JavaScript ES Modules (sem bundler)
- HTML5 Canvas
- Web Audio API (som procedural)

## Licença

Projeto pessoal / educacional.

---

*Homenagem a Carol Shaw e ao River Raid original.*
