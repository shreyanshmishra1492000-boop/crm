"""Pydantic request and response schemas."""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class NoteCreate(BaseModel):
    """Fields required to create a note."""

    text: str = Field(min_length=1)


class NoteOut(BaseModel):
    """A note returned by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    contact_id: int
    text: str
    created_at: datetime


class ContactBase(BaseModel):
    """Shared contact fields accepted by create and update requests."""

    jv_id: str
    feasibility_by: str = ""
    updated_by: Optional[str] = None
    rea_name: str
    phone: str
    rating: str = ""
    google_pin: str = ""
    location: str
    area: str = ""
    road_width: str = ""
    goodwill: str = ""
    goodwill_value_cr: float = 0
    sharing_ratio: str = ""
    loi_sent: str = "No"
    mou: str = "No"
    jda_llp: str = "No"
    status: str = "New Lead"


class ContactCreate(ContactBase):
    """Fields required to create a contact."""


class ContactUpdate(BaseModel):
    """Optional fields for a partial contact update."""

    jv_id: Optional[str] = None
    feasibility_by: Optional[str] = None
    updated_by: Optional[str] = None
    rea_name: Optional[str] = None
    phone: Optional[str] = None
    rating: Optional[str] = None
    google_pin: Optional[str] = None
    location: Optional[str] = None
    area: Optional[str] = None
    road_width: Optional[str] = None
    goodwill: Optional[str] = None
    goodwill_value_cr: Optional[float] = None
    sharing_ratio: Optional[str] = None
    loi_sent: Optional[str] = None
    mou: Optional[str] = None
    jda_llp: Optional[str] = None
    status: Optional[str] = None


class ContactOut(BaseModel):
    """A contact response including its note count."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    jv_id: str
    feasibility_by: str
    updated_by: Optional[str]
    rea_name: str
    phone: str
    rating: str
    google_pin: str
    location: str
    area: str
    road_width: str
    goodwill: str
    goodwill_value_cr: float
    sharing_ratio: str
    loi_sent: str
    mou: str
    jda_llp: str
    status: str
    created_at: datetime
    notes_count: int
