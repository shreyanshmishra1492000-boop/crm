"""FastAPI application for the JV Land CRM."""

from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from database import Base, SessionLocal, engine, get_db
from models import Contact, Note
from schemas import ContactCreate, ContactOut, ContactUpdate, NoteCreate, NoteOut

app = FastAPI(title="JV Land CRM", description="Track joint-venture land opportunities.")
STATIC_DIR = Path(__file__).parent / "static"

STAGES = {
    "New Lead",
    "Feasibility",
    "LOI Sent",
    "MOU Signed",
    "JDA/LLP Signed",
    "Lost",
}

SEED_CONTACTS = [
    {
        "jv_id": "2026.OCT.142",
        "feasibility_by": "Mudassar",
        "rea_name": "Yeshahwini",
        "phone": "8123051026",
        "rating": "3",
        "google_pin": "https://maps.app.goo.gl/2hr9YzZswjrMj4MFA",
        "location": "Banshankari Layout, Davangere",
        "area": "2 Acres",
        "road_width": "60ft",
        "goodwill": "TBD",
        "goodwill_value_cr": 0,
        "sharing_ratio": "TBD",
    },
    {
        "jv_id": "2026.OCT.141",
        "feasibility_by": "Kavya",
        "rea_name": "Nandan",
        "phone": "8147647988",
        "rating": "4",
        "google_pin": "https://maps.app.goo.gl/Xx184eUUiGj8g59n9",
        "location": "Marena Halli Village, Yelahanka Taluk",
        "area": "6 Acres 20 Guntas",
        "road_width": "50 ft",
        "goodwill": "Nil",
        "goodwill_value_cr": 0,
        "sharing_ratio": "70:30:00",
    },
    {
        "jv_id": "2026.OCT.140",
        "feasibility_by": "Kavya",
        "rea_name": "Tejashwini (Advocate)",
        "phone": "6361157968",
        "rating": "4",
        "google_pin": "https://maps.app.goo.gl/WfLA6zNLTeKMgs9n7",
        "location": "Kempathimmahalli, Devanahalli, near new airport road",
        "area": "2 Acres",
        "road_width": "40ft",
        "goodwill": "3 cr",
        "goodwill_value_cr": 3,
        "sharing_ratio": "60:40:00",
    },
    {
        "jv_id": "2026.OCT.139",
        "feasibility_by": "Mudassar",
        "rea_name": "Nandan",
        "phone": "8147647988",
        "rating": "4",
        "google_pin": "https://maps.app.goo.gl/w2jpHtcYbMuAfK3P8",
        "location": "Davanahalli",
        "area": "10 Acres",
        "road_width": "60ft",
        "goodwill": "1.25 Cr for 1 acre",
        "goodwill_value_cr": 12.5,
        "sharing_ratio": "60:40:00",
    },
    {
        "jv_id": "2026.OCT.138",
        "feasibility_by": "Srinivas",
        "rea_name": "-",
        "phone": "7892957643",
        "rating": "3",
        "google_pin": "https://maps.app.goo.gl/ewUcDDs9obVb2K8P9",
        "location": "Bannimantap, Mysore",
        "area": "38 Guntas",
        "road_width": "40ft (corner property)",
        "goodwill": "2.5 cr",
        "goodwill_value_cr": 2.5,
        "sharing_ratio": "60:40:00",
    },
    {
        "jv_id": "2026.OCT.137",
        "feasibility_by": "Srinivas",
        "rea_name": "Fana",
        "phone": "9886081742",
        "rating": "3*",
        "google_pin": "https://maps.app.goo.gl/DETk39m1QtEoKyct9",
        "location": "Kuthagannahalli Village, Sarjapura Hobli, Anekal Taluk",
        "area": "4 Acres 11 Guntas (Net: 4 Acres 4 Guntas)",
        "road_width": "Not Provided",
        "goodwill": "2 cr",
        "goodwill_value_cr": 2,
        "sharing_ratio": "41:00:00",
    },
]


@app.on_event("startup")
def create_tables_and_seed():
    """Create database tables and seed the initial sample leads once."""
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        if db.query(Contact).count() == 0:
            for record in SEED_CONTACTS:
                db.add(
                    Contact(
                        **record,
                        loi_sent="No",
                        mou="No",
                        jda_llp="No",
                        status="New Lead",
                    )
                )
            db.commit()


