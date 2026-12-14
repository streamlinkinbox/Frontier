#!/usr/bin/env python3
"""Live preview HTTP/1.1 server for the Leviathon Level, bound to 0.0.0.0."""

import argparse
import mimetypes
import os
import urllib.parse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/javascript", ".mjs")
mimetypes.add_type("text/html", ".html")

HERE_DIR = os.path.dirname(os.path.abspath(__file__))


class ConcurrentHttpServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True


class PreviewRequestHandler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def translate_path(self, path):
        parsed = urllib.parse.urlsplit(path).path
        clean = urllib.parse.unquote(parsed)
        if clean in ("/", "/index.html"):
            return os.path.join(HERE_DIR, "index.html")
        rel = clean.lstrip("/")
        candidate = os.path.realpath(os.path.join(HERE_DIR, rel))
        if candidate.startswith(HERE_DIR + os.sep) or candidate == HERE_DIR:
            return candidate
        return super().translate_path(path)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, max-age=0")
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()

    def log_message(self, fmt, *args):
        pass


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=8090)
    args = parser.parse_args()
    os.chdir(HERE_DIR)
    server = ConcurrentHttpServer((args.host, args.port), PreviewRequestHandler)
    print(f"[LeviathonLevel] Serving http://{args.host}:{args.port}/index.html", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
