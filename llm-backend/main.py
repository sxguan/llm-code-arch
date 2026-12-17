import re
from anthropic import APIStatusError, APIConnectionError
from service.graph_builder import directory_diagram
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import HTMLResponse
from schema import AnalyzeRequest, AnalyzeResponse, FileRequest, FileResponse, Subscription
from service.llm_client import analyze_repository, MissingApiKey
from service.subscription import SubscriptionError, check_subscription
from service.graph_builder import generate_architecture_svg, create_error_svg, generate_module_architecture_svg
from service.github_analyzer import get_project_structure, get_file_content
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="LLM Code Architecture Analyzer API",
    description="API for analyzing GitHub repositories and generating architecture diagrams using LLM",
    version="1.0.0"
)

LOCAL_ORIGINS = [
    f"http://{host}:{port}"
    for host in ("localhost", "127.0.0.1")
    for port in (3000, 3001, 8080, 8081)
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=LOCAL_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=True,
)

# Function to validate GitHub links
def is_valid_github_link(link):
    """Validate if the GitHub link format is correct"""
    return bool(re.fullmatch(
        r"https?://github\.com/[a-zA-Z0-9_-]+/(?!\.{1,2}/?$)[a-zA-Z0-9_.-]+/?", link
    ))

@app.get("/", response_class=HTMLResponse)
async def root():
    return """
    <html>
        <head>
            <title>LLM Code Architecture Analyzer</title>
            <style>
                body { font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; }
                h1 { color: #333; }
                code { background-color: #f4f4f4; padding: 2px 5px; border-radius: 3px; }
                pre { background-color: #f4f4f4; padding: 10px; border-radius: 5px; overflow-x: auto; }
                .endpoint { margin-bottom: 30px; }
            </style>
        </head>
        <body>
            <h1>LLM Code Architecture Analyzer API</h1>
            <p>This API allows you to analyze GitHub repositories and generate architecture diagrams using LLM.</p>
            
            <div class="endpoint">
                <h2>POST /analyze</h2>
                <p>Analyze a GitHub repository and generate an architecture diagram.</p>
                <h3>Request:</h3>
                <pre>
{
  "github_link": "https://github.com/username/repository",
  "history": [
    {
      "role": "user",
      "content": "What is the main architecture of this project?"
    }
  ]
}
                </pre>
                <h3>Response:</h3>
                <pre>
{
  "text": "LLM analysis of the codebase...",
  "svg": "&lt;svg&gt;...&lt;/svg&gt;"
}
                </pre>
            </div>
            
            <div class="endpoint">
                <h2>POST /file</h2>
                <p>Retrieve the content of a specific file from a GitHub repository.</p>
                <h3>Request:</h3>
                <pre>
{
  "github_link": "https://github.com/username/repository",
  "file_path": "path/to/file.py"
}
                </pre>
                <h3>Response:</h3>
                <pre>
{
  "content": "file content as string..."
}
                </pre>
            </div>
        </body>
    </html>
    """

def require_local_client(http: Request):
    # CLI sessions belong to the OS user running this backend.
    loopback = {"127.0.0.1", "::1"}
    origin = http.headers.get("origin")
    if (not http.client or http.client.host not in loopback
            or http.url.hostname not in loopback | {"localhost"}
            or (origin and origin not in LOCAL_ORIGINS and origin != str(http.base_url).rstrip("/"))):
        raise HTTPException(403, "Subscription access is only available on localhost.")


@app.get("/subscription/{provider}")
def subscription_status(provider: Subscription, http: Request):
    require_local_client(http)
    return login_status(provider)


def login_status(provider: Subscription):
    try:
        check_subscription(provider)
    except SubscriptionError as exc:
        return {"ready": False, "detail": str(exc)}
    return {"ready": True}


@app.post("/analyze", response_model=AnalyzeResponse)
def analyze(request: AnalyzeRequest, http: Request):
    require_local_client(http)
    return run_analysis(request)


