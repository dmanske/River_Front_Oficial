---
inclusion: always
---

# Sky Strike: River Front — contexto obrigatório

Jogo arcade em Phaser 3 + ES Modules, **sem bundler e sem `package.json`**. Servido como
arquivos estáticos.

## ⚠️ Remontar o app antes de commitar

O `Sky Strike.app` é **versionado** e contém uma CÓPIA do jogo em
`Contents/Resources/game/`. Ele **não** lê o `src/` — é um retrato do código no momento da
montagem.

Depois de qualquer mudança em `src/`, `assets/`, `vendor/`, `index.html` ou `styles.css`:

```bash
./tools/make_app.sh
```

E inclua o `Sky Strike.app` no mesmo commit.

Esquecer não produz erro: o código fica novo, o app fica velho, e quem clonar joga a versão
antiga sem sinal nenhum. Falha silenciosa — daí a regra ser dura.

## Como validar

Não existe teste automatizado nem lint. A validação é sintaxe + jogar:

```bash
for f in $(find src -name '*.js'); do node --input-type=module --check < "$f" || echo "ERRO: $f"; done
./Jogar.command
```

## Armadilhas mais comuns

- `GAME_CONFIG.width` é a largura da **coluna de jogo** (540 px), não da tela. Toda
  coordenada horizontal vem de `src/systems/Viewport.js` (`viewport.W`, `playLeft`,
  `playRight`, `cx`).
- O tema **retrô é a referência e não se mexe**. Melhoria visual vai no tema neon.
- Textura nova precisa ser desenhada nos **dois** módulos de arte (`retroArt.js` e
  `neonArt.js`) e registrada em `THEMED_TEXTURE_KEYS`.
- Balanceamento vive em `src/config.js` — não espalhe constantes.
- Código e comentários em **português**; comentários explicam o *porquê*.

## Guia completo

Arquitetura, decisões não óbvias e o resto das convenções:

#[[file:CLAUDE.md]]
