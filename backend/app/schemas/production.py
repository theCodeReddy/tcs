from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

ShiftType = Literal["Morning", "Afternoon", "Night"]
ProductionStatus = Literal["scheduled", "in_progress", "completed", "delayed", "halted"]


class ProductionOrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_code: str
    machine_id: int
    machine_code: Optional[str] = None
    machine_name: Optional[str] = None
    product_name: str
    target_quantity: int
    actual_output: int
    shift: ShiftType
    efficiency: float
    status: ProductionStatus
    supervisor_id: Optional[int] = None
    scheduled_start: datetime
    scheduled_end: datetime
    created_at: datetime


class ProductionOrderCreate(BaseModel):
    order_code: str = Field(..., min_length=3, max_length=32)
    machine_id: int
    product_name: str = Field(..., min_length=2, max_length=120)
    target_quantity: int = Field(..., gt=0)
    actual_output: int = Field(default=0, ge=0)
    shift: ShiftType = "Morning"
    status: ProductionStatus = "in_progress"
    scheduled_start: Optional[datetime] = None
    scheduled_end: Optional[datetime] = None


class ProductionOrderUpdate(BaseModel):
    actual_output: Optional[int] = Field(None, ge=0)
    target_quantity: Optional[int] = Field(None, gt=0)
    shift: Optional[ShiftType] = None
    status: Optional[ProductionStatus] = None

