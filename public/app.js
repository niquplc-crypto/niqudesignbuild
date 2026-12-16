const projectGrid = document.querySelector("#project-grid");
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
let galleryStart = 0;
let galleryVisibleCount = 0;
let galleryPaused = false;
let galleryTimer = null;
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
    link.href = formUrl ? formUrl : (email ? `mailto:${email}` : "#contact");
  });
  document.querySelector("#contact-title").href = formUrl ? formUrl : (email ? `mailto:${email}` : "#contact");
  const phone = settings.contactPhone.trim();
  const phoneLink = document.querySelector("#contact-phone");
  phoneLink.textContent = phone;
  phoneLink.href = phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : "#contact";
  setMultilineText(document.querySelector("#contact-address"), settings.contactAddress);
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
let studioRefreshTimer = null;
let studioStart = 0;
let studioVisibleCount = 0;
let studioPaused = false;
let peopleProfiles = [];
let peopleRefreshTimer = null;
let peopleStart = 0;
let peopleVisibleCount = 0;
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
  const layout = galleryLayout();
  if (layout.visible !== studioVisibleCount || studioStart >= studioGalleryItems.length) {
    studioVisibleCount = layout.visible;
    studioStart = 0;
  }
  const visibleCount = Math.min(layout.visible, studioGalleryItems.length);
  const visible = Array.from({ length: visibleCount }, (_, offset) =>
    (studioStart + offset) % studioGalleryItems.length
  );
  container.innerHTML = visible.map((index) => {
    const item = studioGalleryItems[index];
    const url = escapeHtml(mediaUrl(item.url));
    const caption = escapeHtml(item.caption || `Studio image ${String(index + 1).padStart(2, "0")}`);
    return `
      <article class="project-card" role="listitem" style="--gallery-index:${index}">
        <button class="project-open" type="button" data-studio-index="${index}" aria-label="View ${caption}">
          <span class="project-image">
            <img src="${url}" alt="${caption}" loading="lazy" decoding="async">
            <span class="gallery-card-overlay">
              <span class="gallery-card-meta">Studio · ${String(index + 1).padStart(2, "0")}</span>
              <span class="gallery-card-title">${caption}</span>
              <span class="project-arrow" aria-hidden="true">↗</span>
            </span>
          </span>
        </button>
      </article>
    `;
  }).join("");
  setGridLayout(container, layout, visibleCount);
  document.querySelector(".studio-count").textContent =
    `${studioGalleryItems.length} ${studioGalleryItems.length === 1 ? "image" : "images"}${studioGalleryItems.length > visibleCount ? " · rotating" : ""}`;
  attachStudioListeners();
  startStudioRefresh();
}

function attachStudioListeners() {
  const container = document.querySelector("#studio-floating-gallery");
  container.onclick = (event) => {
    const button = event.target.closest("[data-studio-index]");
    if (button) openStudioImage(Number(button.dataset.studioIndex));
  };
  container.onpointerenter = () => { studioPaused = true; };
  container.onpointerleave = () => { studioPaused = false; restartStudioRefresh(); };
  container.onfocusin = () => { studioPaused = true; };
  container.onfocusout = () => {
    window.setTimeout(() => {
      studioPaused = container.contains(document.activeElement);
      if (!studioPaused) restartStudioRefresh();
    }, 0);
  };
  const refreshBtn = document.querySelector("#studio-refresh-btn");
  if (refreshBtn) {
    refreshBtn.onclick = () => {
      refreshStudioGallery();
      restartStudioRefresh();
    };
  }
}

function refreshStudioGallery() {
  const container = document.querySelector("#studio-floating-gallery");
  if (!container || !studioGalleryItems.length) return;
  const layout = galleryLayout();
  if (studioGalleryItems.length > 1) {
    studioStart = (studioStart + layout.step) % studioGalleryItems.length;
  }
  renderStudioGallery(studioGalleryItems);
}

function startStudioRefresh() {
  stopStudioRefresh();
  studioRefreshTimer = window.setInterval(() => {
    if (
      activePage !== pageIds.indexOf("studio")
      || projectDialog.open
      || studioPaused
      || document.hidden
      || window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) return;
    refreshStudioGallery();
  }, 5000);
}

function stopStudioRefresh() {
  if (studioRefreshTimer) {
    window.clearInterval(studioRefreshTimer);
    studioRefreshTimer = null;
  }
}

