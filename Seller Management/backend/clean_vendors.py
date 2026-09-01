import time
from seed_data import SessionLocal
import models
from salesforce_adapter import SalesforceManager

import os
from dotenv import load_dotenv

load_dotenv()

SF_USERNAME = os.getenv('SF_USERNAME')
SF_PASSWORD = os.getenv('SF_PASSWORD')
SF_SECURITY_TOKEN = os.getenv('SF_SECURITY_TOKEN')

def clean_and_sync():
    sf = SalesforceManager(SF_USERNAME, SF_PASSWORD, SF_SECURITY_TOKEN)
    
    print("Fetching all Salesforce Accounts...")
    res = sf.sf.query("SELECT Id, Name FROM Account")
    accounts = res.get("records", [])
    
    print(f"Deleting {len(accounts)} Accounts from Salesforce...")
    for a in accounts:
        try:
            sf.sf.Account.delete(a["Id"])
            print(f"Deleted Account: {a['Name']}")
        except Exception as e:
            print(f"Failed to delete {a['Name']}: {e}")
            
    print("Fetching local vendors...")
    db = SessionLocal()
    vendors = db.query(models.Vendor).order_by(models.Vendor.id).all()
    
    print("Uploading local vendors to Salesforce...")
    for v in vendors:
        sf_data = {
            "Name": v.name,
            "Description": f"Rating: {v.rating}, Delivery: {v.delivery_reliability}"
        }
        try:
            sf.sf.Account.create(sf_data)
            print(f"Created Vendor: {v.name}")
        except Exception as e:
            print(f"Failed to create {v.name}: {e}")
            
    print("Sync complete!")

if __name__ == '__main__':
    clean_and_sync()
