import os
from sqlalchemy.orm import sessionmaker
from models import engine, Order, PurchaseOrder, SalesHistory, Return, Campaign, Feedback, Logistics, Consumable
from salesforce_adapter import SalesforceManager

# Setup Salesforce credentials
import os
from dotenv import load_dotenv

load_dotenv()

SF_USERNAME = os.getenv('SF_USERNAME')
SF_PASSWORD = os.getenv('SF_PASSWORD')
SF_SECURITY_TOKEN = os.getenv('SF_SECURITY_TOKEN')

def sync_data_phase2():
    print("Starting Phase 2 sync process (Custom Objects)...")
    
    try:
        sf_manager = SalesforceManager(SF_USERNAME, SF_PASSWORD, SF_SECURITY_TOKEN)
    except Exception as e:
        print("Failed to initialize Salesforce Manager.")
        return

    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = SessionLocal()

    print("\n--- SYNCING ORDERS (To Local_Order__c) ---")
    orders = db.query(Order).all()
    for o in orders:
        data = {
            'Product_Id__c': o.product_id,
            'Customer_Id__c': o.customer_id,
            'Order_Date__c': str(o.order_date) if o.order_date else "",
            'Quantity__c': o.quantity,
            'Status__c': o.status
        }
        sf_manager.create_record("Local_Order__c", data)

    print("\n--- SYNCING PURCHASE ORDERS (To Purchase_Order__c) ---")
    pos = db.query(PurchaseOrder).all()
    for po in pos:
        data = {
            'Product_Id__c': po.product_id,
            'Vendor_Id__c': po.vendor_id,
            'Order_Date__c': str(po.order_date) if po.order_date else "",
            'Quantity__c': po.quantity,
            'Price_Per_Unit__c': po.price_per_unit,
            'Status__c': po.status
        }
        sf_manager.create_record("Purchase_Order__c", data)

    print("\n--- SYNCING SALES HISTORY (To Sales_History__c) ---")
    sales = db.query(SalesHistory).all()
    for s in sales:
        data = {
            'Product_Id__c': s.product_id,
            'Date__c': str(s.date) if s.date else "",
            'Units_Sold__c': s.units_sold
        }
        sf_manager.create_record("Sales_History__c", data)

    print("\n--- SYNCING RETURNS (To Return__c) ---")
    returns = db.query(Return).all()
    for r in returns:
        data = {
            'Customer_Id__c': r.customer_id,
            'Product_Id__c': r.product_id,
            'Reason__c': str(r.reason) if r.reason else "",
            'Fraud_Score__c': r.fraud_score,
            'Fraud_Flag__c': r.fraud_flag
        }
        sf_manager.create_record("Return__c", data)

    print("\n--- SYNCING CAMPAIGNS (To Campaign) ---")
    campaigns = db.query(Campaign).all()
    for c in campaigns:
        # Standard object Campaign
        # Some standard fields might fail if not properly mapped, we use basic ones
        data = {
            'Name': c.name,
            'IsActive': True if c.status == 'Active' else False,
            'ExpectedRevenue': c.revenue_impact
        }
        if c.start_date: data['StartDate'] = c.start_date
        if c.end_date: data['EndDate'] = c.end_date
        
        sf_manager.create_record("Campaign", data)

    print("\n--- SYNCING FEEDBACK (To Feedback__c) ---")
    feedbacks = db.query(Feedback).all()
    for f in feedbacks:
        data = {
            'Product_Id__c': f.product_id,
            'Customer_Id__c': f.customer_id,
            'Rating__c': f.rating,
            'Review_Text__c': str(f.review_text)[:32000] if f.review_text else "",
            'Sentiment__c': f.sentiment,
            'Category__c': f.category
        }
        sf_manager.create_record("Feedback__c", data)

    print("\n--- SYNCING LOGISTICS (To Logistics__c) ---")
    logistics = db.query(Logistics).all()
    for l in logistics:
        data = {
            'Product_Id__c': l.product_id,
            'Delivery_Cost__c': l.delivery_cost,
            'Return_Cost__c': l.return_cost,
            'Processing_Time_Hours__c': l.processing_time_hours,
            'Status__c': l.status
        }
        sf_manager.create_record("Logistics__c", data)

    print("\n--- SYNCING CONSUMABLES (To Consumable__c) ---")
    consumables = db.query(Consumable).all()
    for con in consumables:
        data = {
            'Name': con.name,
            'Stock__c': con.stock,
            'Daily_Usage__c': con.daily_usage,
            'Cost__c': con.cost,
            'Status__c': con.status
        }
        sf_manager.create_record("Consumable__c", data)

    db.close()
    print("\nPhase 2 Sync completed successfully.")

if __name__ == "__main__":
    sync_data_phase2()
