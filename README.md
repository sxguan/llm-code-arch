# ArchLens

Explore a GitHub repository as an interactive diagram. Follow a connection, open a component, and ask how it fits into the rest of the project.

[Quick start](#quick-start) · [Diagram controls](#diagram-controls) · [How it works](#how-it-works)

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

For AI analysis and chat, set `ANTHROPIC_API_KEY` in your shell before starting the server. Keep your key out of Git. Claude requests may incur charges.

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

Open [localhost:3000](http://localhost:3000). Paste a public GitHub repository URL or select an example, then choose **Analyze**.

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

- **Architecture view** uses Claude to infer components and relationships from a repository's file tree. Check inferred dependencies against the source before relying on them.
- **Directory view** is available when the initial Claude request fails, including when the API key is rejected. Arrows show containment. The diagram shows the largest subfolders by file count, or a sample of files in a leaf directory. AI chat is unavailable in this view.
- **Rendering** uses Graphviz to lay out the SVG. The Next.js client copies supported shapes and text into the canvas and handles highlighting, zooming and navigation.

The FastAPI backend makes a temporary shallow clone for each new analysis or drill-down. Returning to an earlier diagram reuses the copy in the browser. AI analysis sends the repository URL and directory listing to Claude. Follow-up questions include conversation history.

| Area | Source |
| --- | --- |
| Repository access | [github_analyzer.py](llm-backend/service/github_analyzer.py) |
| Analysis and chat | [llm_client.py](llm-backend/service/llm_client.py) |
| Diagram generation | [graph_builder.py](llm-backend/service/graph_builder.py) |
| API routes and request models | [main.py](llm-backend/main.py) · [schema.py](llm-backend/schema.py) |
| Canvas and chat | [SvgDisplay.js](llm-frontend/src/app/components/SvgDisplay.js) · [Chat.js](llm-frontend/src/app/components/Chat.js) |

## Troubleshooting

- **Only folders appear.** Check the notice in Chat, verify the API key and model access, then restart the backend and start a new session.
- **The analysis service is unreachable.** Check [FastAPI docs](http://localhost:8000/docs) and confirm the frontend is running on `localhost:3000` or `localhost:3001`.
- **A repository cannot be read.** Use the repository root URL and check that your local Git installation can clone it.
