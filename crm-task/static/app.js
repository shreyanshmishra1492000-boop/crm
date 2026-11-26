"use strict";

const STAGES = [
  { name: "New Lead", color: "#8992a6" },
  { name: "Feasibility", color: "#4b8bea" },
  { name: "LOI Sent", color: "#e9a43c" },
  { name: "MOU Signed", color: "#9b6bd5" },
  { name: "JDA/LLP Signed", color: "#32a879" },
  { name: "Lost", color: "#e25b68" }
];

const state = {
  contacts: [],
  filters: { query: "", status: "", feasibilityBy: "" },
  view: "table",
  loading: true,
  editingId: null,
  notesContactId: null,
  notes: []
};

const elements = {
  kpis: document.getElementById("kpi-grid"),
  pipeline: document.getElementById("pipeline-strip"),
  results: document.getElementById("contacts-view"),
  total: document.getElementById("result-total"),
  search: document.getElementById("search-input"),
  stageFilter: document.getElementById("stage-filter"),
  feasibilityFilter: document.getElementById("feasibility-filter"),
  contactDialog: document.getElementById("contact-dialog"),
  contactForm: document.getElementById("contact-form"),
  contactTitle: document.getElementById("contact-dialog-title"),
  contactEyebrow: document.getElementById("contact-dialog-eyebrow"),
  formError: document.getElementById("form-error"),
  formStatus: document.getElementById("form-status"),
  notesDialog: document.getElementById("notes-dialog"),
  notesTitle: document.getElementById("notes-contact-title"),
  notesList: document.getElementById("notes-list"),
  noteForm: document.getElementById("note-form"),
  noteText: document.getElementById("note-text"),
  toastRegion: document.getElementById("toast-region")
};

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[character]));
}

function stageColor(stage) {
  return (STAGES.find((item) => item.name === stage) || STAGES[0]).color;
}

function starsFor(rating) {
  const parsed = Number.parseInt(String(rating || "").match(/\d+/)?.[0] || "0", 10);
  const count = Math.max(0, Math.min(5, parsed));
  return `<span class="rating-stars" aria-label="${count} out of 5 stars">${"★".repeat(count)}${"☆".repeat(5 - count)}</span>`;
}

function dateLabel(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown date" : date.toLocaleString();
}

function formatCurrency(value) {
  const amount = Number(value || 0);
  return `₹ ${amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Cr`;
}

function toast(message, type = "success") {
  const item = document.createElement("div");
  item.className = `toast ${type}`;
  item.textContent = message;
  elements.toastRegion.appendChild(item);
  window.setTimeout(() => item.remove(), 3500);
}

async function request(url, options = {}) {
  try {
    const response = await fetch(url, {
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });
    if (!response.ok) {
      let detail = `Request failed (${response.status})`;
      try {
        const body = await response.json();
        detail = body.detail || detail;
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
      }
      throw new Error(detail);
    }
    if (response.status === 204) return null;
    return await response.json();
  } catch (error) {
    toast(error.message || "Unable to reach the server.", "error");
    throw error;
  }
}

function selectOptions(selected = "") {
  return STAGES.map((stage) =>
    `<option value="${escapeHtml(stage.name)}" ${stage.name === selected ? "selected" : ""}>${escapeHtml(stage.name)}</option>`
  ).join("");
}

function statusSelect(contact) {
  const color = stageColor(contact.status);
  return `<select class="status-select" data-action="status" data-id="${contact.id}" style="--stage-color:${color};border-color:${color};color:${color}" aria-label="Change status for ${escapeHtml(contact.jv_id)}">${selectOptions(contact.status)}</select>`;
}

