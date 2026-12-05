#!/usr/bin/env python3
"""Run TechCircuit Studio locally with the headers needed for multi-core FFmpeg.
   Usage: python3 serve.py [port]   then open http://localhost:8765"""
import http.server, socketserver, sys, os, webbrowser, threading
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
os.chdir(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.wasm': 'application/wasm', '.js': 'text/javascript', '.mjs': 'text/javascript', '.webmanifest': 'application/manifest+json'}
    def end_headers(self):
        self.send_header('Cross-Origin-Opener-Policy', 'same-origin')
        self.send_header('Cross-Origin-Embedder-Policy', 'require-corp')
        self.send_header('Cross-Origin-Resource-Policy', 'cross-origin')
        super().end_headers()
    def log_message(self, *a): pass
class S(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True; allow_reuse_address = True
with S(('127.0.0.1', PORT), H) as srv:
    url = f'http://localhost:{PORT}/'
    print(f'TechCircuit Studio is running at {url}  (press Ctrl+C to stop)')
    if '--no-browser' not in sys.argv: threading.Timer(.6, lambda: webbrowser.open(url)).start()
    srv.serve_forever()
