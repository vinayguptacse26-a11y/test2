import csv
import os
import random
from datetime import datetime, timedelta
from sqlalchemy.orm import sessionmaker
from models import engine, Product, Order, PurchaseOrder, SalesHistory, Return, Campaign, Feedback, Logistics, Customer, Vendor, create_db

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def safe_float(val):
    try: return float(val) if val else None
    except: return None

def safe_int(val):
    try: return int(float(val)) if val else None
    except: return None

def seed():
    from services import calculate_fraud_score
    create_db()
    db = SessionLocal()

    base_dir = os.path.dirname(__file__)
    
    # 0. Mock Customers
    customers = [
        {"id": 1, "name": "Alice Johnson", "email": "alice@example.com"},
        {"id": 2, "name": "Bob Smith", "email": "bob@example.com"},
        {"id": 3, "name": "Charlie Davis", "email": "charlie@example.com"},
        {"id": 4, "name": "Diana Prince", "email": "diana@example.com"},
        {"id": 5, "name": "Ethan Hunt", "email": "ethan@example.com"}
    ]
    for c in customers:
        db.add(Customer(id=c["id"], name=c["name"], email=c["email"]))
    db.flush()
    

    po_path = os.path.join(base_dir, 'data', 'purchase_orders.csv')
    vendor_map = {}
    if os.path.exists(po_path):
        with open(po_path, newline='', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            for row in reader:
                vid = safe_int(row['vendor_id'])
                vname = row.get('vendor name ', '').strip()
                if vid and vid not in vendor_map:
                    vendor_map[vid] = vname
                    db.add(Vendor(id=vid, name=vname, rating=random.uniform(4.0, 5.0), delivery_reliability="High"))
    db.flush()

    products_path = os.path.join(base_dir, 'data', 'products.csv')
    if os.path.exists(products_path):
        with open(products_path, newline='', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            for row in reader:
                db.add(Product(
                    id=safe_int(row['product_id']),
                    name=row['name'],
                    category=row['category'],
                    brand=row['brand'],
                    price=safe_float(row['price']),
                    stock=safe_int(row['stock'])
                ))

    # 2. Orders
    orders_path = os.path.join(base_dir, 'data', 'orders.csv')
    valid_order_ids = []
    if os.path.exists(orders_path):
        with open(orders_path, newline='', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            for row in reader:
                oid = safe_int(row['id'])
                db.add(Order(
                    id=oid,
                    product_id=safe_int(row['product_id']),
                    customer_id=random.choice(customers)["id"],
                    order_date=row['order_date'],
                    quantity=safe_int(row['quantity']),
                    status=row['status']
                ))
                if oid:
                    valid_order_ids.append(oid)
    db.flush()
                
    # 3. Purchase Orders
    if os.path.exists(po_path):
        with open(po_path, newline='', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            for row in reader:
                db.add(PurchaseOrder(
                    id=safe_int(row['id']),
                    product_id=safe_int(row['product_id']),
                    vendor_id=safe_int(row['vendor_id']),
                    order_date=row['order_date'],
                    quantity=safe_int(row['quantity']),
                    price_per_unit=safe_float(row['price_per_unit']),
                    total_cost=safe_float(row['total_cost']),
                    delivery_time=row['delivery_time'],
                    actual_delivery_days=safe_int(row['actual_delivery_days']),
                    status=row['status']
                ))

    # 4. Sales History
    sales_path = os.path.join(base_dir, 'data', 'sales_history_30days.csv')
    if os.path.exists(sales_path):
        with open(sales_path, newline='', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            for row in reader:
                db.add(SalesHistory(
                    id=safe_int(row['id']),
                    product_id=safe_int(row['product_id']),
                    date=row['date'],
                    units_sold=safe_int(row['units_sold'])
                ))

    # 5. Returns
    returns_path = os.path.join(base_dir, 'data', 'returns.csv')
    if os.path.exists(returns_path):
        with open(returns_path, newline='', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            for row in reader:
                profit = safe_float(row['profit']) or 0.0
                loss_bear = safe_float(row['loss_bear']) or 0.0
                return_frequency = random.randint(1, 8)
                days_to_return = random.randint(1, 30)
                is_repeat_reason = random.choice([True, False])
                loss_ratio = loss_bear / profit if profit > 0 else 0
                product_price = random.uniform(500, 4000)
                
                score, flag = calculate_fraud_score(
                    return_frequency=return_frequency,
                    product_price=product_price,
                    is_repeat_reason=is_repeat_reason,
                    days_to_return=days_to_return,
                    loss_ratio=loss_ratio
                )
                
                db.add(Return(
                    id=safe_int(row['id']),
                    order_id=random.choice(valid_order_ids) if valid_order_ids else 1000,
                    customer_id=random.choice(customers)["id"],
                    product_id=safe_int(row['product_id']),
                    product_name=row['product_name'],
                    reason=row['reason'],
                    profit=profit,
                    loss_bear=loss_bear,
                    fraud_score=score,
                    fraud_flag=flag,
                    return_frequency=return_frequency,
                    days_to_return=days_to_return
                ))

        # Explicitly inject a guaranteed High-Risk Return for testing
        db.add(Return(
            order_id=random.choice(valid_order_ids) if valid_order_ids else 1000,
            customer_id=customers[0]["id"],
            product_id=1,
            product_name="PlayStation 5 Console",
            reason="Box arrived completely empty",
            profit=5000.0,
            loss_bear=5000.0,
            fraud_score=95,
            fraud_flag="High",
            return_frequency=8,
            days_to_return=1
        ))

    # 6. Feedbacks (Mock Generated)
    product_reviews_map = {
        1: [
            ("Great sound quality but arrived two days late.", "delivery", 3),
            ("Amazing bass, very fast shipping!", "delivery", 5),
            ("Left earbud stopped working after a week.", "quality", 1),
            ("Noise cancelling is decent for the price.", "general", 4),
            ("Too expensive for audio gear of this level.", "price", 2)
        ],
        2: [
            ("Super comfortable seat but the armrest broke easily.", "quality", 2),
            ("Assembly was hard, but once built it is great.", "general", 4),
            ("Delivery driver dropped the box and scratched the leg.", "delivery", 2),
            ("Ergonomically perfect for long coding sessions.", "quality", 5),
            ("Not worth the premium price tag. Material feels cheap.", "price", 2)
        ],
        3: [
            ("The battery life is amazing but shipping took a week.", "delivery", 4),
            ("Screen shattered immediately after a minor drop, fragile glass.", "quality", 1),
            ("Camera is exceptional, fully justified price.", "price", 5),
            ("Overheats when running heavy games for too long.", "quality", 2),
            ("Arrived exactly on time, phone works smooth.", "delivery", 5)
        ]
    }
    
    for prod_id, review_list in product_reviews_map.items():
        for _ in range(4): # create multiple passes for more volume
            for review in review_list:
                rating = review[2]
                if rating >= 4:
                    sentiment = "positive"
                elif rating == 3:
                    sentiment = "neutral"
                else:
                    sentiment = "negative"
                    
                date = datetime.now() - timedelta(days=random.randint(1, 30))
                
                db.add(Feedback(
                    product_id=prod_id,
                    customer_id=random.choice(customers)["id"],
                    rating=rating,
                    review_text=review[0],
                    sentiment=sentiment,
                    category=review[1],
                    created_at=date.strftime("%Y-%m-%d")
                ))

    db.flush()
    # 7. Logistics (Mock Generated based on Products for richer graph data)
    products = db.query(Product).all()
    
    for p in products:
        # Generate 15 logistics entries per product to make the graphs look great
        for i in range(15):
            delivery_cost = float(random.randint(50, 150))
            packaging_cost = float(random.randint(10, 40))
            processing_hours = float(random.randint(12, 48))
            
            # 15% chance to be returned
            is_returned = random.random() > 0.85
            return_cost = float(random.randint(50, 150)) if is_returned else 0.0
            status_val = "returned" if is_returned else ("delivered" if random.random() > 0.1 else "shipped")
            
            # Distribute dates evenly over the last 30 days
            days_ago = 30 - (i * 2 + random.randint(0, 1))
            date_str = (datetime.now() - timedelta(days=max(0, days_ago))).strftime("%Y-%m-%d %H:%M:%S")
            
            db.add(Logistics(
                order_id=random.choice(valid_order_ids) if valid_order_ids else 1000,
                product_id=p.id,
                delivery_cost=delivery_cost,
                return_cost=return_cost,
                packaging_cost=packaging_cost,
                processing_time_hours=processing_hours,
                status=status_val,
                created_at=date_str
            ))

    # 8. Campaigns (Mock Marketing Data)
    campaigns = [
        # Active Campaigns
        Campaign(name="Summer Tech Sale", discount=15.0, start_date=(datetime.now() - timedelta(days=2)).strftime("%Y-%m-%d"), end_date=(datetime.now() + timedelta(days=5)).strftime("%Y-%m-%d"), status="Active", revenue_impact=125000.0, profit_impact=15000.0, units_sold=450),
        Campaign(name="Weekend Clearance", discount=25.0, start_date=(datetime.now() - timedelta(days=1)).strftime("%Y-%m-%d"), end_date=(datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d"), status="Ending Soon", revenue_impact=85000.0, profit_impact=-5000.0, units_sold=320),
        
        # Past Campaigns
        Campaign(name="Black Friday", discount=30.0, start_date="2025-11-20", end_date="2025-11-30", status="Completed", revenue_impact=850000.0, profit_impact=-120000.0, units_sold=3500),
        Campaign(name="Back to School", discount=10.0, start_date="2025-08-15", end_date="2025-09-05", status="Completed", revenue_impact=420000.0, profit_impact=85000.0, units_sold=1200),
        Campaign(name="Spring Flash Sale", discount=20.0, start_date="2026-03-01", end_date="2026-03-03", status="Completed", revenue_impact=150000.0, profit_impact=10000.0, units_sold=600)
    ]
    for camp in campaigns:
        db.add(camp)

    # 9. Consumables (Packaging)
    from models import Consumable
    consumables = [
        Consumable(name="Cardboard Box (Small)", stock=150, daily_usage=12.5, cost=15.0, status="Low Stock"),
        Consumable(name="Cardboard Box (Large)", stock=450, daily_usage=8.0, cost=25.0, status="In Stock"),
        Consumable(name="Packing Tape (Rolls)", stock=8, daily_usage=1.5, cost=45.0, status="Reorder Needed"),
        Consumable(name="Bubble Wrap (Meters)", stock=1200, daily_usage=55.0, cost=5.0, status="In Stock"),
        Consumable(name="Shipping Labels", stock=3000, daily_usage=120.0, cost=2.0, status="In Stock")
    ]
    for cons in consumables:
        db.add(cons)

    db.commit()
    db.close()
    print("Database seeded completely utilizing Unified Models!")

if __name__ == "__main__":
    seed()
