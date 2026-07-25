#!/usr/bin/env python3
"""
Servidor HTTP local do Sky Strike.

Existe porque o jogo usa ES Modules, que o navegador recusa carregar via
file:// — mesmo dentro de um WKWebView. É a única razão de haver um
servidor: nada aqui é exposto para fora da máquina (o socket é preso a
127.0.0.1).

Usado por dois caminhos:
  • Jogar.command          — desenvolvimento, serve a pasta do projeto
  • Sky Strike.app         — o app nativo, serve a cópia do bundle

A porta escolhida é anunciada em stdout como "PORT <n>". O app nativo lê
essa linha para saber onde apontar a janela, em vez de os dois lados
tentarem adivinhar a mesma porta.

Uso: server.py <pasta_do_jogo> [porta_preferida]
"""

import http.server
import os
import sys


class Handler(http.server.SimpleHTTPRequestHandler):
    # HTTP/1.1 mantém a conexão aberta entre requisições. Importa aqui:
    # são dezenas de módulos ES, e reabrir socket para cada um é o que
    # mais pesa no carregamento.
    protocol_version = 'HTTP/1.1'

    def end_headers(self):
        # Sem cache: recarregar sempre pega o código novo
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def log_message(self, *args):
        pass  # silencioso: o app não tem janela de terminal para mostrar log

    def handle_one_request(self):
        # O navegador fecha conexões ociosas sem avisar. Sem este filtro,
        # cada aba fechada despejava um stack trace.
        try:
            super().handle_one_request()
        except (ConnectionResetError, BrokenPipeError):
            self.close_connection = True


class Server(http.server.ThreadingHTTPServer):
    # ThreadingHTTPServer, e não TCPServer: o jogo pede dezenas de módulos
    # em paralelo. Um servidor de fila única atende um e DERRUBA os outros
    # (ERR_CONNECTION_RESET), e o módulo que falha nunca executa — o
    # resultado era tela preta.
    allow_reuse_address = True
    daemon_threads = True


def main():
    if len(sys.argv) < 2:
        print('uso: server.py <pasta_do_jogo> [porta_preferida]', file=sys.stderr)
        return 2

    raiz = sys.argv[1]
    preferida = int(sys.argv[2]) if len(sys.argv) > 2 else 8000

    if not os.path.isfile(os.path.join(raiz, 'index.html')):
        print(f'index.html nao encontrado em: {raiz}', file=sys.stderr)
        return 1

    os.chdir(raiz)

    # A porta preferida é tentada primeiro porque o progresso é salvo no
    # localStorage, que o navegador separa POR ORIGEM: mudar de porta faz
    # o save parecer vazio. Só troca se estiver realmente ocupada.
    httpd = None
    porta = None
    for tentativa in range(preferida, preferida + 21):
        try:
            httpd = Server(('127.0.0.1', tentativa), Handler)
            porta = tentativa
            break
        except OSError:
            continue

    if httpd is None:
        print(f'nenhuma porta livre entre {preferida} e {preferida + 20}', file=sys.stderr)
        return 1

    # Contrato com o app nativo: esta linha, e só ela, em stdout.
    print(f'PORT {porta}', flush=True)

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
    return 0


if __name__ == '__main__':
    sys.exit(main())
