const ADMIN_SECTIONS = ["projects-section", "site-content-section", "services-section", "staff-section", "studio-gallery-section", "settings-section"];

// DOM elements
const tableBody = document.querySelector("#register-body");
const searchField = document.querySelector("#register-search");
const categoryField = document.querySelector("#category-filter");
const sortField = document.querySelector("#register-sort");
const editor = document.querySelector("#project-editor");
const projectForm = document.querySelector("#project-form");
const editorError = document.querySelector("#editor-error");
const feedback = document.querySelector("#register-feedback");
const emptyMessage = document.querySelector("#register-empty");
const fileInput = document.querySelector("#cover-upload");
const galleryFileInput = document.querySelector("#gallery-upload");
const galleryUploadFeedback = document.querySelector("#gallery-upload-feedback");
const editorTitle = document.querySelector("#editor-title");
const projectSaveButton = projectForm.querySelector('[type="submit"]');
const editorCloseButton = editor.querySelector(".editor-close");
const cancelProjectEditButton = document.querySelector("#cancel-edit");
const siteContentForm = document.querySelector("#site-content-form");
const siteContentFeedback = document.querySelector("#site-content-feedback");
const heroImageUpload = document.querySelector("#hero-image-upload");
const heroImagePreview = document.querySelector("#hero-image-preview");
const heroImageField = siteContentForm.elements.namedItem("heroImage");
const staffList = document.querySelector("#staff-list");
const staffFeedback = document.querySelector("#staff-feedback");
const staffEditor = document.querySelector("#staff-editor");
const staffForm = document.querySelector("#staff-form");
const staffEditorError = document.querySelector("#staff-editor-error");
const staffPhotoUpload = document.querySelector("#staff-photo-upload");
const staffImagePreview = document.querySelector("#staff-image-preview");
const studioGalleryList = document.querySelector("#studio-gallery-list");
const studioGalleryFeedback = document.querySelector("#studio-gallery-feedback");
const studioImageEditor = document.querySelector("#studio-image-editor");
const studioImageForm = document.querySelector("#studio-image-form");
const studioImageEditorError = document.querySelector("#studio-image-editor-error");
const studioImageUpload = document.querySelector("#studio-image-upload");
const servicesForm = document.querySelector("#services-form");
const servicesFeedback = document.querySelector("#services-feedback");
const servicesList = document.querySelector("#services-list");
const serviceEditor = document.querySelector("#service-editor");
const serviceForm = document.querySelector("#service-form");
const serviceEditorError = document.querySelector("#service-editor-error");
const serviceImageUpload = document.querySelector("#service-image-upload");
const serviceImagePreview = document.querySelector("#service-image-preview");
const loginOverlay = document.querySelector("#admin-login-overlay");
const loginForm = document.querySelector("#admin-login-form");
const loginError = document.querySelector("#admin-login-error");
const logoutButton = document.querySelector("#admin-logout");
const navLinks = document.querySelectorAll(".admin-nav a");
const sections = ADMIN_SECTIONS.map((id) => document.querySelector(`#${id}`));

let projects = [];
let projectsReady = false;
let editingId = null;
let uploadedCover = "";
let pendingProjectUploads = 0;
let sortDirection = 1;
let siteSettings = null;
let staffProfiles = [];
let studioGalleryImages = [];
let studioGalleryEditingIndex = null;
let siteDataReady = false;
let uploadedHeroImage = "";
let uploadedStaffPhoto = "";
let isAuthenticated = false;
let heroImageChanged = false;
let staffPhotoChanged = false;
let editingStaffId = null;
let services = [];
let editingServiceIndex = null;
let uploadedServiceImage = "";
let serviceImageChanged = false;
let contentDatabaseConfigured = false;

function setAuthenticated(value) {
  isAuthenticated = value;
  loginOverlay.hidden = value;
  document.querySelector(".admin-main").hidden = !value;
  logoutButton.disabled = !value;
}

async function signOut() {
  try {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Sign-out failed (${response.status}).`);
    setAuthenticated(false);
    loginForm.reset();
    loginError.hidden = true;
  } catch (error) {
    console.error(error);
    loginError.textContent = `Could not sign out: ${error.message}`;
    loginError.hidden = false;
  }
}

async function checkSession() {
  try {
    const response = await fetch("/api/auth/session");
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Session check failed (${response.status}).`);
    setAuthenticated(Boolean(data.authenticated));
  } catch (error) {
    console.error(error);
    setAuthenticated(false);
    loginError.textContent = `Could not verify admin session: ${error.message}`;
    loginError.hidden = false;
  }
}

function resetLoginForm() {
  loginForm.reset();
  loginError.hidden = true;
}

function ensureLoggedOut() {
  setAuthenticated(false);
  resetLoginForm();
}

ensureLoggedOut();

function setEditorEnabled(enabled) {
  for (const form of [projectForm, siteContentForm, staffForm, studioImageForm, servicesForm]) {
    for (const field of form.querySelectorAll("input, textarea, select")) {
      field.disabled = !enabled;
    }
    const submitButton = form.querySelector('[type="submit"]');
    if (submitButton) submitButton.disabled = !enabled;
  }
}

setEditorEnabled(false);
siteContentForm.querySelector('[type="submit"]').disabled = true;
document.querySelector("#add-staff").disabled = true;
document.querySelector("#export-site-content").disabled = true;
document.querySelector("#import-site-content").disabled = true;
document.querySelector("#add-studio-image").disabled = true;
document.querySelector("#add-service").disabled = true;
document.querySelector("#add-project").disabled = true;
document.querySelector("#export-register").disabled = true;
document.querySelector("#import-register").disabled = true;
servicesForm.querySelector('[type="submit"]').disabled = true;
logoutButton.disabled = true;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function addressOf(project) {
  const parts = project.address ? [project.address] : [];
  const structured = [project.city, project.region, project.postalCode, project.country].filter(Boolean);
  const address = project.address.toLocaleLowerCase();
  for (const part of (project.location || "").split(",").map((value) => value.trim()).filter(Boolean)) {
    if (structured.some((value) => value.toLocaleLowerCase() === part.toLocaleLowerCase())) continue;
    if (address.includes(part.toLocaleLowerCase())) continue;
    if (!parts.includes(part)) parts.push(part);
  }
  for (const part of structured) {
    if (!parts.includes(part)) parts.push(part);
  }
  return parts.join(", ") || "Location not entered";
}

