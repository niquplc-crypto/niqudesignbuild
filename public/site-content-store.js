(function () {
  const DEFAULT_PROFILE_IMAGE = "";
  const DEFAULT_SETTINGS = Object.freeze({
    heroEyebrow: "Design · Build · Ethiopia",
    heroTitle: "Home",
    heroDescription: "",
    heroImage: "",
    heroImageAlt: "Architectural visualization of the Awash River Complex",
    studioTitle: "Studio",
    studioDescription: "",
    studioGallery: [],
    servicesEyebrow: "What we do",
    servicesTitle: "Our Services",
    servicesAside: "From first concept through construction.",
    services: [
      {
        id: "design",
        indexLabel: "01 / Design",
        title: "Design",
        description: "Architectural design from early concept through design development.",
        image: "https://images.unsplash.com/photo-1698846296220-e44d9d4b9100?auto=format&fit=crop&w=1200&q=80",
        imageAlt: "Architectural design",
        items: ["Concept design", "Design development", "Detailed drawings"]
      },
      {
        id: "consultation",
        indexLabel: "02 / Technical guidance",
        title: "Consultation & Supervision",
        description: "On-site guidance to solve project-specific technical challenges.",
        image: "https://images.unsplash.com/photo-1621905252507-b35492cc74b4?auto=format&fit=crop&w=1200&q=80",
        imageAlt: "Technical consultation",
        items: ["Quantity surveying", "In-person consultations", "Site supervision", "Detailed drawings", "MEP & structural advice"]
      },
      {
        id: "construction",
        indexLabel: "03 / Construction",
        title: "Construction",
        description: "Full construction or selected subcontracted work packages.",
        image: "https://images.unsplash.com/photo-1774931363306-5a896cd4dd02?auto=format&fit=crop&w=1200&q=80",
        imageAlt: "Construction site",
        items: ["Full construction", "Subcontracting", "Site coordination"]
      }
    ],
    contactEmail: "niquplc@gmail.com",
    contactPhone: "+251 911 289 217",
    contactAddress: "22 Djibuti Street\nAddis Ababa, Ethiopia",
    contactMapLocation: "22 Djibuti Street\nAddis Ababa, Ethiopia",
    contactFormUrl: "https://docs.google.com/forms/d/e/1FAIpQLSfmxxtV8RewraDUuqI51mXS1Yj-UzI4dK82kX2f4C0oVuBPNw/viewform?usp=sharing&ouid=108350488963498242689",
  });
  function normalizeSettings(value) {
    const item = value && typeof value === "object" ? value : {};
    return {
      heroEyebrow: text(item.heroEyebrow, DEFAULT_SETTINGS.heroEyebrow),
      heroTitle: text(item.heroTitle, DEFAULT_SETTINGS.heroTitle),
      heroDescription: text(item.heroDescription, DEFAULT_SETTINGS.heroDescription),
      heroImage: text(item.heroImage, DEFAULT_SETTINGS.heroImage),
      heroImageAlt: text(item.heroImageAlt, DEFAULT_SETTINGS.heroImageAlt),
      studioTitle: text(item.studioTitle, DEFAULT_SETTINGS.studioTitle),
      studioDescription: text(item.studioDescription, DEFAULT_SETTINGS.studioDescription),
      studioGallery: Array.isArray(item.studioGallery)
        ? item.studioGallery.map((item) => {
            if (typeof item === "string") return { url: item, caption: "" };
            return {
              url: typeof item.url === "string" ? item.url : "",
              caption: typeof item.caption === "string" ? item.caption : "",
            };
          })
        : [...DEFAULT_SETTINGS.studioGallery],
      servicesEyebrow: text(item.servicesEyebrow, DEFAULT_SETTINGS.servicesEyebrow),
      servicesTitle: text(item.servicesTitle, DEFAULT_SETTINGS.servicesTitle),
      servicesAside: text(item.servicesAside, DEFAULT_SETTINGS.servicesAside),
      services: Array.isArray(item.services)
        ? item.services.slice(0, 20).map((service, index) => {
            const value = service && typeof service === "object" ? service : {};
            return {
              id: text(value.id, `service-${index + 1}`),
              indexLabel: text(value.indexLabel, `${String(index + 1).padStart(2, "0")} / Service`),
              title: text(value.title, ""),
              description: text(value.description, ""),
              image: text(value.image, ""),
              imageAlt: text(value.imageAlt, ""),
              items: Array.isArray(value.items)
                ? value.items.filter((entry) => typeof entry === "string").map((entry) => entry.trim()).filter(Boolean).slice(0, 30)
                : [],
            };
          })
        : DEFAULT_SETTINGS.services.map((service) => ({ ...service, items: [...service.items] })),
      contactEmail: text(item.contactEmail, DEFAULT_SETTINGS.contactEmail),
      contactPhone: text(item.contactPhone, DEFAULT_SETTINGS.contactPhone),
      contactAddress: text(item.contactAddress, DEFAULT_SETTINGS.contactAddress),
      contactMapLocation: text(item.contactMapLocation, text(item.contactAddress, DEFAULT_SETTINGS.contactMapLocation)),
      contactFormUrl: text(item.contactFormUrl, DEFAULT_SETTINGS.contactFormUrl),
    };
  }

  function googleMapsQuery(location) {
    return text(location, "").trim().replace(/\s*\r?\n\s*/g, ", ");
  }

  function googleMapsEmbedUrl(location) {
    const query = googleMapsQuery(location);
    return query ? `https://maps.google.com/maps?q=${encodeURIComponent(query)}&output=embed` : "";
  }

  function googleMapsSearchUrl(location) {
    const query = googleMapsQuery(location);
    return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : "";
  }

  function normalizeStaff(list) {
    if (!Array.isArray(list)) throw new TypeError("Staff profiles must be a list.");
    return list.map((profile, index) => {
      const item = profile && typeof profile === "object" ? profile : {};
      return {
        id: text(item.id, `staff-profile-${index + 1}`),
        name: text(item.name, ""),
        expertise: text(item.expertise, ""),
        email: text(item.email, ""),
        photo: text(item.photo, DEFAULT_PROFILE_IMAGE) || DEFAULT_PROFILE_IMAGE,
      };
    });
  }

  function text(value, fallback) {
    return typeof value === "string" ? value : fallback;
  }

  async function load() {
    const response = await fetch("/api/site-content");
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Could not load site content (${response.status}).`);
    if (!data.settings || typeof data.settings !== "object" || Array.isArray(data.settings) || !Array.isArray(data.staff)) {
      throw new Error("The site-content API returned an invalid response.");
    }
    return {
      settings: normalizeSettings(data.settings),
      staff: normalizeStaff(data.staff),
      source: data.source || "repository",
    };
  }

  async function save(settings, staff) {
    const normalizedSettings = normalizeSettings(settings);
    const normalizedStaff = normalizeStaff(staff);
    if (new Set(normalizedStaff.map((profile) => profile.id)).size !== normalizedStaff.length) {
      throw new TypeError("Staff profile IDs must be unique.");
    }
    const response = await fetch("/api/site-content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settings: normalizedSettings, staff: normalizedStaff }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Could not save site content (${response.status}).`);
    return {
      settings: normalizeSettings(data.settings),
      staff: normalizeStaff(data.staff),
    };
  }

  window.SiteContentStore = Object.freeze({
    load,
    save,
    normalizeSettings,
    normalizeStaff,
    googleMapsEmbedUrl,
    googleMapsSearchUrl,
    defaultProfileImage: DEFAULT_PROFILE_IMAGE,
  });
})();
