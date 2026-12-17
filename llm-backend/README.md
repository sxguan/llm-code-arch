## Paired web agent

Visitors can use the [download and pairing guide](AGENT.md). For development with dependencies already installed, run `python agent.py --origin https://archlens.example` from this directory, substituting your exact web origin. The agent binds to `127.0.0.1:8000`. Run only one of the paired agent and the development API at a time.

Use `python build_agent.py` to regenerate the website download from the runtime file list. The [static site build](../README.md#deploy-the-website) also does this automatically. For local Next.js development, generate the download first and open `http://localhost:3000/?agent=1` with `--origin http://localhost:3000`.

The paired server provides `POST /agent/pair`, `GET /agent/session`, `DELETE /agent/session`, `GET /subscription/{provider}` and `POST /analyze`. It checks the exact origin, local client and host. The browser exchanges the one-time code for a short-lived agent session, which is separate from the provider login. The CLI keeps its own credentials. The paired server accepts only `codex` and `claude-code`.

## Standalone development API

1. Clone this repository
2. Install dependencies:
   ```
   pip install -r requirements.txt
   ```
3. For local subscription access, use a current Codex CLI (`codex login`) or Claude Code (`claude auth login`). Complete sign-in in the official CLI and run the backend under the same OS account. For direct Anthropic API use, set `ANTHROPIC_API_KEY` in your shell. Keep credentials out of Git. See the [setup guide](../README.md#1-start-the-api).
4. Install Graphviz (required for diagram generation):
   - **macOS**: `brew install graphviz`
   - **Ubuntu/Debian**: `apt-get install graphviz`
   - **Windows**: Download from [Graphviz website](https://graphviz.org/download/)

## Running the Application

1. Start the backend server:
   ```
   uvicorn main:app --reload
   ```
2. Start your frontend application (pointing to `http://localhost:8000` for the API)

## API Endpoints

- **GET /subscription/{provider}** checks the CLI login for `codex` or `claude-code` without sending a model request. Returns `{"ready": true}` or `{"ready": false, "detail": "..."}`. Subscription routes are for personal localhost use only. Keep the backend off shared networks and reverse proxies.
- **POST /analyze**: Main endpoint for analyzing repositories and asking questions
  - Set `provider` to `codex`, `claude-code`, or `anthropic` (default). Send the same provider for each request in a session. Pass an empty history for an overview.
  - Request body:
    ```json
    {
      "provider": "codex",
      "github_link": "https://github.com/username/repository",
      "history": []
    }
    ```
  - Response:
    ```json
    {
      "text": "LLM analysis of the codebase...",
      "svg": "<svg>...</svg>"
    }
    ```

- **POST /file**: Endpoint for retrieving file content from the repository
  - Request body:
    ```json
    {
      "github_link": "https://github.com/username/repository",
      "file_path": "path/to/file.py"
    }
    ```
  - Response:
    ```json
    {
      "content": "file content as string..."
    }
    ```

## Architecture

- **main.py**: FastAPI application entry point
- **service/github_analyzer.py**: Handles GitHub repository cloning and structure analysis
- **service/graph_builder.py**: Generates architecture diagrams based on codebase structure
- **service/llm_client.py**: Routes analysis, diagram and chat requests to the chosen provider
- **service/subscription.py**: Checks CLI login and sends prompts over stdin in a temporary directory. Tested with Codex CLI 0.178.0 and Claude Code 2.1.349.
- **schema.py**: Pydantic models for request/response validation

Run `python -m unittest test_subscription test_agent -b` from this directory for offline tests. They require Graphviz and use simulated CLI and API responses.

