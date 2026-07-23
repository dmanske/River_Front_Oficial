#!/bin/bash
cd "$(dirname "$0")"
echo "🎮 Servidor (sem cache) rodando em: http://localhost:8000"
echo "   Aperte Ctrl+C para parar."
open "http://localhost:8000"
python3 -c '
import http.server, socketserver
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()
socketserver.TCPServer(("", 8000), H).serve_forever()
'