function numericValue(value) {
  if (value === "" || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function slugify(value) {
  return value.toLocaleLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";
}

function formatArea(value) {
  return value === null ? "—" : new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
}

function formatCost(project) {
  if (project.constructionCostEstimate === null) return "—";
  const code = project.costCurrency || "ETB";
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: code, maximumFractionDigits: 0 }).format(project.constructionCostEstimate);
  } catch {
    return `${new Intl.NumberFormat().format(project.constructionCostEstimate)} ${escapeHtml(code)}`;
  }
}

function searchableText(project) {
  return [
    project.title, project.projectNumber, project.client, project.category, project.buildingType,
    project.address, project.city, project.region, project.postalCode, project.country,
    project.coordinates, project.status, project.stage, project.description, project.scope,
    project.leadArchitect, project.engineer, project.contractor, project.procurementMethod,
    project.sustainability, project.siteAreaSqm, project.grossFloorAreaSqm, project.netFloorAreaSqm,
    project.constructionCostEstimate, project.costCurrency, project.floorsAboveGround, project.floorsBelowGround,
  ].join(" ").toLocaleLowerCase();
}

function compareProjects(left, right, key) {
  if (key === "siteArea") return (left.siteAreaSqm ?? -1) - (right.siteAreaSqm ?? -1);
  if (key === "area") return (left.grossFloorAreaSqm ?? -1) - (right.grossFloorAreaSqm ?? -1);
  if (key === "cost") return (left.constructionCostEstimate ?? -1) - (right.constructionCostEstimate ?? -1);
  if (key === "updatedAt") return (left.updatedAt || left.createdAt).localeCompare(right.updatedAt || right.createdAt);
  return String(left[key] || "").localeCompare(String(right[key] || ""));
}

function sortedProjects(list) {
  return [...list].sort((a, b) => sortDirection * compareProjects(a, b, sortField.value));
}

function populateCategories() {
  const selected = categoryField.value || "All";
  const categories = [...new Set(projects.map((project) => project.category).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));
  categoryField.innerHTML = `<option value="All">All categories</option>${categories.map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join("")}`;
  categoryField.value = categories.includes(selected) ? selected : "All";
}

function renderTable() {
  const query = searchField.value.trim().toLocaleLowerCase();
  const category = categoryField.value;
  const filtered = projects.filter((project) => (!query || searchableText(project).includes(query))
    && (category === "All" || project.category === category));
  const visible = sortedProjects(filtered);
  tableBody.innerHTML = visible.map((project) => `
    <tr>
      <td><span class="register-project-name">${escapeHtml(project.title)}</span><span class="register-project-address">${escapeHtml(addressOf(project))}</span></td>
      <td>${escapeHtml(project.client || "—")}</td>
      <td><span class="register-type">${escapeHtml(project.category)}</span><span class="register-status">${escapeHtml(project.status)}</span></td>
      <td>${formatArea(project.siteAreaSqm)}</td>
      <td>${formatArea(project.grossFloorAreaSqm)}</td>
      <td>${formatCost(project)}</td>
      <td><div class="row-actions"><button type="button" data-edit="${escapeHtml(project.id)}" ${contentDatabaseConfigured ? "" : "disabled"}>Edit</button><button type="button" class="delete-project" data-delete="${escapeHtml(project.id)}" ${contentDatabaseConfigured ? "" : "disabled"}>Delete</button></div></td>
    </tr>`).join("");
  emptyMessage.hidden = visible.length > 0;
  const storageStatus = contentDatabaseConfigured ? "Neon" : "DATABASE_URL not configured";
  feedback.textContent = `${visible.length} of ${projects.length} projects · ${storageStatus}`;
}

function showFeedback(message, isError = false) {
  feedback.textContent = message;
  feedback.classList.toggle("is-error", isError);
}

async function saveProjects(message) {
  if (!contentDatabaseConfigured) {
    showFeedback("DATABASE_URL is not configured. Add it to enable saves to Neon.", true);
    return false;
  }
  try {
    await window.ProjectStore.save(projects);
    populateCategories();
    renderTable();
    showFeedback(message);
    return true;
  } catch (error) {
    console.error(error);
    showFeedback(`Could not save your change: ${error.message}`, true);
    return false;
  }
}

function setFormValue(name, value) {
  const field = projectForm.elements.namedItem(name);
  if (field && field.type !== "checkbox") field.value = value ?? "";
}

function openEditor(project) {
  if (!contentDatabaseConfigured) {
    showFeedback("DATABASE_URL is not configured. Add it to enable edits in Neon.", true);
    return;
  }
  projectForm.reset();
  editorError.hidden = true;
  uploadedCover = "";
  fileInput.value = "";
  galleryFileInput.value = "";
  galleryUploadFeedback.textContent = "";
  galleryUploadFeedback.classList.remove("is-error");
  editingId = project ? project.id : null;
  editorTitle.textContent = project ? "Edit project" : "Add a project";

  if (project) {
    for (const [name, value] of Object.entries(project)) {
      if (name === "gallery") setFormValue(name, value.join(", "));
      else if (name === "featured") projectForm.elements.namedItem("featured").checked = value;
      else if (name !== "id") setFormValue(name, value);
    }
  } else {
    projectForm.elements.namedItem("status").value = "In design";
    projectForm.elements.namedItem("costCurrency").value = "ETB";
  }
  editor.showModal();
  projectForm.elements.namedItem("title").focus();
}

