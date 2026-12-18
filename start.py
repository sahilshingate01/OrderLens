"""Launch the packaged web app on loopback using only Python's standard library."""
import functools
import http.server
from pathlib import Path
import webbrowser

class LocalApp(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.wasm':'application/wasm', '.mjs':'text/javascript',
                      '.js':'text/javascript', '.onnx':'application/octet-stream'}
    def end_headers(self):
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Security-Policy', "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'")
        super().end_headers()

if __name__ == '__main__':
    root = Path(__file__).resolve().parent / 'dist'
    if not (root / 'index.html').is_file():
        raise SystemExit('Missing dist. Run npm ci and npm run build first.')
    handler = functools.partial(LocalApp, directory=str(root))
    try:
        server = http.server.ThreadingHTTPServer(('127.0.0.1', 4281), handler)
    except OSError:
        server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    with server:
        url = 'http://127.0.0.1:%d/' % server.server_port
        print('OrderLens at', url, '— Ctrl+C to stop', flush=True)
        import sys
        if '--no-open' not in sys.argv:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
