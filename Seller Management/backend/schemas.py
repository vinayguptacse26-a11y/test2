from pydantic import BaseModel
from typing import List, Optional, Any
from datetime import date

class ProductSchema(BaseModel):
    id: int
    name: str
    stock: int
    avgSales: float  
    price: float = 0.0
    discountedPrice: float | None = None
    status: str

    class Config:
        from_attributes = True

class VendorSchema(BaseModel):
    name: str
    price: float
    delivery_time: str
    rating: float

    class Config:
        from_attributes = True

class VendorOverviewSchema(BaseModel):
    vendors: List[VendorSchema]
    ai_analysis: Any

class DemandSchema(BaseModel):
    day: str
    demand: int

class AIRecommendationSchema(BaseModel):
    product: str
    currentStock: int
    predictedDemand: int
    suggestedReorder: int
    priority: str

class MarketResearchResponse(BaseModel):
    research: str

class InventoryUrgencyResponse(BaseModel):
    urgency_analysis: str

class ProcurementGenerateRequest(BaseModel):
    product_id: int

class ReturnSchema(BaseModel):
    id: int
    customer_id: int
    user_name: str
    product_id: int
    product_name: str
    reason: str
    profit: float
    loss_bear: float
    fraud_score: int
    fraud_flag: str
    return_frequency: int
    days_to_return: int

class CustomerOrderSchema(BaseModel):
    id: int
    product_name: str
    order_date: str
    quantity: int
    status: str

class CustomerReturnSchema(BaseModel):
    id: int
    product_name: str
    reason: str
    fraud_score: int
    fraud_flag: str

class CustomerHistorySchema(BaseModel):
    customer_id: int
    name: str
    email: str
    total_orders: int
    total_returns: int
    orders: List[CustomerOrderSchema]
    returns: List[CustomerReturnSchema]

class CampaignSchema(BaseModel):
    id: int
    name: str
    discount: float
    start_date: str
    end_date: str
    status: str
    revenue_impact: float
    profit_impact: float
    units_sold: int

    class Config:
        from_attributes = True

class CampaignSimulationRequest(BaseModel):
    discount_percent: float

class SendVoucherRequest(BaseModel):
    return_id: int
    email: str = ""

class EmailDraftRequest(BaseModel):
    product_name: str
    quantity: int
    vendor_name: str

class EmailDraftResponse(BaseModel):
    subject: str
    body: str

class EmailSendRequest(BaseModel):
    to: str
    subject: str
    body: str

class SimpleVendorSchema(BaseModel):
    id: int
    name: str

class PurchaseOrderMock(BaseModel):
    product: str
    quantity: int
    total_cost: float

class ProcurementDecisionResponse(BaseModel):
    product_decision: str
    reason: List[str]
    vendor_selected: str
    price: float
    delivery_time: str
    purchase_order: PurchaseOrderMock
    email_draft: str

class InventoryUrgencyResponse(BaseModel):
    decision: str
    urgency_analysis: str

class PurchaseOrderRequest(BaseModel):
    vendor: str
    product: str
    quantity: int
    price: float

class FeedbackCreate(BaseModel):
    product_id: int
    customer_id: str
    rating: int
    review_text: str

class FeedbackSchema(BaseModel):
    id: int
    product_id: int
    customer_id: str
    rating: int
    review_text: str
    sentiment: str
    category: str
    created_at: str

class LogisticsSchema(BaseModel):
    id: int
    order_id: int
    product_id: int
    delivery_cost: float
    return_cost: float
    packaging_cost: float
    processing_time_hours: float
    status: str
    created_at: str

class ProductHealthSchema(BaseModel):
    health_score: int
    status: str
    top_issue: str
    actionable_recommendation: str

class CampaignEditRequest(BaseModel):
    name: str
    discount: float

class DispatchOfferRequest(BaseModel):
    segment: str
    offer_title: str
    message: str
    image_url: str

class AdImageRequest(BaseModel):
    prompt: str
    title: str = ""
    offer_type: str = ""
    offer_value: str = ""
    segment: str = ""

class SalesforceAccountCreate(BaseModel):
    name: str
    phone: str = ""
    industry: str = ""
    description: str = ""

class UniversalCRUDRequest(BaseModel):
    action: str  # "CREATE", "READ", "UPDATE", "DELETE", "QUERY"
    object_name: str # e.g., "Product2", "Account"
    record_id: Optional[str] = None
    data: Optional[dict] = None

class AgentChatRequest(BaseModel):
    messages: List[dict]

