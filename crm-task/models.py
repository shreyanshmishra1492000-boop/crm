"""SQLAlchemy models for contacts and their notes."""

from datetime import datetime

from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from database import Base


class Contact(Base):
    """A JV land opportunity and its primary contact person."""

    __tablename__ = "contacts"

    id = Column(Integer, primary_key=True, index=True)
    jv_id = Column(String, unique=True, index=True, nullable=False)
    feasibility_by = Column(String, nullable=False, default="")
    updated_by = Column(String, nullable=True)
    rea_name = Column(String, nullable=False, default="")
    phone = Column(String, nullable=False, default="")
    rating = Column(String, nullable=False, default="")
    google_pin = Column(String, nullable=False, default="")
    location = Column(String, nullable=False, default="")
    area = Column(String, nullable=False, default="")
    road_width = Column(String, nullable=False, default="")
    goodwill = Column(String, nullable=False, default="")
    goodwill_value_cr = Column(Float, nullable=False, default=0)
    sharing_ratio = Column(String, nullable=False, default="")
    loi_sent = Column(String, nullable=False, default="No")
    mou = Column(String, nullable=False, default="No")
    jda_llp = Column(String, nullable=False, default="No")
    status = Column(String, nullable=False, default="New Lead")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    notes = relationship(
        "Note",
        back_populates="contact",
        cascade="all, delete-orphan",
    )

    @property
    def notes_count(self):
        """Return the number of notes attached to this contact."""
        return len(self.notes)


class Note(Base):
    """A timestamped note attached to a contact."""

    __tablename__ = "notes"

    id = Column(Integer, primary_key=True, index=True)
    contact_id = Column(
        Integer, ForeignKey("contacts.id", ondelete="CASCADE"), nullable=False, index=True
    )
    text = Column(Text, nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    contact = relationship("Contact", back_populates="notes")
