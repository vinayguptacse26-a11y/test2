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

def map_vendors():
    sf = SalesforceManager(SF_USERNAME, SF_PASSWORD, SF_SECURITY_TOKEN)
    db = SessionLocal()
    vendors = db.query(models.Vendor).order_by(models.Vendor.id).all()
    
    # We will search for the Account by name and update its AccountNumber
    for v in vendors:
        res = sf.sf.query(f"SELECT Id, Name FROM Account WHERE Name = '{v.name}' LIMIT 1")
        records = res.get("records", [])
        if records:
            acc_id = records[0]["Id"]
            sf.sf.Account.update(acc_id, {"AccountNumber": str(v.id)})
            print(f"Updated {v.name} with AccountNumber {v.id}")
        else:
            print(f"Could not find {v.name} in Salesforce to update.")

if __name__ == '__main__':
    map_vendors()