function restartStudioRefresh() {
  stopStudioRefresh();
  startStudioRefresh();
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
    `${peopleProfiles.length} ${peopleProfiles.length === 1 ? "profile" : "profiles"} · rotating`;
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
  if (!studioGalleryItems.length) return;
  const cover = studioGalleryItems[index].url;
  const dialogContent = document.querySelector("#dialog-content");
  const galleryHtml = studioGalleryItems.map((item, i) => `
    <img src="${escapeHtml(mediaUrl(item.url))}" alt="${escapeHtml(item.caption || `Studio image ${i + 1}`)}" loading="lazy" decoding="async" style="${i === index ? 'border: 3px solid var(--copper);' : ''}">
  `).join("");
  dialogContent.innerHTML = `
    <div class="dialog-media" style="display: grid; grid-template-columns: 1fr; gap: 0;">
      <div style="position: relative; height: 60vh; overflow: hidden; background: #e8e5d7; display: flex; align-items: center; justify-content: center;">
        <img src="${escapeHtml(mediaUrl(cover))}" alt="${escapeHtml(studioGalleryItems[index].caption || `Studio image ${index + 1}`)}" style="width: 100%; height: 100%; object-fit: cover; display: block;">
        <button class="dialog-float-close" type="button" aria-label="Close gallery view">✕</button>
      </div>
      <div class="dialog-gallery" style="grid-template-columns: repeat(5, 1fr); gap: 6px; padding: 12px; background: var(--paper);">
        ${galleryHtml}
      </div>
    </div>
    <div class="dialog-copy" style="padding: 0;">
      <p class="eyebrow" style="font-size: 8px;"><span class="eyebrow-line"></span> NIQU Studio Gallery</p>
    </div>
  `;
  const closeBtn = dialogContent.querySelector(".dialog-float-close");
  closeBtn.addEventListener("click", () => projectDialog.close());
  projectDialog.showModal();
  dialogContent.querySelectorAll(".dialog-gallery img").forEach((thumb, i) => {
    thumb.addEventListener("click", () => {
      const main = dialogContent.querySelector("div:first-child img");
      main.src = mediaUrl(studioGalleryItems[i].url);
      dialogContent.querySelectorAll(".dialog-gallery img").forEach((t) => t.style.border = "none");
      thumb.style.border = "3px solid var(--copper)";
    });
  });
}

function renderStaff(staff) {
  peopleProfiles = staff.filter((profile) =>
    profile.name && !/^staff profile \d+$/i.test(profile.name)
  );
  renderPeopleGallery();
}

function projectAddress(project) {
  const parts = project.address ? [project.address] : [];
  const structured = [project.city, project.region, project.country].filter(Boolean);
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
  if (window.innerWidth <= 560) return { columns: 2, visible: 4, step: 2 };
  if (window.innerWidth <= 800) return { columns: 3, visible: 6, step: 3 };
  return { columns: 4, visible: 8, step: 4 };
}

function setGridLayout(container, layout, visibleCount) {
  container.style.setProperty("--gallery-columns", String(layout.columns));
  container.style.setProperty("--gallery-rows", String(Math.max(1, Math.ceil(visibleCount / layout.columns))));
  container.classList.toggle("is-sparse", visibleCount <= layout.columns);
}

function projectCard(project, index) {
  const image = project.cover
    ? `<img src="${escapeHtml(mediaUrl(project.cover))}" alt="${escapeHtml(project.title)}" loading="lazy" decoding="async">`
    : `<div class="project-placeholder" aria-hidden="true"><span>NIQU<br>STUDIO</span><i></i></div>`;
  const metadata = [project.category, project.client].filter(Boolean).join(" · ");
  const location = projectAddress(project) || project.location || "";
  const scale = project.scale
    || (project.grossFloorAreaSqm ? `GFA ${formatArea(project.grossFloorAreaSqm)}` : project.buildingType)
    || project.status;

  return `
    <article class="project-card" role="listitem" style="--gallery-index:${index}">
      <button class="project-open" type="button" data-project-id="${escapeHtml(project.id)}" aria-label="View ${escapeHtml(project.title)} project">
        <span class="project-image">${image}<span class="project-arrow" aria-hidden="true">↗</span></span>
        <span class="project-info">
          <span class="project-meta"><span>${escapeHtml(metadata)}</span><span>${escapeHtml(location)}</span></span>
          <span class="project-title">${escapeHtml(project.title)}</span>
          <span class="project-scale">${escapeHtml(scale)}</span>
        </span>
      </button>
    </article>`;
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
      project.address, project.city, project.region, project.country, project.status, project.stage,
      project.description, project.scope, project.leadArchitect, project.engineer, project.contractor,
      project.sustainability, project.siteAreaSqm, project.grossFloorAreaSqm, project.netFloorAreaSqm,
      project.constructionCostEstimate, project.costCurrency, project.floorsAboveGround, project.floorsBelowGround,
    ].join(" ").toLocaleLowerCase();
    return searchable.includes(search);
  });
  galleryProjects = sortProjects(filtered, sortSelect.value);
  const layout = galleryLayout();
  if (layout.visible !== galleryVisibleCount || galleryStart >= galleryProjects.length) {
    galleryVisibleCount = layout.visible;
    galleryStart = 0;
  }
  const visibleCount = Math.min(layout.visible, galleryProjects.length);
  const visible = Array.from({ length: visibleCount }, (_, index) => galleryProjects[(galleryStart + index) % galleryProjects.length]);
  projectGrid.innerHTML = visible.length
    ? visible.map(projectCard).join("")
    : `<p class="load-error">No projects match your search.</p>`;
  setGridLayout(projectGrid, layout, visibleCount);
  projectCount.textContent = `${galleryProjects.length} ${galleryProjects.length === 1 ? "project" : "projects"}${galleryProjects.length > layout.visible ? " · rotating" : ""}`;
  galleryShuffle.disabled = galleryProjects.length <= layout.visible;
}

