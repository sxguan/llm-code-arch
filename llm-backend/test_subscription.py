"""Offline integration tests. Run with python -m unittest test_subscription."""

import json
import os
import subprocess
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from main import app
from service.subscription import SubscriptionError, check_subscription, subscription_text

REPO = "https://github.com/example/demo"
REQUEST = {"github_link": REPO, "history": []}
TREE = "src/\n    app.py"
GRAPH = '[{"name":"App","description":"Entry point","dependencies":[]}]'


def result(stdout="", stderr="", code=0):
    return subprocess.CompletedProcess([], code, stdout, stderr)


class SubscriptionTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app, base_url="http://localhost:8000", client=("127.0.0.1", 1234))
        self.enterContext(patch("main.get_project_structure", return_value=TREE))
        self.api = self.enterContext(patch("service.llm_client.Anthropic"))

    def test_provider_covers_overview_module_and_followup(self):
        for provider, cli in [("codex", "codex"), ("claude-code", "claude")]:
            with self.subTest(provider=provider), patch("service.subscription._run") as run:
                auth = (result(stderr="Logged in using ChatGPT") if cli == "codex" else
                        result('{"loggedIn":true,"authMethod":"claude.ai"}'))
                run.side_effect = [auth, result("Summary"), auth, result(GRAPH),
                                   auth, result("Module"), auth, result(GRAPH), auth, result("Answer")]
                data = dict(REQUEST, provider=provider)
                for extra in [{}, {"drill_down_module": "App"}]:
                    response = self.client.post("/analyze", json={**data, **extra})
                    self.assertEqual(response.status_code, 200)
                    self.assertIn("<title>App</title>", response.json()["svg"])
                history = [{"role": "user", "content": "解释一下"}]
                response = self.client.post("/analyze", json=dict(data, history=history))
                self.assertEqual(response.json()["text"], "Answer")
                self.assertEqual(response.json()["svg"], "")
                self.assertIn("解释一下", run.call_args.args[1])
                self.assertTrue(all(call.args[0][0] == cli for call in run.call_args_list))
                self.api.assert_not_called()

    def test_api_key_login_does_not_count_as_subscription(self):
        for provider, status in [
            ("codex", result(stderr="Logged in using an API key\nSign in with ChatGPT for subscription access")),
            ("claude-code", result('{"loggedIn":true,"authMethod":"api_key"}')),
        ]:
            with self.subTest(provider=provider), patch("service.subscription._run", return_value=status):
                self.assertFalse(self.client.get(f"/subscription/{provider}").json()["ready"])
                data = self.client.post("/analyze", json=dict(REQUEST, provider=provider)).json()
                self.assertIn("login", data["ai_notice"])
                self.assertIn("Directory view", data["text"])
                self.api.assert_not_called()

    def test_login_status_exposes_no_account_details(self):
        auth = result(json.dumps({"loggedIn": True, "authMethod": "claude.ai", "email": "private"}))
        with patch("service.subscription._run", return_value=auth):
            self.assertEqual(self.client.get("/subscription/claude-code").json(), {"ready": True})

    def test_nonlocal_requests_blocked_before_cli(self):
        with patch("service.subscription._run") as run:
            for headers in [{"host": "external.example"}, {"origin": "https://external.example"}]:
                self.assertEqual(self.client.get("/subscription/codex", headers=headers).status_code, 403)
            remote = TestClient(app, base_url="http://localhost", client=("192.0.2.1", 1234))
            response = remote.post("/analyze", json=dict(REQUEST, provider="codex"))
            self.assertEqual(response.status_code, 403)
            self.assertEqual(self.client.get("/subscription/unknown").status_code, 422)
            run.assert_not_called()

    def test_subprocess_receives_stdin_without_api_credentials(self):
        with patch.dict(os.environ, ANTHROPIC_API_KEY="fake", OPENAI_API_KEY="fake"), \
                patch("service.subscription.subprocess.run") as run:
            run.side_effect = [result("Logged in with ChatGPT"), result("Done")]
            self.assertEqual(subscription_text("codex", "test prompt", []), "Done")
            options = run.call_args.kwargs
            self.assertIn("test prompt", options["input"])
            self.assertNotIn("test prompt", " ".join(run.call_args.args[0]))
            self.assertNotIn("ANTHROPIC_API_KEY", options["env"])
            self.assertNotIn("OPENAI_API_KEY", options["env"])
            self.assertFalse(os.path.exists(options["cwd"]))

    def test_failure_does_not_expose_cli_output_or_switch_to_api(self):
        auth = result("Logged in with ChatGPT")
        with patch("service.subscription._run", side_effect=[
            auth, result("Summary"), auth, result(stderr="private diagnostic", code=1),
        ]):
            response = self.client.post("/analyze", json=dict(REQUEST, provider="codex"))
            self.assertEqual(response.status_code, 503)
            self.assertNotIn("private", response.text)
            self.api.assert_not_called()

    def test_missing_cli_and_timeout(self):
        for error in [FileNotFoundError(), subprocess.TimeoutExpired("codex", 10)]:
            with patch("service.subscription.subprocess.run", side_effect=error):
                with self.assertRaises(SubscriptionError):
                    check_subscription("codex")

    def test_default_api_and_missing_key(self):
        with patch.dict(os.environ, ANTHROPIC_API_KEY=""):
            response = self.client.post("/analyze", json=REQUEST)
            self.assertIn("ANTHROPIC_API_KEY", response.json()["ai_notice"])
            self.api.assert_not_called()
        with patch.dict(os.environ, ANTHROPIC_API_KEY="fake"):
            create = self.api.return_value.messages.create
            create.return_value.content[0].text = GRAPH
            response = self.client.post("/analyze", json=REQUEST)
            self.assertIn("<title>App</title>", response.json()["svg"])
            self.assertEqual(create.call_count, 2)
