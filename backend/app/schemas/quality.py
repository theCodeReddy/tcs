from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

QualityStatus = Literal["passed", "warning", "failed"]


class QualityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    inspection_code: str
    machine_id: int
    machine_code: Optional[str] = None
    machine_name: Optional[str] = None
    production_id: Optional[int] = None
    inspector_id: Optional[int] = None
    batch_number: str
    sample_size: int
    defects_found: int
    defect_type: str
    scrap_rate: float
    quality_score: float
    status: QualityStatus
    notes: str
    inspected_at: datetime


class QualityCreate(BaseModel):
    inspection_code: str = Field(..., min_length=3, max_length=32)
    machine_id: int
    production_id: Optional[int] = None
    batch_number: str = Field(..., min_length=2, max_length=64)
    sample_size: int = Field(..., gt=0)
    defects_found: int = Field(default=0, ge=0)
    defect_type: str = Field(default="None", max_length=64)
    notes: str = ""


class QualityUpdate(BaseModel):
    sample_size: Optional[int] = Field(None, gt=0)
    defects_found: Optional[int] = Field(None, ge=0)
    defect_type: Optional[str] = Field(None, max_length=64)
    notes: Optional[str] = None

