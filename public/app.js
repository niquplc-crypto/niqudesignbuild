const projectSelector = document.querySelector("#project-selector");
const projectSliderPreview = document.querySelector("#project-slider-preview");
const projectDetail = document.querySelector("#project-detail");
const workLayout = document.querySelector(".work-layout");
const projectDialog = document.querySelector("#project-dialog");
const dialogContent = document.querySelector("#dialog-content");
const projectCount = document.querySelector(".project-count");
const galleryShuffle = document.querySelector("#gallery-shuffle");
const searchInput = document.querySelector("#project-search");
const categorySelect = document.querySelector("#project-category");
const sortSelect = document.querySelector("#project-sort");
const menuToggle = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".primary-nav");
const pageSections = [...document.querySelectorAll(".page-view")];
const pageIds = pageSections.map((section) => section.id);
const homeView = pageSections.find((section) => section.id === "home");
const pageCurrent = document.querySelector("#page-current");
const pagePrev = document.querySelector("#page-prev");
const pageNext = document.querySelector("#page-next");
const homeShortcuts = document.querySelector("#home-shortcuts");
let projects = [];
let galleryProjects = [];
let selectedProjectId = "";
let galleryPaused = false;
let galleryTimer = null;
let projectPreviewTimer = null;
let projectLongPressTimer = null;
let projectLongPressStart = null;
let projectLongPressActivated = false;
let projectWheelGestureActive = false;
let projectWheelGestureDirection = 0;
let projectWheelGestureTimer = null;
let projectTouchStart = null;
let activePage = 0;
let wheelGestureTimer = null;
let wheelGestureActive = false;
let homeTouchStartY = null;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function mediaUrl(path) {
  if (!path) return "";
  if (/^(data:|https?:\/\/|\/)/i.test(path)) return path;
  return `/media/${path.split("/").map(encodeURIComponent).join("/")}`;
}

function setMultilineText(element, value) {
  element.innerHTML = escapeHtml(value).replace(/\r?\n/g, "<br>");
}

function renderSiteContent(settings) {
  const heroImage = document.querySelector("#hero-image");
  if (settings.heroImage) heroImage.src = mediaUrl(settings.heroImage);
  else heroImage.removeAttribute("src");
  heroImage.alt = settings.heroImageAlt;
  const heroEyebrow = document.querySelector("#hero-eyebrow-text");
  heroEyebrow.textContent = settings.heroEyebrow;
  heroEyebrow.parentElement.hidden = !settings.heroEyebrow.trim();
  setMultilineText(document.querySelector("#hero-title"), settings.heroTitle);
  const heroDescription = document.querySelector("#hero-description");
  setMultilineText(heroDescription, settings.heroDescription);
  heroDescription.hidden = !settings.heroDescription.trim();
  setMultilineText(document.querySelector("#studio-title"), settings.studioTitle);
  const studioDescription = document.querySelector("#studio-description");
  setMultilineText(studioDescription, settings.studioDescription);
  studioDescription.hidden = !settings.studioDescription.trim();
  renderServices(settings);
  renderStudioGallery(settings.studioGallery);

  const formUrl = settings.contactFormUrl.trim();
  const email = settings.contactEmail.trim();
  document.querySelectorAll(".contact-email").forEach((link) => {
    link.textContent = email;
    link.href = email ? `mailto:${email}` : "#contact";
  });
  const inquiryUrl = formUrl || (email ? `mailto:${email}` : "#contact");
  document.querySelectorAll(".project-inquiry-button").forEach((link) => {
    link.href = inquiryUrl;
  });
  const phone = settings.contactPhone.trim();
  const phoneLink = document.querySelector("#contact-phone");
  phoneLink.textContent = phone;
  phoneLink.href = phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : "#contact";
  const address = settings.contactAddress.trim();
  setMultilineText(document.querySelector("#contact-address"), address);
  const mapLocation = settings.contactMapLocation.trim();
  const mapUrl = window.SiteContentStore.googleMapsSearchUrl(mapLocation);
  const mapLink = document.querySelector("#contact-map-link");
  mapLink.hidden = !mapUrl;
  mapLink.href = mapUrl || "#contact";
  const mapSection = document.querySelector("#contact-map-section");
  const mapFrame = document.querySelector("#contact-map");
  const embedUrl = window.SiteContentStore.googleMapsEmbedUrl(mapLocation);
  mapSection.hidden = !embedUrl;
  if (embedUrl) mapFrame.src = embedUrl;
  else mapFrame.removeAttribute("src");
  document.querySelector("#contact-map-open").href = mapUrl || "#contact";
}

