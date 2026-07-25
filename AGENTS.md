# Instruções para agentes de código

Vale para qualquer assistente que edite este repositório: Kiro, Claude Code, Codex,
Cursor, Copilot, Gemini CLI.

## Leia isto primeiro

O guia completo do projeto é o **[CLAUDE.md](CLAUDE.md)**: arquitetura, onde cada coisa
mora, decisões não óbvias e convenções. Ele é a fonte de verdade — este arquivo existe
apenas para garantir que a regra crítica abaixo não passe batida.

## ⚠️ Regra crítica: remontar o app antes de commitar

O `Sky Strike.app` é **versionado** e carrega uma CÓPIA do jogo em
`Contents/Resources/game/`. Ele não lê o `src/`.

Mexeu em `src/`, `assets/`, `vendor/`, `index.html` ou `styles.css`? Então:

```bash
./tools/make_app.sh
```

E commite o `Sky Strike.app` junto com a mudança.

Esquecer isso não gera erro nenhum: o código fica novo, o app fica velho, e quem clonar o
repositório joga a versão antiga sem saber. Falha silenciosa é o pior tipo.

Guardião opcional que barra o commit inconsistente: `./tools/install-hooks.sh`.

## Como validar uma mudança

Não há suíte de testes nem lint neste projeto. A validação é:

```bash
# 1. Sintaxe de todos os módulos (são ES Modules; --input-type é necessário)
for f in $(find src -name '*.js'); do node --input-type=module --check < "$f" || echo "ERRO: $f"; done

# 2. Rodar e jogar
./Jogar.command
```

## Convenções que costumam ser violadas

- **Código e comentários em português.** Comentários explicam o *porquê*, não o *quê*.
- **`GAME_CONFIG.width` NÃO é a largura da tela** — é a largura da coluna de jogo (540 px).
  Toda coordenada horizontal vem de `src/systems/Viewport.js`.
- **O tema retrô é a referência e não se mexe.** Melhorias visuais vão no tema neon.
- **Textura nova exige desenhar nos DOIS módulos de arte** (`retroArt.js` e `neonArt.js`) e
  registrar a chave em `THEMED_TEXTURE_KEYS`.
- **Balanceamento vive em `src/config.js`.** Não espalhe constantes pelo código.

Os detalhes e o motivo de cada uma estão no [CLAUDE.md](CLAUDE.md).