async function compressImage(file, options = {}) {
  if (!file.type.startsWith("image/")) throw new TypeError("Choose an image file.");
  const bitmap = await createImageBitmap(file);
  const maxDimension = options.maxDimension || 1600;
  const targetBytes = options.targetBytes || 650 * 1024;
  let scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image processing is unavailable in this browser.");
  let blob;
  for (let attempt = 0; attempt < 7; attempt += 1) {
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const quality = Math.max(0.58, 0.82 - attempt * 0.05);
    blob = await new Promise((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Could not optimize this image.")), "image/webp", quality);
    });
    if (blob.size <= targetBytes) break;
    scale *= 0.82;
  }
  bitmap.close();
  if (!blob || blob.size > 1.5 * 1024 * 1024) {
    throw new Error("Image is still too large after optimization. Choose a smaller image.");
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read the optimized image."));
    reader.readAsDataURL(blob);
  });
}

async function uploadImage(file, options = {}) {
  const dataUrl = await compressImage(file, options);
  const response = await fetch("/api/blob", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dataUrl }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Image upload failed (${response.status}).`);
  if (typeof data.url !== "string" || !data.url.startsWith("https://")) {
    throw new Error("Blob upload returned an invalid image URL.");
  }
  return data.url;
}

function changeProjectUploadCount(change) {
  pendingProjectUploads = Math.max(0, pendingProjectUploads + change);
  const isUploading = pendingProjectUploads > 0;
  fileInput.disabled = isUploading;
  galleryFileInput.disabled = isUploading;
  projectSaveButton.disabled = isUploading || !contentDatabaseConfigured;
  editorCloseButton.disabled = isUploading;
  cancelProjectEditButton.disabled = isUploading;
}

function imageUrl(path) {
  if (!path) return "";
  if (/^(data:|https?:\/\/|\/)/i.test(path)) return path;
  return `/media/${path.split("/").map(encodeURIComponent).join("/")}`;
}

function setImagePreview(image, path) {
  if (path) image.src = imageUrl(path);
  else image.removeAttribute("src");
}

function setSiteFeedback(target, message, isError = false) {
  target.textContent = message;
  target.classList.toggle("is-error", isError);
}

function fillSiteContentForm(settings) {
  for (const [name, value] of Object.entries(settings)) {
    if ([
      "heroImage", "studioGallery",
      "servicesEyebrow", "servicesTitle", "servicesAside", "services"
    ].includes(name)) continue;
    siteContentForm.elements.namedItem(name).value = value;
  }
  const savedHeroIsUpload = settings.heroImage.startsWith("data:image/");
  heroImageField.value = savedHeroIsUpload ? "" : settings.heroImage;
  heroImageChanged = false;
  uploadedHeroImage = "";
  setImagePreview(heroImagePreview, settings.heroImage);
  servicesForm.elements.namedItem("servicesEyebrow").value = settings.servicesEyebrow || "";
  servicesForm.elements.namedItem("servicesTitle").value = settings.servicesTitle || "";
  servicesForm.elements.namedItem("servicesAside").value = settings.servicesAside || "";
  services = (settings.services || []).map((service) => ({
    id: service.id,
    indexLabel: service.indexLabel || "",
    title: service.title || "",
    description: service.description || "",
    image: service.image || "",
    imageAlt: service.imageAlt || "",
    items: Array.isArray(service.items) ? [...service.items] : [],
  }));
  renderServicesList();
  studioGalleryImages = [...(settings.studioGallery || [])];
  renderStudioGalleryList();
}

function readSiteSettings() {
  const formData = new FormData(siteContentForm);
  const value = (name) => String(formData.get(name) || "").trim();
  return {
    heroEyebrow: value("heroEyebrow"),
    heroTitle: value("heroTitle"),
    heroDescription: value("heroDescription"),
    heroImage: uploadedHeroImage || (heroImageChanged ? value("heroImage") : siteSettings.heroImage),
    heroImageAlt: value("heroImageAlt"),
    studioTitle: value("studioTitle"),
    studioDescription: value("studioDescription"),
    studioGallery: studioGalleryImages,
    servicesEyebrow: String(new FormData(servicesForm).get("servicesEyebrow") || "").trim(),
    servicesTitle: String(new FormData(servicesForm).get("servicesTitle") || "").trim(),
    servicesAside: String(new FormData(servicesForm).get("servicesAside") || "").trim(),
    services,
    contactEmail: value("contactEmail"),
    contactPhone: value("contactPhone"),
    contactAddress: value("contactAddress"),
    contactFormUrl: value("contactFormUrl"),
  };
}

function renderServicesList() {
  if (!servicesList) return;
  servicesList.innerHTML = services.length
    ? services.map((service, index) => `
      <article class="staff-row">
        <img src="${escapeHtml(imageUrl(service.image))}" alt="" loading="lazy">
        <div class="staff-row-copy">
          <strong>${escapeHtml(service.title || `Service ${index + 1}`)}</strong>
          <span>${escapeHtml(service.indexLabel || "No index label")}</span>
          ${service.description ? `<small>${escapeHtml(service.description)}</small>` : ""}
        </div>
        <div class="staff-row-actions">
          <button type="button" data-edit-service="${index}" ${contentDatabaseConfigured ? "" : "disabled"}>Edit</button>
          <button class="delete-staff" type="button" data-delete-service="${index}" ${contentDatabaseConfigured ? "" : "disabled"}>Delete</button>
        </div>
      </article>`).join("")
    : '<p class="staff-empty">No services yet. Add a service card for the public Services page.</p>';
}

function openServiceEditor(index) {
  serviceForm.reset();
  serviceEditorError.hidden = true;
  uploadedServiceImage = "";
  serviceImageChanged = false;
  serviceImageUpload.value = "";
  editingServiceIndex = index === undefined ? null : index;
  document.querySelector("#service-editor-title").textContent = index === undefined ? "Add service" : "Edit service";
  const existing = index !== undefined ? services[index] : null;
  if (existing) {
    serviceForm.elements.namedItem("indexLabel").value = existing.indexLabel || "";
    serviceForm.elements.namedItem("title").value = existing.title || "";
    serviceForm.elements.namedItem("description").value = existing.description || "";
    serviceForm.elements.namedItem("items").value = (existing.items || []).join("\n");
    serviceForm.elements.namedItem("image").value = existing.image || "";
    serviceForm.elements.namedItem("imageAlt").value = existing.imageAlt || "";
    setImagePreview(serviceImagePreview, existing.image);
  } else {
    setImagePreview(serviceImagePreview, "");
  }
  serviceEditor.showModal();
  serviceForm.elements.namedItem("title").focus();
}

function renderStaffList() {
  staffList.innerHTML = staffProfiles.length
    ? staffProfiles.map((profile) => `
      <article class="staff-row">
        <img src="${escapeHtml(imageUrl(profile.photo))}" alt="" loading="lazy">
        <div class="staff-row-copy">
          <strong>${escapeHtml(profile.name || "Unnamed profile")}</strong>
          <span>${escapeHtml(profile.expertise || "Expertise not entered")}</span>
          ${profile.email ? `<small>${escapeHtml(profile.email)}</small>` : ""}
        </div>
        <div class="staff-row-actions">
          <button type="button" data-edit-staff="${escapeHtml(profile.id)}" ${contentDatabaseConfigured ? "" : "disabled"}>Edit</button>
          <button class="delete-staff" type="button" data-delete-staff="${escapeHtml(profile.id)}" ${contentDatabaseConfigured ? "" : "disabled"}>Delete</button>
        </div>
      </article>`).join("")
    : '<p class="staff-empty">No staff profiles yet. Add a profile to show it on the public Team page.</p>';
}

async function saveSiteData(settings, profiles, feedbackTarget, successMessage) {
  if (!contentDatabaseConfigured) {
    setSiteFeedback(feedbackTarget, "DATABASE_URL is not configured. Add it to enable saves to Neon.", true);
    return false;
  }
  try {
    const saved = await window.SiteContentStore.save(settings, profiles);
    siteSettings = saved.settings;
    staffProfiles = saved.staff;
    siteDataReady = true;
    fillSiteContentForm(siteSettings);
    renderStaffList();
    setSiteFeedback(feedbackTarget, successMessage);
    return true;
  } catch (error) {
    console.error(error);
    setSiteFeedback(feedbackTarget, `Could not save site content: ${error.message}`, true);
    return false;
  }
}

function exportSiteContentBackup() {
  const backup = {
    schemaVersion: 1,
    savedAt: new Date().toISOString(),
    settings: siteSettings,
    staff: staffProfiles,
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `niqu-site-content-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
  setSiteFeedback(siteContentFeedback, "Site content and staff backup exported.");
}