function advanceGallery() {
  const layout = galleryLayout();
  if (galleryProjects.length <= layout.visible) return;
  galleryStart = (galleryStart + layout.step) % galleryProjects.length;
  renderProjects();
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
  if (!/^[A-Z]{3}$/.test(currency)) return `${new Intl.NumberFormat().format(project.constructionCostEstimate)} ${escapeHtml(currency)}`;
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(project.constructionCostEstimate);
  } catch {
    return `${new Intl.NumberFormat().format(project.constructionCostEstimate)} ${escapeHtml(currency)}`;
  }
}

function openProject(project, sourceButton) {
  const gallery = project.gallery
    .slice(0, 3)
    .map((image) => `<img src="${escapeHtml(mediaUrl(image))}" alt="${escapeHtml(project.title)} — project image" loading="lazy" decoding="async">`)
    .join("");
  const cover = project.cover
    ? `<img class="dialog-cover" src="${escapeHtml(mediaUrl(project.cover))}" alt="${escapeHtml(project.title)}" fetchpriority="high">`
    : `<div class="dialog-placeholder" aria-hidden="true"><span>NIQU / PROJECT STUDY</span></div>`;
  const facts = [
    ["Client", project.client],
    ["Location", projectAddress(project) || project.location],
    ["Project type", project.buildingType || project.category],
    ["Site area", formatArea(project.siteAreaSqm)],
    ["Gross floor area", formatArea(project.grossFloorAreaSqm)],
    ["Construction estimate", formatCost(project)],
  ].filter(([, value]) => value);

  dialogContent.innerHTML = `
    <div class="dialog-media">${cover}${gallery ? `<div class="dialog-gallery">${gallery}</div>` : ""}</div>
    <div class="dialog-copy">
      <p class="eyebrow"><span class="eyebrow-line"></span> ${escapeHtml(project.category)} · ${escapeHtml(project.status)}</p>
      <h2 id="dialog-title">${escapeHtml(project.title)}</h2>
      ${project.description ? `<p class="dialog-description">${escapeHtml(project.description)}</p>` : ""}
      ${project.scope ? `<p class="dialog-scope"><strong>Scope</strong> ${escapeHtml(project.scope)}</p>` : ""}
      <dl class="dialog-facts">${facts.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl>
      ${project.sustainability ? `<p class="dialog-sustainability"><strong>Sustainability</strong> ${escapeHtml(project.sustainability)}</p>` : ""}
    </div>
    `;
  projectDialog.showModal();

  const source = sourceButton.querySelector(".project-image").getBoundingClientRect();
  const media = dialogContent.querySelector(".dialog-media");
  const target = media.getBoundingClientRect();
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && typeof media.animate === "function") {
    media.animate([
      {
        transformOrigin: "top left",
        transform: `translate(${source.left - target.left}px, ${source.top - target.top}px) scale(${source.width / target.width}, ${source.height / target.height})`,
      },
      { transformOrigin: "top left", transform: "none" },
    ], { duration: 520, easing: "cubic-bezier(.16, 1, .3, 1)" });
    dialogContent.querySelector(".dialog-copy").animate(
      [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "translateY(0)" }],
      { duration: 320, delay: 100, easing: "ease-out" },
    );
  }
}

function navigateToPage(id, updateHistory = true) {
  const nextIndex = pageIds.indexOf(id);
  if (nextIndex < 0) return;

  hideHomeShortcuts();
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
  galleryStart = 0;
  renderProjects();
  restartGalleryTimer();
}

searchInput.addEventListener("input", resetGallery);
categorySelect.addEventListener("change", resetGallery);
sortSelect.addEventListener("change", resetGallery);
galleryShuffle.addEventListener("click", () => {
  advanceGallery();
  restartGalleryTimer();
});
projectGrid.addEventListener("pointerenter", () => {
  galleryPaused = true;
});
projectGrid.addEventListener("pointerleave", () => {
  galleryPaused = false;
  restartGalleryTimer();
});
projectGrid.addEventListener("focusin", () => {
  galleryPaused = true;
});
projectGrid.addEventListener("focusout", () => {
  window.setTimeout(() => {
    galleryPaused = projectGrid.contains(document.activeElement);
    if (!galleryPaused) restartGalleryTimer();
  }, 0);
});
window.addEventListener("resize", () => {
  const layout = galleryLayout();
  if (layout.visible !== galleryVisibleCount) resetGallery();
  if (layout.visible !== studioVisibleCount) {
    studioStart = 0;
    renderStudioGallery(studioGalleryItems);
  }
  if (layout.visible !== peopleVisibleCount) {
    peopleStart = 0;
    renderPeopleGallery();
  }
});

projectGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-project-id]");
  if (!button) return;
  const project = projects.find((item) => item.id === button.dataset.projectId);
  if (project) openProject(project, button);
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
    projectGrid.innerHTML = `<p class="load-error">The portfolio could not be loaded. Please refresh the page.</p>`;
    projectCount.textContent = "";
    galleryShuffle.disabled = true;
    console.error(error);
  });
