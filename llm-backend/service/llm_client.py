import os
from pathlib import Path
from anthropic import Anthropic
from schema import Message, Provider
from dotenv import dotenv_values
from service.subscription import subscription_text


class MissingApiKey(Exception):
    pass


def complete(provider: Provider, system: str, messages: list[dict], *, diagram: bool = False) -> str:
    if provider != "anthropic":
        return subscription_text(provider, system, messages)

    key = os.getenv("ANTHROPIC_API_KEY")
    if key is None:
        key = dotenv_values(Path(__file__).resolve().parents[1] / ".env").get("ANTHROPIC_API_KEY")
    if not key:
        raise MissingApiKey
    model = "claude-haiku-4-5-20251001" if diagram else "claude-sonnet-4-6"
    response = Anthropic(api_key=key).messages.create(
        model=model, system=system, messages=messages, max_tokens=2000,
        temperature=0.2 if diagram else 0.5,
    )
    return response.content[0].text


def analyze_repository(history: list[Message], github_link: str, structure: str,
                       drill_down_module: str = None, file_content: dict = None,
                       provider: Provider = "anthropic") -> str:
    messages = [{"role": msg.role, "content": msg.content} for msg in history]
    # Prepare system message
    system_content = f"""You are analyzing a GitHub repository at {github_link}."""
    
    # Check if project structure contains error information
    if structure and structure.startswith("[Error"):
        system_content += f"""
        
There was an issue accessing the repository: {structure}
        
Please inform the user about this issue and offer suggestions for next steps.
If the repository is private, suggest they provide a public repository link.
If the repository doesn't exist, suggest they check the URL and try again.
"""
    else:
        # Normal project structure analysis
        system_content += f"""
        
Project Structure:
```
{structure}
```"""

    # If there is file content, add it to the system message
    if file_content:
        for file_path, content in file_content.items():
            system_content += f"""

File: {file_path}
```
{content}
```"""
    
    # If there are no historical messages, add initial user message
    if not history:
        if drill_down_module:
            system_content += f"""
Please provide a detailed analysis of the "{drill_down_module}" module specifically:
1. Internal architecture and subcomponents
2. Key functions and responsibilities
3. Dependencies and relationships within the module
4. File organization and structure
5. Data flow within the module
6. Key design patterns used

Focus specifically on the {drill_down_module} module and its internal architecture."""
            
            messages = [
                {"role": "user", "content": f"Please analyze the {drill_down_module} module in detail from this GitHub repository: {github_link}"}
            ]
        else:
            system_content += """
Please provide:
1. A high-level overview of the project architecture
2. The key components and their responsibilities
3. How data flows between components
4. The design patterns used (if identifiable)
5. The technologies/frameworks used
6. Any architectural strengths or potential improvements

Be concise but thorough in your analysis."""
            
            messages = [
                {"role": "user", "content": f"Please analyze this GitHub repository: {github_link}"}
            ]

    return complete(provider, system_content, messages)
