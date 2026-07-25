#!/bin/bash
# ============================================================
# SKY STRIKE: RIVER FRONT — clique duas vezes para jogar.
#
# Sobe um servidor HTTP local (obrigatório: o jogo usa ES
# Modules, que não funcionam via file://) e abre o navegador.
# Se a porta 8000 estiver ocupada, escolhe a próxima livre.
# ============================================================

cd "$(dirname "$0")" || exit 1

echo ""
echo "  🎮  SKY STRIKE: RIVER FRONT"
echo "  ─────────────────────────────────────────────"
echo ""

if ! command -v python3 >/dev/null 2>&1; then
  echo "  ❌ python3 não encontrado."
  echo "     Instale com: xcode-select --install"
  echo ""
  read -r -p "  Aperte ENTER para fechar."
  exit 1
fi

if [ ! -f index.html ]; then
  echo "  ❌ index.html não encontrado em: $(pwd)"
  echo "     Mantenha o Jogar.command dentro da pasta do jogo."
  echo ""
  read -r -p "  Aperte ENTER para fechar."
  exit 1
fi

# -u: saída sem buffer, para as mensagens aparecerem na hora
python3 -u - <<'PY'
import http.server
import socketserver
import sys
import threading
import webbrowser

# Servir sem cache: garante que alterações no código apareçam
# no F5, sem precisar limpar o cache do navegador.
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


# Procura a primeira porta livre a partir da 8000
httpd = None
for port in range(8000, 8021):
    try:
        httpd = Server(("127.0.0.1", port), Handler)
        break
    except OSError:
        continue

if httpd is None:
    print("  ❌ Nenhuma porta livre entre 8000 e 8020.")
    print("     Feche outros servidores locais e tente de novo.")
    input("\n  Aperte ENTER para fechar.")
    sys.exit(1)

url = f"http://localhost:{port}"
print(f"  ✅ Servidor rodando em {url}")
print("  ⏹  Feche esta janela (ou Ctrl+C) para parar o jogo.")
print("")

# Abre o navegador só depois que o servidor já aceita conexões
threading.Timer(0.4, lambda: webbrowser.open(url)).start()

try:
    httpd.serve_forever()
except KeyboardInterrupt:
    print("\n  👋 Servidor encerrado. Bom voo!\n")
    httpd.server_close()
PY
