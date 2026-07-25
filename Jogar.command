#!/bin/bash
# ============================================================
# SKY STRIKE: RIVER FRONT — modo desenvolvimento.
#
# Serve a PASTA DO PROJETO ao vivo e abre o navegador: editar um
# arquivo e recarregar já mostra a mudança.
#
# Para jogar de verdade, prefira o "Sky Strike.app" (janela
# própria, sem navegador). Monte-o com tools/make_app.sh.
#
# O servidor em si vive em tools/server.py, compartilhado com o
# app — duas implementações divergiriam com o tempo.
# ============================================================

cd "$(dirname "$0")" || exit 1

echo ""
echo "  🎮  SKY STRIKE: RIVER FRONT  (modo desenvolvimento)"
echo "  ─────────────────────────────────────────────────────"
echo ""

die() {
  echo "  ❌ $1"
  [ -n "$2" ] && echo "     $2"
  echo ""
  read -r -p "  Aperte ENTER para fechar."
  exit 1
}

command -v python3 >/dev/null 2>&1 \
  || die "python3 não encontrado." "Instale com: xcode-select --install"

[ -f index.html ] \
  || die "index.html não encontrado em: $(pwd)" "Mantenha o Jogar.command dentro da pasta do jogo."

# O server.py anuncia a porta escolhida em stdout ("PORT <n>"). Lemos essa
# linha para abrir o navegador no endereço certo, em vez de supor a porta.
# A 8000 é a preferida porque o progresso fica no localStorage, que o
# navegador separa por origem: trocar de porta faz o save parecer vazio.
python3 -u tools/server.py . 8000 | while IFS= read -r linha; do
  case "$linha" in
    PORT\ *)
      PORTA="${linha#PORT }"
      URL="http://localhost:$PORTA"
      echo "  ✅ Servindo $(pwd) em $URL"
      [ "$PORTA" != "8000" ] && {
        echo ""
        echo "  ⚠️  A porta 8000 estava ocupada; abri na $PORTA."
        echo "     O progresso salvo é separado por porta."
      }
      echo "  🖥  F no jogo alterna tela cheia."
      echo "  ⏹  Ctrl+C (ou feche esta janela) para parar."
      echo ""
      open "$URL" >/dev/null 2>&1 || echo "  ℹ️  Abra manualmente: $URL"
      ;;
    *)
      [ -n "$linha" ] && echo "  $linha"
      ;;
  esac
done

# Se o laço terminou, o servidor caiu. Sem esta mensagem a janela do
# Terminal simplesmente voltava ao prompt, sem explicar nada.
echo ""
echo "  👋 Servidor encerrado."
echo ""
