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
    studioValues: ["Listen first", "Design with care", "Build for belonging"],
    studioGallery: [],
    contactEmail: "niquplc@gmail.com",
    contactPhone: "+251 911 289 217",
    contactAddress: "22 Djibuti Street\nAddis Ababa, Ethiopia",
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
      studioValues: Array.from({ length: 3 }, (_, index) => {
        const values = Array.isArray(item.studioValues) ? item.studioValues : [];
        return text(values[index], DEFAULT_SETTINGS.studioValues[index]);
      }),
      studioGallery: Array.isArray(item.studioGallery)
        ? item.studioGallery.map((item) => {
            if (typeof item === "string") return { url: item, caption: "" };
            return {
              url: typeof item.url === "string" ? item.url : "",
              caption: typeof item.caption === "string" ? item.caption : "",
            };
          })
        : [...DEFAULT_SETTINGS.studioGallery],
      contactEmail: text(item.contactEmail, DEFAULT_SETTINGS.contactEmail),
      contactPhone: text(item.contactPhone, DEFAULT_SETTINGS.contactPhone),
      contactAddress: text(item.contactAddress, DEFAULT_SETTINGS.contactAddress),
      contactFormUrl: text(item.contactFormUrl, DEFAULT_SETTINGS.contactFormUrl),
    };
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
    defaultProfileImage: DEFAULT_PROFILE_IMAGE,
  });
})();