def run_analysis(request: AnalyzeRequest, *, public_only: bool = False):
    if not is_valid_github_link(request.github_link):
        raise HTTPException(400, "Enter a GitHub repository URL.")
    request.github_link = request.github_link.rstrip("/").replace("http://", "https://", 1)
    try:
        print(f"\n======== Start Processing Request ========")
        print(f"Received request for GitHub link: {request.github_link}")
        print(f"Has history: {len(request.history) > 0}")
        print(f"Force initial: {request.force_initial}")
        
        # If force_initial is True or history is empty, treat as initial request
        is_initial_request = request.force_initial or len(request.history) == 0
        print(f"Is initial request: {is_initial_request}")
        
        repository_error = None
        
        # Get project structure
        project_structure = ""
        if is_initial_request or request.drill_down_module:
            try:
                # For initial requests or drill-down requests, get project structure
                print(f"Getting project structure...")
                project_structure = get_project_structure(request.github_link, public_only=public_only)
                print(f"Project structure length: {len(project_structure)}")
                
                # Check if there's an error message
                if project_structure.startswith("[Error"):
                    repository_error = project_structure
                    print(f"Project structure contains error: {repository_error}")
                else:
                    print(f"Project structure retrieved successfully, preview: {project_structure[:100]}...")
                
            except Exception as e:
                error_msg = f"Failed to analyze repository: {str(e)}"
                print(f"Error getting project structure: {error_msg}")
                repository_error = error_msg
                # Create an empty project structure instead of failing
                project_structure = ""
        else:
            # For follow-up requests, no need to get project structure
            print(f"Follow-up conversation, not retrieving project structure")
            project_structure = ""
        
        if repository_error or project_structure.startswith("[Warning"):
            raise HTTPException(422, "Cannot read this repository. Check the URL and access permissions.")

        notice = None
        if not request.directory_view:
            try:
                response_text = analyze_repository(
                    request.history, request.github_link, project_structure, request.drill_down_module,
                    provider=request.provider,
                )
            except MissingApiKey:
                notice = "Set ANTHROPIC_API_KEY on the backend or choose a subscription in a new session."
            except SubscriptionError as exc:
                notice = str(exc)
            except APIStatusError as exc:
                notice = {
                    401: "Claude rejected the API key. Update ANTHROPIC_API_KEY in the backend environment and restart the backend to enable AI analysis and chat.",
                    404: "The configured Claude model is unavailable. Check your backend model settings.",
                    429: "Claude is rate limited. Try again later.",
                }.get(exc.status_code, f"Claude returned HTTP {exc.status_code}. Check your API settings.")
            except APIConnectionError:
                notice = "Cannot connect to Claude. Check the backend connection."

        if notice or request.directory_view:
            if not project_structure or (request.drill_down_module and not request.directory_view):
                raise HTTPException(503, notice or "Repository structure unavailable.")
            path = request.current_path or []
            repo = request.github_link.rstrip("/").split("/")[-1]
            svg, summary = directory_diagram(project_structure, repo, path, request.vertical_layout)
            return AnalyzeResponse(
                text=summary, svg=svg, ai_notice=notice or "Directory view only",
                level="module" if path else "overview", current_module=request.drill_down_module,
                navigation_path=path,
            )

        # Determine current level and module
        current_level = "module" if request.drill_down_module else "overview"
        current_module = request.drill_down_module
        navigation_path = request.current_path or []
        
        # For initial requests or drill-down requests, generate architecture diagram
        svg_content = ""
        if is_initial_request or request.drill_down_module:
            try:
                print(f"Starting architecture diagram generation...")
                # Generate different diagrams based on request type
                if request.drill_down_module:
                    print(f"Generating module-specific diagram for: {request.drill_down_module}")
                    svg_content = generate_module_architecture_svg(
                        request.github_link, project_structure, request.drill_down_module,
                        provider=request.provider,
                    )
                else:
                    print(f"Generating overview architecture diagram...")
                    svg_content = generate_architecture_svg(
                        request.github_link, project_structure, make_clickable=True,
                        vertical_layout=request.vertical_layout, provider=request.provider,
                    )
                print(f"Architecture diagram generation complete, length: {len(svg_content)}")

                if svg_content:
                    print(f"SVG preview: {svg_content[:100]}...")
                else:
                    print(f"Warning: Generated SVG content is empty")
            except SubscriptionError as exc:
                raise HTTPException(503, str(exc)) from exc
            except Exception as e:
                print(f"Error generating architecture diagram: {str(e)}")
                print(f"Attempting to generate error architecture diagram...")
                svg_content = create_error_svg(request.github_link, str(e))
                print(f"Error architecture diagram generation complete, length: {len(svg_content)}")
        else:
            print(f"Follow-up conversation, not generating architecture diagram")
        
        # Construct and return response
        response = AnalyzeResponse(
            text=response_text, 
            svg=svg_content,
            level=current_level,
            current_module=current_module,
            navigation_path=navigation_path
        )
        print(f"Returning response, SVG length: {len(svg_content)}")
        print(f"======== Request Processing Complete ========\n")
        return response
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Analysis failed: {type(e).__name__}")
        raise HTTPException(500, "Analysis failed. Check the backend logs and try again.")

@app.post("/file", response_model=FileResponse)
async def get_file(request: FileRequest, http: Request):
    require_local_client(http)
    try:
        # Validate GitHub link
        if not request.github_link or not (request.github_link.startswith("https://github.com/") or 
                                         request.github_link.startswith("http://github.com/")):
            raise HTTPException(status_code=400, detail="Invalid GitHub repository link")
            
        # Validate file path
        if not request.file_path or len(request.file_path.strip()) == 0:
            raise HTTPException(status_code=400, detail="File path cannot be empty")
            
        # Get file content from GitHub repository
        content = get_file_content(request.github_link, request.file_path)
        
        # Check if there was an error getting the file content
        if content.startswith("[Error"):
            raise HTTPException(status_code=404, detail=content)
            
        return FileResponse(content=content)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"An error occurred: {str(e)}")