function renderServices(settings) {
  const eyebrow = document.querySelector("#services-eyebrow");
  const title = document.querySelector("#services-title");
  const aside = document.querySelector("#services-aside");
  eyebrow.textContent = settings.servicesEyebrow;
  eyebrow.parentElement.hidden = !settings.servicesEyebrow.trim();
  title.textContent = settings.servicesTitle;
  aside.textContent = settings.servicesAside;
  aside.hidden = !settings.servicesAside.trim();

  const grid = document.querySelector("#services-grid");
  const services = Array.isArray(settings.services) ? settings.services : [];
  grid.style.gridTemplateColumns = `repeat(${Math.max(1, Math.min(services.length || 1, 3))}, minmax(0, 1fr))`;
  grid.innerHTML = services.length
    ? services.map((service) => {
        const image = mediaUrl(service.image);
        const style = image
          ? `style="background-image:linear-gradient(180deg, rgba(18,27,23,.38), rgba(18,27,23,.86)), url('${escapeHtml(image).replace(/'/g, "%27")}')"`
          : "";
        const items = (service.items || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("");
        return `
          <article class="service-card" ${style} role="article" aria-label="${escapeHtml(service.imageAlt || service.title)}">
            <span class="service-card-index">${escapeHtml(service.indexLabel)}</span>
            <h3>${escapeHtml(service.title)}</h3>
            <p class="service-card-description">${escapeHtml(service.description)}</p>
            ${items ? `<ul class="service-list">${items}</ul>` : ""}
          </article>`;
      }).join("")
    : '<p class="load-error">No services added yet.</p>';
}

let studioGalleryItems = [];
let studioColumns = 0;
let peopleProfiles = [];
let peopleRefreshTimer = null;
let peopleStart = 0;
let peopleVisibleCount = 0;
let peopleColumns = 0;
let peoplePaused = false;

function renderStudioGallery(images) {
  studioGalleryItems = images || [];
  const container = document.querySelector("#studio-floating-gallery");
  if (!container) return;
  if (!studioGalleryItems.length) {
    container.innerHTML = '<p class="load-error">No studio images added yet.</p>';
    document.querySelector(".studio-count").textContent = "";
    return;
  }
  const layout = studioGalleryLayout();
  studioColumns = layout.columns;
  container.innerHTML = studioGalleryItems.map((item, index) => {
    const url = escapeHtml(mediaUrl(item.url));
    const caption = escapeHtml(item.caption || `Studio image ${String(index + 1).padStart(2, "0")}`);
    return `
      <article class="project-card studio-card" role="listitem">
        <button class="project-open" type="button" data-studio-index="${index}" aria-label="View ${caption}">
          <span class="project-image">
            <img src="${url}" alt="${caption}" loading="lazy" decoding="async">
            <span class="studio-card-caption">${caption}</span>
          </span>
        </button>
      </article>
    `;
  }).join("");
  container.style.setProperty("--gallery-columns", String(layout.columns));
  container.style.setProperty("--gallery-rows", String(Math.ceil(studioGalleryItems.length / layout.columns)));
  container.classList.remove("is-sparse");
  document.querySelector(".studio-count").textContent =
    `${studioGalleryItems.length} ${studioGalleryItems.length === 1 ? "image" : "images"}`;
  attachStudioListeners();
}

function attachStudioListeners() {
  const container = document.querySelector("#studio-floating-gallery");
  container.onclick = (event) => {
    const button = event.target.closest("[data-studio-index]");
    if (button) openStudioImage(Number(button.dataset.studioIndex));
  };
}

function renderPeopleGallery() {
  const container = document.querySelector("#team-grid");
  if (!container) return;
  if (!peopleProfiles.length) {
    container.innerHTML = '<p class="load-error">No team profiles have been added.</p>';
    document.querySelector(".people-count").textContent = "";
    return;
  }
  const layout = galleryLayout();
  if (layout.visible !== peopleVisibleCount || peopleStart >= peopleProfiles.length) {
    peopleVisibleCount = layout.visible;
    peopleStart = 0;
  }
  peopleColumns = layout.columns;
  const visibleCount = Math.min(layout.visible, peopleProfiles.length);
  const visible = Array.from({ length: visibleCount }, (_, offset) =>
    (peopleStart + offset) % peopleProfiles.length
  );
  container.innerHTML = visible.map((index) => {
    const profile = peopleProfiles[index];
    const name = escapeHtml(profile.name);
    const photo = escapeHtml(mediaUrl(profile.photo || window.SiteContentStore.defaultProfileImage));
    const expertise = escapeHtml(profile.expertise || "");
    const email = profile.email
      ? `<a class="project-arrow" href="mailto:${escapeHtml(profile.email)}" aria-label="Email ${name}">↗</a>`
      : "";
    return `
      <article class="project-card people-card" role="listitem" style="--gallery-index:${index}">
        <div class="project-open">
          <span class="project-image">
            <img src="${photo}" alt="Profile photo of ${name}" loading="lazy" decoding="async">
            <span class="gallery-card-overlay people-card-overlay">
              <span class="gallery-card-meta">${expertise}</span>
              <span class="gallery-card-title">${name}</span>
              ${email}
            </span>
          </span>
        </div>
      </article>
    `;
  }).join("");
  setGridLayout(container, layout, visibleCount);
  document.querySelector(".people-count").textContent =
    `${peopleProfiles.length} ${peopleProfiles.length === 1 ? "profile" : "profiles"}${peopleProfiles.length > visibleCount ? " · rotating" : ""}`;
  document.querySelector("#people-refresh-btn").disabled = peopleProfiles.length <= visibleCount;
  attachPeopleListeners();
  startPeopleRefresh();
}

function attachPeopleListeners() {
  const container = document.querySelector("#team-grid");
  container.onpointerenter = () => { peoplePaused = true; };
  container.onpointerleave = () => { peoplePaused = false; restartPeopleRefresh(); };
  container.onfocusin = () => { peoplePaused = true; };
  container.onfocusout = () => {
    window.setTimeout(() => {
      peoplePaused = container.contains(document.activeElement);
      if (!peoplePaused) restartPeopleRefresh();
    }, 0);
  };
  const refreshBtn = document.querySelector("#people-refresh-btn");
  if (refreshBtn) {
    refreshBtn.onclick = () => {
      refreshPeopleGallery();
      restartPeopleRefresh();
    };
  }
}

function refreshPeopleGallery() {
  if (!peopleProfiles.length) return;
  const layout = galleryLayout();
  if (peopleProfiles.length > 1) {
    peopleStart = (peopleStart + layout.step) % peopleProfiles.length;
  }
  renderPeopleGallery();
}

function startPeopleRefresh() {
  stopPeopleRefresh();
  if (peopleProfiles.length <= peopleVisibleCount) return;
  peopleRefreshTimer = window.setInterval(() => {
    if (
      activePage !== pageIds.indexOf("people")
      || projectDialog.open
      || peoplePaused
      || document.hidden
      || window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) return;
    refreshPeopleGallery();
  }, 5000);
}

function stopPeopleRefresh() {
  if (peopleRefreshTimer) {
    window.clearInterval(peopleRefreshTimer);
    peopleRefreshTimer = null;
  }
}

function restartPeopleRefresh() {
  stopPeopleRefresh();
  startPeopleRefresh();
}

function openStudioImage(index) {
  const item = studioGalleryItems[index];
  if (!item) return;
  const dialogContent = document.querySelector("#dialog-content");
  dialogContent.innerHTML = `
    <div class="studio-image-viewer">
      <img src="${escapeHtml(mediaUrl(item.url))}" alt="${escapeHtml(item.caption || `Studio image ${index + 1}`)}">
    </div>
  `;
  const image = dialogContent.querySelector("img");
  projectDialog.style.width = "";
  projectDialog.style.height = "";
  projectDialog.showModal();
  const fitImage = () => {
    if (!image.naturalWidth || !image.naturalHeight) return;
    const maxWidth = Math.min(window.innerWidth * 0.84, 1120);
    const maxHeight = Math.min(window.innerHeight * 0.78, 760);
    const scale = Math.min(1, maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
    projectDialog.style.width = `${Math.round(image.naturalWidth * scale)}px`;
    projectDialog.style.height = `${Math.round(image.naturalHeight * scale)}px`;
  };
  image.addEventListener("load", fitImage, { once: true });
  if (image.complete) fitImage();
}

function renderStaff(staff) {
  peopleProfiles = staff.filter((profile) =>
    profile.name && !/^staff profile \d+$/i.test(profile.name)
  );
  renderPeopleGallery();
}

function projectAddress(project) {
  const parts = project.address ? [project.address] : [];
  const structured = [project.city, project.region, project.postalCode, project.country].filter(Boolean);
  const address = (project.address || "").toLocaleLowerCase();
  for (const part of (project.location || "").split(",").map((value) => value.trim()).filter(Boolean)) {
    if (structured.some((value) => value.toLocaleLowerCase() === part.toLocaleLowerCase())) continue;
    if (address.includes(part.toLocaleLowerCase())) continue;
    if (!parts.includes(part)) parts.push(part);
  }
  for (const part of structured) {
    if (part && !parts.includes(part)) parts.push(part);
  }
  return parts.join(", ");
}

function formatArea(value) {
  if (value === null || value === undefined || value === "") return "";
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value)} m²`;
}

function galleryLayout() {
  if (window.innerWidth <= 800) return { columns: 1, visible: 3, step: 1 };
  return { columns: 3, visible: 3, step: 3 };
}

function studioGalleryLayout() {
  if (window.innerHeight <= 520) return { columns: 3 };
  if (window.innerWidth <= 560) return { columns: 2 };
  if (window.innerWidth <= 800) return { columns: 3 };
  return { columns: 4 };
}

function setGridLayout(container, layout, visibleCount) {
  container.style.setProperty("--gallery-columns", String(layout.columns));
  container.style.setProperty("--gallery-rows", String(Math.max(1, Math.ceil(visibleCount / layout.columns))));
  container.classList.toggle("is-sparse", visibleCount < layout.columns);
}

function sortProjects(items, sortBy) {
  const copy = [...items];
  if (sortBy === "title") return copy.sort((a, b) => a.title.localeCompare(b.title));
  if (sortBy === "client") return copy.sort((a, b) => (a.client || "").localeCompare(b.client || "") || a.title.localeCompare(b.title));
  if (sortBy === "siteArea") return copy.sort((a, b) => (b.siteAreaSqm ?? -1) - (a.siteAreaSqm ?? -1));
  if (sortBy === "area") return copy.sort((a, b) => (b.grossFloorAreaSqm ?? -1) - (a.grossFloorAreaSqm ?? -1));
  if (sortBy === "cost") return copy.sort((a, b) => (b.constructionCostEstimate ?? -1) - (a.constructionCostEstimate ?? -1));
  return copy.sort((a, b) => Number(b.featured) - Number(a.featured) || a.title.localeCompare(b.title));
}

function renderProjects() {
  const search = searchInput.value.trim().toLocaleLowerCase();
  const selectedCategory = categorySelect.value;
  const filtered = projects.filter((project) => {
    if (selectedCategory !== "All" && project.category !== selectedCategory) return false;
    if (!search) return true;
    const searchable = [
      project.title, project.client, project.projectNumber, project.category, project.buildingType,
      project.address, project.city, project.region, project.postalCode, project.country, project.status, project.stage,
      project.description, project.scope, project.leadArchitect, project.engineer, project.contractor,
      project.sustainability, project.siteAreaSqm, project.grossFloorAreaSqm, project.netFloorAreaSqm,
      project.constructionCostEstimate, project.costCurrency, project.floorsAboveGround, project.floorsBelowGround,
    ].join(" ").toLocaleLowerCase();
    return searchable.includes(search);
  });
  galleryProjects = sortProjects(filtered, sortSelect.value);
  const previousProjectId = selectedProjectId;
  if (!galleryProjects.some((project) => project.id === selectedProjectId)) {
    selectedProjectId = galleryProjects[0]?.id || "";
  }
  if (selectedProjectId !== previousProjectId) selectedProjectImage = 0;
  projectCount.textContent = `${galleryProjects.length} ${galleryProjects.length === 1 ? "project" : "projects"}`;
  galleryShuffle.disabled = galleryProjects.length <= 1;
  renderProjectSelector();
  renderProjectDetail();
}

function renderProjectSelector() {
  projectSelector.innerHTML = galleryProjects.length
    ? galleryProjects.map((project, index) => {
        const selected = project.id === selectedProjectId;
        const cover = project.cover
          ? `<img src="${escapeHtml(mediaUrl(project.cover))}" alt="" loading="lazy" decoding="async">`
          : "";
        return `
          <button class="project-slider-item${selected ? " is-active" : ""}" type="button"
            data-project-id="${escapeHtml(project.id)}" aria-label="${escapeHtml(project.title)} — ${escapeHtml(project.category)} · ${escapeHtml(project.status)}"
            aria-pressed="${selected}">
            <span class="project-slider-index">${String(index + 1).padStart(2, "0")}</span>
            <span class="project-slider-thumb">${cover}</span>
            <span class="project-slider-copy">
              <span class="project-slider-name">${escapeHtml(project.title)}</span>
              <span class="project-slider-meta">${escapeHtml(project.category)} · ${escapeHtml(project.status)}</span>
            </span>
            <span class="project-slider-marker" aria-hidden="true"></span>
          </button>`;
      }).join("")
    : '<p class="load-error">No projects match your search.</p>';
  closeProjectPreview();
}

function showProjectPreview(button) {
  const project = galleryProjects.find((item) => item.id === button.dataset.projectId);
  if (!project) return;
  window.clearTimeout(projectPreviewTimer);
  const image = project.cover
    ? `<img src="${escapeHtml(mediaUrl(project.cover))}" alt="" decoding="async">`
    : '<span class="project-slider-preview-placeholder" aria-hidden="true">NIQU</span>';
  projectSliderPreview.innerHTML = `
    ${image}
    <span class="project-slider-preview-copy">
      <strong>${escapeHtml(project.title)}</strong>
      <span>${escapeHtml(project.category)} · ${escapeHtml(project.status)}</span>
    </span>`;
  projectSliderPreview.hidden = false;
  projectSliderPreview.setAttribute("aria-hidden", "false");
  const buttonRect = button.getBoundingClientRect();
  const previewRect = projectSliderPreview.getBoundingClientRect();
  const left = Math.max(8, Math.min(buttonRect.right + 12, window.innerWidth - previewRect.width - 8));
  const top = Math.max(8, Math.min(buttonRect.top + (buttonRect.height - previewRect.height) / 2, window.innerHeight - previewRect.height - 8));
  projectSliderPreview.style.left = `${left}px`;
  projectSliderPreview.style.top = `${top}px`;
}

function closeProjectPreview(delay = 0) {
  window.clearTimeout(projectPreviewTimer);
  projectPreviewTimer = window.setTimeout(() => {
    projectSliderPreview.hidden = true;
    projectSliderPreview.setAttribute("aria-hidden", "true");
  }, delay);
}

function updateProjectSelection() {
  const buttons = [...projectSelector.querySelectorAll("[data-project-id]")];
  const selectedButton = buttons.find((button) => button.dataset.projectId === selectedProjectId);
  buttons.forEach((button) => {
    const selected = button === selectedButton;
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  selectedButton?.scrollIntoView({ block: "nearest" });
}

function renderProjectDetail() {
  const project = galleryProjects.find((item) => item.id === selectedProjectId);
  if (!project) {
    projectDetail.innerHTML = "";
    return;
  }
  const images = [...new Set([project.cover, ...project.gallery].filter(Boolean).map(mediaUrl))];
  const image = images.length
    ? `<img src="${escapeHtml(images[selectedProjectImage] || images[0])}" alt="${escapeHtml(project.title)}" fetchpriority="high">`
    : `<span class="project-detail-placeholder" aria-hidden="true">NIQU / PROJECT STUDY</span>`;
  const location = projectAddress(project) || project.location;
  const facts = [
    ["Project number", project.projectNumber],
    ["Client", project.client],
    ["Location", location],
    ["Coordinates", project.coordinates],
    ["Building type", project.buildingType],
    ["Site area", project.siteAreaSqm === null ? "" : formatArea(project.siteAreaSqm)],
    ["Gross floor area", project.grossFloorAreaSqm === null ? "" : formatArea(project.grossFloorAreaSqm)],
    ["Net floor area", project.netFloorAreaSqm === null ? "" : formatArea(project.netFloorAreaSqm)],
    ["Floors above ground", project.floorsAboveGround],
    ["Floors below ground", project.floorsBelowGround],
    ["Construction estimate", project.constructionCostEstimate === null ? "" : formatCost(project)],
    ["Status", project.status],
    ["Stage", project.stage],
    ["Start date", project.startDate],
    ["Completion date", project.completionDate],
    ["Duration", project.durationMonths === null ? "" : `${project.durationMonths} months`],
    ["Lead architect", project.leadArchitect],
    ["Engineer", project.engineer],
    ["Contractor", project.contractor],
    ["Procurement", project.procurementMethod],
  ].filter(([, value]) => value !== "" && value !== null && value !== undefined);

  projectDetail.innerHTML = `
    <div class="project-detail-content">
      <div class="project-detail-media">
        <div class="project-detail-image">
          ${image}
          <span class="project-detail-image-index">${String(selectedProjectImage + 1).padStart(2, "0")} / ${String(Math.max(images.length, 1)).padStart(2, "0")}</span>
        </div>
        ${images.length > 1 ? `
          <div class="project-detail-thumbnails" role="group" aria-label="Project images">
            ${images.map((url, index) => `
              <button class="project-detail-thumbnail${index === selectedProjectImage ? " is-active" : ""}"
                type="button" data-image-index="${index}" data-image-src="${escapeHtml(url)}"
                aria-label="Show image ${index + 1} of ${images.length}" aria-pressed="${index === selectedProjectImage}">
                <img src="${escapeHtml(url)}" alt="" loading="lazy" decoding="async">
              </button>`).join("")}
          </div>` : ""}
      </div>
      <div class="project-detail-copy">
        <p class="project-detail-eyebrow">${escapeHtml(project.category)} <span></span> ${escapeHtml(project.status)}</p>
        <h3>${escapeHtml(project.title)}</h3>
        ${project.summary && project.summary !== project.description ? `<p class="project-detail-summary">${escapeHtml(project.summary)}</p>` : ""}
        ${project.description ? `<p class="project-detail-description">${escapeHtml(project.description)}</p>` : ""}
        ${project.scope ? `<p class="project-detail-extra"><strong>Scope</strong>${escapeHtml(project.scope)}</p>` : ""}
        ${project.sustainability ? `<p class="project-detail-extra"><strong>Sustainability</strong>${escapeHtml(project.sustainability)}</p>` : ""}
        <dl class="project-detail-facts">
          ${facts.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}
        </dl>
      </div>
    </div>`;
}

function selectProject(id) {
  if (!galleryProjects.some((project) => project.id === id) || id === selectedProjectId) return;
  selectedProjectId = id;
  selectedProjectImage = 0;
  updateProjectSelection();
  renderProjectDetail();
  restartGalleryTimer();
}

function showProjectImage(index) {
  const thumbnail = projectDetail.querySelector(`[data-image-index="${index}"]`);
  const image = projectDetail.querySelector(".project-detail-image img");
  if (!thumbnail || !image) return;
  selectedProjectImage = index;
  image.src = thumbnail.dataset.imageSrc;
  image.alt = `${galleryProjects.find((project) => project.id === selectedProjectId)?.title || "Project"} — image ${index + 1}`;
  projectDetail.querySelector(".project-detail-image-index").textContent =
    `${String(index + 1).padStart(2, "0")} / ${String(projectDetail.querySelectorAll(".project-detail-thumbnail").length).padStart(2, "0")}`;
  projectDetail.querySelectorAll(".project-detail-thumbnail").forEach((button) => {
    const selected = button === thumbnail;
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

function advanceGallery(direction = 1) {
  if (galleryProjects.length <= 1) return;
  const currentIndex = galleryProjects.findIndex((project) => project.id === selectedProjectId);
  const nextIndex = (currentIndex + direction + galleryProjects.length) % galleryProjects.length;
  const nextProject = galleryProjects[nextIndex];
  if (nextProject) selectProject(nextProject.id);
}

function restartGalleryTimer() {
  window.clearInterval(galleryTimer);
  galleryTimer = window.setInterval(() => {
    if (
      activePage !== pageIds.indexOf("work")
      || projectDialog.open
      || galleryPaused
      || document.hidden
      || window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) return;
    advanceGallery();
  }, 5000);
}

function formatCost(project) {
  if (project.constructionCostEstimate === null || project.constructionCostEstimate === undefined) return "";
  const currency = project.costCurrency || "ETB";
  if (!/^[A-Z]{3}$/.test(currency)) return `${new Intl.NumberFormat().format(project.constructionCostEstimate)} ${currency}`;
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(project.constructionCostEstimate);
  } catch {
    return `${new Intl.NumberFormat().format(project.constructionCostEstimate)} ${currency}`;
  }
}

function navigateToPage(id, updateHistory = true) {
  const nextIndex = pageIds.indexOf(id);
  if (nextIndex < 0) return;

  hideHomeShortcuts();
  document.body.classList.toggle("is-home-page", id === "home");
  navigation.classList.remove("is-open");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open menu");
  activePage = nextIndex;
  pageSections.forEach((section, index) => {
    const isActive = index === activePage;
    section.hidden = !isActive;
    section.classList.toggle("is-active", isActive);
    section.setAttribute("aria-hidden", String(!isActive));
  });
  pageCurrent.textContent = String(activePage + 1).padStart(2, "0");
  pagePrev.disabled = activePage === 0;
  pageNext.disabled = activePage === pageIds.length - 1;
  navigation.querySelectorAll('a[href^="#"]').forEach((link) => {
    if (link.hash === `#${id}`) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  if (updateHistory && location.hash !== `#${id}`) {
    history.pushState({ page: id }, "", `#${id}`);
  }
  if (id === "work") restartGalleryTimer();
}