@app.get("/", include_in_schema=False)
def serve_homepage():
    """Serve the CRM dashboard."""
    return FileResponse(STATIC_DIR / "index.html")


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/api/contacts", response_model=list[ContactOut])
def list_contacts(
    q: Optional[str] = Query(default=None, description="Search contact details"),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
):
    """List contacts, optionally searching fields or filtering by stage."""
    query = db.query(Contact).options(selectinload(Contact.notes))
    if q and q.strip():
        term = f"%{q.strip()}%"
        query = query.filter(
            (Contact.jv_id.ilike(term))
            | (Contact.rea_name.ilike(term))
            | (Contact.location.ilike(term))
            | (Contact.phone.ilike(term))
        )
    if status_filter:
        query = query.filter(Contact.status == status_filter)
    return query.order_by(Contact.created_at.desc(), Contact.id.desc()).all()


@app.get("/api/contacts/{contact_id}", response_model=ContactOut)
def get_contact(contact_id: int, db: Session = Depends(get_db)):
    """Return one contact with its note count."""
    contact = (
        db.query(Contact)
        .options(selectinload(Contact.notes))
        .filter(Contact.id == contact_id)
        .first()
    )
    if contact is None:
        raise HTTPException(status_code=404, detail="Contact not found")
    return contact


@app.post("/api/contacts", response_model=ContactOut, status_code=status.HTTP_201_CREATED)
def create_contact(payload: ContactCreate, db: Session = Depends(get_db)):
    """Create a contact and return the saved record."""
    values = payload.model_dump()
    if values["status"] not in STAGES:
        raise HTTPException(status_code=422, detail="Invalid contact stage")
    if db.query(Contact).filter(Contact.jv_id == values["jv_id"]).first():
        raise HTTPException(status_code=409, detail="JV ID already exists")
    contact = Contact(**values)
    db.add(contact)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="JV ID already exists") from exc
    db.refresh(contact)
    return contact


@app.put("/api/contacts/{contact_id}", response_model=ContactOut)
def update_contact(contact_id: int, payload: ContactUpdate, db: Session = Depends(get_db)):
    """Apply a partial update to a contact."""
    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if contact is None:
        raise HTTPException(status_code=404, detail="Contact not found")
    changes = payload.model_dump(exclude_unset=True)
    if "status" in changes and changes["status"] not in STAGES:
        raise HTTPException(status_code=422, detail="Invalid contact stage")
    if "jv_id" in changes:
        duplicate = (
            db.query(Contact)
            .filter(Contact.jv_id == changes["jv_id"], Contact.id != contact_id)
            .first()
        )
        if duplicate:
            raise HTTPException(status_code=409, detail="JV ID already exists")
    for field, value in changes.items():
        setattr(contact, field, value)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="JV ID already exists") from exc
    db.refresh(contact)
    return contact


@app.delete("/api/contacts/{contact_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_contact(contact_id: int, db: Session = Depends(get_db)):
    """Delete a contact and all notes attached to it."""
    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if contact is None:
        raise HTTPException(status_code=404, detail="Contact not found")
    db.delete(contact)
    db.commit()


@app.get("/api/contacts/{contact_id}/notes", response_model=list[NoteOut])
def list_notes(contact_id: int, db: Session = Depends(get_db)):
    """List notes for one contact, oldest first."""
    if db.query(Contact.id).filter(Contact.id == contact_id).first() is None:
        raise HTTPException(status_code=404, detail="Contact not found")
    return (
        db.query(Note)
        .filter(Note.contact_id == contact_id)
        .order_by(Note.created_at.asc(), Note.id.asc())
        .all()
    )


@app.post(
    "/api/contacts/{contact_id}/notes",
    response_model=NoteOut,
    status_code=status.HTTP_201_CREATED,
)
def create_note(contact_id: int, payload: NoteCreate, db: Session = Depends(get_db)):
    """Add a note to an existing contact."""
    if db.query(Contact.id).filter(Contact.id == contact_id).first() is None:
        raise HTTPException(status_code=404, detail="Contact not found")
    text = payload.text.strip()
    if not text:
        raise HTTPException(status_code=422, detail="Note text cannot be empty")
    note = Note(contact_id=contact_id, text=text)
    db.add(note)
    db.commit()
    db.refresh(note)
    return note


@app.delete("/api/notes/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_note(note_id: int, db: Session = Depends(get_db)):
    """Delete a note by its identifier."""
    note = db.query(Note).filter(Note.id == note_id).first()
    if note is None:
        raise HTTPException(status_code=404, detail="Note not found")
    db.delete(note)
    db.commit()
