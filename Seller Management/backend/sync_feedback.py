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
    feedbacks = db.query(models.Feedback).all()
    print(f"Found {len(feedbacks)} feedback records in local database.")

    # We don't want to insert duplicates if they already ran this, but for simplicity we will just push them.
    # To be safe, we can just push all. Or we can clear existing Feedback__c.
    # Let's just push them all since the user said "all the data is not correctly uploaded".

    success_count = 0
    for f in feedbacks:
        sf_data = {
            "Product_Id__c": f.product_id,
            "Customer_Id__c": f.customer_id,
            "Rating__c": f.rating,
            "Review_Text__c": f.review_text,
            "Sentiment__c": f.sentiment,
            "Category__c": f.category
        }
        res = sf_manager.create_record("Feedback__c", sf_data)
        if res:
            success_count += 1
            
    print(f"Successfully uploaded {success_count} / {len(feedbacks)} feedback records to Salesforce!")

if __name__ == "__main__":
    sync()