function toggleHomeShortcuts() {
  if (activePage !== 0 || !homeShortcuts || !homeView) return;
  const isOpening = homeShortcuts.hidden;
  homeShortcuts.hidden = !isOpening;
  homeShortcuts.classList.toggle("is-visible", isOpening);
  homeView.classList.toggle("is-exploring", isOpening);
}

function hideHomeShortcuts() {
  if (!homeShortcuts || !homeView) return;
  homeShortcuts.hidden = true;
  homeShortcuts.classList.remove("is-visible");
  homeView.classList.remove("is-exploring");
}

window.addEventListener("wheel", (event) => {
  if (activePage !== 0 || Math.abs(event.deltaY) <= 8) return;
  if (!wheelGestureActive) toggleHomeShortcuts();
  wheelGestureActive = true;
  window.clearTimeout(wheelGestureTimer);
  wheelGestureTimer = window.setTimeout(() => {
    wheelGestureActive = false;
  }, 500);
}, { passive: true });

window.addEventListener("touchstart", (event) => {
  homeTouchStartY = activePage === 0 ? event.touches[0]?.clientY ?? null : null;
}, { passive: true });

window.addEventListener("touchmove", (event) => {
  const currentY = event.touches[0]?.clientY;
  if (homeTouchStartY === null || activePage !== 0 || !Number.isFinite(currentY)) return;
  if (Math.abs(homeTouchStartY - currentY) > 24) {
    homeTouchStartY = null;
    toggleHomeShortcuts();
  }
}, { passive: true });

