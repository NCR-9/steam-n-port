const menuButton = document.querySelector(".menu-button");
const navLinks = document.querySelector(".nav-links");

menuButton?.addEventListener("click", () => {
  const isOpen = navLinks.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(isOpen));
});

navLinks?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    navLinks.classList.remove("open");
    menuButton?.setAttribute("aria-expanded", "false");
  });
});

document.querySelectorAll(".filter").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelector(".filter.active")?.classList.remove("active");
    button.classList.add("active");

    const filter = button.dataset.filter;
    document.querySelectorAll(".project-card").forEach((card) => {
      card.classList.toggle("hidden", filter !== "all" && card.dataset.category !== filter);
    });
  });
});

document.getElementById("year").textContent = new Date().getFullYear();

const editButton = document.getElementById("edit-button");
const editModal = document.getElementById("edit-modal");
const editForm = document.getElementById("edit-form");
const editPassword = document.getElementById("edit-password");
const editClose = document.getElementById("edit-close");
const editToolbar = document.getElementById("edit-toolbar");
const editSave = document.getElementById("edit-save");
const editCancel = document.getElementById("edit-cancel");
let editableElements = [...document.querySelectorAll("[data-editable]")];
const PASSWORD_HASH = "ebdf8cc00bc4d9ceee633c56c63b49955769a92ca060825c9b08e4af61326e2b";
let originalContent = new Map();
let originalProjectGrid = "";
let selectedElement = null;
let draggedCard = null;

async function hashText(text) {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function restoreSavedEdits() {
  editableElements.forEach((element) => {
    const saved = localStorage.getItem(`portfolio-edit:${element.dataset.editable}`);
    if (saved !== null) element.innerHTML = saved;
  });
}

const savedGrid = localStorage.getItem("portfolio-edit:project-grid");
if (savedGrid) document.querySelector(".project-grid").innerHTML = savedGrid;
const savedMedia = JSON.parse(localStorage.getItem("portfolio-edit:media") || "[]");
if (savedMedia.length) {
  const mediaTarget = document.querySelector(".work-section .container");
  savedMedia.forEach((html) => {
    const block = document.createElement("div");
    block.className = "media-block";
    block.innerHTML = html;
    mediaTarget.append(block);
  });
}
const savedDesign = JSON.parse(localStorage.getItem("portfolio-edit:design") || "null");
if (savedDesign?.accent) {
  document.documentElement.style.setProperty("--lime", savedDesign.accent);
}
editableElements = [...document.querySelectorAll("[data-editable]")];
restoreSavedEdits();

editButton?.addEventListener("click", () => {
  editModal.showModal();
  editPassword.focus();
});

editClose?.addEventListener("click", () => editModal.close());

editForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const hash = await hashText(editPassword.value);
  if (hash !== PASSWORD_HASH) {
    editPassword.setCustomValidity("Incorrect password");
    editPassword.reportValidity();
    return;
  }

  editPassword.setCustomValidity("");
  originalContent = new Map(
    editableElements.map((element) => [element, element.innerHTML])
  );
  originalProjectGrid = document.querySelector(".project-grid").innerHTML;
  editableElements.forEach((element) => {
    element.contentEditable = "true";
    element.spellcheck = true;
  });
  editModal.close();
  editPassword.value = "";
  editToolbar.classList.add("active");
});

editPassword?.addEventListener("input", () => editPassword.setCustomValidity(""));

editSave?.addEventListener("click", () => {
  editableElements.forEach((element) => {
    localStorage.setItem(`portfolio-edit:${element.dataset.editable}`, element.innerHTML);
    element.contentEditable = "false";
  });
  localStorage.setItem(
    "portfolio-edit:project-grid",
    document.querySelector(".project-grid").innerHTML
  );
  localStorage.setItem(
    "portfolio-edit:media",
    JSON.stringify([...document.querySelectorAll(".media-block")].map((block) => block.innerHTML))
  );
  localStorage.setItem(
    "portfolio-edit:design",
    JSON.stringify({
      accent: accentControl.value,
      elements: [...document.querySelectorAll(".editor-selected, main section, .project-card, .media-block")].map((element) => ({
        width: element.style.width,
        maxWidth: element.style.maxWidth,
        fontSize: element.style.fontSize,
        background: element.style.background,
        color: element.style.color
      }))
    })
  );
  editToolbar.classList.remove("active");
});

editCancel?.addEventListener("click", () => {
  editableElements.forEach((element) => {
    element.innerHTML = originalContent.get(element) ?? element.innerHTML;
    element.contentEditable = "false";
  });
  document.querySelector(".project-grid").innerHTML = originalProjectGrid;
  editToolbar.classList.remove("active");
});

const visualEditor = document.getElementById("visual-editor");
const editorPanelToggle = document.getElementById("edit-panel-toggle");
const editorClose = document.getElementById("visual-editor-close");
const widthControl = document.getElementById("width-control");
const scaleControl = document.getElementById("scale-control");
const backgroundControl = document.getElementById("background-control");
const textControl = document.getElementById("text-control");
const accentControl = document.getElementById("accent-control");
const selectionType = document.getElementById("selection-type");

function refreshEditableElements() {
  editableElements = [...document.querySelectorAll("[data-editable]")];
  editableElements.forEach((element) => {
    element.contentEditable = "true";
  });
}

