const form = document.querySelector("#member-form");
const list = document.querySelector("#member-list");
const notice = document.querySelector("#notice");
const loading = document.querySelector("#loading");
const tableWrap = document.querySelector("#table-wrap");
const emptyState = document.querySelector("#empty-state");
const noResults = document.querySelector("#no-results");
const search = document.querySelector("#search");
const fields = ["firstName", "lastName", "email", "password"];
const localFileMessage = "This page is open as a local file. Run npm start and open http://localhost:3000 to use member features.";
let members = [];
let editingId = null;
let noticeTimer;

async function request(url, options = {}) {
  if (window.location.protocol === "file:") {
    throw new Error(localFileMessage);
  }

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers
      }
    });
  } catch {
    throw new Error("Couldn't reach the server. Check your connection and try again.");
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The server returned an unreadable response. Please try again.");
  }

  if (!response.ok || !payload.success) {
    const error = new Error(payload.error?.message || "The request could not be completed.");
    error.fields = payload.error?.fields || {};
    throw error;
  }
  return payload.data;
}

function showNotice(message, kind = "success") {
  window.clearTimeout(noticeTimer);
  notice.textContent = message;
  notice.className = `notice ${kind}`;
  notice.hidden = false;
  noticeTimer = window.setTimeout(() => {
    notice.hidden = true;
  }, 5000);
}

function clearErrors() {
  for (const name of fields) {
    const input = form.elements.namedItem(name);
    input.removeAttribute("aria-invalid");
    form.querySelector(`[data-error-for="${name}"]`).textContent = "";
  }
}

function showFieldErrors(errors) {
  for (const [name, message] of Object.entries(errors)) {
    if (!fields.includes(name)) continue;
    const input = form.elements.namedItem(name);
    input.setAttribute("aria-invalid", "true");
    form.querySelector(`[data-error-for="${name}"]`).textContent = message;
  }
}

function makeCell(className, text) {
  const cell = document.createElement("td");
  if (className) cell.className = className;
  cell.textContent = text;
  return cell;
}

function renderMembers() {
  const query = search.value.trim().toLowerCase();
  const filtered = members.filter((member) =>
    `${member.firstName} ${member.lastName} ${member.email}`.toLowerCase().includes(query)
  );
  emptyState.querySelector("h3").textContent = "No members just yet";
  emptyState.querySelector("p").textContent = "Your community starts with one person. Add your first member above.";
  document.querySelector("#member-count").textContent = members.length;
  list.replaceChildren();

  for (const member of filtered) {
    const row = document.createElement("tr");
    const nameCell = document.createElement("td");
    const identity = document.createElement("div");
    const avatar = document.createElement("span");
    const name = document.createElement("span");

    identity.className = "member-identity";
    avatar.className = "avatar";
    avatar.textContent = `${member.firstName.charAt(0)}${member.lastName.charAt(0)}`.toUpperCase();
    avatar.setAttribute("aria-hidden", "true");
    name.className = "member-name";
    name.textContent = `${member.firstName} ${member.lastName}`;
    identity.append(avatar, name);
    nameCell.append(identity);

    const actions = document.createElement("td");
    actions.className = "row-actions";
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "text-button";
    editButton.textContent = "Edit";
    editButton.setAttribute("aria-label", `Edit ${member.firstName} ${member.lastName}`);
    editButton.addEventListener("click", () => beginEdit(member));
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "text-button danger";
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute("aria-label", `Delete ${member.firstName} ${member.lastName}`);
    deleteButton.addEventListener("click", () => deleteMember(member));
    actions.append(editButton, deleteButton);

    row.append(nameCell, makeCell("", member.email), actions);
    list.append(row);
  }

  loading.hidden = true;
  tableWrap.hidden = filtered.length === 0;
  emptyState.hidden = members.length !== 0;
  noResults.hidden = members.length === 0 || filtered.length !== 0;
}

