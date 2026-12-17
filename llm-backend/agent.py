"""Single-user, loopback-only API for a paired ArchLens website."""

import argparse
import inspect
import re
import secrets
import threading
import time
from urllib.parse import urlsplit

import uvicorn
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from main import login_status, run_analysis
from schema import AnalyzeRequest, AnalyzeResponse, Subscription

HOST = "127.0.0.1"
PORT = 8000
SESSION_SECONDS = 8 * 60 * 60


def web_origin(value: str) -> str:
    """Accept one browser origin, never a URL pattern, path or credentials."""
    if not re.fullmatch(r"https?://[A-Za-z0-9.-]+(:[0-9]+)?/?", value):
        raise ValueError("Expected one website origin, e.g. https://archlens.example")
    url = urlsplit(value)
    if url.scheme != "https" and url.hostname not in ("localhost", HOST):
        raise ValueError("A public website must use HTTPS.")
    if url.port == 0:
        raise ValueError("Invalid port.")
    port = url.port or (443 if url.scheme == "https" else 80)
    suffix = "" if (url.scheme, port) in {("https", 443), ("http", 80)} else f":{port}"
    return f"{url.scheme}://{url.hostname}{suffix}"


class Pairing:
    """Each successful pairing replaces the previous browser session."""

    def __init__(self):
        self.lock = threading.Lock()
        self.code = secrets.token_hex(10)
        self.token = None
        self.expires = 0

    def show_code(self):
        print(f"Pairing code: {self.code}", flush=True)

    def pair(self, code: str):
        with self.lock:
            if not code.isascii() or not secrets.compare_digest(code, self.code):
                raise HTTPException(401, "Incorrect or used code. Enter the latest code from the terminal.")
            self.token = secrets.token_urlsafe(32)
            self.expires = time.monotonic() + SESSION_SECONDS
            self.code = secrets.token_hex(10)
            print("Connected. To replace this session, use the next code.")
            self.show_code()
            return self.token

    def authorize(self, header: str, disconnect: bool = False):
        with self.lock:
            if (not self.token or time.monotonic() >= self.expires or not header.isascii()
                    or not secrets.compare_digest(header, f"Bearer {self.token}")):
                raise HTTPException(401, "Connect your local agent with the latest pairing code.")
            if disconnect:
                self.token = None


def create_agent(origin: str) -> FastAPI:
    origin = web_origin(origin)
    pairing = Pairing()
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.state.pairing = pairing
    # Recent Starlette versions enforce the private network preflight themselves.
    native_pna = "allow_private_network" in inspect.signature(CORSMiddleware).parameters
    app.add_middleware(
        CORSMiddleware, allow_origins=[origin], allow_methods=["GET", "POST", "DELETE"],
        allow_headers=["Authorization", "Content-Type", "X-ArchLens-Code"],
        **({"allow_private_network": True} if native_pna else {}),
    )

    @app.middleware("http")
    async def restrict_access(request: Request, call_next):
        if (not request.client or request.client.host != HOST
                or request.headers.getlist("host") != [f"{HOST}:{PORT}"]
                or request.headers.getlist("origin") != [origin]):
            return JSONResponse({"detail": "Local agent origin mismatch."}, status_code=403)
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        # Support browsers that still send a Private Network Access preflight.
        if (not native_pna and request.method == "OPTIONS" and response.status_code == 200
                and request.headers.get("access-control-request-private-network") == "true"):
            response.headers["Access-Control-Allow-Private-Network"] = "true"
        return response

    @app.post("/agent/pair")
    def connect(request: Request):
        return {"token": pairing.pair(request.headers.get("x-archlens-code", ""))}

    @app.get("/agent/session")
    def status(request: Request):
        pairing.authorize(request.headers.get("authorization", ""))
        return {"connected": True}

    @app.delete("/agent/session")
    def disconnect(request: Request):
        pairing.authorize(request.headers.get("authorization", ""), disconnect=True)
        return {"connected": False}

    @app.get("/subscription/{provider}")
    def subscription(provider: Subscription, request: Request):
        pairing.authorize(request.headers.get("authorization", ""))
        return login_status(provider)

    @app.post("/analyze", response_model=AnalyzeResponse)
    def analyze(data: AnalyzeRequest, request: Request):
        pairing.authorize(request.headers.get("authorization", ""))
        if data.provider == "anthropic":
            raise HTTPException(403, "Select Codex or Claude Code for local agent access.")
        return run_analysis(data, public_only=True)

    return app


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--origin", required=True, type=web_origin, help="Exact ArchLens web origin")
    args = parser.parse_args()
    agent = create_agent(args.origin)
    print(f"ArchLens · Pair only if you trust {args.origin} to use your CLI subscription.")
    print("Keep this terminal open. Press Ctrl+C to stop the agent and revoke access.")
    agent.state.pairing.show_code()
    uvicorn.run(agent, host=HOST, port=PORT, proxy_headers=False, access_log=False)