function importSiteContentBackup(file) {
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const backup = JSON.parse(String(reader.result));
      if (
        !backup
        || backup.schemaVersion !== 1
        || !backup.settings
        || typeof backup.settings !== "object"
        || Array.isArray(backup.settings)
        || !Array.isArray(backup.staff)
      ) {
        throw new TypeError("Choose a NIQU site-content backup file (schema version 1).");
      }
      const settings = window.SiteContentStore.normalizeSettings(backup.settings);
      const profiles = window.SiteContentStore.normalizeStaff(backup.staff);
      if (new Set(profiles.map((profile) => profile.id)).size !== profiles.length) {
        throw new TypeError("The backup contains duplicate staff profile IDs.");
      }
      if (!window.confirm(`Replace the site content and ${staffProfiles.length} staff profiles with the backup?`)) return;
      if (await saveSiteData(settings, profiles, siteContentFeedback, "Site content and staff backup saved to Neon.")) {
        setSiteFeedback(staffFeedback, `Imported ${profiles.length} staff profiles.`);
      }
    } catch (error) {
      setSiteFeedback(siteContentFeedback, `Could not import site-content backup: ${error.message}`, true);
    }
  };
  reader.onerror = () => setSiteFeedback(siteContentFeedback, "Could not read the selected site-content backup file.", true);
  reader.readAsText(file);
}

function openStaffEditor(profile) {
  staffForm.reset();
  staffEditorError.hidden = true;
  uploadedStaffPhoto = "";
  staffPhotoChanged = false;
  staffPhotoUpload.value = "";
  editingStaffId = profile ? profile.id : null;
  document.querySelector("#staff-editor-title").textContent = profile ? "Edit staff member" : "Add staff member";
  if (profile) {
    staffForm.elements.namedItem("name").value = profile.name;
    staffForm.elements.namedItem("expertise").value = profile.expertise;
    staffForm.elements.namedItem("email").value = profile.email;
    staffForm.elements.namedItem("photo").value = profile.photo.startsWith("data:image/") ? "" : profile.photo;
    setImagePreview(staffImagePreview, profile.photo);
  } else {
    staffForm.elements.namedItem("photo").value = window.SiteContentStore.defaultProfileImage;
    setImagePreview(staffImagePreview, window.SiteContentStore.defaultProfileImage);
  }
  staffEditor.showModal();
  staffForm.elements.namedItem("name").focus();
}

function formProject(existing) {
  const formData = new FormData(projectForm);
  const value = (name) => String(formData.get(name) || "").trim();
  const title = value("title");
  const id = existing?.id || `${slugify(title)}-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  const gallery = value("gallery").split(/[\n,]+/).map((path) => path.trim()).filter(Boolean);
  return window.ProjectStore.normalizeProject({
    ...existing,
    id,
    projectNumber: value("projectNumber"),
    title,
    client: value("client"),
    category: value("category"),
    buildingType: value("buildingType"),
    address: value("address"),
    city: value("city"),
    region: value("region"),
    postalCode: value("postalCode"),
    country: value("country"),
    coordinates: value("coordinates"),
    siteAreaSqm: numericValue(value("siteAreaSqm")),
    grossFloorAreaSqm: numericValue(value("grossFloorAreaSqm")),
    netFloorAreaSqm: numericValue(value("netFloorAreaSqm")),
    floorsAboveGround: numericValue(value("floorsAboveGround")),
    floorsBelowGround: numericValue(value("floorsBelowGround")),
    constructionCostEstimate: numericValue(value("constructionCostEstimate")),
    costCurrency: value("costCurrency").toUpperCase() || "ETB",
    status: value("status") || "In design",
    stage: value("stage"),
    startDate: value("startDate"),
    completionDate: value("completionDate"),
    durationMonths: numericValue(value("durationMonths")),
    description: value("description"),
    scope: value("scope"),
    leadArchitect: value("leadArchitect"),
    engineer: value("engineer"),
    contractor: value("contractor"),
    procurementMethod: value("procurementMethod"),
    sustainability: value("sustainability"),
    cover: uploadedCover || value("cover"),
    gallery,
    featured: projectForm.elements.namedItem("featured").checked,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  });
}

function downloadBackup() {
  const data = {
    schemaVersion: 1,
    savedAt: new Date().toISOString(),
    projects: projects.map(window.ProjectStore.normalizeProject),
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `niqu-project-register-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
  showFeedback("Project register backup exported.");
}

