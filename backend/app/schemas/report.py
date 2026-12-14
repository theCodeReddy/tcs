from datetime import datetime
from typing import Dict, Literal, Optional, Union

from pydantic import BaseModel, Field

ReportType = Literal["daily", "weekly", "monthly"]


class ReportOut(BaseModel):
    id: int
    report_code: str
    title: str
    report_type: ReportType
    generated_by_id: Optional[int] = None
    summary: Dict[str, Union[str, int, float]]
    period_start: datetime
    period_end: datetime
    created_at: datetime


class ReportCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=160)
    report_type: ReportType = "daily"

