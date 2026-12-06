"""Serve the existing AgriOptima API over a single iPhone's USB link."""
import argparse
import http.client
import ipaddress
import json
import ssl
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

GET_ROUTES = {"/api/auth/me", "/api/weather", "/api/market-options", "/api/loss-options", "/api/health"}
POST_ROUTES = {
    "/api/plan", "/api/market-forecast", "/api/loss-analysis",
    "/api/auth/login", "/api/auth/signup", "/api/auth/logout", "/api/voice/transcribe",
}
MAX_REQUEST_SIZE = 64 * 1024
MAX_VOICE_SIZE = 384_256


class USBServer(ThreadingHTTPServer):
    def __init__(self, address, peer, upstream_port, tls):
        self.peer = peer
        self.upstream_port = upstream_port
        self.tls = tls
        super().__init__(address, Handler)

    def verify_request(self, request, client_address):
        return client_address[0] == self.peer

    def process_request_thread(self, request, client_address):
        try:
            request.settimeout(10)
            request = self.tls.wrap_socket(request, server_side=True)
        except OSError:
            self.shutdown_request(request)
            return
        super().process_request_thread(request, client_address)


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.forward(GET_ROUTES)

    def do_POST(self):
        self.forward(POST_ROUTES)

    def fail(self, status, detail):
        self.reply(status, json.dumps({"detail": detail}).encode())

    def reply(self, status, payload, cookies=()):
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(payload)))
        for cookie in cookies:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()
        self.wfile.write(payload)

    def forward(self, allowed_routes):
        try:
            path = urlsplit(self.path)
            size = int(self.headers.get("Content-Length", 0))
        except ValueError:
            self.fail(400, "Invalid request.")
            return
        if path.scheme or path.netloc or path.path not in allowed_routes:
            self.fail(404, "AgriOptima route not found.")
            return
        limit = MAX_VOICE_SIZE if path.path == "/api/voice/transcribe" else MAX_REQUEST_SIZE
        if size < 0 or size > limit or self.headers.get("Transfer-Encoding"):
            self.fail(413, "Request body is too large or unsupported.")
            return
        headers = {"Host": f"{self.server.server_address[0]}:{self.server.server_port}"}
        for header in ("Content-Type", "Cookie", "Origin"):
            if header in self.headers:
                headers[header] = self.headers[header]

        request_timeout = 55 if path.path == "/api/voice/transcribe" else 30
        connection = http.client.HTTPConnection("127.0.0.1", self.server.upstream_port, timeout=request_timeout)
        self.connection.settimeout(request_timeout + 2)
        try:
            body = self.rfile.read(size) if size else None
            connection.request(self.command, self.path, body=body, headers=headers)
            response = connection.getresponse()
            payload = response.read()
            cookies = [value for key, value in response.getheaders() if key.lower() == "set-cookie"]
        except (OSError, http.client.HTTPException):
            self.fail(502, "The AgriOptima API on the Mac is unavailable.")
            return
        finally:
            connection.close()
        self.reply(response.status, payload, cookies)

    def log_request(self, code="-", size="-"):
        self.log_message("%s %s %s", self.command, self.path.partition("?")[0], code)


def link_local(value):
    address = ipaddress.IPv4Address(value)
    if not address.is_link_local:
        raise argparse.ArgumentTypeError("Use an IPv4 link-local address from the wired iPhone interface.")
    return str(address)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bind", required=True, type=link_local)
    parser.add_argument("--phone", required=True, type=link_local)
    parser.add_argument("--cert", required=True)
    parser.add_argument("--key", required=True)
    parser.add_argument("--port", type=int, default=8443)
    parser.add_argument("--api-port", type=int, default=8001)
    args = parser.parse_args()

    tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    tls.minimum_version = ssl.TLSVersion.TLSv1_2
    tls.load_cert_chain(args.cert, args.key)
    with USBServer((args.bind, args.port), args.phone, args.api_port, tls) as server:
        print(f"AgriOptima USB server listening on https://{args.bind}:{args.port}", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