function importBackup(file) {
  if (!projectsReady) return;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const backup = JSON.parse(String(reader.result));
      if (!backup || backup.schemaVersion !== 1 || !Array.isArray(backup.projects)) {
        throw new TypeError("Choose a NIQU project-register backup file (schema version 1).");
      }
      const imported = backup.projects.map(window.ProjectStore.normalizeProject);
      if (imported.some((project) => !project.id || !project.title || !project.category)) {
        throw new TypeError("Every imported project must have an ID, name and project type.");
      }
      if (new Set(imported.map((project) => project.id)).size !== imported.length) {
        throw new TypeError("The backup contains duplicate project IDs.");
      }
      if (!window.confirm(`Replace ${projects.length} projects with ${imported.length} projects from the backup?`)) return;
      const previous = projects;
      projects = imported;
      if (!await saveProjects(`Imported ${projects.length} projects from the backup.`)) projects = previous;
      renderTable();
    } catch (error) {
      showFeedback(`Could not import backup: ${error.message}`, true);
    }
  };
  reader.onerror = () => showFeedback("Could not read the selected backup file.", true);
  reader.readAsText(file);
}

tableBody.addEventListener("click", async (event) => {
  const editButton = event.target.closest("[data-edit]");
  if (editButton) {
    const project = projects.find((item) => item.id === editButton.dataset.edit);
    if (project) openEditor(project);
    return;
  }
  const deleteButton = event.target.closest("[data-delete]");
  if (!deleteButton) return;
  const project = projects.find((item) => item.id === deleteButton.dataset.delete);
  if (!project || !window.confirm(`Delete “${project.title}” from the project register?`)) return;
  const previous = projects;
  projects = projects.filter((item) => item.id !== project.id);
  if (!await saveProjects(`Deleted “${project.title}”.`)) {
    projects = previous;
    renderTable();
  }
});

document.querySelector("#add-project").addEventListener("click", () => openEditor(null));
editorCloseButton.addEventListener("click", () => {
  if (!pendingProjectUploads) editor.close();
});
cancelProjectEditButton.addEventListener("click", () => {
  if (!pendingProjectUploads) editor.close();
});
editor.addEventListener("cancel", (event) => {
  if (pendingProjectUploads) event.preventDefault();
});
editor.addEventListener("click", (event) => {
  if (event.target === editor && !pendingProjectUploads) editor.close();
});
searchField.addEventListener("input", renderTable);
categoryField.addEventListener("change", renderTable);
sortField.addEventListener("change", () => {
  sortDirection = ["siteArea", "area", "cost", "updatedAt"].includes(sortField.value) ? -1 : 1;
  renderTable();
});
document.querySelector(".register-table").addEventListener("click", (event) => {
  const button = event.target.closest("[data-sort]");
  if (!button) return;
  if (sortField.value === button.dataset.sort) sortDirection *= -1;
  else {
    sortField.value = button.dataset.sort;
    sortDirection = ["siteArea", "area", "cost", "updatedAt"].includes(sortField.value) ? -1 : 1;
  }
  renderTable();
});

projectForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!projectsReady || pendingProjectUploads || !projectForm.reportValidity()) return;
  const existing = projects.find((item) => item.id === editingId);
  const project = formProject(existing);
  const previous = projects;
  projects = existing
    ? projects.map((item) => item.id === existing.id ? project : item)
    : [project, ...projects];
  if (await saveProjects(existing ? `Updated “${project.title}”.` : `Added “${project.title}”.`)) {
    editor.close();
    renderTable();
  } else {
    projects = previous;
    renderTable();
  }
});

fileInput.addEventListener("change", async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  editorError.hidden = true;
  changeProjectUploadCount(1);
  try {
    uploadedCover = await uploadImage(file, { maxDimension: 1600, targetBytes: 650 * 1024 });
    projectForm.elements.namedItem("cover").value = "";
    showFeedback("Cover image uploaded to Blob. Save the project to publish it.");
  } catch (error) {
    editorError.textContent = error.message;
    editorError.hidden = false;
  } finally {
    fileInput.value = "";
    changeProjectUploadCount(-1);
  }
});

galleryFileInput.addEventListener("change", async () => {
  const files = Array.from(galleryFileInput.files || []);
  if (!files.length) return;
  galleryUploadFeedback.classList.remove("is-error");
  galleryUploadFeedback.textContent = `Uploading ${files.length} gallery ${files.length === 1 ? "image" : "images"}…`;
  changeProjectUploadCount(1);
  const uploadedUrls = [];
  const failedUploads = [];
  try {
    for (const [index, file] of files.entries()) {
      try {
        uploadedUrls.push(await uploadImage(file, { maxDimension: 1600, targetBytes: 650 * 1024 }));
      } catch (error) {
        failedUploads.push(`${file.name}: ${error.message}`);
      }
      galleryUploadFeedback.textContent = `Processed ${index + 1} of ${files.length} gallery images…`;
    }

    if (uploadedUrls.length) {
      const galleryField = projectForm.elements.namedItem("gallery");
      const currentUrls = galleryField.value.split(/[\n,]+/).map((url) => url.trim()).filter(Boolean);
      galleryField.value = [...currentUrls, ...uploadedUrls].join("\n");
    }

    if (failedUploads.length) {
      galleryUploadFeedback.classList.add("is-error");
      galleryUploadFeedback.textContent = `Uploaded ${uploadedUrls.length} of ${files.length}. ${failedUploads.join(" ")}`;
    } else {
      galleryUploadFeedback.textContent = `${uploadedUrls.length} ${uploadedUrls.length === 1 ? "image" : "images"} uploaded. Save the project to add them to its gallery.`;
    }
  } catch (error) {
    console.error(error);
    galleryUploadFeedback.classList.add("is-error");
    galleryUploadFeedback.textContent = `Could not prepare gallery images: ${error.message}`;
  } finally {
    galleryFileInput.value = "";
    changeProjectUploadCount(-1);
  }
});

