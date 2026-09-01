import os
import sys

from seed_data import SessionLocal
import models
from salesforce_adapter import SalesforceManager

import os
from dotenv import load_dotenv

load_dotenv()

SF_USERNAME = os.getenv('SF_USERNAME')
SF_PASSWORD = os.getenv('SF_PASSWORD')
SF_SECURITY_TOKEN = os.getenv('SF_SECURITY_TOKEN')

def sync():
    print("Connecting to Salesforce...")
    try:
        sf_manager = SalesforceManager(SF_USERNAME, SF_PASSWORD, SF_SECURITY_TOKEN)
    except Exception as e:
        print(f"Salesforce connection failed: {e}")
        return

    print("Connecting to local database...")
    db = SessionLocal()
    pos = db.query(models.PurchaseOrder).all()
    print(f"Found {len(pos)} purchase orders in local database.")

    success_count = 0
    for po in pos:
        try:
            d, m, y = po.order_date.split("-")
            sf_date = f"{y}-{m}-{d}"
        except:
            sf_date = po.order_date
            
        sf_data = {
            "Product_Id__c": po.product_id,
            "Vendor_Id__c": po.vendor_id,
            "Order_Date__c": sf_date,
            "Quantity__c": po.quantity,
            "Price_Per_Unit__c": po.price_per_unit,
            "Status__c": po.status
        }
        try:
            res = sf_manager.create_record("Purchase_Order__c", sf_data)
            if res:
                success_count += 1
                print(f"Uploaded PO {po.id}")
        except Exception as e:
            print(f"Failed to upload PO {po.id}: {e}")
            
    print(f"Successfully uploaded {success_count} / {len(pos)} purchase orders to Salesforce!")

if __name__ == "__main__":
    sync()
