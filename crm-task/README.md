# JV Land CRM

A lightweight CRM for tracking joint-venture land leads. It uses FastAPI, SQLAlchemy, Pydantic, SQLite, and vanilla HTML/CSS/JavaScript.

## Run in 3 steps

1. Open a terminal in the `crm-task` directory.
2. Install dependencies: `pip install -r requirements.txt`
3. Start the server: `uvicorn main:app --reload`, then open `http://127.0.0.1:8000`.

SQLite creates `crm.db` automatically. The six sample deals are seeded the first time the contacts table is empty. Interactive API documentation is available at `http://127.0.0.1:8000/docs`.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/contacts?q=&status=` | List, search, or filter contacts |
| GET | `/api/contacts/{id}` | Get a contact |
| POST | `/api/contacts` | Create a contact |
| PUT | `/api/contacts/{id}` | Partially update a contact |
| DELETE | `/api/contacts/{id}` | Delete a contact and its notes |
| GET | `/api/contacts/{id}/notes` | List a contact's notes |
| POST | `/api/contacts/{id}/notes` | Add a note to a contact |
| DELETE | `/api/notes/{note_id}` | Delete a note |