async function loadMembers() {
  if (window.location.protocol === "file:") {
    loading.hidden = true;
    emptyState.hidden = false;
    emptyState.querySelector("h3").textContent = "Start the app to manage members";
    emptyState.querySelector("p").textContent = "Run npm start in the project folder, then open http://localhost:3000 to connect to the database.";
    showNotice(localFileMessage, "error");
    return false;
  }

  loading.hidden = false;
  tableWrap.hidden = true;
  emptyState.hidden = true;
  noResults.hidden = true;
  try {
    members = await request("/api/members");
    renderMembers();
    return true;
  } catch (error) {
    loading.hidden = true;
    showNotice(error.message, "error");
    emptyState.hidden = false;
    emptyState.querySelector("h3").textContent = "Couldn't load members";
    emptyState.querySelector("p").textContent = "Check that the server and database are running, then refresh the page.";
    return false;
  }
}

function resetForm() {
  editingId = null;
  form.reset();
  clearErrors();
  document.querySelector("#form-title").textContent = "Create a member";
  document.querySelector("#form-description").textContent = "Add someone new to your community.";
  document.querySelector("#submit-label").textContent = "Create member";
  document.querySelector("#password-hint").textContent = "Use 8 or more characters.";
  document.querySelector("#password-optional").hidden = true;
  form.elements.password.required = true;
  document.querySelector("#cancel-button").hidden = true;
}

function beginEdit(member) {
  editingId = member.id;
  clearErrors();
  form.elements.firstName.value = member.firstName;
  form.elements.lastName.value = member.lastName;
  form.elements.email.value = member.email;
  form.elements.password.value = "";
  form.elements.password.required = false;
  document.querySelector("#form-title").textContent = "Update member";
  document.querySelector("#form-description").textContent = `Editing ${member.firstName} ${member.lastName}.`;
  document.querySelector("#submit-label").textContent = "Save changes";
  document.querySelector("#password-hint").textContent = "Leave blank to keep the current password.";
  document.querySelector("#password-optional").hidden = false;
  document.querySelector("#cancel-button").hidden = false;
  form.scrollIntoView({ behavior: "smooth", block: "center" });
  form.elements.firstName.focus({ preventScroll: true });
}

function validateForm(data) {
  const errors = {};
  if (!data.firstName) errors.firstName = "First name is required.";
  if (!data.lastName) errors.lastName = "Last name is required.";
  if (!data.email || !form.elements.email.validity.valid) errors.email = "Enter a valid email address.";
  if ((!editingId || data.password) && (data.password.length < 8 || new TextEncoder().encode(data.password).length > 72)) {
    errors.password = "Password must be 8–72 UTF-8 bytes.";
  }
  return errors;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearErrors();

  const data = Object.fromEntries(new FormData(form));
  data.firstName = data.firstName.trim();
  data.lastName = data.lastName.trim();
  data.email = data.email.trim().toLowerCase();
  const validationErrors = validateForm(data);
  if (Object.keys(validationErrors).length) {
    showFieldErrors(validationErrors);
    form.querySelector('[aria-invalid="true"]')?.focus();
    return;
  }

  const button = document.querySelector("#submit-button");
  button.disabled = true;
  try {
    const wasEditing = editingId !== null;
    const url = wasEditing ? `/api/members/${editingId}` : "/api/members";
    await request(url, { method: wasEditing ? "PUT" : "POST", body: JSON.stringify(data) });
    resetForm();
    if (await loadMembers()) {
      showNotice(wasEditing ? "Member details updated." : "Member added to your community.");
    }
  } catch (error) {
    showFieldErrors(error.fields || {});
    showNotice(error.message, "error");
    form.querySelector('[aria-invalid="true"]')?.focus();
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#cancel-button").addEventListener("click", resetForm);
search.addEventListener("input", renderMembers);

async function deleteMember(member) {
  if (!window.confirm(`Delete ${member.firstName} ${member.lastName}? This can't be undone.`)) return;
  try {
    await request(`/api/members/${member.id}`, { method: "DELETE" });
    if (editingId === member.id) resetForm();
    if (await loadMembers()) showNotice("Member deleted.");
  } catch (error) {
    showNotice(error.message, "error");
  }
}

loadMembers();
