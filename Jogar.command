#!/bin/bash
# ============================================================
# SKY STRIKE: RIVER FRONT — clique duas vezes para jogar.
#
# Sobe um servidor HTTP local (obrigatório: o jogo usa ES
# Modules, que não funcionam via file://) e abre o navegador.
#
# Por que `open` e não o binário do Chrome com --app:
# a versão anterior chamava o executável do Chrome direto para
# abrir uma janela sem abas em 9:16. Duas coisas deram errado:
#
#   1. Chamar o binário direto falha em silêncio em vários
#      cenários (perfil já em uso por uma instância aberta,
#      processo preso ao shell do script). `open` é a forma
#      suportada pelo macOS e não tem esses problemas.
#   2. A janela estreita perdeu o sentido. O jogo agora ajusta
#      o mundo à proporção da janela (ver src/systems/Viewport.js),
#      então a barra de endereço só deixa a área um pouco mais
#      baixa — o jogo se reajusta. Forçar 9:16 fazia o oposto do
#      que se queria: devolvia a faixa estreita com barras.
#
# Dentro do jogo, F alterna tela cheia de verdade.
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

# ---------- Porta ----------
# A 8000 é preferida, e não por gosto: o progresso é salvo no
# localStorage, que o navegador separa POR ORIGEM. Abrir em 8001
# mostra um save vazio, como se o progresso tivesse sumido. Por isso
# a troca de porta é o último recurso, e avisada.
PORT=""
for p in $(seq 8000 8020); do
  if python3 -c "
import socket, sys
s = socket.socket()
try:
    s.bind(('127.0.0.1', $p))
except OSError:
    sys.exit(1)
finally:
    s.close()
" 2>/dev/null; then
    PORT=$p
    break
  fi
done

[ -n "$PORT" ] || die "Nenhuma porta livre entre 8000 e 8020." "Feche outros servidores locais e tente de novo."
URL="http://localhost:$PORT"

echo "  ✅ Servidor em $URL"
if [ "$PORT" != "8000" ]; then
  echo ""
  echo "  ⚠️  A porta 8000 estava ocupada, então o jogo abriu na $PORT."
  echo "     O navegador guarda o progresso por porta, então este"
  echo "     endereço tem um save separado. Para recuperar o antigo,"
  echo "     libere a 8000 e abra de novo."
fi
echo "  🖥  Aperte F no jogo para tela cheia."
echo "  ⏹  Feche esta janela (ou Ctrl+C) para parar o jogo."
echo ""

# Abre o navegador padrão depois de um instante, para o servidor já
# estar aceitando conexões. `open` devolve o controle na hora e não
# amarra o navegador a este shell.
( sleep 1; open "$URL" >/dev/null 2>&1 \
    || echo "  ℹ️  Não consegui abrir o navegador. Acesse: $URL" ) &

# ---------- Servidor sem cache (F5 sempre pega o código novo) ----------
export GAME_PORT="$PORT"
python3 -u - <<'PY'
import http.server
import os
import sys


class Handler(http.server.SimpleHTTPRequestHandler):
    # HTTP/1.1 permite manter a conexão aberta entre requisições, o que
    # importa aqui: são dezenas de módulos ES, e reabrir socket para cada
    # um é o que mais custa no carregamento.
    protocol_version = "HTTP/1.1"

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, *args):
        pass  # silencia o log de cada requisição

    def handle_one_request(self):
        # O navegador fecha conexões ociosas sem avisar. Sem este filtro,
        # cada aba fechada ou recarregada despejava um stack trace no
        # terminal, dando a impressão de que o jogo tinha quebrado.
        try:
            super().handle_one_request()
        except (ConnectionResetError, BrokenPipeError):
            self.close_connection = True


# ThreadingHTTPServer, e não TCPServer: o jogo carrega ~35 módulos ES e o
# navegador abre várias conexões em paralelo. Um servidor de fila única
# atende uma e DERRUBA as outras (ERR_CONNECTION_RESET) — o módulo que
# falha nunca executa, e o resultado é tela preta.
class Server(http.server.ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True


port = int(os.environ["GAME_PORT"])
try:
    with Server(("127.0.0.1", port), Handler) as httpd:
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n  👋 Servidor encerrado. Bom voo!\n")
except OSError as err:
    print(f"\n  ❌ Não foi possível abrir a porta {port}: {err}\n")
    sys.exit(1)
PY
