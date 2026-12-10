"""Local test server for the VR lab: serves ./public with caching turned off,
so a reload always picks up edited JS (python -m http.server lets browsers cache modules)."""
import http.server, functools, sys

class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

port = int(sys.argv[1]) if len(sys.argv) > 1 else 5180
http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(NoCache, directory="public")).serve_forever()
