#!/bin/bash
# ============================================================
# SKY STRIKE: RIVER FRONT — clique duas vezes para jogar.
#
# Sobe um servidor HTTP local (obrigatório: o jogo usa ES
# Modules, que não funcionam via file://) e abre o navegador.
#
# O jogo é retrato (540×960). Numa tela widescreen, abas e barra
# de endereço roubam justamente a altura útil, então abrimos numa
# janela de aplicativo (sem abas) já no formato certo. Dentro do
# jogo, F alterna tela cheia de verdade.
# ============================================================

cd "$(dirname "$0")" || exit 1

echo ""
echo "  🎮  SKY STRIKE: RIVER FRONT"
echo "  ─────────────────────────────────────────────"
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

# ---------- Porta livre a partir da 8000 ----------
PORT=$(python3 - <<'PY'
import socket
for p in range(8000, 8021):
    s = socket.socket()
    try:
        s.bind(("127.0.0.1", p))
        s.close()
        print(p)
        break
    except OSError:
        continue
PY
)
[ -n "$PORT" ] || die "Nenhuma porta livre entre 8000 e 8020." "Feche outros servidores locais e tente de novo."
URL="http://localhost:$PORT"

# ---------- Janela no formato do jogo (9:16) ----------
# Altura da área de trabalho via Finder; se falhar, usa um padrão seguro.
SCREEN_H=$(osascript -e 'tell application "Finder" to get bounds of window of desktop' 2>/dev/null \
  | awk -F', *' '{print $4}')
case "$SCREEN_H" in
  ''|*[!0-9]*) SCREEN_H=900 ;;
esac
WIN_H=$((SCREEN_H - 60))
WIN_W=$((WIN_H * 9 / 16))

CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
EDGE="/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"

open_game() {
  sleep 1  # dá tempo do servidor aceitar conexões
  if [ -x "$CHROME" ]; then
    "$CHROME" --app="$URL" --window-size="$WIN_W,$WIN_H" >/dev/null 2>&1 &
  elif [ -x "$EDGE" ]; then
    "$EDGE" --app="$URL" --window-size="$WIN_W,$WIN_H" >/dev/null 2>&1 &
  else
    open "$URL"   # navegador padrão (com abas)
  fi
}
open_game &

echo "  ✅ Servidor em $URL"
if [ -x "$CHROME" ] || [ -x "$EDGE" ]; then
  echo "  🖥  Janela ${WIN_W}×${WIN_H}, sem abas. Aperte F no jogo para tela cheia."
else
  echo "  🖥  Aperte F no jogo para tela cheia."
fi
echo "  ⏹  Feche esta janela (ou Ctrl+C) para parar o jogo."
echo ""

# ---------- Servidor sem cache (F5 sempre pega o código novo) ----------
export GAME_PORT="$PORT"
python3 -u - <<'PY'
import http.server
import os
import socketserver


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, *args):
        pass  # silencia o log de cada requisição


class Server(socketserver.TCPServer):
    allow_reuse_address = True


port = int(os.environ["GAME_PORT"])
with Server(("127.0.0.1", port), Handler) as httpd:
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n  👋 Servidor encerrado. Bom voo!\n")
PY
