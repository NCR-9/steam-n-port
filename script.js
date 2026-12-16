const STORAGE_KEY = "steam-n-port-site";
const PASSWORD_HASH = "ebdf8cc00bc4d9ceee633c56c63b49955769a92ca060825c9b08e4af61326e2b";

const $ = (selector) => document.querySelector(selector);
const projectList = $("#project-list");
const editor = $("#editor");
const passwordDialog = $("#password-dialog");
const projectDialog = $("#project-dialog");
const editPassword = $("#edit-password");
const editorStatus = document.createElement("p");
let projects = [];
let savedState = null;
let selectedProjectId = null;
let editingWords = false;

editorStatus.className = "editor-status";
editorStatus.setAttribute("role", "status");
$("#editor").prepend(editorStatus);

function showStatus(message) {
  editorStatus.textContent = message;
}

function readProjectsFromPage() {
  return [...projectList.querySelectorAll(".project-card")].map((card) => ({
    id: card.dataset.projectId,
    category: card.querySelector(".project-category").textContent,
    title: card.querySelector("h3").textContent,
    description: card.querySelector(".project-description").textContent,
    size: Number(card.dataset.size) || 100,
    media: [...card.querySelectorAll(".project-media > *")].map((item) => {
      if (item.matches("img")) return { type: "image", src: item.src, alt: item.alt };
      if (item.matches("video")) return { type: "video", src: item.src };
      return { type: "code", text: item.textContent };
    })
  }));
}

function renderProjects() {
  projectList.replaceChildren();

  projects.forEach((project) => {
    const card = document.createElement("article");
    card.className = "project-card";
    card.dataset.projectId = project.id;
    card.dataset.size = String(project.size || 100);
    card.tabIndex = 0;
    card.style.fontSize = `${project.size || 100}%`;

    const category = document.createElement("p");
    category.className = "project-category";
    category.textContent = project.category;

    const title = document.createElement("h3");
    title.textContent = project.title;

    const description = document.createElement("p");
    description.className = "project-description";
    description.textContent = project.description;

    const media = document.createElement("div");
    media.className = "project-media";

    project.media.forEach((item) => {
      if (item.type === "image" || item.type === "video") {
        const element = document.createElement(item.type);
        element.src = item.src;
        if (item.type === "image") element.alt = item.alt || `${project.title} project`;
        if (item.type === "video") element.controls = true;
        media.append(element);
      } else if (item.type === "code") {
        const code = document.createElement("pre");
        code.className = "code-sample";
        code.textContent = item.text;
        media.append(code);
      }
    });

    card.append(category, title, description, media);
    if (project.id === selectedProjectId) card.classList.add("selected");
    projectList.append(card);
  });

  updateSelectionControls();
}

function readTextFromPage() {
  return Object.fromEntries(
    [...document.querySelectorAll("[data-edit-key]")].map((element) => [
      element.dataset.editKey,
      element.textContent
    ])
  );
}

function applyState(state) {
  if (!state || !Array.isArray(state.projects) || !state.text) return;

  Object.entries(state.text).forEach(([key, text]) => {
    const element = document.querySelector(`[data-edit-key="${CSS.escape(key)}"]`);
    if (element) element.textContent = text;
  });
  projects = state.projects;
  renderProjects();
}

try {
  const storedState = localStorage.getItem(STORAGE_KEY);
  projects = readProjectsFromPage();
  if (storedState) applyState(JSON.parse(storedState));
} catch {
  showStatus("Saved changes could not be loaded in this browser.");
  projects = readProjectsFromPage();
}

savedState = { text: readTextFromPage(), projects: structuredClone(projects) };
renderProjects();
$("#year").textContent = new Date().getFullYear();

async function hashText(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function setWordEditing(enabled) {
  editingWords = enabled;
  document.querySelectorAll("[data-edit-key]").forEach((element) => {
    element.contentEditable = enabled ? "plaintext-only" : "false";
  });
  projectList.querySelectorAll(".project-category, .project-card h3, .project-description").forEach((element) => {
    element.contentEditable = enabled ? "plaintext-only" : "false";
  });
  $("#edit-text").innerHTML = enabled ? "✓ <span>Done editing words</span>" : "✏️ <span>Edit words</span>";
  showStatus(enabled ? "Tap any words on the page and type to change them." : "");
}

function openEditor() {
  editor.hidden = false;
  document.body.classList.add("editing");
  savedState = { text: readTextFromPage(), projects: structuredClone(projects) };
  updateSelectionControls();
}

function closeEditor(restore = false) {
  if (restore) applyState(savedState);
  setWordEditing(false);
  selectProject(null);
  editor.hidden = true;
  document.body.classList.remove("editing");
}

function selectProject(id) {
  selectedProjectId = id;
  projectList.querySelectorAll(".project-card").forEach((card) => {
    card.classList.toggle("selected", card.dataset.projectId === id);
  });
  updateSelectionControls();
}

function updateSelectionControls() {
  const project = projects.find((item) => item.id === selectedProjectId);
  const index = projects.findIndex((item) => item.id === selectedProjectId);
  $("#selection-help").textContent = project
    ? `Selected: ${project.title}`
    : "Tap a project on the page to select it.";
  $("#move-up").disabled = !project || index === 0;
  $("#move-down").disabled = !project || index === projects.length - 1;
  $("#make-smaller").disabled = !project || project.size <= 80;
  $("#make-bigger").disabled = !project || project.size >= 140;
  $("#remove-project").disabled = !project;
}

function saveChanges() {
  projects = readProjectsFromPage();
  const state = { text: readTextFromPage(), projects };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    savedState = structuredClone(state);
    showStatus("Saved on this device.");
    setTimeout(() => closeEditor(), 500);
  } catch {
    showStatus("Couldn’t save. Try using a smaller photo or video.");
  }
}

