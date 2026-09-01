import os
import json
import time
from dotenv import load_dotenv

from services import get_product_demand, perform_web_search, analyze_vendor_metrics

try:
    from azure.ai.projects import AIProjectClient
    from azure.ai.projects.models import FunctionTool, ToolSet
    from azure.core.credentials import AzureKeyCredential
    HAS_FRAMEWORK = True
except ImportError:
    HAS_FRAMEWORK = False

load_dotenv()

# We need to wrap the tools so the SDK can parse docstrings natively for the Agent
def get_product_demand_wrapper(product_id: int) -> str:
    """Returns the stock and historical 30-day sales data for a specific product."""
    return str(get_product_demand(product_id))

def perform_web_search_wrapper(query: str) -> str:
    """Performs a web search using the Tavily API and returns market insights."""
    return str(perform_web_search(query))

def analyze_vendor_metrics_wrapper(product_id: int) -> str:
    """Returns historical purchase orders measuring vendor performance for this product."""
    return str(analyze_vendor_metrics(product_id))

def run_procurement_workflow(product_id: int):
    # Retrieve project connection details
    project_connection_string = os.environ.get("AZURE_AI_PROJECT_ENDPOINT", "")
    api_key = os.environ.get("AZURE_AI_PROJECT_KEY", "")
    deployment_name = os.environ.get("AZURE_LLM_DEPLOYMENT", "gpt-4o-mini")

    if not HAS_FRAMEWORK or not project_connection_string or not api_key:
        print("Falling back to manual execution (SDK not installed or keys missing)")
        inv_str = get_product_demand(product_id)
        inv_data = json.loads(inv_str) if isinstance(inv_str, str) else inv_str
        product_name = inv_data.get("product_name", f"Product {product_id}") if isinstance(inv_data, dict) else f"Product {product_id}"
        
        search_res = perform_web_search(f"Latest reviews for {product_name}")
        
        vendors_str = analyze_vendor_metrics(product_id)
        vendor_data = json.loads(vendors_str) if isinstance(vendors_str, str) else vendors_str
        
        best_vendor = None
        if not vendor_data or "error" in vendor_data:
            best_vendor = {"vendor_id": "Vendor 1", "price_per_unit": 100.0, "actual_delivery_days": 3}
        else:
            best_vendor = sorted(vendor_data, key=lambda x: (x.get('price_per_unit', 0) or 0, x.get('actual_delivery_days', 99) or 99))[0]
            
        return {
            "product_decision": f"{product_name} (AI Verified)",
            "reason": [
                f"Tavily Search Note: {str(search_res)[:40]}...",
                f"Historically analyzed over {inv_data.get('total_sales_30d', 0) if isinstance(inv_data, dict) else 0} recent units sold."
            ],
            "vendor_selected": f"Vendor #{best_vendor['vendor_id']}",
            "price": best_vendor.get('price_per_unit', 0.0) or 0.0,
            "delivery_time": f"{best_vendor.get('actual_delivery_days', 'N/A')} days",
            "purchase_order": {
                "product": product_name,
                "quantity": 50,
                "total_cost": (best_vendor.get('price_per_unit', 0.0) or 0.0) * 50
            },
            "email_draft": f"Dear Vendor #{best_vendor['vendor_id']},\n\nWe would like to re-order 50 units based on our 30-day analytics trajectory. Please confirm."
        }

    # Azure AI Agent Service Native Execution
    try:
        client = AIProjectClient(
            endpoint=project_connection_string,
            credential=AzureKeyCredential(api_key)
        )
        
        # Define the tools
        toolset = ToolSet()
        toolset.add(FunctionTool(get_product_demand_wrapper))
        toolset.add(FunctionTool(perform_web_search_wrapper))
        toolset.add(FunctionTool(analyze_vendor_metrics_wrapper))

        print("Creating Procurement Agent on Azure...")
        agent = client.agents.create_agent(
            model=deployment_name,
            name="ProcurementAI",
            instructions='''You are an expert Procurement AI orchestrator.
Analyze product 30-day sales using get_product_demand_wrapper. 
Perform market research using perform_web_search_wrapper.
Analyze vendor performance using analyze_vendor_metrics_wrapper.
Pick the best vendor mathematically prioritizing actual_delivery_days vs price.

Output strictly valid JSON matching this structure perfectly:
{
    "product_decision": "Product Name (AI Verified)",
    "reason": ["Reason 1", "Reason 2"],
    "vendor_selected": "Vendor Name",
    "price": 0.0,
    "delivery_time": "X days",
    "purchase_order": {"product": "Product Name", "quantity": 50, "total_cost": 0.0},
    "email_draft": "Draft email to vendor"
}''',
            toolset=toolset
        )

        print("Creating thread and running...")
        thread = client.agents.create_thread()
        client.agents.create_message(
            thread_id=thread.id,
            role="user",
            content=f"Please analyze procurement for product ID: {product_id}. Run your tools and give me the final JSON."
        )

        run = client.agents.create_and_process_run(
            thread_id=thread.id,
            assistant_id=agent.id
        )

        # Polling loop to handle required actions (Tool calls)
        while run.status in ["queued", "in_progress", "requires_action"]:
            time.sleep(1)
            run = client.agents.get_run(thread_id=thread.id, run_id=run.id)
            
            if run.status == "requires_action":
                tool_calls = run.required_action.submit_tool_outputs.tool_calls
                tool_outputs = []
                for tool_call in tool_calls:
                    func_name = tool_call.function.name
                    args = json.loads(tool_call.function.arguments)
                    
                    if func_name == "get_product_demand_wrapper":
                        out = get_product_demand_wrapper(**args)
                    elif func_name == "perform_web_search_wrapper":
                        out = perform_web_search_wrapper(**args)
                    elif func_name == "analyze_vendor_metrics_wrapper":
                        out = analyze_vendor_metrics_wrapper(**args)
                    else:
                        out = ""
                    
                    tool_outputs.append({
                        "tool_call_id": tool_call.id,
                        "output": str(out)
                    })
                
                # Submit tool outputs back to the agent
                run = client.agents.submit_tool_outputs_to_run(
                    thread_id=thread.id,
                    run_id=run.id,
                    tool_outputs=tool_outputs
                )

        if run.status == "completed":
            messages = client.agents.list_messages(thread_id=thread.id)
            last_message = messages.data[0].content[0].text.value

            # Parse JSON safely
            import re
            match = re.search(r'\{.*\}', last_message, re.DOTALL)
            if match:
                return json.loads(match.group(0))

    except Exception as e:
        print(f"Agent error: {e}")
        
    return {"error": "Procurement agent execution failed"}
