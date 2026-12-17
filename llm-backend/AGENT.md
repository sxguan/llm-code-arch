# ArchLens local agent

Run this on the same computer as your browser. Pair only with a site you trust. While connected, the site's JavaScript can request repository analyses, read replies and consume your CLI allowance.

1. Install Python 3.11+, Git and Graphviz. Check that `git --version` and `dot -V` work in a terminal.
2. Install and sign in to [Codex CLI](https://developers.openai.com/codex/cli/) with `codex login` or [Claude Code](https://code.claude.com/docs/en/quickstart) with `claude auth login`.
3. Open a terminal in the extracted folder containing `start.py`. Run the command shown by **Connect agent**. For example, replace the example domain below with the exact HTTPS origin of your site, including its port if needed.

```sh
python3 start.py --origin https://archlens.example
```

On Windows use `py -3` in place of `python3`. First launch creates a local `.venv` and installs the Python requirements. Keep this terminal open. No API key or Node.js installation is needed.

4. Enter the one-time code from the terminal in **Connect agent**. Allow local network access if prompted. Use a desktop browser on the same machine. Choose your provider, enter a public GitHub repository URL and select **Analyze**.

The agent listens on 127.0.0.1 port 8000. Never publish or proxy this port. A new pairing replaces the previous connection. The next code is printed in the terminal after each use. The browser retains its connection in this tab for up to eight hours. Use **Agent connected → Disconnect** or stop the agent with Ctrl+C to revoke it. Already running requests may finish.

The agent clones repositories locally and sends their URL and file tree to the selected AI provider. Chat includes earlier messages. The site receives the generated diagrams and replies. Your CLI manages your provider login. Keep pairing codes private and never enter an AI credential into the site.