document.querySelector("#export-register").addEventListener("click", downloadBackup);
document.querySelector("#import-register").addEventListener("click", () => document.querySelector("#import-file").click());
document.querySelector("#import-file").addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (file) importBackup(file);
  event.target.value = "";
});
document.querySelector("#export-site-content").addEventListener("click", exportSiteContentBackup);
document.querySelector("#import-site-content").addEventListener("click", () => document.querySelector("#content-import-file").click());
document.querySelector("#content-import-file").addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (file) importSiteContentBackup(file);
  event.target.value = "";
});

siteContentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!siteDataReady || !siteContentForm.reportValidity()) return;
  const settings = window.SiteContentStore.normalizeSettings(readSiteSettings());
  await saveSiteData(settings, staffProfiles, siteContentFeedback, "Site content saved to Neon.");
});

heroImageField.addEventListener("input", () => {
  heroImageChanged = true;
  uploadedHeroImage = "";
  setImagePreview(heroImagePreview, heroImageField.value.trim());
});
heroImageUpload.addEventListener("change", async () => {
  const file = heroImageUpload.files?.[0];
  if (!file) return;
  try {
    uploadedHeroImage = await uploadImage(file, { maxDimension: 1920, targetBytes: 850 * 1024 });
    heroImageChanged = false;
    heroImageField.value = "";
    setImagePreview(heroImagePreview, uploadedHeroImage);
    setSiteFeedback(siteContentFeedback, "Hero image uploaded to Blob. Save site content to publish it.");
  } catch (error) {
    console.error(error);
    setSiteFeedback(siteContentFeedback, `Could not prepare the hero image: ${error.message}`, true);
    heroImageUpload.value = "";
  }
});
document.querySelector("#clear-hero-image").addEventListener("click", () => {
  uploadedHeroImage = "";
  heroImageChanged = true;
  heroImageField.value = "";
  heroImageUpload.value = "";
  setImagePreview(heroImagePreview, "");
});

staffForm.elements.namedItem("photo").addEventListener("input", (event) => {
  staffPhotoChanged = true;
  uploadedStaffPhoto = "";
  setImagePreview(staffImagePreview, event.currentTarget.value.trim());
});
staffPhotoUpload.addEventListener("change", async () => {
  const file = staffPhotoUpload.files?.[0];
  if (!file) return;
  staffEditorError.hidden = true;
  try {
    uploadedStaffPhoto = await uploadImage(file, { maxDimension: 800, targetBytes: 300 * 1024 });
    staffPhotoChanged = false;
    staffForm.elements.namedItem("photo").value = "";
    setImagePreview(staffImagePreview, uploadedStaffPhoto);
  } catch (error) {
    console.error(error);
    staffEditorError.textContent = `Could not prepare the profile image: ${error.message}`;
    staffEditorError.hidden = false;
    staffPhotoUpload.value = "";
  }
});
document.querySelector("#clear-staff-image").addEventListener("click", () => {
  uploadedStaffPhoto = "";
  staffPhotoChanged = true;
  staffForm.elements.namedItem("photo").value = "";
  staffPhotoUpload.value = "";
  setImagePreview(staffImagePreview, "");
});
document.querySelector("#add-staff").addEventListener("click", () => openStaffEditor(null));
document.querySelector("#staff-editor-close").addEventListener("click", () => staffEditor.close());
document.querySelector("#cancel-staff-edit").addEventListener("click", () => staffEditor.close());
staffEditor.addEventListener("click", (event) => {
  if (event.target === staffEditor) staffEditor.close();
});
staffForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!siteDataReady || !staffForm.reportValidity()) return;
  const existing = staffProfiles.find((profile) => profile.id === editingStaffId);
  const photoField = staffForm.elements.namedItem("photo");
  const profile = {
    id: existing?.id || `staff-${crypto.randomUUID()}`,
    name: staffForm.elements.namedItem("name").value.trim(),
    expertise: staffForm.elements.namedItem("expertise").value.trim(),
    email: staffForm.elements.namedItem("email").value.trim(),
    photo: uploadedStaffPhoto || (staffPhotoChanged
      ? photoField.value.trim()
      : existing?.photo || photoField.value.trim() || window.SiteContentStore.defaultProfileImage),
  };
  const nextStaff = existing
    ? staffProfiles.map((item) => item.id === existing.id ? profile : item)
    : [...staffProfiles, profile];
  const message = existing ? `Updated ${profile.name}.` : `Added ${profile.name}.`;
  if (await saveSiteData(siteSettings, nextStaff, staffFeedback, message)) staffEditor.close();
});
staffList.addEventListener("click", async (event) => {
  const editButton = event.target.closest("[data-edit-staff]");
  if (editButton) {
    const profile = staffProfiles.find((item) => item.id === editButton.dataset.editStaff);
    if (profile) openStaffEditor(profile);
    return;
  }
  const deleteButton = event.target.closest("[data-delete-staff]");
  if (!deleteButton) return;
  const profile = staffProfiles.find((item) => item.id === deleteButton.dataset.deleteStaff);
  if (!profile || !window.confirm(`Delete “${profile.name}” from the staff profiles?`)) return;
  const nextStaff = staffProfiles.filter((item) => item.id !== profile.id);
  await saveSiteData(siteSettings, nextStaff, staffFeedback, `Deleted ${profile.name}.`);
});