function mapsAction(contact) {
  const pin = String(contact.google_pin || "").trim();
  if (!/^https?:\/\//i.test(pin)) return "";
  return `<a class="action-button" href="${escapeHtml(pin)}" target="_blank" rel="noopener noreferrer" aria-label="Open map">📍 Maps</a>`;
}

function actionButtons(contact) {
  return `<div class="row-actions">
    ${mapsAction(contact)}
    <button class="action-button" type="button" data-action="notes" data-id="${contact.id}">📝 Notes <span class="note-count">${Number(contact.notes_count || 0)}</span></button>
    <button class="action-button" type="button" data-action="edit" data-id="${contact.id}" aria-label="Edit contact">✏️ Edit</button>
    <button class="action-button" type="button" data-action="delete" data-id="${contact.id}" aria-label="Delete contact">🗑️</button>
  </div>`;
}

function visibleContacts() {
  const query = state.filters.query.trim().toLocaleLowerCase();
  return state.contacts.filter((contact) => {
    const searchable = [contact.jv_id, contact.rea_name, contact.location, contact.phone]
      .join(" ").toLocaleLowerCase();
    return (!query || searchable.includes(query))
      && (!state.filters.status || contact.status === state.filters.status)
      && (!state.filters.feasibilityBy || contact.feasibility_by === state.filters.feasibilityBy);
  });
}

function renderKpis() {
  const total = state.contacts.length;
  const pipeline = state.contacts.reduce((sum, contact) => sum + Number(contact.goodwill_value_cr || 0), 0);
  const won = state.contacts.filter((contact) => contact.status === "JDA/LLP Signed").length;
  const active = state.contacts.filter((contact) => !["JDA/LLP Signed", "Lost"].includes(contact.status)).length;
  const cards = [
    ["Total Contacts", total, "↗", "Across your portfolio", "count"],
    ["Total Pipeline Value", pipeline, "₹", "Estimated goodwill", "currency"],
    ["Won Deals", won, "🏆", "JDA / LLP signed", "count"],
    ["Active Leads", active, "◎", "Still in progress", "count"]
  ];
  elements.kpis.innerHTML = cards.map(([label, value, icon, caption, format], index) =>
    `<article class="kpi-card" style="animation-delay:${index * 55}ms">
      <div class="kpi-top"><span>${escapeHtml(label)}</span><span class="kpi-icon">${escapeHtml(icon)}</span></div>
      <div class="kpi-value" data-count="${value}" data-format="${format}">${format === "currency" ? formatCurrency(0) : "0"}</div><div class="kpi-caption">${escapeHtml(caption)}</div>
    </article>`
  ).join("");
  elements.kpis.querySelectorAll("[data-count]").forEach((valueElement) => {
    const target = Number(valueElement.dataset.count);
    const format = valueElement.dataset.format;
    const started = performance.now();
    const duration = 550;
    const tick = (now) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - (1 - progress) ** 3;
      const current = target * eased;
      valueElement.textContent = format === "currency"
        ? formatCurrency(current)
        : Math.round(current).toLocaleString("en-IN");
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function renderPipeline() {
  elements.pipeline.innerHTML = STAGES.map((stage) => {
    const count = state.contacts.filter((contact) => contact.status === stage.name).length;
    const total = state.contacts
      .filter((contact) => contact.status === stage.name)
      .reduce((sum, contact) => sum + Number(contact.goodwill_value_cr || 0), 0);
    const selected = state.filters.status === stage.name;
    return `<button type="button" class="stage-chip ${selected ? "selected" : ""}" data-stage="${escapeHtml(stage.name)}" style="--stage-color:${stage.color}" aria-pressed="${selected}">
      <span class="stage-dot"></span><span class="stage-copy"><span class="stage-name">${escapeHtml(stage.name)}</span><span class="stage-count">${count} ${count === 1 ? "deal" : "deals"}</span></span>
      <span class="stage-total">${total ? total.toLocaleString("en-IN") : "—"}</span>
    </button>`;
  }).join("");
}

function renderContactRow(contact) {
  return `<tr>
    <td><span class="jv-id">${escapeHtml(contact.jv_id)}</span><span class="sub-text">${escapeHtml(contact.feasibility_by || "Unassigned")}</span></td>
    <td><span class="person-name">${escapeHtml(contact.rea_name)}</span><span class="sub-text">${escapeHtml(contact.phone)}</span></td>
    <td class="location-cell">${escapeHtml(contact.location)}</td>
    <td><span class="person-name">${escapeHtml(contact.area || "—")}</span><span class="sub-text">${escapeHtml(contact.road_width || "—")}</span></td>
    <td>${starsFor(contact.rating)}</td>
    <td><span class="goodwill-text">${escapeHtml(contact.goodwill || "—")}</span><span class="sub-text">${formatCurrency(contact.goodwill_value_cr)}</span></td>
    <td><span class="sharing-pill">${escapeHtml(contact.sharing_ratio || "—")}</span></td>
    <td>${statusSelect(contact)}</td>
    <td>${actionButtons(contact)}</td>
  </tr>`;
}

function renderContactCard(contact, index) {
  return `<article class="contact-card" style="--stage-color:${stageColor(contact.status)};animation-delay:${index * 30}ms">
    <div class="card-top"><span class="jv-id">${escapeHtml(contact.jv_id)}</span>${starsFor(contact.rating)}</div>
    <div class="card-person">${escapeHtml(contact.rea_name)}</div>
    <div class="sub-text card-phone">${escapeHtml(contact.phone)}</div>
    <div class="card-location">${escapeHtml(contact.location)}</div>
    <div class="card-detail-row"><span class="goodwill-pill">₹ ${escapeHtml(contact.goodwill || "—")}</span><span class="sharing-pill">${escapeHtml(contact.sharing_ratio || "—")}</span><span class="sharing-pill">${escapeHtml(contact.area || "Area n/a")}</span></div>
    <div class="card-meta"><span class="card-owner">Feasibility · ${escapeHtml(contact.feasibility_by || "Unassigned")}</span>${statusSelect(contact)}</div>
    <div class="card-actions">${mapsAction(contact)}
      <button class="action-button" type="button" data-action="notes" data-id="${contact.id}">📝 <span class="note-count">${Number(contact.notes_count || 0)}</span></button>
      <button class="action-button" type="button" data-action="edit" data-id="${contact.id}">✏️ Edit</button>
      <button class="action-button" type="button" data-action="delete" data-id="${contact.id}">🗑️</button>
    </div>
  </article>`;
}

function renderContacts() {
  const contacts = visibleContacts();
  elements.total.textContent = `(${contacts.length})`;
  if (state.loading) {
    elements.results.innerHTML = `<div class="skeleton-grid">${"<div class=\"skeleton\"></div>".repeat(3)}</div>`;
    return;
  }
  if (!contacts.length) {
    elements.results.innerHTML = `<div class="empty-state"><div class="empty-icon">🗺️</div><strong>No land contacts found</strong><span>Try changing your filters or add a new opportunity.</span></div>`;
    return;
  }
  if (state.view === "grid") {
    elements.results.innerHTML = `<div class="card-grid">${contacts.map(renderContactCard).join("")}</div>`;
    return;
  }
  elements.results.innerHTML = `<div class="table-wrap"><table class="contacts-table">
    <thead><tr><th>JV ID / Owner</th><th>REA</th><th>Location</th><th>Area / Road</th><th>Rating</th><th>Goodwill</th><th>Sharing</th><th>Status</th><th>Actions</th></tr></thead>
    <tbody>${contacts.map(renderContactRow).join("")}</tbody>
  </table></div>`;
}

function render() {
  renderKpis();
  renderPipeline();
  renderContacts();
}

function updateFilterOptions() {
  const current = state.filters.feasibilityBy;
  const owners = [...new Set(state.contacts.map((contact) => contact.feasibility_by).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));
  elements.feasibilityFilter.innerHTML = `<option value="">All feasibility owners</option>${owners.map((owner) =>
    `<option value="${escapeHtml(owner)}">${escapeHtml(owner)}</option>`
  ).join("")}`;
  elements.feasibilityFilter.value = owners.includes(current) ? current : "";
  elements.stageFilter.innerHTML = `<option value="">All stages</option>${STAGES.map((stage) =>
    `<option value="${escapeHtml(stage.name)}">${escapeHtml(stage.name)}</option>`
  ).join("")}`;
  elements.stageFilter.value = state.filters.status;
}

async function loadContacts() {
  state.loading = true;
  render();
  try {
    state.contacts = await request("/api/contacts");
    updateFilterOptions();
  } catch (error) {
    state.contacts = [];
  } finally {
    state.loading = false;
    render();
  }
}

function openContactDialog(contact = null) {
  state.editingId = contact ? contact.id : null;
  elements.contactForm.reset();
  elements.formError.textContent = "";
  elements.contactTitle.textContent = contact ? "Edit contact" : "Add contact";
  elements.contactEyebrow.textContent = contact ? "UPDATE OPPORTUNITY" : "NEW OPPORTUNITY";
  elements.formStatus.innerHTML = selectOptions(contact?.status || "New Lead");
  if (contact) {
    for (const [key, value] of Object.entries(contact)) {
      const field = elements.contactForm.elements.namedItem(key);
      if (field && key !== "id" && key !== "created_at" && key !== "notes_count") field.value = value ?? "";
    }
  }
  elements.contactDialog.showModal();
  elements.contactForm.elements.namedItem("jv_id").focus();
}

function formPayload() {
  const data = new FormData(elements.contactForm);
  const payload = Object.fromEntries(data.entries());
  payload.goodwill_value_cr = Number(payload.goodwill_value_cr || 0);
  payload.updated_by = payload.updated_by.trim() || null;
  for (const key of ["jv_id", "feasibility_by", "rea_name", "phone", "rating", "google_pin", "location", "area", "road_width", "goodwill", "sharing_ratio", "loi_sent", "mou", "jda_llp", "status"]) {
    if (typeof payload[key] === "string") payload[key] = payload[key].trim();
  }
  return payload;
}

async function saveContact(event) {
  event.preventDefault();
  elements.formError.textContent = "";
  if (!elements.contactForm.reportValidity()) return;
  const payload = formPayload();
  if (payload.goodwill_value_cr < 0 || !Number.isFinite(payload.goodwill_value_cr)) {
    elements.formError.textContent = "Goodwill value must be a non-negative number.";
    return;
  }
  try {
    const editing = Boolean(state.editingId);
    const path = editing ? `/api/contacts/${state.editingId}` : "/api/contacts";
    await request(path, { method: editing ? "PUT" : "POST", body: JSON.stringify(payload) });
    elements.contactDialog.close();
    toast(editing ? "Contact updated." : "Contact added.");
    await loadContacts();
  } catch (error) {
    elements.formError.textContent = error.message || "Could not save this contact.";
  }
}

async function deleteContact(id) {
  const contact = state.contacts.find((item) => item.id === id);
  if (!contact || !window.confirm(`Delete ${contact.jv_id} and all its notes? This cannot be undone.`)) return;
  try {
    await request(`/api/contacts/${id}`, { method: "DELETE" });
    toast("Contact deleted.");
    await loadContacts();
  } catch (error) {
    // The request helper already reports API errors.
  }
}

async function changeStatus(id, status) {
  try {
    await request(`/api/contacts/${id}`, { method: "PUT", body: JSON.stringify({ status }) });
    toast("Deal stage updated.");
    await loadContacts();
  } catch (error) {
    await loadContacts();
  }
}

async function openNotes(id) {
  const contact = state.contacts.find((item) => item.id === id);
  if (!contact) return;
  state.notesContactId = id;
  elements.notesTitle.textContent = `${contact.rea_name} · ${contact.jv_id}`;
  elements.noteText.value = "";
  elements.notesDialog.showModal();
  await refreshNotes();
}

async function refreshNotes() {
  try {
    state.notes = await request(`/api/contacts/${state.notesContactId}/notes`);
    renderNotes();
  } catch (error) {
    elements.notesList.innerHTML = `<div class="notes-empty">Notes could not be loaded.</div>`;
  }
}

function renderNotes() {
  if (!state.notes.length) {
    elements.notesList.innerHTML = `<div class="notes-empty">No notes yet. Add the first deal update below.</div>`;
    return;
  }
  elements.notesList.innerHTML = state.notes.map((note) =>
    `<article class="note-item"><div class="note-item-head"><time>${escapeHtml(dateLabel(note.created_at))}</time>
      <button type="button" class="note-delete" data-action="delete-note" data-id="${note.id}">Delete</button></div>
      <div class="note-content">${escapeHtml(note.text)}</div></article>`
  ).join("");
}

async function addNote(event) {
  event.preventDefault();
  const text = elements.noteText.value.trim();
  if (!text) {
    toast("Write a note before adding it.", "error");
    return;
  }
  try {
    await request(`/api/contacts/${state.notesContactId}/notes`, {
      method: "POST",
      body: JSON.stringify({ text })
    });
    elements.noteText.value = "";
    await refreshNotes();
    await loadContacts();
    toast("Note added.");
  } catch (error) {
    // The request helper already reports API errors.
  }
}

async function deleteNote(id) {
  if (!window.confirm("Delete this note?")) return;
  try {
    await request(`/api/notes/${id}`, { method: "DELETE" });
    await refreshNotes();
    await loadContacts();
    toast("Note deleted.");
  } catch (error) {
    // The request helper already reports API errors.
  }
}

function csvCell(value) {
  let text = String(value ?? "");
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function exportCsv() {
  const contacts = visibleContacts();
  if (!contacts.length) {
    toast("There are no contacts to export.", "error");
    return;
  }
  const columns = [
    ["JV ID", "jv_id"], ["Feasibility by", "feasibility_by"], ["REA name", "rea_name"],
    ["Phone", "phone"], ["Rating", "rating"], ["Google pin", "google_pin"],
    ["Location", "location"], ["Area", "area"], ["Road width", "road_width"],
    ["Goodwill", "goodwill"], ["Goodwill value (Cr)", "goodwill_value_cr"],
    ["Sharing ratio", "sharing_ratio"], ["LOI sent", "loi_sent"], ["MOU", "mou"],
    ["JDA/LLP", "jda_llp"], ["Status", "status"], ["Created at", "created_at"]
  ];
  const csv = [columns.map(([label]) => csvCell(label)).join(","),
    ...contacts.map((contact) => columns.map(([, key]) => csvCell(contact[key])).join(","))]
    .join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "jv-land-contacts.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

let searchTimer;
elements.search.addEventListener("input", () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    state.filters.query = elements.search.value;
    render();
  }, 180);
});

elements.stageFilter.addEventListener("change", () => {
  state.filters.status = elements.stageFilter.value;
  render();
});
elements.feasibilityFilter.addEventListener("change", () => {
  state.filters.feasibilityBy = elements.feasibilityFilter.value;
  render();
});
elements.pipeline.addEventListener("click", (event) => {
  const chip = event.target.closest("[data-stage]");
  if (!chip) return;
  state.filters.status = state.filters.status === chip.dataset.stage ? "" : chip.dataset.stage;
  elements.stageFilter.value = state.filters.status;
  render();
});
document.getElementById("clear-stage").addEventListener("click", () => {
  state.filters.status = "";
  elements.stageFilter.value = "";
  render();
});
document.querySelectorAll(".view-button").forEach((button) => {
  button.addEventListener("click", () => {
    state.view = button.dataset.view;
    document.querySelectorAll(".view-button").forEach((item) => item.classList.toggle("active", item === button));
    render();
  });
});
document.getElementById("header-add").addEventListener("click", () => openContactDialog());
document.getElementById("toolbar-add").addEventListener("click", () => openContactDialog());
document.getElementById("export-button").addEventListener("click", exportCsv);
elements.contactForm.addEventListener("submit", saveContact);
elements.noteForm.addEventListener("submit", addNote);

document.body.addEventListener("click", (event) => {
  const closeButton = event.target.closest(".close-dialog");
  if (closeButton) {
    const dialog = closeButton.closest("dialog");
    if (dialog?.open) dialog.close();
    return;
  }
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const id = Number(button.dataset.id);
  if (button.dataset.action === "notes") openNotes(id);
  if (button.dataset.action === "edit") openContactDialog(state.contacts.find((contact) => contact.id === id));
  if (button.dataset.action === "delete") deleteContact(id);
  if (button.dataset.action === "delete-note") deleteNote(id);
});

document.body.addEventListener("change", (event) => {
  const select = event.target.closest('[data-action="status"]');
  if (select) changeStatus(Number(select.dataset.id), select.value);
});

const storedTheme = localStorage.getItem("jv-land-theme");
if (storedTheme === "dark") document.documentElement.dataset.theme = "dark";
document.getElementById("theme-toggle").textContent = storedTheme === "dark" ? "☀️" : "🌙";
document.getElementById("theme-toggle").addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme !== "dark";
  if (dark) document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
  localStorage.setItem("jv-land-theme", dark ? "dark" : "light");
  document.getElementById("theme-toggle").textContent = dark ? "☀️" : "🌙";
});

elements.formStatus.innerHTML = selectOptions("New Lead");
updateFilterOptions();
render();
loadContacts();
