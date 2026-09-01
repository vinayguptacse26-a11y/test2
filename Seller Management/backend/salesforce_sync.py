import os
from sqlalchemy.orm import sessionmaker
from models import engine, Vendor, Customer, Product, Order
from salesforce_adapter import SalesforceManager

# Setup Salesforce credentials (from user snippet)
import os
from dotenv import load_dotenv

load_dotenv()

SF_USERNAME = os.getenv('SF_USERNAME')
SF_PASSWORD = os.getenv('SF_PASSWORD')
SF_SECURITY_TOKEN = os.getenv('SF_SECURITY_TOKEN')

def sync_data():
    print("Starting sync process...")
    
    # 1. Instantiate the Manager
    try:
        sf_manager = SalesforceManager(SF_USERNAME, SF_PASSWORD, SF_SECURITY_TOKEN)
    except Exception as e:
        print("Failed to initialize Salesforce Manager. Aborting sync.")
        return

    # 2. Connect to local database
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = SessionLocal()

    print("\n--- SYNCING VENDORS (To Accounts) ---")
    vendors = db.query(Vendor).all()
    for vendor in vendors:
        account_data = {
            'Name': vendor.name,
            'Description': f"Rating: {vendor.rating}, Reliability: {vendor.delivery_reliability}"
        }
        sf_manager.create_record("Account", account_data)

    print("\n--- SYNCING CUSTOMERS (To Contacts) ---")
    customers = db.query(Customer).all()
    for customer in customers:
        # Standard Contact requires LastName. We'll split the name or use the whole name.
        name_parts = customer.name.split(" ", 1)
        first_name = name_parts[0] if len(name_parts) > 1 else ""
        last_name = name_parts[1] if len(name_parts) > 1 else customer.name
        
        contact_data = {
            'FirstName': first_name,
            'LastName': last_name,
            'Email': customer.email
        }
        sf_manager.create_record("Contact", contact_data)

    print("\n--- SYNCING PRODUCTS (To Product2) ---")
    products = db.query(Product).all()
    for product in products:
        product_data = {
            'Name': product.name,
            'Family': product.category,
            'Description': f"Brand: {product.brand}, Stock: {product.stock}",
            'IsActive': True
        }
        sf_manager.create_record("Product2", product_data)

    # Orders are more complex in Salesforce as they require Accounts/Contracts, etc.
    print("\n--- SYNCING ORDERS ---")
    print("Skipping Orders for now: Salesforce standard 'Order' object requires Contracts and Pricebooks to be set up first. It is recommended to create a custom object (e.g., Local_Order__c) for simpler mapping in Phase 2.")

    db.close()
    print("\nSync completed successfully.")

if __name__ == "__main__":
    sync_data()
