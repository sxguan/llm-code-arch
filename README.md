# ArchLens

**[Open ArchLens at archlens.sxguan.com](https://archlens.sxguan.com)**

Explore a GitHub repository as an interactive diagram. Follow a connection, open a component, and ask how it fits into the rest of the project.

[Deploy the website](#deploy-the-website) · [Connect a local agent](#connect-a-local-agent) · [Local development](#quick-start) · [Diagram controls](#diagram-controls)

## Deploy the website

Each visitor runs a small Python agent on the same computer as their browser. The website serves static assets, including the agent download. The browser connects directly to the visitor's agent at `http://127.0.0.1:8000`. Repository access, Graphviz and CLI calls run on that computer.

Build from the full repository with Node.js 20+, npm and Python 3.11+ on macOS or Linux.

```sh
cd llm-frontend
npm ci
npm run build:web
```

Publish the contents of `llm-frontend/out/` at the root of an HTTPS domain, or upload the generated `llm-frontend/archlens-web.zip` to a static host that accepts ZIPs. The site derives the pairing command from the current origin. The hosting service needs no API credentials, Python runtime or AI proxy. Never forward port 8000 to the internet.

If your host sets a Content Security Policy, allow `http://127.0.0.1:8000` in `connect-src`. Allow the browser's [local network access prompt](https://developer.chrome.com/blog/local-network-access) for your trusted site. Use a dedicated origin for ArchLens. Scripts on that origin can access the paired session and the data shown in the page.

To preview the static build locally, run `python3 -m http.server 3000 --bind 127.0.0.1 --directory out` from `llm-frontend` and open [the preview](http://127.0.0.1:3000). Stop any development API already using port 8000 before launching the agent.

## Connect a local agent

1. On your desktop, install Python 3.11+, Git, Graphviz and either [Codex CLI](https://developers.openai.com/codex/cli/) or [Claude Code](https://code.claude.com/docs/en/quickstart). Run `codex login` or `claude auth login` with your own account.
2. Select **Connect agent** in the website and unzip the download. Open a terminal in the directory containing `start.py` and run the command displayed by the site. The first launch installs Python dependencies into a local virtual environment.
3. Enter the one-time code printed by the agent and allow local network access if prompted. Choose your signed-in provider and select **Analyze**. Only pair with a website you trust to use your subscription. Your CLI manages provider credentials. The website receives the generated replies and diagrams.
4. Select **Agent connected → Disconnect** to revoke the connection, or stop the agent with Ctrl+C. A pairing lasts up to eight hours and survives a reload in the same tab. Pairing with the next terminal code replaces the previous session. Already running requests may finish.

This mode supports personal CLI subscriptions for public GitHub repositories. It disables the API-key provider and the file endpoint. See the [agent guide](llm-backend/AGENT.md) for Windows instructions. Use the local setup below for development or direct Anthropic API access.

## Screenshots

### From a GitHub URL to a folder map

Choose **React**, select **Analyze**, then open `packages` and use the breadcrumb to return. This recording uses the actual `facebook/react` directory tree. Download time is shortened.

![ArchLens selects the React example, highlights folders, opens packages and returns to the repository root](images/folders.gif)

### Explore a component and ask a question

Hover over **FastAPI** to highlight its connections, open the module, then ask how the diagram becomes interactive. This recording uses the ArchLens interface with sample architecture data and scripted chat replies.

![The FastAPI component lights up, opens into a service diagram, and a chat response explains how the SVG becomes interactive before the user switches to dark mode](images/architecture.gif)

## Quick start

Install Git, Python 3.11+, Node.js 20+ with npm, and the [Graphviz system package](https://graphviz.org/download/). The Python package calls the `dot` executable. Run `dot -V` to check that it is on your PATH.

```sh
git clone https://github.com/sxguan/llm-code-arch.git
cd llm-code-arch
```

### 1. Start the API

From the repository root, create a Python environment and install the backend dependencies.

```sh
cd llm-backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

Choose one way to run AI analysis and chat. For personal use, sign in through an official CLI on the machine running the backend. Run the CLI and the backend as the same OS user.

| AI provider on the home page | Setup | Check your login |
| --- | --- | --- |
| ChatGPT via Codex | Install the [Codex CLI](https://developers.openai.com/codex/cli/) and run `codex login`. Choose ChatGPT. | `codex login status` |
| Claude via Claude Code | Install [Claude Code](https://code.claude.com/docs/en/quickstart) and run `claude auth login`. Choose your Claude account. | `claude auth status` |
| Anthropic API key (default) | Set `ANTHROPIC_API_KEY` in the backend shell before startup. API charges may apply. | Check your key and model access in Claude Console. |

The CLI options need no API key. Keep the server on localhost for your own use. Do not share a subscription through a proxy or public deployment. For details on authentication and usage limits, see [Codex authentication](https://developers.openai.com/codex/auth/), [Claude plan usage](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan) and [Claude Code terms](https://code.claude.com/docs/en/legal-and-compliance).

Start the backend from `llm-backend`.

```sh
python -m uvicorn main:app --reload --port 8000
```

### 2. Start the web app

Open a second terminal at the repository root.

```sh
cd llm-frontend
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) and select **AI provider**. For a subscription, check that **Signed in** appears. After a new CLI login, select **Check again**. Paste a public GitHub repository URL or select an example, then choose **Analyze**.

Each session keeps its original provider for diagrams, module exploration and chat. Your browser remembers the selection for new sessions. ArchLens never switches from a subscription to the API key on failure.

## Diagram controls

| Action | Control |
| --- | --- |
| Highlight connections | Hover over a component or focus it with Tab |
| Open a component or folder | Click, tap, or press Enter or Space |
| Return to a previous diagram | Select its name in the breadcrumb |
| Pan | Drag the canvas |
| Zoom from 30% to 800% | Use **−** or **+**, pinch, or scroll while holding Ctrl or ⌘ |
| Reset the view | Select the zoom percentage or the fit icon |
| Send a question | Press Enter. Shift + Enter adds a line break |
| Compare repositories | Choose **New session**, then use **Sessions** to switch |

Sessions keep diagrams, navigation paths and conversations in memory until you reload the tab. The theme preference is saved locally.

## How it works

- **Architecture view** uses the selected model to infer components and relationships from a repository's file tree. Check inferred dependencies against the source before relying on them.
- **Directory view** is available when the initial AI request fails, including when no credentials are configured. Arrows show containment. The diagram shows the largest subfolders by file count, or a sample of files in a leaf directory. AI chat is unavailable in this view.
- **Rendering** uses Graphviz to lay out the SVG. The Next.js client copies supported shapes and text into the canvas and handles highlighting, zooming and navigation.

The FastAPI backend makes a temporary shallow clone for each new analysis or drill-down. Returning to an earlier diagram reuses the copy in the browser. AI analysis sends the repository URL and directory listing to the selected provider. Follow-up questions include conversation history. Overviews and drill-downs use two model requests each, one for the explanation and one for the diagram. Each follow-up uses one request.

| Area | Source |
| --- | --- |
| Repository access | [github_analyzer.py](llm-backend/service/github_analyzer.py) |
| Analysis and chat | [llm_client.py](llm-backend/service/llm_client.py) |
| Local CLI integration | [subscription.py](llm-backend/service/subscription.py) |
| Diagram generation | [graph_builder.py](llm-backend/service/graph_builder.py) |
| API routes and request models | [main.py](llm-backend/main.py) · [schema.py](llm-backend/schema.py) |
| Canvas and chat | [SvgDisplay.js](llm-frontend/src/app/components/SvgDisplay.js) · [Chat.js](llm-frontend/src/app/components/Chat.js) |

## Troubleshooting

- **Only folders appear.** Check the notice in Chat. Verify the CLI login or API key, then start a new session. Restart the backend if you changed its environment.
- **The analysis service is unreachable.** Check [FastAPI docs](http://localhost:8000/docs) and confirm the frontend is running on `localhost:3000` or `localhost:3001`.
- **A repository cannot be read.** Use the repository root URL and check that your local Git installation can clone it.
