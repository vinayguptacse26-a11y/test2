import os
from azure.monitor.opentelemetry import configure_azure_monitor

# Initialize Azure Monitor OpenTelemetry if connection string is provided
if os.getenv("APPLICATIONINSIGHTS_CONNECTION_STRING"):
    try:
        configure_azure_monitor()
        print("Azure Monitor OpenTelemetry successfully initialized!")
    except Exception as e:
        print(f"Failed to initialize Azure Monitor: {e}")

from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from schemas import *
from typing import List, Any
from pydantic import BaseModel
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.image import MIMEImage

import models
from seed_data import SessionLocal
from agents import run_procurement_workflow
from services import perform_web_search, analyze_vendors_with_llm, analyze_vendor_metrics, get_product_demand, analyze_inventory_urgency_with_llm, email_sender_tool, get_marketing_analytics, analyze_discount_strategy_with_llm, generate_feedback_insights, generate_logistics_insights, generate_product_health_insights
from salesforce_adapter import SalesforceManager

import os
from dotenv import load_dotenv

load_dotenv()

SF_USERNAME = os.getenv('SF_USERNAME')
SF_PASSWORD = os.getenv('SF_PASSWORD')
SF_SECURITY_TOKEN = os.getenv('SF_SECURITY_TOKEN')
try:
    sf_manager = SalesforceManager(SF_USERNAME, SF_PASSWORD, SF_SECURITY_TOKEN)
except:
    sf_manager = None


app = FastAPI(title="Inventory AI Hub Backend")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
IMAGE_DIR = os.path.join(BASE_DIR, "data", "images")
os.makedirs(IMAGE_DIR, exist_ok=True)
app.mount("/images", StaticFiles(directory=IMAGE_DIR), name="images")

# We must ensure frontend at port 8080/other can access this
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# Pydantic Schemas
@app.get("/api/inventory", response_model=List[ProductSchema])
def get_inventory(db: Session = Depends(get_db)):
    if not sf_manager:
        return []
    
    # Get local products to map Names to their stable integer IDs
    local_products = {p.name: p.id for p in db.query(models.Product).all()}
    
    # Query Products from Salesforce
    products_res = sf_manager.sf.query("SELECT Id, Name, Description FROM Product2")
    products = products_res.get('records', [])
    
    result = []
    for p in products:
        name = p.get('Name', 'Unknown')
        local_id = local_products.get(name)
        if not local_id:
            continue
            
        # Extract stock/price from Description (hacky way we stored it in Phase 1)
        desc = p.get('Description', '')
        stock = 100
        price = 500.0
        if desc and "Stock:" in desc:
            try:
                stock_str = desc.split("Stock:")[1].strip()
                stock = int(stock_str)
            except: pass
            
        # Mocking sales/status for now directly instead of complex SOQL joins
        avg_sales = 5.0
        status = "In Stock" if stock > 20 else "Low Stock"
        
        result.append(ProductSchema(
            id=local_id, 
            name=name,
            stock=stock,
            avgSales=avg_sales,
            price=price,
            discountedPrice=None,
            status=status
        ))
    return result

@app.get("/api/vendors/all", response_model=List[SimpleVendorSchema])
def get_all_vendors():
    if not sf_manager:
        return []
    
    res = sf_manager.sf.query("SELECT Id, Name, Description FROM Account")
    accounts = res.get('records', [])
    
    vendors = []
    for i, a in enumerate(accounts, start=1):
        rating = 4.5
        delivery = "High"
        desc = a.get('Description', '')
        if desc and "Rating:" in desc:
            try:
                rating_str = desc.split("Rating:")[1].split(",")[0].strip()
                rating = float(rating_str)
            except: pass
            
        vendors.append(SimpleVendorSchema(
            id=i,
            name=a.get('Name', 'Unknown'),
            rating=rating,
            delivery_reliability=delivery
        ))
    return vendors

@app.post("/api/send-email")
def send_email_endpoint(req: EmailSendRequest):
    result = email_sender_tool(to=req.to, subject=req.subject, body=req.body)
    return {"status": "success" if "Error" not in result else "error", "message": result}