// --- Authentication ---
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const password = loginForm.elements.namedItem("password").value;
  const submitButton = loginForm.querySelector('[type="submit"]');
  submitButton.disabled = true;
  try {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Sign-in failed (${response.status}).`);
    setAuthenticated(true);
    loginForm.reset();
    loginError.hidden = true;
  } catch (error) {
    loginError.textContent = error.message;
    loginError.hidden = false;
  } finally {
    submitButton.disabled = false;
  }
});

logoutButton.addEventListener("click", signOut);

// --- Tab navigation ---
function activateAdminSection(targetId) {
  if (!ADMIN_SECTIONS.includes(targetId)) return;
  navLinks.forEach((link) => {
    const isActive = link.hash === `#${targetId}`;
    if (isActive) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  sections.forEach((section) => {
    section.hidden = section.id !== targetId;
  });
}

navLinks.forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    const targetId = link.hash.slice(1);
    activateAdminSection(targetId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

activateAdminSection("projects-section");

window.SiteContentStore.load()
  .then(({ settings, staff, source, databaseConfigured }) => {
    contentDatabaseConfigured = databaseConfigured;
    setEditorEnabled(databaseConfigured);
    siteSettings = settings;
    staffProfiles = staff;
    siteDataReady = true;
    fillSiteContentForm(siteSettings);
    renderStaffList();
    siteContentForm.querySelector('[type="submit"]').disabled = !databaseConfigured;
    servicesForm.querySelector('[type="submit"]').disabled = !databaseConfigured;
    document.querySelector("#add-staff").disabled = !databaseConfigured;
    document.querySelector("#export-site-content").disabled = false;
    document.querySelector("#import-site-content").disabled = !databaseConfigured;
    document.querySelector("#add-studio-image").disabled = !databaseConfigured;
    document.querySelector("#add-service").disabled = !databaseConfigured;
    if (!databaseConfigured) {
      setSiteFeedback(siteContentFeedback, "DATABASE_URL is not configured. Add it to enable saves to Neon.", true);
      setSiteFeedback(staffFeedback, `${staffProfiles.length} starter profiles loaded.`);
    } else if (source === "repository") {
      setSiteFeedback(siteContentFeedback, "Checked-in starter content is active. Saving will create its Neon record.");
    }
  })
  .catch((error) => {
    console.error(error);
    setSiteFeedback(siteContentFeedback, `Could not load site content: ${error.message}`, true);
    setSiteFeedback(staffFeedback, "Staff editing is unavailable until saved site content can be read.", true);
  });

checkSession();

// --- Studio gallery ---
function renderStudioGalleryList() {
  if (!studioGalleryList) return;
  studioGalleryList.innerHTML = studioGalleryImages.length
    ? studioGalleryImages.map((item, index) => {
      const url = typeof item === "string" ? item : item.url;
      const caption = typeof item === "string" ? "" : (item.caption || "");
      return `
        <article class="staff-row">
          <img src="${escapeHtml(imageUrl(url))}" alt="" loading="lazy">
          <div class="staff-row-copy">
            <strong>Image ${index + 1}</strong>
            <span class="studio-gallery-url">${escapeHtml(url)}</span>
            ${caption ? `<span class="studio-gallery-caption">Caption: ${escapeHtml(caption)}</span>` : ""}
          </div>
          <div class="staff-row-actions">
            <button type="button" data-edit-gallery="${index}" ${contentDatabaseConfigured ? "" : "disabled"}>Edit</button>
            <button class="delete-studio" type="button" data-delete-gallery="${index}" ${contentDatabaseConfigured ? "" : "disabled"}>Delete</button>
          </div>
        </article>
      `;
    }).join("")
    : '<p class="staff-empty">No studio images yet. Add images to show them on the Studio page gallery.</p>';
}

function openStudioImageEditor(index) {
  studioImageForm.reset();
  studioImageUpload.value = "";
  studioImageEditorError.hidden = true;
  studioGalleryEditingIndex = index === undefined ? null : index;
  document.querySelector("#studio-image-editor-title").textContent = index === undefined ? "Add studio image" : "Edit studio image";
  const existing = index !== undefined ? studioGalleryImages[index] : null;
  const url = existing && typeof existing === "object" ? existing.url : (existing || "");
  const caption = existing && typeof existing === "object" ? (existing.caption || "") : "";
  studioImageForm.elements.namedItem("studioImageUrl").value = url;
  studioImageForm.elements.namedItem("studioImageCaption").value = caption;
  studioImageEditor.showModal();
  studioImageForm.elements.namedItem("studioImageUrl").focus();
}

async function saveStudioGallery(nextImages, successMessage) {
  if (!siteDataReady || !contentDatabaseConfigured || !siteSettings) {
    setSiteFeedback(studioGalleryFeedback, "DATABASE_URL is not configured. Add it to enable saves to Neon.", true);
    return false;
  }
  try {
    const saved = await window.SiteContentStore.save(
      { ...siteSettings, studioGallery: nextImages },
      staffProfiles,
    );
    siteSettings = saved.settings;
    staffProfiles = saved.staff;
    studioGalleryImages = [...siteSettings.studioGallery];
    renderStudioGalleryList();
    setSiteFeedback(studioGalleryFeedback, successMessage);
    return true;
  } catch (error) {
    console.error(error);
    setSiteFeedback(studioGalleryFeedback, `Could not save Studio gallery: ${error.message}`, true);
    return false;
  }
}

studioImageUpload.addEventListener("change", async () => {
  const file = studioImageUpload.files?.[0];
  if (!file) return;

  const submitButton = studioImageForm.querySelector('[type="submit"]');
  const closeButton = document.querySelector("#studio-image-editor-close");
  const cancelButton = document.querySelector("#cancel-studio-image-edit");
  studioImageUpload.disabled = true;
  submitButton.disabled = true;
  closeButton.disabled = true;
  cancelButton.disabled = true;
  studioImageEditorError.hidden = true;
  try {
    const url = await uploadImage(file, { maxDimension: 1600, targetBytes: 650 * 1024 });
    studioImageForm.elements.namedItem("studioImageUrl").value = url;
    setSiteFeedback(studioGalleryFeedback, "Image uploaded. Save image to add it to the Studio gallery.");
  } catch (error) {
    console.error(error);
    studioImageEditorError.textContent = `Could not prepare image: ${error.message}`;
    studioImageEditorError.hidden = false;
  } finally {
    studioImageUpload.value = "";
    studioImageUpload.disabled = !contentDatabaseConfigured;
    submitButton.disabled = !contentDatabaseConfigured;
    closeButton.disabled = false;
    cancelButton.disabled = false;
  }
});

studioImageForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!studioImageForm.reportValidity()) return;
  const url = studioImageForm.elements.namedItem("studioImageUrl").value.trim();
  const caption = studioImageForm.elements.namedItem("studioImageCaption").value.trim();
  const item = { url, caption };
  const nextImages = [...studioGalleryImages];
  if (studioGalleryEditingIndex !== null) {
    nextImages[studioGalleryEditingIndex] = item;
  } else {
    nextImages.push(item);
  }
  const successMessage = studioGalleryEditingIndex === null
    ? "Studio image added and saved to Neon."
    : "Studio image updated in Neon.";
  if (!await saveStudioGallery(nextImages, successMessage)) return;
  studioImageEditor.close();
  studioGalleryEditingIndex = null;
});

