import random
from datetime import datetime, timedelta
from seed_data import SessionLocal
import models
from salesforce_adapter import SalesforceManager

import os
from dotenv import load_dotenv

load_dotenv()

SF_USERNAME = os.getenv('SF_USERNAME')
SF_PASSWORD = os.getenv('SF_PASSWORD')
SF_SECURITY_TOKEN = os.getenv('SF_SECURITY_TOKEN')

def generate():
    print("Connecting to Salesforce...")
    sf_manager = SalesforceManager(SF_USERNAME, SF_PASSWORD, SF_SECURITY_TOKEN)
    db = SessionLocal()
    
    db_customers = db.query(models.Customer).all()
    cust_ids = [c.id for c in db_customers] if db_customers else [1,2,3,4,5]

    review_templates = [
        ("Good product for the price, but shipping was a bit slow.", "delivery", 3),
        ("Excellent quality, exactly as described!", "quality", 5),
        ("Broke after 2 uses, very disappointed.", "quality", 1),
        ("Too expensive for what it is, but it works.", "price", 3),
        ("Amazing customer support and fast delivery.", "delivery", 5),
        ("It's okay, nothing special but gets the job done.", "general", 3),
        ("Premium feel, definitely worth the money.", "price", 5)
    ]
    
    success_count = 0
    print("Generating and syncing feedback for products 4 through 10...")
    # Generate for products 4 to 10
    for prod_id in range(4, 11):
        for _ in range(10): # 10 reviews per product
            review = random.choice(review_templates)
            rating = review[2]
            
            if rating > 1 and random.random() > 0.8:
                rating -= 1
            if rating < 5 and random.random() > 0.8:
                rating += 1

            if rating >= 4:
                sentiment = "positive"
            elif rating == 3:
                sentiment = "neutral"
            else:
                sentiment = "negative"
                
            date = datetime.now() - timedelta(days=random.randint(1, 30))
            
            new_f = models.Feedback(
                product_id=prod_id,
                customer_id=random.choice(cust_ids),
                rating=rating,
                review_text=review[0],
                sentiment=sentiment,
                category=review[1],
                created_at=date.strftime("%Y-%m-%d")
            )
            db.add(new_f)
            
            sf_data = {
                "Product_Id__c": prod_id,
                "Customer_Id__c": new_f.customer_id,
                "Rating__c": rating,
                "Review_Text__c": review[0],
                "Sentiment__c": sentiment,
                "Category__c": review[1]
            }
            try:
                res = sf_manager.create_record("Feedback__c", sf_data)
                if res:
                    success_count += 1
            except Exception as e:
                print(f"Failed to sync to SF: {e}")

    db.commit()
    print(f"Successfully generated and synced {success_count} new feedback records for products 4-10!")

if __name__ == '__main__':
    generate()