@app.get("/api/vendors", response_model=VendorOverviewSchema)
def get_vendors(product_id: int = 1, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    product_name = product.name if product else f"Product {product_id}"

    # Extracting vendor details dynamically from Purchase Orders
    orders = db.query(models.PurchaseOrder).filter(models.PurchaseOrder.product_id == product_id).group_by(models.PurchaseOrder.vendor_id).all()
    
    vendor_list = []
    for v in orders:
        vendor_data = db.query(models.Vendor).filter(models.Vendor.id == v.vendor_id).first()
        if vendor_data:
            vendor_list.append(VendorSchema(
                name=vendor_data.name,
                price=getattr(v, 'price_per_unit', 0.0) or 0.0,
                delivery_time=getattr(v, 'delivery_time', 'N/A') or 'N/A',
                rating=vendor_data.rating
            ))
    
    # LLM Request
    vendor_metrics_json = analyze_vendor_metrics(product_id)
    ai_analysis = analyze_vendors_with_llm(vendor_metrics_json, product_name)

    return VendorOverviewSchema(vendors=vendor_list, ai_analysis=ai_analysis)

@app.get("/api/forecast", response_model=List[DemandSchema])
def get_forecast(product_id: int = 1, days: int = 7):
    if not sf_manager:
        return []
        
    sales_res = sf_manager.sf.query(f"SELECT Date__c, Units_Sold__c FROM Sales_History__c WHERE Product_Id__c = {product_id} ORDER BY Date__c DESC LIMIT {days}")
    sales = sales_res.get('records', [])
    
    # Chronological sort for UI chart
    sales.reverse()
    
    results = []
    for sale in sales:
        date_str = sale.get('Date__c', '')
        try:
            units = int(sale.get('Units_Sold__c', 0) or 0)
        except:
            units = 0
            
        results.append(DemandSchema(
            day=date_str[-5:] if len(date_str) >= 5 else date_str,  
            demand=units
        ))
        
    return results

@app.get("/api/recommendations", response_model=List[AIRecommendationSchema])
def get_recommendations(product_id: int = 1, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        return []
    
    from sqlalchemy import func
    total_sales = db.query(func.sum(models.SalesHistory.units_sold)).filter(models.SalesHistory.product_id == product.id).scalar() or 0
    avg_sales = round(total_sales / 30.0, 1)
    
    # Return a basic reactive recommendation
    return [
        AIRecommendationSchema(
            product=product.name,
            currentStock=product.stock,
            predictedDemand=int(avg_sales * 7),
            suggestedReorder=max(0, int(avg_sales * 14) - product.stock),
            priority="High" if product.stock < avg_sales * 3 else "Medium"
        )
    ]

import time
import json
import os

ANALYTICS_CACHE_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "analytics_cache.json")

def get_cached_analytics(key: str, ttl_seconds: int):
    if not os.path.exists(ANALYTICS_CACHE_FILE):
        return None
    try:
        with open(ANALYTICS_CACHE_FILE, "r", encoding="utf-8") as f:
            cache = json.load(f)
            if key in cache:
                item = cache[key]
                if time.time() - item["timestamp"] <= ttl_seconds:
                    return item["data"]
    except:
        pass
    return None

def set_cached_analytics(key: str, data: dict):
    cache = {}
    if os.path.exists(ANALYTICS_CACHE_FILE):
        try:
            with open(ANALYTICS_CACHE_FILE, "r", encoding="utf-8") as f:
                cache = json.load(f)
        except:
            pass
    cache[key] = {
        "timestamp": time.time(),
        "data": data
    }
    try:
        with open(ANALYTICS_CACHE_FILE, "w", encoding="utf-8") as f:
            json.dump(cache, f, indent=4)
    except:
        pass

@app.get("/api/market-research", response_model=MarketResearchResponse)
def get_market_research(product_id: int = 1, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        return {"research": "Product not found."}
    
    cache_key = f"market_research_{product_id}"
    cached_data = get_cached_analytics(cache_key, ttl_seconds=864000) # 10 days
    if cached_data:
        return cached_data
        
    query = f"Latest market trends, reviews, and supply chain updates for {product.name}. Provide a summarized answer in concise bullet points."
    result = perform_web_search(query)
    
    response_data = {"research": result}
    set_cached_analytics(cache_key, response_data)
    return response_data

@app.get("/api/inventory-urgency", response_model=InventoryUrgencyResponse)
def get_inventory_urgency(product_id: int = 1, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        return {"decision": "Unknown", "urgency_analysis": "Product not found."}
        
    cache_key = f"inventory_urgency_{product_id}"
    cached_data = get_cached_analytics(cache_key, ttl_seconds=86400) # 24 hours
    if cached_data:
        if isinstance(cached_data.get("urgency_analysis"), list):
            cached_data["urgency_analysis"] = "\n".join(cached_data["urgency_analysis"])
        return cached_data
        
    demand_json = get_product_demand(product_id)
    analysis_str = analyze_inventory_urgency_with_llm(demand_json, product.name)
    
    try:
        response_data = json.loads(analysis_str)
        if isinstance(response_data.get("urgency_analysis"), list):
            response_data["urgency_analysis"] = "\n".join(response_data["urgency_analysis"])
        set_cached_analytics(cache_key, response_data)
        return response_data
    except:
        return {"decision": "Data Error", "urgency_analysis": analysis_str}


@app.post("/api/purchase-orders")
def create_purchase_order(req: PurchaseOrderRequest):
    return {"status": "success", "message": f"Purchase order created for {req.quantity} {req.product}"}

@app.post("/api/procurement/generate", response_model=ProcurementDecisionResponse)
def generate_procurement_decision(req: ProcurementGenerateRequest):
    # This directly triggers the MagenticManager orchestrator in agents.py
    # For now, it will return the simulated backend dict formatted identically
    result_dict = run_procurement_workflow(req.product_id)
    return result_dict

@app.post("/api/draft-email", response_model=EmailDraftResponse)
def draft_email(req: EmailDraftRequest):
    return EmailDraftResponse(
        subject=f"Purchase Order - {req.product_name}",
        body=f"Dear {req.vendor_name},\n\nPlease process an order for {req.quantity} units of {req.product_name}."
    )

@app.get("/api/returns", response_model=List[ReturnSchema])
def get_returns(db: Session = Depends(get_db)):
    if not sf_manager:
        return []
    
    # Query Return__c from Salesforce
    returns_res = sf_manager.sf.query("SELECT Id, Customer_Id__c, Product_Id__c, Reason__c, Fraud_Score__c, Fraud_Flag__c FROM Return__c")
    returns = returns_res.get('records', [])
    
    # Create name mappings from the local database
    customers = {c.id: c.name for c in db.query(models.Customer).all()}
    products = {p.id: p.name for p in db.query(models.Product).all()}
    
    # Since Loss_Bear__c and Profit__c were not created as fields in Salesforce during the Phase 2 sync, 
    # we dynamically fetch them from the local cache based on customer/product combination to fix the UI.
    local_returns = {(r.customer_id, r.product_id): (r.profit, r.loss_bear) for r in db.query(models.Return).all()}
        
    res = []
    for i, ret in enumerate(returns, start=1):
        try:
            prod_id = int(ret.get('Product_Id__c', 0) or 0)
        except:
            prod_id = 0
            
        try:
            cust_id = int(ret.get('Customer_Id__c', 0) or 0)
        except:
            cust_id = 0
            
        prof, loss = local_returns.get((cust_id, prod_id), (0.0, 0.0))
            
        res.append({
            "id": i,
            "customer_id": cust_id,
            "user_name": customers.get(cust_id, f"Customer {cust_id}"),
            "product_id": prod_id,
            "product_name": products.get(prod_id, f"Product {prod_id}"),
            "reason": ret.get('Reason__c', 'Unknown'),
            "profit": prof,
            "loss_bear": loss,
            "fraud_score": int(ret.get('Fraud_Score__c', 0) or 0),
            "fraud_flag": ret.get('Fraud_Flag__c', 'Low'),
            "return_frequency": 1,
            "days_to_return": 14
        })
    return res

@app.get("/api/customers/{customer_id}/history", response_model=CustomerHistorySchema)
def get_customer_history(customer_id: int):
    if not sf_manager:
        return {"error": "Salesforce disconnected"}
        
    # Mocking customer name as Contact was used without IDs 
    name = f"Customer {customer_id}"
    email = f"customer{customer_id}@example.com"
    
    orders_res = sf_manager.sf.query(f"SELECT Id, Product_Id__c, Order_Date__c, Quantity__c, Status__c FROM Local_Order__c WHERE Customer_Id__c = {customer_id}")
    returns_res = sf_manager.sf.query(f"SELECT Id, Reason__c, Fraud_Score__c, Fraud_Flag__c FROM Return__c WHERE Customer_Id__c = {customer_id}")
    
    orders = orders_res.get('records', [])
    returns = returns_res.get('records', [])
    
    order_list = []
    for i, o in enumerate(orders, start=1):
        try:
            prod_id = int(o.get('Product_Id__c', 0) or 0)
        except:
            prod_id = 0
            
        try:
            qty = int(o.get('Quantity__c', 1) or 1)
        except:
            qty = 1
            
        order_list.append(CustomerOrderSchema(
            id=i,
            product_name=f"Product {prod_id}",
            order_date=o.get('Order_Date__c', 'Unknown') or 'Unknown',
            quantity=qty,
            status=o.get('Status__c', 'Completed') or 'Completed'
        ))
        
    return_list = []
    for i, r in enumerate(returns, start=1):
        return_list.append(CustomerReturnSchema(
            id=i,
            product_name="Unknown",
            reason=r.get('Reason__c', 'Unknown') or 'Unknown',
            fraud_score=int(r.get('Fraud_Score__c', 0) or 0),
            fraud_flag=r.get('Fraud_Flag__c', 'Low') or 'Low'
        ))
        
    return CustomerHistorySchema(
        customer_id=customer_id,
        name=name,
        email=email,
        total_orders=len(orders),
        total_returns=len(returns),
        orders=order_list,
        returns=return_list
    )

@app.post("/api/send-voucher")
def send_voucher(req: SendVoucherRequest, db: Session = Depends(get_db)):
    item = db.query(models.Return).filter(models.Return.id == req.return_id).first()
    if not item:
        return {"status": "error", "message": "Return not found"}
        
    customer = db.query(models.Customer).filter(models.Customer.id == item.customer_id).first()
    user_name = customer.name if customer else "Customer"
    
    target_email = req.email or (customer.email if customer else "customer@example.com")
    body = f"Dear {user_name},\n\nWe sincerely apologize for the inconvenience regarding your return of {item.product_name} due to '{item.reason}'. \n\nPlease accept this $50 voucher for your next purchase: VOUCH-50\n\nSincerely,\nSeller AI Team"
    
    try:
        # Check if wrapped by @tool
        if hasattr(email_sender_tool, 'func'):
            res = email_sender_tool.func(to=target_email, subject=f"Apology Voucher for {item.product_name}", body=body)
        else:
            res = email_sender_tool(to=target_email, subject=f"Apology Voucher for {item.product_name}", body=body)
        return {"status": "success", "message": res}
    except Exception as e:
         return {"status": "error", "message": str(e)}

@app.get("/api/marketing/analytics")
def get_marketing_analytics_endpoint(product_id: int):
    analytics = get_marketing_analytics(product_id)
    # The service returns a JSON string, so we must parse it to return actual JSON to FastAPI
    import json
    return json.loads(analytics)

@app.get("/api/marketing/discount-ai")
def get_discount_ai(product_id: int, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        return {"error": "Product not found"}
        
    analytics = get_marketing_analytics(product_id)
    ai_json = analyze_discount_strategy_with_llm(analytics, product.name)
    
    import json
    try:
        return json.loads(ai_json)
    except:
        return {"recommended_discount": "15%", "reason": ["Fallback calculated."], "expected_impact": "Moderate"}



@app.post("/api/feedback")
def add_feedback(req: FeedbackCreate, db: Session = Depends(get_db)):
    rating = req.rating
    if rating >= 4:
        sentiment = "positive"
    elif rating == 3:
        sentiment = "neutral"
    else:
        sentiment = "negative"
        
    text_lower = req.review_text.lower()
    category = "general"
    if "late" in text_lower or "delay" in text_lower or "shipping" in text_lower:
        category = "delivery"
    elif "quality" in text_lower or "broken" in text_lower or "shatter" in text_lower:
        category = "quality"
    elif "expensive" in text_lower or "price" in text_lower:
        category = "price"
        
    try:
        cid = int(req.customer_id.replace("CUST-", ""))
    except:
        cid = 1
        
    import datetime
    created_date = datetime.datetime.now().strftime("%Y-%m-%d")
    new_f = models.Feedback(
        product_id=req.product_id,
        customer_id=cid,
        rating=rating,
        review_text=req.review_text,
        sentiment=sentiment,
        category=category,
        created_at=created_date
    )
    db.add(new_f)
    db.commit()
    
    # Upload to Salesforce
    if sf_manager:
        try:
            sf_data = {
                "Product_Id__c": req.product_id,
                "Customer_Id__c": cid,
                "Rating__c": rating,
                "Review_Text__c": req.review_text,
                "Sentiment__c": sentiment,
                "Category__c": category
            }
            sf_manager.create_record("Feedback__c", sf_data)
        except Exception as e:
            print(f"Failed to push feedback to Salesforce: {e}")
            
    return {"status": "success"}

@app.get("/api/feedback/{product_id}", response_model=List[FeedbackSchema])
def get_feedback(product_id: int):
    if not sf_manager:
        return []
        
    feedbacks_res = sf_manager.sf.query(f"SELECT Id, Customer_Id__c, Product_Id__c, Rating__c, Review_Text__c, Sentiment__c, Category__c, CreatedDate FROM Feedback__c WHERE Product_Id__c = {product_id}")
    feedbacks = feedbacks_res.get('records', [])
    
    results = []
    for i, f in enumerate(feedbacks, start=1):
        try:
            cid = int(f.get('Customer_Id__c', 0) or 0)
        except:
            cid = 0
            
        results.append({
            "id": i,
            "product_id": product_id,
            "customer_id": f"CUST-{cid}",
            "rating": int(f.get('Rating__c', 5) or 5),
            "review_text": f.get('Review_Text__c', ''),
            "sentiment": f.get('Sentiment__c', 'neutral'),
            "category": f.get('Category__c', 'general'),
            "created_at": f.get('CreatedDate', '')[:10] if f.get('CreatedDate') else "2026-06-01"
        })
    return results

@app.get("/api/feedback/summary/{product_id}")
def get_feedback_summary(product_id: int, db: Session = Depends(get_db)):
    feedbacks = db.query(models.Feedback).filter(models.Feedback.product_id == product_id).all()
    if not feedbacks:
        return {"avg_rating": 0, "total_reviews": 0, "positive": 0, "neutral": 0, "negative": 0}
        
    total_reviews = len(feedbacks)
    avg_rating = round(sum(f.rating for f in feedbacks) / total_reviews, 1)
    
    pos = sum(1 for f in feedbacks if f.sentiment == "positive")
    neu = sum(1 for f in feedbacks if f.sentiment == "neutral")
    neg = sum(1 for f in feedbacks if f.sentiment == "negative")
    
    return {
        "avg_rating": avg_rating,
        "total_reviews": total_reviews,
        "positive": pos,
        "neutral": neu,
        "negative": neg
    }

@app.get("/api/feedback/insights/{product_id}")
def get_feedback_insights(product_id: int, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
         return {"error": "Product not found"}
         
    summary = get_feedback_summary(product_id, db)
    
    # Extract native text reviews for deeper contextual LLM extraction
    feedbacks = db.query(models.Feedback).filter(models.Feedback.product_id == product_id).limit(15).all()
    raw_texts = [f.review_text for f in feedbacks]
    
    import json
    llm_payload = {
        "quantitative_metrics": summary,
        "raw_customer_reviews": raw_texts
    }
    
    ai_json = generate_feedback_insights(json.dumps(llm_payload), product.name)
    try:
        return json.loads(ai_json)
    except:
        return {"issue": "Data error", "recommendation": "Review backend logs.", "priority": "Medium"}

# Pydantic Schemas for Logistics
@app.get("/api/logistics/consumables")
def get_consumables():
    if not sf_manager:
        return []
    res = sf_manager.sf.query("SELECT Name, Stock__c, Daily_Usage__c, Cost__c, Status__c FROM Consumable__c")
    consumables = res.get('records', [])
    
    results = []
    for i, c in enumerate(consumables, start=1):
        try:
            stock = int(c.get('Stock__c', 0) or 0)
            daily = int(c.get('Daily_Usage__c', 0) or 0)
            cost = float(c.get('Cost__c', 0) or 0)
        except:
            stock, daily, cost = 0, 0, 0.0
            
        results.append({
            "id": i,
            "name": c.get('Name', 'Unknown'),
            "stock": stock,
            "daily_usage": daily,
            "cost": cost,
            "status": c.get('Status__c', 'Unknown')
        })
    return results

@app.get("/api/logistics/vendors/{product_id}")
def get_vendors(product_id: int, db: Session = Depends(get_db)):
    # Find all vendors that have supplied this product_id
    pos = db.query(models.PurchaseOrder).filter(models.PurchaseOrder.product_id == product_id).all()
    vendor_ids = list(set([po.vendor_id for po in pos]))
    
    vendors = db.query(models.Vendor).filter(models.Vendor.id.in_(vendor_ids)).all()
    
    results = []
    from sqlalchemy import func
    for v in vendors:
        stats = db.query(
            func.avg(models.PurchaseOrder.actual_delivery_days).label('avg_days'),
            func.avg(models.PurchaseOrder.price_per_unit).label('avg_cost')
        ).filter(models.PurchaseOrder.vendor_id == v.id, models.PurchaseOrder.product_id == product_id).first()
        
        # If no explicit stats for this specific product, fallback to vendor averages
        if stats.avg_days is None:
            stats = db.query(
                func.avg(models.PurchaseOrder.actual_delivery_days).label('avg_days'),
                func.avg(models.PurchaseOrder.price_per_unit).label('avg_cost')
            ).filter(models.PurchaseOrder.vendor_id == v.id).first()
            
        results.append({
            "id": v.id,
            "name": v.name,
            "avg_delivery_days": round(float(stats.avg_days or 0), 1),
            "cost_per_shipment": round(float(stats.avg_cost or 0), 2),
            "reliability_score": v.rating * 20 # 4.5 * 20 = 90%
        })
    return results

@app.get("/api/logistics/{product_id}", response_model=List[LogisticsSchema])
def get_logistics(product_id: int):
    if not sf_manager:
        return []
    
    res = sf_manager.sf.query(f"SELECT Id, Product_Id__c, Delivery_Cost__c, Return_Cost__c, Processing_Time_Hours__c, Status__c, CreatedDate FROM Logistics__c WHERE Product_Id__c = {product_id}")
    logistics = res.get('records', [])
    
    results = []
    for i, l in enumerate(logistics, start=1):
        try:
            del_cost = float(l.get('Delivery_Cost__c', 0) or 0)
            ret_cost = float(l.get('Return_Cost__c', 0) or 0)
            proc_time = float(l.get('Processing_Time_Hours__c', 0) or 0)
        except:
            del_cost, ret_cost, proc_time = 0.0, 0.0, 0.0
            
        results.append({
            "id": i,
            "order_id": i, # Mocked
            "product_id": product_id,
            "delivery_cost": del_cost,
            "return_cost": ret_cost,
            "packaging_cost": 2.5, # Default since it wasn't pushed
            "processing_time_hours": proc_time,
            "status": l.get('Status__c', 'In Transit'),
            "created_at": l.get('CreatedDate', '')[:10] if l.get('CreatedDate') else "2026-06-01"
        })
    return results

@app.get("/api/logistics/summary/{product_id}")
def get_logistics_summary(product_id: int, db: Session = Depends(get_db)):
    from sqlalchemy import func
    stats = db.query(
        func.avg(models.Logistics.delivery_cost).label('avg_delivery'),
        func.avg(models.Logistics.return_cost).label('avg_return'),
        func.avg(models.Logistics.processing_time_hours).label('avg_proc_time'),
        func.sum(models.Logistics.delivery_cost + models.Logistics.return_cost + models.Logistics.packaging_cost).label('total_cost')
    ).filter(models.Logistics.product_id == product_id).first()
    
    return {
        "avg_delivery_cost": round(float(stats.avg_delivery or 0), 2),
        "delivery_trend": 5.2,
        "avg_return_cost": round(float(stats.avg_return or 0), 2),
        "return_trend": -2.1,
        "avg_processing_time": round(float(stats.avg_proc_time or 0), 1),
        "processing_trend": 1.5,
        "total_logistics_cost": round(float(stats.total_cost or 0), 2),
        "total_trend": 8.4
    }


@app.get("/api/logistics/intelligence/{product_id}")
def get_logistics_intelligence(product_id: int, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        return {"error": "Product not found"}
        
    summary = get_logistics_summary(product_id, db)
    
    sales = db.query(models.SalesHistory).filter(models.SalesHistory.product_id == product_id).all()
    total_sales_qty = sum([s.units_sold for s in sales])
    revenue = total_sales_qty * product.price
    base_cost = total_sales_qty * (product.price * 0.6)
    profit_before_logs = revenue - base_cost
    profit = profit_before_logs - summary["total_logistics_cost"]
    
    cvp_insight = "Healthy profitability."
    if summary["total_logistics_cost"] > profit_before_logs * 0.4:
         cvp_insight = "Low profitability due to high logistics cost."
         
    cost_vs_profit = {
        "product": product.name,
        "profit": round(profit, 2),
        "logistics_cost": summary["total_logistics_cost"],
        "insight": cvp_insight
    }
    
    ds_issue = "Normal stock velocity."
    ds_recommendation = "Maintain current restock cycle."
    if product.stock > 50 and total_sales_qty < 10:
        ds_issue = "Dead stock."
        ds_recommendation = "Run discount campaign."
        
    dead_stock = {
        "product": product.name,
        "issue": ds_issue,
        "recommendation": ds_recommendation
    }
    
    pt_insight = "Processing time is optimal."
    if summary["avg_processing_time"] > 36:
        pt_insight = "Processing time is high."
        
    processing_time = {
        "avg_processing_time": summary["avg_processing_time"],
        "insight": pt_insight
    }
    
    stats = db.query(models.Logistics).filter(models.Logistics.product_id == product_id).all()
    total_pkg = sum([s.packaging_cost for s in stats]) if stats else 0
    total_delivery = sum([s.delivery_cost for s in stats]) if stats else 0
    total_returns = sum([s.return_cost for s in stats]) if stats else 0
    avg_pkg = total_pkg / len(stats) if stats else 0
    
    cost_breakdown = {
        "delivery_total": total_delivery,
        "packaging_total": total_pkg,
        "return_total": total_returns,
        "cost_per_shipment": round((total_delivery + total_pkg + total_returns) / max(1, len(stats)), 2),
        "insight": f"Returns contribute {round((total_returns / max(1, summary['total_logistics_cost'])) * 100, 1)}% of total logistics cost."
    }
    
    pkg_suggestion = "Current packaging efficient."
    savings = 0
    if avg_pkg > 30:
        pkg_suggestion = "Reduce packaging size."
        savings = round(avg_pkg * 0.3, 2)
        
    packaging = {
        "suggestion": pkg_suggestion,
        "expected_savings": f"₹{savings} per order"
    }
    
    import json
    llm_payload = {
        "cost_vs_profit": cost_vs_profit,
        "cost_breakdown": cost_breakdown,
        "processing_time": processing_time,
        "packaging": packaging
    }
    ai_insight_str = generate_logistics_insights(json.dumps(llm_payload), product.name)
    try:
        ai_insight = json.loads(ai_insight_str)
    except:
        ai_insight = {
            "master_insight": {
                "key_issue": "Pipeline error",
                "profit_impact": "Unknown",
                "root_cause": "JSON Parsing failure",
                "recommended_action": "Check API logs"
            },
            "intelligence": {
                "priority": "Medium",
                "key_finding": "Error",
                "secondary_observations": "-",
                "recommendation": "-"
            }
        }
        
    return {
        "cost_vs_profit": cost_vs_profit,
        "cost_breakdown": cost_breakdown,
        "dead_stock": dead_stock,
        "processing_time": processing_time,
        "packaging": packaging,
        "ai_insight": ai_insight
    }

@app.get("/api/product-health/{product_id}")
def get_product_health(product_id: int, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        return {"error": "Product not found"}

    import json
    
    # Stock
    sales = db.query(models.SalesHistory).filter(models.SalesHistory.product_id == product_id).all()
    total_sales = sum([s.units_sold for s in sales])
    
    # Returns
    returns = db.query(models.Return).filter(models.Return.product_id == product_id).all()
    total_returns = len(returns)
    return_loss = sum([r.loss_bear for r in returns if r.loss_bear])
    
    # Logistics
    from sqlalchemy import func
    log_stats = db.query(
        func.avg(models.Logistics.processing_time_hours).label('avg_proc_time'),
        func.avg(models.Logistics.delivery_cost).label('avg_delivery')
    ).filter(models.Logistics.product_id == product_id).first()

@app.post("/api/salesforce/crud", tags=["Salesforce OpenAPI"])
def universal_salesforce_crud(req: UniversalCRUDRequest):
    if not sf_manager:
        return {"error": "Salesforce is not connected."}
        
    action = req.action.upper()
    
    try:
        from seed_data import SessionLocal
        import models
        db = SessionLocal()
        
        if action == "CREATE":
            if not req.data:
                return {"status": "error", "message": "Data payload required for CREATE"}
            record_id = sf_manager.create_record(req.object_name, req.data)
            if record_id:
                if req.object_name == "Account":
                    acc_num = req.data.get("AccountNumber")
                    if not acc_num:
                        max_vendor = db.query(models.Vendor).order_by(models.Vendor.id.desc()).first()
                        acc_num = str((max_vendor.id if max_vendor else 0) + 1)
                        sf_manager.update_record("Account", record_id, {"AccountNumber": acc_num})
                    
                    # Also write to local DB
                    new_vendor = models.Vendor(
                        id=int(acc_num),
                        name=req.data.get("Name", "Unknown"),
                        price=500.0,
                        delivery_time="3-5 days",
                        rating=4.0
                    )
                    db.add(new_vendor)
                    db.commit()
                return {"status": "success", "id": record_id, "message": f"Successfully created {req.object_name}."}
            return {"status": "error", "message": f"Failed to create {req.object_name}."}
            
        elif action == "READ":
            if not req.record_id:
                return {"status": "error", "message": "record_id required for READ"}
            record = sf_manager.get_record(req.object_name, req.record_id)
            if record:
                return {"status": "success", "data": record}
            return {"status": "error", "message": f"Failed to find {req.object_name} with ID {req.record_id}."}
            
        elif action == "QUERY":
            if not req.data or "query" not in req.data:
                return {"status": "error", "message": "SOQL 'query' string required in data payload for QUERY action."}
            soql_query = req.data["query"]
            res = sf_manager.sf.query(soql_query)
            return {"status": "success", "data": res.get("records", [])}
            
        elif action == "UPDATE":
            if not req.record_id or not req.data:
                return {"status": "error", "message": "record_id and data payload required for UPDATE"}
            success = sf_manager.update_record(req.object_name, req.record_id, req.data)
            if success:
                if req.object_name == "Account":
                    record = sf_manager.get_record("Account", req.record_id, fields=["AccountNumber", "Name"])
                    if record and record.get("AccountNumber"):
                        vendor = db.query(models.Vendor).filter(models.Vendor.id == int(record["AccountNumber"])).first()
                        if vendor and "Name" in req.data:
                            vendor.name = req.data["Name"]
                            db.commit()
                return {"status": "success", "message": f"Successfully updated {req.object_name}."}
            return {"status": "error", "message": f"Failed to update {req.object_name}."}
            
        elif action == "DELETE":
            if not req.record_id:
                return {"status": "error", "message": "record_id required for DELETE"}
            
            local_vendor_id = None
            if req.object_name == "Account":
                record = sf_manager.get_record("Account", req.record_id, fields=["AccountNumber"])
                if record and record.get("AccountNumber"):
                    local_vendor_id = int(record["AccountNumber"])
                    
            success = sf_manager.delete_record(req.object_name, req.record_id)
            if success:
                if local_vendor_id is not None:
                    vendor = db.query(models.Vendor).filter(models.Vendor.id == local_vendor_id).first()
                    if vendor:
                        db.delete(vendor)
                        db.commit()
                return {"status": "success", "message": f"Successfully deleted {req.object_name}."}
            return {"status": "error", "message": f"Failed to delete {req.object_name}."}
            
        else:
            return {"status": "error", "message": f"Invalid action: {action}"}
            
    except Exception as e:
        return {"status": "error", "message": str(e)}
    
    # Feedback
    feedback = db.query(models.Feedback).filter(models.Feedback.product_id == product_id).all()
    avg_rating = sum([f.rating for f in feedback]) / max(1, len(feedback))
    
    # Campaigns
    campaign = db.query(models.Campaign).filter(models.Campaign.status == "Active").first()
    
    payload = {
        "inventory": {"stock": product.stock, "30d_sales": total_sales},
        "returns": {"amount": total_returns, "loss": round(return_loss, 2)},
        "logistics": {"avg_processing_time": round(float(log_stats.avg_proc_time or 0), 1)},
        "feedback": {"avg_rating": round(avg_rating, 1)},
        "marketing": {"active_discount": campaign.discount if campaign else 0}
    }
    
    health_str = generate_product_health_insights(json.dumps(payload), product.name)
    try:
        return json.loads(health_str)
    except:
        return {"health_score": 50, "status": "Unknown", "top_issue": "Error parsing output", "actionable_recommendation": "Check logs"}

@app.get("/api/campaigns", response_model=List[CampaignSchema])
def get_campaigns():
    """Returns all marketing campaigns from Salesforce."""
    if not sf_manager:
        return []
    res = sf_manager.sf.query("SELECT Id, Name, IsActive, StartDate, EndDate, ExpectedRevenue FROM Campaign")
    campaigns = res.get('records', [])
    
    results = []
    for i, c in enumerate(campaigns, start=1):
        try:
            rev = float(c.get('ExpectedRevenue', 0) or 0)
        except:
            rev = 0.0
            
        results.append(CampaignSchema(
            id=i,
            name=c.get('Name', 'Unknown'),
            discount=15.0, # Mocked as not standard
            start_date=c.get('StartDate', '')[:10] if c.get('StartDate') else "2026-06-01",
            end_date=c.get('EndDate', '')[:10] if c.get('EndDate') else "2026-06-10",
            status="Active" if c.get('IsActive') else "Planned",
            revenue_impact=rev,
            profit_impact=rev * 0.4,
            units_sold=int(rev / 50.0)
        ))
    return results

@app.post("/api/campaigns/simulate")
def simulate_campaign(req: CampaignSimulationRequest):
    """
    Simulates the financial impact of a campaign discount using elasticity logic.
    """
    from services import simulate_campaign_impact
    result = simulate_campaign_impact(req.discount_percent)
    return result

@app.post("/api/campaigns/launch")
def launch_campaign(req: CampaignSimulationRequest, db: Session = Depends(get_db)):
    from services import simulate_campaign_impact
    import datetime
    
    sim = simulate_campaign_impact(req.discount_percent)
    
    # 3 days duration as recommended in UI
    start_dt = datetime.datetime.now()
    end_dt = start_dt + datetime.timedelta(days=3)
    
    new_campaign = models.Campaign(
        name="AI Flash Sale",
        discount=req.discount_percent,
        start_date=start_dt.strftime("%Y-%m-%d"),
        end_date=end_dt.strftime("%Y-%m-%d"),
        status="Active",
        revenue_impact=sim["revenue_projection"],
        profit_impact=sim["profit_projection"],
        units_sold=sim["units_sold"]
    )
    db.add(new_campaign)
    db.commit()
    return {"status": "success", "message": "Campaign officially launched."}

@app.put("/api/campaigns/{id}/toggle")
def toggle_campaign_status(id: int, db: Session = Depends(get_db)):
    campaign = db.query(models.Campaign).filter(models.Campaign.id == id).first()
    if not campaign:
        return {"error": "Campaign not found"}
    
    if campaign.status == "Active" or campaign.status == "Ending Soon":
        campaign.status = "Paused"
    elif campaign.status == "Paused":
        campaign.status = "Active"
        
    db.commit()
    return {"status": "success", "new_status": campaign.status}

@app.put("/api/campaigns/{id}")
def edit_campaign(id: int, req: CampaignEditRequest, db: Session = Depends(get_db)):
    campaign = db.query(models.Campaign).filter(models.Campaign.id == id).first()
    if not campaign:
        return {"error": "Campaign not found"}
        
    campaign.name = req.name
    campaign.discount = req.discount
    
    # Recalculate impact roughly based on new discount
    from services import simulate_campaign_impact
    sim = simulate_campaign_impact(req.discount)
    campaign.revenue_impact = sim["revenue_projection"]
    campaign.profit_impact = sim["profit_projection"]
    campaign.units_sold = sim["units_sold"]
    
    db.commit()
    return {"status": "success"}

@app.post("/api/campaigns/dispatch")
def dispatch_campaign_offer(req: DispatchOfferRequest):
    import os
    sender = os.environ.get("EMAIL_SENDER")
    password = os.environ.get("EMAIL_PASSWORD")
    
    if not sender or not password:
        return {"status": "error", "message": "Email credentials not configured in backend."}
        
    try:
        msg = MIMEMultipart('related')
        msg['Subject'] = f"Exclusive Offer: {req.offer_title}"
        msg['From'] = sender
        msg['To'] = sender  # Sending to self as per requirements
        
        # HTML body
        html = f"""
        <html>
          <body style="font-family: Arial, sans-serif; color: #333;">
            <h2>Hello from Inventory AI Hub!</h2>
            <p><strong>Target Segment:</strong> {req.segment}</p>
            <hr>
            <p style="font-size: 16px; line-height: 1.5;">{req.message.replace(chr(10), '<br>')}</p>
            <br>
            <div style="text-align: center;">
                <img src="cid:offer_image" alt="Special Offer" style="max-width: 100%; height: auto; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
            </div>
            <br>
            <p style="font-size: 12px; color: #888; text-align: center;">This email was sent via Inventory AI Hub Targeted Offer Generator.</p>
          </body>
        </html>
        """
        msg.attach(MIMEText(html, 'html'))
        
        # Attach image
        BASE_DIR = os.path.dirname(os.path.abspath(__file__))
        filename = req.image_url.split("/")[-1]
        filepath = os.path.join(BASE_DIR, "data", "images", filename)
        
        if os.path.exists(filepath):
            with open(filepath, 'rb') as f:
                img = MIMEImage(f.read())
                img.add_header('Content-ID', '<offer_image>')
                msg.attach(img)
                
        server = smtplib.SMTP('smtp.gmail.com', 587)
        server.starttls()
        server.login(sender, password)
        server.send_message(msg)
        server.quit()
        
        return {"status": "success"}
    except Exception as e:
        import traceback
        traceback.print_exc()
        return {"status": "error", "message": str(e)}

@app.post("/api/generate-ad-image")
def generate_ad_image_endpoint(req: AdImageRequest):
    from image_service import generate_ad_image
    return generate_ad_image(req.prompt, req.title, req.offer_type, req.offer_value, req.segment)

@app.get("/api/images/history")
def get_image_history_endpoint():
    from image_service import get_image_history
    return {"status": "success", "history": get_image_history()}

@app.post("/api/agent/chat")
def agent_chat_endpoint(req: AgentChatRequest):
    import os
    import json
    from openai import AzureOpenAI
    
    endpoint = os.environ.get("AZURE_OPENAI_ENDPOINT", "").rstrip("/")
    api_key = os.environ.get("AZURE_AI_PROJECT_KEY") or os.environ.get("AZURE_OPENAI_API_KEY")
    api_version = os.environ.get("AZURE_OPENAI_API_VERSION", "2024-02-15-preview")
    deployment = os.environ.get("AZURE_LLM_DEPLOYMENT", "gpt-4o-mini")
    
    if not endpoint or not api_key:
        return {"response": "Error: Azure OpenAI API keys are not configured in the backend."}
        
    client = AzureOpenAI(
        azure_endpoint=endpoint,
        api_key=api_key,
        api_version=api_version
    )
    
    system_prompt = """You are a Master Database Administrator for a Seller Management platform. You have a Universal CRUD tool that allows you to Create, Read, Update, Delete, and QUERY data across 11 Salesforce tables. When the user asks you to manage data, automatically figure out the correct table and execute the operation.

DATABASE SCHEMA & EXACT API FIELD NAMES:
When executing SOQL QUERY actions, strictly use the following mapping:

1. Product Table
- Object API Name: `Product2`
- Available Fields: `Name`

2. Vendor Table
- Object API Name: `Account`
- Available Fields: `Name`, `Description`, `Phone`, `Industry`, `AccountNumber`

3. Purchase Orders Table
- Object API Name: `Purchase_Order__c`
- Available Fields: `Product_Id__c`, `Vendor_Id__c`, `Order_Date__c`, `Quantity__c`, `Price_Per_Unit__c`, `Status__c`

4. Other Objects
- Use the standard `Campaign` object (not Campaign__c) for campaigns.
- Use `Local_Order__c`, `Sales_History__c`, `Return__c`, `Feedback__c`, `Logistics__c`, and `Consumable__c` for other operations.

DATA MAPPING RULES (CRITICAL):
Because this is a synced integration environment, Product IDs are mapped numerically:
- "Headphones" corresponds to `Product_Id__c = 1`
- "Office Chair" corresponds to `Product_Id__c = 2`
- "Mobile Phone" corresponds to `Product_Id__c = 3`

Vendor Mappings:
Vendors are linked via `AccountNumber`.

Example: If the user asks for the Vendor of "Headphones":
1. You know Headphones is Product_Id__c = 1.
2. Query the Purchase Orders using: SELECT Vendor_Id__c FROM Purchase_Order__c WHERE Product_Id__c = 1
3. Take the returned Vendor_Id__c (for example, 2), and then query the exact Vendor details using: SELECT Id, Name, Phone FROM Account WHERE AccountNumber = '2'

HOW TO USE THE UNIVERSAL CRUD TOOL:
1. For lookups: Use action="QUERY" and pass raw SOQL in `data={"query": "SELECT..."}`.
2. For editing (UPDATE/DELETE/CREATE): YOU CANNOT USE SOQL! Salesforce SOQL does not support UPDATE statements.
3. If you need to update a record (e.g. Account), you MUST first QUERY it to find its Salesforce `Id` (e.g. `001g5...`).
4. Once you have the Salesforce `Id`, call the tool with action="UPDATE", object_name="Account", record_id="001g5...", and data={"Description": "New Value"}.
"""

    tools = [
        {
            "type": "function",
            "function": {
                "name": "execute_salesforce_crud",
                "description": "Performs a Create, Read, Update, Delete, or generic SOQL Query operation on any specified Salesforce object.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "action": {
                            "type": "string",
                            "enum": ["CREATE", "READ", "UPDATE", "DELETE", "QUERY"],
                            "description": "The type of operation to perform. Use QUERY to run a raw SOQL query."
                        },
                        "object_name": {
                            "type": "string",
                            "description": "The exact API name of the Salesforce object (e.g., 'Account', 'Product2')."
                        },
                        "record_id": {
                            "type": "string",
                            "description": "The Salesforce Record ID. Required for READ, UPDATE, and DELETE actions."
                        },
                        "data": {
                            "type": "object",
                            "description": "For CREATE/UPDATE: A dictionary of fields. For QUERY: A dictionary containing exactly one key 'query' whose value is a valid Salesforce SOQL string."
                        }
                    },
                    "required": ["action", "object_name"]
                }
            }
        }
    ]

    messages = [{"role": "system", "content": system_prompt}]
    
    for msg in req.messages:
        # Ignore tool messages from frontend state to prevent strict API validation errors, only pass user/assistant
        if msg.get("role") in ["user", "assistant"]:
            messages.append({"role": msg["role"], "content": msg["content"]})
    
    try:
        max_iterations = 5
        iteration = 0
        
        while iteration < max_iterations:
            iteration += 1
            response = client.chat.completions.create(
                model=deployment,
                messages=messages,
                tools=tools,
                tool_choice="auto"
            )
            
            response_message = response.choices[0].message
            
            msg_dict = {"role": response_message.role, "content": response_message.content}
            if response_message.tool_calls:
                msg_dict["tool_calls"] = []
                for t in response_message.tool_calls:
                    msg_dict["tool_calls"].append({
                        "id": t.id,
                        "type": "function",
                        "function": {
                            "name": t.function.name,
                            "arguments": t.function.arguments
                        }
                    })
            messages.append(msg_dict)
            
            if not response_message.tool_calls:
                return {"response": response_message.content}
                
            for tool_call in response_message.tool_calls:
                if tool_call.function.name == "execute_salesforce_crud":
                    function_args = json.loads(tool_call.function.arguments)
                    crud_req = UniversalCRUDRequest(
                        action=function_args.get("action"),
                        object_name=function_args.get("object_name"),
                        record_id=function_args.get("record_id"),
                        data=function_args.get("data")
                    )
                    
                    function_response = universal_salesforce_crud(crud_req)
                    
                    messages.append({
                        "tool_call_id": tool_call.id,
                        "role": "tool",
                        "name": "execute_salesforce_crud",
                        "content": json.dumps(function_response)
                    })
                    
        return {"response": "I reached the maximum number of backend actions allowed. Here is what I found so far: " + (response_message.content or "")}
            
    except Exception as e:
        import traceback
        traceback.print_exc()
        return {"response": f"An error occurred: {str(e)}"}
