"""Offline tests of the downloadable web agent and browser authorization."""

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

from fastapi.testclient import TestClient

from agent import create_agent, web_origin
from build_agent import build

ORIGIN = "https://archlens.example"
BASE = "http://127.0.0.1:8000"
DATA = {"provider": "codex", "github_link": "https://github.com/example/demo", "history": []}


class AgentTests(unittest.TestCase):
    def setUp(self):
        self.app = create_agent(ORIGIN)
        self.pairing = self.app.state.pairing
        self.client = TestClient(self.app, base_url=BASE, client=("127.0.0.1", 3000),
                                 headers={"origin": ORIGIN})

    def connect(self):
        response = self.client.post("/agent/pair", headers={"X-ArchLens-Code": self.pairing.code})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["cache-control"], "no-store")
        return {"Authorization": "Bearer " + response.json()["token"]}

    def test_origin_validation(self):
        self.assertEqual(web_origin("https://Host.Example:443/"), "https://host.example")
        self.assertEqual(web_origin("http://localhost:3000"), "http://localhost:3000")
        for value in ["*", "null", "http://host.example", "https://foo.com/path", "https://*.example",
                      "https://other@foo.com", "https://foo.com:0", "https://host.example?test"]:
            with self.subTest(value=value), self.assertRaises(ValueError):
                web_origin(value)

    def test_preflight_only_for_paired_origin(self):
        headers = {"Access-Control-Request-Method": "POST",
                   "Access-Control-Request-Headers": "content-type,authorization,x-archlens-code",
                   "Access-Control-Request-Private-Network": "true"}
        allowed = self.client.options("/analyze", headers=headers)
        self.assertEqual(allowed.status_code, 200)
        self.assertEqual(allowed.headers["access-control-allow-origin"], ORIGIN)
        self.assertEqual(allowed.headers["access-control-allow-private-network"], "true")
        for bad in [{"origin": "https://other.example"}, {"origin": "null"}, {"host": "other.example"}]:
            blocked = self.client.options("/analyze", headers={**headers, **bad})
            self.assertEqual(blocked.status_code, 403)
            self.assertNotIn("access-control-allow-origin", blocked.headers)

    def test_pairing_rejects_remote_or_wrong_site(self):
        headers = {"X-ArchLens-Code": self.pairing.code}
        for client in [("127.0.0.1", 3000), ("192.0.2.1", 3000)]:
            browser = TestClient(self.app, base_url=BASE, client=client)
            if client[0] != "127.0.0.1":
                headers["origin"] = ORIGIN
            self.assertEqual(browser.post("/agent/pair", headers=headers).status_code, 403)
        headers["origin"] = "https://another.example"
        self.assertEqual(self.client.post("/agent/pair", headers=headers).status_code, 403)
        self.assertEqual(self.client.post("/agent/pair", headers={"X-ArchLens-Code": "wrong"}).status_code, 401)

    def test_replacement_expiry_and_revocation(self):
        code = self.pairing.code
        first = self.connect()
        self.assertEqual(self.client.post("/agent/pair", headers={"X-ArchLens-Code": code}).status_code, 401)
        second = self.connect()
        self.assertEqual(self.client.get("/agent/session", headers=first).status_code, 401)
        self.assertEqual(self.client.get("/agent/session", headers=second).status_code, 200)
        self.assertEqual(self.client.delete("/agent/session", headers=second).status_code, 200)
        self.assertEqual(self.client.get("/agent/session", headers=second).status_code, 401)
        third = self.connect()
        self.pairing.expires = 0
        self.assertEqual(self.client.get("/agent/session", headers=third).status_code, 401)

    def test_only_paired_subscription_routes(self):
        with patch("main.check_subscription") as check, patch("main.get_project_structure") as clone:
            self.assertEqual(self.client.get("/subscription/codex").status_code, 401)
            self.assertEqual(self.client.post("/analyze", json=DATA).status_code, 401)
            check.assert_not_called()
            headers = self.connect()
            self.assertEqual(self.client.get("/subscription/codex", headers=headers).json(), {"ready": True})
            check.assert_called_once_with("codex")
            self.assertEqual(self.client.post("/file", headers=headers).status_code, 404)
            self.assertEqual(self.client.get("/docs", headers=headers).status_code, 404)
            response = self.client.post("/analyze", headers=headers, json=dict(DATA, provider="anthropic"))
            self.assertEqual(response.status_code, 403)
            bad = dict(DATA, github_link="file:///tmp/example", drill_down_module="app",
                       history=[{"role":"user", "content":"show app"}])
            self.assertEqual(self.client.post("/analyze", headers=headers, json=bad).status_code, 400)
            clone.assert_not_called()
            clone.return_value = "src/\n    main.py"
            with patch("service.llm_client.subscription_text", side_effect=["Summary", '[{"name":"App"}]']):
                response = self.client.post("/analyze", headers=headers, json=DATA)
            clone.assert_called_once_with(DATA["github_link"], public_only=True)
            self.assertEqual(response.json()["text"], "Summary")
            self.assertIn("<title>App</title>", response.json()["svg"])

    def test_zip_contains_only_runtime_files(self):
        with tempfile.TemporaryDirectory() as temp:
            archive = Path(temp) / "agent.zip"
            build(archive)
            with ZipFile(archive) as package:
                self.assertIsNone(package.testzip())
                files = package.namelist()
                self.assertIn("archlens-agent/start.py", files)
                self.assertIn("archlens-agent/agent.py", files)
                for name in files:
                    self.assertTrue(name.startswith("archlens-agent/"))
                    self.assertTrue(name.endswith((".py", "requirements.txt", "AGENT.md")))
                    self.assertNotIn("test_", name)
