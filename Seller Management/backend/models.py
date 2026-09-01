from sqlalchemy import Column, Integer, String, Float, create_engine
from sqlalchemy.orm import declarative_base
import datetime

Base = declarative_base()

class Customer(Base):
    __tablename__ = "customers"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    email = Column(String)

class Vendor(Base):
    __tablename__ = "vendors"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    rating = Column(Float, default=4.5)
    delivery_reliability = Column(String, default="High")

class Product(Base):
    __tablename__ = "products"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    category = Column(String)
    brand = Column(String)
    price = Column(Float)
    stock = Column(Integer)

class Order(Base):
    __tablename__ = "orders"
    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, index=True)
    customer_id = Column(Integer, index=True) # NEW
    campaign_id = Column(Integer, index=True, nullable=True) # NEW
    order_date = Column(String)
    quantity = Column(Integer)
    status = Column(String)

class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"
    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, index=True)
    vendor_id = Column(Integer, index=True)
    order_date = Column(String)
    quantity = Column(Integer)
    price_per_unit = Column(Float)
    total_cost = Column(Float)
    delivery_time = Column(String)
    actual_delivery_days = Column(Integer, nullable=True)
    status = Column(String)

class SalesHistory(Base):
    __tablename__ = "sales_history"
    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, index=True)
    date = Column(String)
    units_sold = Column(Integer)

class Return(Base):
    __tablename__ = "returns"
    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, index=True) # NEW
    customer_id = Column(Integer, index=True) # NEW
    product_id = Column(Integer, index=True)
    product_name = Column(String)
    reason = Column(String)
    profit = Column(Float)
    loss_bear = Column(Float)
    fraud_score = Column(Integer, default=0)
    fraud_flag = Column(String, default="Low")
    return_frequency = Column(Integer, default=1)
    days_to_return = Column(Integer, default=15)

# Database setup
DATABASE_URL = "sqlite:///./inventory.db"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})

def create_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

class Campaign(Base):
    __tablename__ = "campaigns"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    discount = Column(Float)
    start_date = Column(String)
    end_date = Column(String)
    status = Column(String, default="Active")
    revenue_impact = Column(Float, default=0.0)
    profit_impact = Column(Float, default=0.0)
    units_sold = Column(Integer, default=0)

class Feedback(Base):
    __tablename__ = "feedback"
    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, index=True)
    customer_id = Column(Integer, index=True) # Changed from String to Integer
    rating = Column(Integer)
    review_text = Column(String)
    sentiment = Column(String)
    category = Column(String)
    created_at = Column(String)

class Logistics(Base):
    __tablename__ = "logistics"
    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, index=True)
    product_id = Column(Integer, index=True)
    delivery_cost = Column(Float)
    return_cost = Column(Float)
    packaging_cost = Column(Float)
    processing_time_hours = Column(Float)
    status = Column(String)
    created_at = Column(String)

class Consumable(Base):
    __tablename__ = "consumables"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    stock = Column(Integer)
    daily_usage = Column(Float)
    cost = Column(Float)
    status = Column(String)