document.querySelector("#add-studio-image").addEventListener("click", () => openStudioImageEditor());
document.querySelector("#studio-image-editor-close").addEventListener("click", () => studioImageEditor.close());
document.querySelector("#cancel-studio-image-edit").addEventListener("click", () => studioImageEditor.close());
document.querySelector("#add-service").addEventListener("click", () => openServiceEditor());
document.querySelector("#service-editor-close").addEventListener("click", () => serviceEditor.close());
document.querySelector("#cancel-service-edit").addEventListener("click", () => serviceEditor.close());
serviceEditor.addEventListener("click", (event) => {
  if (event.target === serviceEditor) serviceEditor.close();
});

servicesList.addEventListener("click", (event) => {
  const editButton = event.target.closest("[data-edit-service]");
  if (editButton) {
    openServiceEditor(Number(editButton.dataset.editService));
    return;
  }
  const deleteButton = event.target.closest("[data-delete-service]");
  if (!deleteButton) return;
  const index = Number(deleteButton.dataset.deleteService);
  if (!window.confirm(`Delete “${services[index]?.title || "this service"}”?`)) return;
  services.splice(index, 1);
  renderServicesList();
});

serviceForm.elements.namedItem("image").addEventListener("input", (event) => {
  serviceImageChanged = true;
  uploadedServiceImage = "";
  setImagePreview(serviceImagePreview, event.currentTarget.value.trim());
});
serviceImageUpload.addEventListener("change", async () => {
  const file = serviceImageUpload.files?.[0];
  if (!file) return;
  try {
    uploadedServiceImage = await uploadImage(file, { maxDimension: 1600, targetBytes: 650 * 1024 });
    serviceImageChanged = false;
    serviceForm.elements.namedItem("image").value = "";
    setImagePreview(serviceImagePreview, uploadedServiceImage);
  } catch (error) {
    serviceEditorError.textContent = error.message;
    serviceEditorError.hidden = false;
  } finally {
    serviceImageUpload.value = "";
  }
});
document.querySelector("#clear-service-image").addEventListener("click", () => {
  uploadedServiceImage = "";
  serviceImageChanged = true;
  serviceForm.elements.namedItem("image").value = "";
  setImagePreview(serviceImagePreview, "");
});

serviceForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!serviceForm.reportValidity()) return;
  const formData = new FormData(serviceForm);
  const value = (name) => String(formData.get(name) || "").trim();
  const existing = editingServiceIndex !== null ? services[editingServiceIndex] : null;
  const service = {
    id: existing?.id || `service-${Date.now()}`,
    indexLabel: value("indexLabel"),
    title: value("title"),
    description: value("description"),
    image: uploadedServiceImage || (serviceImageChanged ? value("image") : (existing?.image || value("image"))),
    imageAlt: value("imageAlt"),
    items: value("items").split(/\r?\n/).map((item) => item.trim()).filter(Boolean).slice(0, 30),
  };
  if (editingServiceIndex !== null) services[editingServiceIndex] = service;
  else services.push(service);
  renderServicesList();
  serviceEditor.close();
});

servicesForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!siteDataReady || !servicesForm.reportValidity()) return;
  const settings = window.SiteContentStore.normalizeSettings(readSiteSettings());
  await saveSiteData(settings, staffProfiles, servicesFeedback, "Services saved to Neon.");
});
studioImageEditor.addEventListener("click", (event) => {
  if (event.target === studioImageEditor) studioImageEditor.close();
});

studioGalleryList.addEventListener("click", async (event) => {
  const editButton = event.target.closest("[data-edit-gallery]");
  if (editButton) {
    const index = Number(editButton.dataset.editGallery);
    openStudioImageEditor(index);
    return;
  }
  const deleteButton = event.target.closest("[data-delete-gallery]");
  if (!deleteButton) return;
  const index = Number(deleteButton.dataset.deleteGallery);
  if (!window.confirm(`Remove studio image ${index + 1}?`)) return;
  const nextImages = studioGalleryImages.filter((_, itemIndex) => itemIndex !== index);
  await saveStudioGallery(nextImages, "Studio image removed from Neon.");
});

window.ProjectStore.load()
  .then(({ projects: items, source, databaseConfigured }) => {
    contentDatabaseConfigured = databaseConfigured;
    setEditorEnabled(databaseConfigured);
    projects = items;
    projectsReady = true;
    populateCategories();
    document.querySelector("#add-project").disabled = !databaseConfigured;
    document.querySelector("#export-register").disabled = false;
    document.querySelector("#import-register").disabled = !databaseConfigured;
    renderTable();
    if (!databaseConfigured) showFeedback("DATABASE_URL is not configured. Add it to enable saves to Neon.", true);
    else if (source === "repository") showFeedback("Checked-in starter projects are active. Saving will create their Neon record.");
  })
  .catch((error) => {
    console.error(error);
    showFeedback(`Could not load the project register: ${error.message}`, true);
  });
