(function () {
  function normalizeProject(project) {
    const item = project && typeof project === "object" ? project : {};
    return {
      id: String(item.id || ""),
      projectNumber: String(item.projectNumber || ""),
      title: String(item.title || ""),
      client: String(item.client || ""),
      category: String(item.category || "Other"),
      buildingType: String(item.buildingType || ""),
      address: String(item.address || ""),
      city: String(item.city || ""),
      region: String(item.region || ""),
      postalCode: String(item.postalCode || ""),
      country: String(item.country || ""),
      coordinates: String(item.coordinates || ""),
      siteAreaSqm: finiteNumber(item.siteAreaSqm),
      grossFloorAreaSqm: finiteNumber(item.grossFloorAreaSqm),
      netFloorAreaSqm: finiteNumber(item.netFloorAreaSqm),
      floorsAboveGround: finiteNumber(item.floorsAboveGround),
      floorsBelowGround: finiteNumber(item.floorsBelowGround),
      constructionCostEstimate: finiteNumber(item.constructionCostEstimate),
      costCurrency: String(item.costCurrency || "ETB"),
      status: String(item.status || "In design"),
      stage: String(item.stage || ""),
      startDate: String(item.startDate || ""),
      completionDate: String(item.completionDate || ""),
      durationMonths: finiteNumber(item.durationMonths),
      description: String(item.description || ""),
      scope: String(item.scope || ""),
      leadArchitect: String(item.leadArchitect || ""),
      engineer: String(item.engineer || ""),
      contractor: String(item.contractor || ""),
      procurementMethod: String(item.procurementMethod || ""),
      sustainability: String(item.sustainability || ""),
      cover: typeof item.cover === "string" ? item.cover : "",
      gallery: Array.isArray(item.gallery) ? item.gallery.filter((image) => typeof image === "string") : [],
      featured: Boolean(item.featured),
      createdAt: String(item.createdAt || ""),
      updatedAt: String(item.updatedAt || ""),
      scale: String(item.scale || ""),
      location: String(item.location || item.address || ""),
      summary: String(item.summary || ""),
    };
  }

  function finiteNumber(value) {
    if (value === "" || value === null || value === undefined) return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  async function load() {
    const response = await fetch("/api/projects");
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Could not load projects (${response.status}).`);
    if (!Array.isArray(data.projects)) throw new TypeError("The project API returned an invalid list.");
    return {
      projects: data.projects.map(normalizeProject),
      source: data.source || "repository",
      databaseConfigured: Boolean(data.databaseConfigured),
    };
  }

  async function save(projects) {
    if (!Array.isArray(projects)) throw new TypeError("Project records must be a list");
    const response = await fetch("/api/projects", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projects: projects.map(normalizeProject) }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Could not save projects (${response.status}).`);
    return data;
  }

  window.ProjectStore = Object.freeze({ load, save, normalizeProject });
})();
