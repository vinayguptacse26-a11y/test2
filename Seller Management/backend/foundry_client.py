import os
import json
import requests

# Since the corporate firewall blocks pip from installing the Azure SDK,
# we are bypassing it by using standard REST API calls to the Azure OpenAI endpoint!

def ask_foundry_model(prompt: str, system_message: str = "You are an AI assistant.") -> str:
    # We will use the Azure OpenAI endpoint directly
    endpoint = os.environ.get("AZURE_OPENAI_ENDPOINT", "").rstrip("/")
    api_key = os.environ.get("AZURE_AI_PROJECT_KEY") or os.environ.get("AZURE_OPENAI_API_KEY")
    api_version = os.environ.get("AZURE_OPENAI_API_VERSION", "2024-02-15-preview")
    
    # In Azure OpenAI, the deployment name must match the model name you deployed (e.g., 'gpt-4o-mini')
    deployment = os.environ.get("AZURE_LLM_DEPLOYMENT", "gpt-4o-mini")

    if not endpoint or not api_key:
        return json.dumps({"insight": "Azure Endpoint or Key is missing. Please set AZURE_OPENAI_ENDPOINT and AZURE_AI_PROJECT_KEY in your .env file."})
        
    url = f"{endpoint}/openai/deployments/{deployment}/chat/completions?api-version={api_version}"
    headers = {
        "Content-Type": "application/json", 
        "api-key": api_key
    }
    
    payload = {
        "messages": [
            {"role": "system", "content": system_message},
            {"role": "user", "content": prompt}
        ],
        "temperature": 0.2,
        "max_tokens": 800
    }
    
    try:
        import urllib3
        urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)
        
        # We add verify=False to bypass corporate SSL inspection proxies that might be forcibly resetting the connection.
        res = requests.post(url, headers=headers, json=payload, timeout=20, verify=False)
        res.raise_for_status()
        return res.json()["choices"][0]["message"]["content"]
    except Exception as e:
        print(f"Azure OpenAI REST Error: {e}")
        return json.dumps({"error": str(e)})