window.addEventListener("touchend", () => {
  homeTouchStartY = null;
}, { passive: true });

homeView?.addEventListener("click", (event) => {
  if (homeView.classList.contains("is-exploring") && !homeShortcuts.contains(event.target)) {
    hideHomeShortcuts();
  }
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && homeShortcuts && !homeShortcuts.hidden) hideHomeShortcuts();
});

document.addEventListener("click", (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  if (link.hash === "#main") {
    event.preventDefault();
    document.querySelector("#main").focus({ preventScroll: true });
    return;
  }
  const id = decodeURIComponent(link.hash.slice(1));
  if (!pageIds.includes(id)) return;
  event.preventDefault();
  navigateToPage(id);
});

pagePrev.addEventListener("click", () => {
  if (activePage > 0) navigateToPage(pageIds[activePage - 1]);
});
pageNext.addEventListener("click", () => {
  if (activePage < pageIds.length - 1) navigateToPage(pageIds[activePage + 1]);
});
window.addEventListener("popstate", () => navigateToPage(pageIds.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home", false));
window.addEventListener("hashchange", () => navigateToPage(pageIds.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home", false));

function resetGallery() {
  renderProjects();
  restartGalleryTimer();
}

searchInput.addEventListener("input", resetGallery);
categorySelect.addEventListener("change", resetGallery);
sortSelect.addEventListener("change", resetGallery);
galleryShuffle.addEventListener("click", () => {
  advanceGallery();
});
workLayout.addEventListener("pointerenter", () => {
  galleryPaused = true;
});
workLayout.addEventListener("pointerleave", () => {
  updateGalleryPause();
  restartGalleryTimer();
});
workLayout.addEventListener("focusin", () => {
  galleryPaused = true;
});
workLayout.addEventListener("focusout", () => {
  window.setTimeout(() => {
    updateGalleryPause();
    if (!galleryPaused) restartGalleryTimer();
  }, 0);
});
workLayout.addEventListener("wheel", (event) => {
  if (
    activePage !== pageIds.indexOf("work")
    || projectDialog.open
    || Math.abs(event.deltaY) <= 8
    || Math.abs(event.deltaX) > Math.abs(event.deltaY)
  ) return;
  event.preventDefault();
  const direction = event.deltaY > 0 ? 1 : -1;
  if (projectWheelGestureActive && direction === projectWheelGestureDirection) {
    window.clearTimeout(projectWheelGestureTimer);
    projectWheelGestureTimer = window.setTimeout(() => {
      projectWheelGestureActive = false;
      projectWheelGestureDirection = 0;
    }, 450);
    return;
  }
  projectWheelGestureActive = true;
  projectWheelGestureDirection = direction;
  advanceGallery(direction);
  projectWheelGestureTimer = window.setTimeout(() => {
    projectWheelGestureActive = false;
    projectWheelGestureDirection = 0;
  }, 450);
}, { passive: false });
workLayout.addEventListener("touchstart", (event) => {
  if (
    activePage !== pageIds.indexOf("work")
    || event.target.closest(".project-detail-thumbnails")
    || !event.touches[0]
  ) return;
  projectTouchStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
}, { passive: true });
workLayout.addEventListener("touchend", (event) => {
  if (!projectTouchStart || !event.changedTouches[0]) return;
  const deltaY = projectTouchStart.y - event.changedTouches[0].clientY;
  const deltaX = projectTouchStart.x - event.changedTouches[0].clientX;
  projectTouchStart = null;
  if (Math.abs(deltaY) > 45 && Math.abs(deltaY) > Math.abs(deltaX)) {
    advanceGallery(deltaY > 0 ? 1 : -1);
  }
}, { passive: true });
workLayout.addEventListener("touchcancel", () => {
  projectTouchStart = null;
}, { passive: true });
projectSelector.addEventListener("click", (event) => {
  const button = event.target.closest("[data-project-id]");
  if (button) {
    window.clearTimeout(projectLongPressTimer);
    projectLongPressActivated = false;
    selectProject(button.dataset.projectId);
  }
});
projectSelector.addEventListener("pointerover", (event) => {
  if (event.pointerType === "touch") return;
  const button = event.target.closest("[data-project-id]");
  if (button && !button.contains(event.relatedTarget)) showProjectPreview(button);
});
projectSelector.addEventListener("pointerout", (event) => {
  const button = event.target.closest("[data-project-id]");
  if (button && !button.contains(event.relatedTarget)) closeProjectPreview(120);
});
projectSelector.addEventListener("focusin", (event) => {
  const button = event.target.closest("[data-project-id]");
  if (button) showProjectPreview(button);
});
projectSelector.addEventListener("focusout", (event) => {
  if (event.target.closest("[data-project-id]")) closeProjectPreview(120);
});
projectSelector.addEventListener("pointerdown", (event) => {
  if (event.pointerType !== "touch") return;
  const button = event.target.closest("[data-project-id]");
  if (!button) return;
  window.clearTimeout(projectLongPressTimer);
  projectLongPressActivated = false;
  projectLongPressStart = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, button };
  projectLongPressTimer = window.setTimeout(() => {
    projectLongPressActivated = true;
    showProjectPreview(button);
  }, 500);
});
projectSelector.addEventListener("pointermove", (event) => {
  if (!projectLongPressStart || projectLongPressStart.pointerId !== event.pointerId) return;
  if (Math.hypot(event.clientX - projectLongPressStart.x, event.clientY - projectLongPressStart.y) > 10) {
    window.clearTimeout(projectLongPressTimer);
    projectLongPressStart = null;
  }
});
projectSelector.addEventListener("pointerup", (event) => {
  if (!projectLongPressStart || projectLongPressStart.pointerId !== event.pointerId) return;
  window.clearTimeout(projectLongPressTimer);
  projectLongPressStart = null;
  if (projectLongPressActivated) closeProjectPreview(1800);
});
projectSelector.addEventListener("pointercancel", () => {
  window.clearTimeout(projectLongPressTimer);
  projectLongPressStart = null;
  projectLongPressActivated = false;
  closeProjectPreview();
});
projectSelector.addEventListener("contextmenu", (event) => {
  if (event.target.closest("[data-project-id]")) event.preventDefault();
});
projectSliderPreview.addEventListener("pointerenter", () => window.clearTimeout(projectPreviewTimer));
projectSliderPreview.addEventListener("pointerleave", () => closeProjectPreview(120));
projectDetail.addEventListener("click", (event) => {
  const button = event.target.closest("[data-image-index]");
  if (!button) return;
  showProjectImage(Number(button.dataset.imageIndex));
});

function updateGalleryPause() {
  galleryPaused = workLayout.matches(":hover") || workLayout.contains(document.activeElement);
}

window.addEventListener("resize", () => {
  const layout = galleryLayout();
  const studioLayout = studioGalleryLayout();
  if (studioLayout.columns !== studioColumns) renderStudioGallery(studioGalleryItems);
  if (layout.visible !== peopleVisibleCount || layout.columns !== peopleColumns) {
    peopleStart = 0;
    renderPeopleGallery();
  }
});

projectDialog.querySelector(".dialog-close").addEventListener("click", () => projectDialog.close());
projectDialog.addEventListener("close", restartGalleryTimer);
projectDialog.addEventListener("click", (event) => {
  if (event.target === projectDialog) projectDialog.close();
});

menuToggle.addEventListener("click", () => {
  const isExpanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isExpanded));
  menuToggle.setAttribute("aria-label", isExpanded ? "Open menu" : "Close menu");
  navigation.classList.toggle("is-open", !isExpanded);
});
navigation.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    navigation.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open menu");
  }
});

document.querySelector("#current-year").textContent = new Date().getFullYear();
navigateToPage(pageIds.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home", false);
if (!pageIds.includes(location.hash.slice(1))) history.replaceState({ page: "home" }, "", "#home");

window.SiteContentStore.load()
  .then(({ settings, staff }) => {
    renderSiteContent(settings);
    renderStaff(staff);
  })
  .catch((error) => {
    const notice = document.querySelector("#site-content-error");
    notice.textContent = `Site content could not be loaded: ${error.message}`;
    notice.hidden = false;
    console.error(error);
  });

window.ProjectStore.load()
  .then(({ projects: items }) => {
    projects = items;
    renderProjects();
    restartGalleryTimer();
  })
  .catch((error) => {
    projectSelector.innerHTML = `<p class="load-error">The portfolio could not be loaded. Please refresh the page.</p>`;
    projectCount.textContent = "";
    projectDetail.innerHTML = "";
    galleryShuffle.disabled = true;
    console.error(error);
  });