function selectElement(element) {
  document.querySelectorAll(".editor-selected").forEach((item) => item.classList.remove("editor-selected"));
  selectedElement = element;
  if (element) element.classList.add("editor-selected");
}

function setupProjectEditor() {
  document.querySelectorAll(".project-card").forEach((card) => {
    card.draggable = true;
    card.addEventListener("click", (event) => {
      if (editToolbar.classList.contains("active")) {
        event.preventDefault();
        event.stopPropagation();
        selectionType.value = "project";
        selectElement(card);
      }
    });
    card.addEventListener("dragstart", () => {
      draggedCard = card;
      card.style.opacity = ".55";
    });
    card.addEventListener("dragend", () => {
      card.style.opacity = "";
      draggedCard = null;
    });
    card.addEventListener("dragover", (event) => event.preventDefault());
    card.addEventListener("drop", (event) => {
      event.preventDefault();
      if (!draggedCard || draggedCard === card) return;
      const grid = document.querySelector(".project-grid");
      const cards = [...grid.children];
      const draggedIndex = cards.indexOf(draggedCard);
      const targetIndex = cards.indexOf(card);
      if (draggedIndex < targetIndex) card.after(draggedCard);
      else card.before(draggedCard);
    });
  });
}

editorPanelToggle?.addEventListener("click", () => {
  visualEditor.hidden = false;
  setupProjectEditor();
});

editorClose?.addEventListener("click", () => {
  visualEditor.hidden = true;
  selectElement(null);
});

document.querySelectorAll("main section").forEach((section) => {
  section.addEventListener("click", () => {
    if (!editToolbar.classList.contains("active")) return;
    if (selectionType.value === "section") selectElement(section);
  });
});

widthControl?.addEventListener("input", () => {
  if (!selectedElement) return;
  selectedElement.style.width = `${widthControl.value}%`;
  selectedElement.style.maxWidth = `${widthControl.value}%`;
});

scaleControl?.addEventListener("input", () => {
  if (!selectedElement) return;
  selectedElement.style.fontSize =
    `${scaleControl.value}%`;
});

backgroundControl?.addEventListener("input", () => {
  if (!selectedElement) return;
  selectedElement.style.background = backgroundControl.value;
});

textControl?.addEventListener("input", () => {
  if (!selectedElement) return;
  selectedElement.style.color = textControl.value;
});

accentControl?.addEventListener("input", () => {
  document.documentElement.style.setProperty("--lime", accentControl.value);
});

document.getElementById("add-project")?.addEventListener("click", () => {
  if (!editToolbar.classList.contains("active")) return;
  const grid = document.querySelector(".project-grid");
  const number = grid.querySelectorAll(".project-card").length + 1;
  const card = document.createElement("article");
  card.className = "project-card";
  card.innerHTML = `
    <div class="project-info">
      <p data-editable="project-${number}-meta">STEAM · 2026</p>
      <h3 data-editable="project-${number}-title">New project</h3>
      <span class="project-arrow" aria-hidden="true">↗</span>
    </div>`;
  grid.append(card);
  refreshEditableElements();
  setupProjectEditor();
  selectElement(card);
});

document.getElementById("remove-project")?.addEventListener("click", () => {
  if (selectionType.value === "project" && selectedElement?.classList.contains("project-card")) {
    selectedElement.remove();
    selectElement(null);
  }
});

document.getElementById("reset-design")?.addEventListener("click", () => {
  document.documentElement.removeAttribute("style");
  document.querySelectorAll(".editor-selected, main section, .project-card").forEach((element) => {
    element.style.removeProperty("width");
    element.style.removeProperty("max-width");
    element.style.removeProperty("font-size");
    element.style.removeProperty("background");
    element.style.removeProperty("color");
  });
  accentControl.value = "#91bcd1";
});

document.getElementById("add-media")?.addEventListener("click", async () => {
  if (!editToolbar.classList.contains("active")) return;
  const type = document.getElementById("media-type").value;
  const url = document.getElementById("media-url").value.trim();
  const content = document.getElementById("media-content").value.trim();
  const file = document.getElementById("media-file").files[0];
  let source = url;

  if (file) {
    source = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  const block = document.createElement("div");
  block.className = "media-block";
  block.draggable = true;

  if (type === "image" && source) {
    const image = document.createElement("img");
    image.src = source;
    image.alt = "Portfolio image";
    block.append(image);
  } else if (type === "video" && source) {
    const video = document.createElement("video");
    video.src = source;
    video.controls = true;
    block.append(video);
  } else if (type === "code") {
    const code = document.createElement("pre");
    code.className = "media-code";
    code.textContent = content || "// Add code";
    block.append(code);
  } else if (type === "embed" && (url || content)) {
    if (content) block.innerHTML = content;
    else {
      const iframe = document.createElement("iframe");
      iframe.src = url;
      iframe.title = "Embedded content";
      iframe.loading = "lazy";
      iframe.style.height = "420px";
      block.append(iframe);
    }
  }

  if (!block.children.length) return;
  const target = selectedElement?.closest("main section") || document.querySelector(".work-section .container");
  target.append(block);
  selectElement(block);
  setupProjectEditor();
});