$("#edit-button").addEventListener("click", () => {
  passwordDialog.showModal();
  editPassword.focus();
});

$("#password-cancel").addEventListener("click", () => passwordDialog.close());

$("#password-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("#password-error").textContent = "";

  try {
    if (await hashText(editPassword.value) !== PASSWORD_HASH) {
      $("#password-error").textContent = "That password didn’t work. Try again.";
      editPassword.select();
      return;
    }
  } catch {
    $("#password-error").textContent = "Password checking isn’t available in this browser.";
    return;
  }

  editPassword.value = "";
  passwordDialog.close();
  openEditor();
});

$("#editor-close").addEventListener("click", () => closeEditor(true));
$("#edit-text").addEventListener("click", () => setWordEditing(!editingWords));
$("#save-changes").addEventListener("click", saveChanges);
$("#discard-changes").addEventListener("click", () => closeEditor(true));

projectList.addEventListener("click", (event) => {
  const card = event.target.closest(".project-card");
  if (card && !editor.hidden) selectProject(card.dataset.projectId);
});

projectList.addEventListener("keydown", (event) => {
  if ((event.key === "Enter" || event.key === " ") && event.target.matches(".project-card") && !editor.hidden) {
    event.preventDefault();
    selectProject(event.target.dataset.projectId);
  }
});

$("#add-project").addEventListener("click", () => {
  $("#project-form").reset();
  projectDialog.showModal();
  $("#project-title-input").focus();
});

$("#project-cancel").addEventListener("click", () => projectDialog.close());

$("#project-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const project = {
    id: crypto.randomUUID(),
    category: $("#project-category-input").value.trim() || "STEAM project",
    title: $("#project-title-input").value.trim(),
    description: $("#project-description-input").value.trim(),
    size: 100,
    media: []
  };
  projects.push(project);
  renderProjects();
  selectProject(project.id);
  projectDialog.close();
  showStatus("Project added. Remember to save your changes.");
});

$("#add-media-button").addEventListener("click", () => {
  if (!projects.some((project) => project.id === selectedProjectId)) {
    showStatus("Tap a project first, then add a photo or video.");
    return;
  }
  $("#media-file").click();
});

$("#media-file").addEventListener("change", () => {
  const file = $("#media-file").files[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    showStatus("That file is too large. Please choose one under 2 MB.");
    $("#media-file").value = "";
    return;
  }

  const kind = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : "";
  if (!kind) {
    showStatus("Choose an image or video file.");
    $("#media-file").value = "";
    return;
  }

  const reader = new FileReader();
  reader.addEventListener("load", () => {
    const project = projects.find((item) => item.id === selectedProjectId);
    if (!project) return;
    project.media.push({ type: kind, src: reader.result, alt: `${project.title} project` });
    renderProjects();
    selectProject(project.id);
    showStatus("Media added. Remember to save your changes.");
  });
  reader.addEventListener("error", () => showStatus("Couldn’t read that file. Please try another one."));
  reader.readAsDataURL(file);
  $("#media-file").value = "";
});

$("#toggle-code").addEventListener("click", () => {
  if (!projects.some((project) => project.id === selectedProjectId)) {
    showStatus("Tap a project first, then add a code sample.");
    return;
  }
  $("#code-entry").hidden = !$("#code-entry").hidden;
  if (!$("#code-entry").hidden) $("#code-content").focus();
});

$("#save-code").addEventListener("click", () => {
  const project = projects.find((item) => item.id === selectedProjectId);
  const code = $("#code-content").value.trim();
  if (!project || !code) {
    showStatus("Choose a project and add some code first.");
    return;
  }
  project.media.push({ type: "code", text: code });
  $("#code-content").value = "";
  $("#code-entry").hidden = true;
  renderProjects();
  selectProject(project.id);
  showStatus("Code added. Remember to save your changes.");
});

function moveSelected(direction) {
  const index = projects.findIndex((item) => item.id === selectedProjectId);
  const next = index + direction;
  if (index < 0 || next < 0 || next >= projects.length) return;
  [projects[index], projects[next]] = [projects[next], projects[index]];
  renderProjects();
  selectProject(selectedProjectId);
}

$("#move-up").addEventListener("click", () => moveSelected(-1));
$("#move-down").addEventListener("click", () => moveSelected(1));

function resizeSelected(amount) {
  const project = projects.find((item) => item.id === selectedProjectId);
  if (!project) return;
  project.size = Math.min(140, Math.max(80, (project.size || 100) + amount));
  renderProjects();
  selectProject(project.id);
}

$("#make-smaller").addEventListener("click", () => resizeSelected(-10));
$("#make-bigger").addEventListener("click", () => resizeSelected(10));

$("#remove-project").addEventListener("click", () => {
  const project = projects.find((item) => item.id === selectedProjectId);
  if (!project) return;
  projects = projects.filter((item) => item.id !== project.id);
  selectProject(null);
  renderProjects();
  showStatus("Project removed. Remember to save your changes.");
});
