"""Loopback-only local development server with persistent SQLite storage."""

import argparse
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from .api import digest, handle
from .storage import SQLite


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, body, content_type="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", self.server.origin)
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.reply(204, b"")

    def run_api(self):
        path = urlsplit(self.path).path
        if self.command == "GET" and path in ("/", "/replay"):
            if path == "/":
                return self.reply(200, Path(__file__).with_name("index.html").read_bytes(), "text/html; charset=utf-8")
            self.reply(200, Path(__file__).with_name("replay.html").read_bytes(), "text/html; charset=utf-8")
            return
        if self.command == "GET" and path in ("/scenario.json", "/events.json"):
            self.reply(200, (Path(__file__).resolve().parents[1] / "shared" / path[1:]).read_bytes())
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 <= size <= 32768:
                raise ValueError
            body = self.rfile.read(size).decode()
        except ValueError:
            return self.reply(400, b'{"error":"Invalid body"}')
        event = dict(requestContext={"http": {"method": self.command, "path": path}},
                     headers=dict(self.headers), body=body)
        result = handle(event, self.server.store, self.server.token_hash)
        self.reply(result["statusCode"], result["body"].encode())

    do_GET = do_POST = run_api

    def log_message(self, *args):
        pass


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--db", default=".local/runs.db")
    parser.add_argument("--origin", default="http://localhost:5173")
    args = parser.parse_args()
    Path(args.db).parent.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    server.store = SQLite(args.db)
    server.token_hash = digest(os.getenv("RAAT_TOKEN", "local-demo"))
    server.origin = args.origin
    print(f"SQLite demo at http://127.0.0.1:{args.port}/", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
