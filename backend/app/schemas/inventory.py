from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

InventoryStatus = Literal["in_stock", "low_stock", "critical", "out_of_stock"]


class InventoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    sku: str
    material_name: str
    category: str
    quantity: float
    unit: str
    min_threshold: float
    reorder_point: float
    unit_cost: float
    supplier_name: str
    supplier_contact: str
    lead_time_days: int
    status: InventoryStatus
    last_restocked_at: datetime
    created_at: datetime


class InventoryCreate(BaseModel):
    sku: str = Field(..., min_length=3, max_length=32)
    material_name: str = Field(..., min_length=2, max_length=120)
    category: str = Field(..., min_length=2, max_length=64)
    quantity: float = Field(..., ge=0)
    unit: str = Field(default="units", max_length=32)
    min_threshold: float = Field(default=25.0, ge=0)
    reorder_point: float = Field(default=50.0, ge=0)
    unit_cost: float = Field(default=15.0, ge=0)
    supplier_name: str = Field(..., min_length=2, max_length=120)
    supplier_contact: str = Field(default="supply@partner.com", max_length=120)
    lead_time_days: int = Field(default=5, ge=1)


class InventoryUpdate(BaseModel):
    quantity: Optional[float] = Field(None, ge=0)
    min_threshold: Optional[float] = Field(None, ge=0)
    reorder_point: Optional[float] = Field(None, ge=0)
    unit_cost: Optional[float] = Field(None, ge=0)
    supplier_name: Optional[str] = Field(None, max_length=120)
    lead_time_days: Optional[int] = Field(None, ge=1)

