async function loadPartial(containerId, filePath) {
  const container = document.getElementById(containerId);
  if (!container) return;

  try {
    const response = await fetch(filePath);
    if (!response.ok) {
      throw new Error(`Failed to load ${filePath}`);
    }
    const html = await response.text();
    container.innerHTML = html;
  } catch (error) {
    console.error(error);
    container.innerHTML = `
      <section class="chapter-placeholder">
        <div class="chapter-placeholder__inner">
          <span>Error</span>
          <h2>Content failed to load</h2>
          <p>Please check the file path: ${filePath}</p>
        </div>
      </section>
    `;
  }
}

function initMapStory() {
  const story = document.querySelector("[data-map-story]");
  if (!story) return;

  const buttons = Array.from(story.querySelectorAll(".map-story__button"));
  const panels = Array.from(story.querySelectorAll(".map-panel"));
  let currentIndex = 0;

  function activatePanel(index) {
    buttons.forEach((button, i) => {
      button.classList.toggle("active", i === index);
    });

    panels.forEach((panel, i) => {
      panel.classList.toggle("active", i === index);
    });

    currentIndex = index;

    if (window.__chapterMaps && window.__chapterMapViews) {
      setTimeout(() => {
        const activeMap = window.__chapterMaps[index];
        const activeLayer = window.__chapterMapViews[index];

        if (activeMap) {
          activeMap.invalidateSize();
        }

        if (activeMap && activeLayer) {
          activeMap.fitBounds(activeLayer.getBounds(), { padding: [20, 20] });
        }
      }, 120);
    }
  }

  buttons.forEach((button, index) => {
    button.addEventListener("click", () => activatePanel(index));
  });

  document.addEventListener("keydown", (event) => {
    const chapter = document.querySelector(".chapter--site-selection");
    if (!chapter) return;

    const rect = chapter.getBoundingClientRect();
    const chapterVisible = rect.top < window.innerHeight && rect.bottom > 0;
    if (!chapterVisible) return;

    if (event.key === "ArrowRight") {
      activatePanel((currentIndex + 1) % panels.length);
    }

    if (event.key === "ArrowLeft") {
      activatePanel((currentIndex - 1 + panels.length) % panels.length);
    }
  });
}

async function fetchGeoJSON(path) {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Failed to load ${path}`);
  }
  return response.json();
}

function getEqColor(value, paletteName = "palette1") {
  const normalized = String(value || "")
    .trim()
    .replace(/\s+/g, "")
    .replace(/–/g, "-")
    .replace(/—/g, "-")
    .replace(/_/g, "-")
    .toLowerCase();

  const palettes = {
    palette1: {
      "high-high": "#d5b893",
      "high-low": "#6f4d38",
      "low-high": "#617891",
      "low-low": "#25344f"
    },
    palette2: {
      "high-high": "#efd4c4",
      "high-low": "#ac5b67",
      "low-high": "#e2b3c2",
      "low-low": "#4e0714"
    },
    palette3: {
      "high-high": "#e4c5af",
      "high-low": "#eb8445",
      "low-high": "#4068bc",
      "low-low": "#9cbcc6"
    },
    palette4: {
      "high-high": "#d4cab4",
      "high-low": "#7f3025",
      "low-high": "#4d8a8b",
      "low-low": "#83b8a2"
    }
  };

  const palette = palettes[paletteName] || palettes.palette1;
  return palette[normalized] || "#4b5563";
}

function getQuantileBreaks(values, classCount = 5) {
  const sorted = [...values].sort((a, b) => a - b);
  const breaks = [];

  for (let i = 1; i < classCount; i++) {
    const index = Math.floor((sorted.length * i) / classCount);
    breaks.push(sorted[Math.min(index, sorted.length - 1)]);
  }

  return breaks;
}

function getPSMIColor(value, breaks, paletteName = "palette3") {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "#3a434d";
  }

  const palettes = {
    palette3: [
      "#dfeae9",   // Mystic
      "#accfc5",   // Jet Stream
      "#97b6b1",   // Summer Green
      "#97a78c",   // Sage
      "#496246"    // Axolotl
    ],
    palette4: [
      "#f2d0b2",   // Blushed
      "#dba370",   // Burst
      "#d3d8d6",   // Bonnet
      "#c2bc96",   // Sage
      "#61491c"    // Moss
    ]
  };

  const colors = palettes[paletteName] || palettes.palette3;

  if (value <= breaks[0]) return colors[0];
  if (value <= breaks[1]) return colors[1];
  if (value <= breaks[2]) return colors[2];
  if (value <= breaks[3]) return colors[3];
  return colors[4];
}

function createLegendHTML(title, items) {
  const rows = items
    .map(
      (item) => `
        <div class="map-overlay-legend__item">
          <span class="map-overlay-legend__swatch" style="background:${item.color};"></span>
          <span>${item.label}</span>
        </div>
      `
    )
    .join("");

  return `
    <p class="map-overlay-legend__title">${title}</p>
    <div class="map-overlay-legend__items">
      ${rows}
    </div>
  `;
}

function createMapBase(containerId) {
  const map = L.map(containerId, {
    zoomControl: false,
    attributionControl: false
  });

  L.tileLayer(
    "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    {
      subdomains: "abcd",
      maxZoom: 19
    }
  ).addTo(map);

  return map;
}

function fitMapToLayer(map, layer) {
  const bounds = layer.getBounds();
  if (bounds.isValid()) {
    map.fitBounds(bounds, { padding: [20, 20] });
  }
}

function addBoundaryLayer(map, boundaryData) {
  return L.geoJSON(boundaryData, {
    style: {
      color: "rgba(255,255,255,0.22)",
      weight: 0.8,
      fillOpacity: 0
    },
    interactive: false
  }).addTo(map);
}

function formatTooltipHTML(title, valueLabel, value) {
  return `
    <div class="ward-tooltip">
      <strong>${title || "Unknown ward"}</strong><br>
      ${valueLabel}: ${value ?? "N/A"}
    </div>
  `;
}

function formatWardLookupTooltip(properties) {
  const wardName = properties.Name_Eng || properties.Ward_Name || "Unknown ward";
  const eqDiv = properties.eq_diversity ?? "N/A";
  const eqPop = properties.eq_population ?? "N/A";
  const psmiPop =
    properties.PSMI_Pop !== undefined && properties.PSMI_Pop !== null
      ? Number(properties.PSMI_Pop).toFixed(2)
      : "N/A";
  const psmiNight =
    properties.PSMI_Night !== undefined && properties.PSMI_Night !== null
      ? Number(properties.PSMI_Night).toFixed(2)
      : "N/A";

  return `
    <div class="lookup-tooltip">
      <strong>${wardName}</strong>
      Accessibility × Diversity: ${eqDiv}<br>
      Accessibility × Population: ${eqPop}<br>
      PSMI_Pop: ${psmiPop}<br>
      PSMI_Night: ${psmiNight}
    </div>
  `;
}

function mergeWardAttributes(psmiData, diversityData, populationData) {
  const diversityMap = new Map(
    diversityData.features.map((f) => [f.properties.Name_Eng, f.properties.Eq_Type])
  );

  const populationMap = new Map(
    populationData.features.map((f) => [f.properties.Name_Eng, f.properties.Eq_Type])
  );

  return {
    ...psmiData,
    features: psmiData.features.map((feature) => {
      const wardName = feature.properties.Name_Eng;
      return {
        ...feature,
        properties: {
          ...feature.properties,
          eq_diversity: diversityMap.get(wardName) || "N/A",
          eq_population: populationMap.get(wardName) || "N/A"
        }
      };
    })
  };
}

function initSelectionLookupMap(mergedWardData) {
  const container = document.getElementById("selection-lookup-map");
  if (!container) return null;

  const map = L.map("selection-lookup-map", {
    zoomControl: false,
    attributionControl: false
  });

  L.tileLayer(
    "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    {
      subdomains: "abcd",
      maxZoom: 19
    }
  ).addTo(map);

  const wardLayer = L.geoJSON(mergedWardData, {
    style: {
      color: "rgba(255,255,255,0.78)",
      weight: 1.3,
      fillOpacity: 0
    },
    onEachFeature: (feature, layer) => {
      layer.bindTooltip(formatWardLookupTooltip(feature.properties), {
        sticky: true,
        direction: "top",
        opacity: 1,
        className: "lookup-tooltip-box"
      });

      layer.on({
        mouseover: () => {
          layer.setStyle({
            color: "rgba(255,255,255,1)",
            weight: 2.2,
            fillOpacity: 0.08
          });
        },
        mouseout: () => {
          wardLayer.resetStyle(layer);
        }
      });
    }
  }).addTo(map);

  const bounds = wardLayer.getBounds();
  if (bounds.isValid()) {
    map.fitBounds(bounds, { padding: [20, 20] });
  }

  return map;
}

const SELECTED_WARD_STORY = {
  "Thanh My Tay": {
    kicker: "Ward A",
    title: "Thanh My Tay",
    image: "illustration/Thanh My Tay.jpg",
    signal: [
      "Spatial proximity without clear equity.",
      "Nearby services, uneven everyday access."
    ],
    insight: [
      "Mixed-income residential setting.",
      "Low- and high-income groups in close physical range."
    ],
    focus: [
      "Equity in everyday services.",
      "Quality, range, and practical access."
    ],
    metrics: [
      "Accessibility × Diversity: High–High",
      "Accessibility × Population: High–High",
      "PSMI_Pop: high mismatch index",
      "PSMI_Night: high mismatch index",
      "Urban Heat: moderate thermal stress",
      "Walkability: strong pedestrian support"
    ]
  },
  "Vinh Hoi": {
    kicker: "Ward B",
    title: "Vinh Hoi",
    image: "illustration/Vinh Hoi.jpg",
    signal: [
      "Measured accessibility appears relatively strong.",
      "Practical usability may still be uneven."
    ],
    insight: [
      "Older, denser residential area.",
      "Many elderly residents with slower daily mobility."
    ],
    focus: [
      "Measured versus lived accessibility.",
      "Mobility limits, timing, and travel mode."
    ],
    metrics: [
      "Accessibility × Diversity: High–Low",
      "Accessibility × Population: High–High",
      "PSMI_Pop: moderate mismatch index",
      "PSMI_Night: low mismatch index",
      "Urban Heat: severe thermal stress",
      "Walkability: limited pedestrian support"
    ]
  },
  "Binh Quoi": {
    kicker: "Ward C",
    title: "Binh Quoi",
    image: "illustration/Binh Quoi.jpg",
    signal: [
      "Lower measured accessibility.",
      "Formal indicators do not tell the full story."
    ],
    insight: [
      "Residents report a more workable daily life.",
      "Support may extend beyond formal service data."
    ],
    focus: [
      "Informal support systems.",
      "Neighbour networks and hidden everyday access."
    ],
    metrics: [
      "Accessibility × Diversity: Low-Low",
      "Accessibility × Population: Low-Low",
      "PSMI_Pop: low mismatch index",
      "PSMI_Night: high mismatch index",
      "Urban Heat: low thermal stress",
      "Walkability: strong pedestrian support"
    ]
  }
};

function renderSelectedWardStory(wardName) {
  const data = SELECTED_WARD_STORY[wardName];
  if (!data) return;

  const kicker = document.getElementById("selected-ward-kicker");
  const title = document.getElementById("selected-ward-title");
  const img = document.getElementById("selected-ward-image");
  const signal = document.getElementById("selected-ward-signal");
  const insight = document.getElementById("selected-ward-insight");
  const focus = document.getElementById("selected-ward-focus");
  const metrics = document.getElementById("selected-ward-metrics");
  const card = document.getElementById("selected-wards-story-card");

  if (kicker) kicker.textContent = data.kicker;
  if (title) title.textContent = data.title;

  if (img) {
    img.src = data.image;
    img.alt = data.title;
  }

  if (signal) {
    signal.innerHTML = data.signal.map(item => `<li>${item}</li>`).join("");
  }

  if (insight) {
    insight.innerHTML = data.insight.map(item => `<li>${item}</li>`).join("");
  }

  if (focus) {
    focus.innerHTML = data.focus.map(item => `<li>${item}</li>`).join("");
  }

  if (metrics && data.metrics) {
    metrics.innerHTML = data.metrics.map(item => `<li>${item}</li>`).join("");
  }

  if (card) {
    card.classList.add("is-visible");
  }
}

function initSelectedWardsStoryMap(wardData) {
  const container = document.getElementById("selected-wards-story-map");
  if (!container) return null;

  const map = L.map("selected-wards-story-map", {
    zoomControl: false,
    attributionControl: false
  });

  L.tileLayer(
    "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    {
      subdomains: "abcd",
      maxZoom: 19
    }
  ).addTo(map);

  const baseLayer = L.geoJSON(wardData, {
    style: {
      color: "rgba(255,255,255,0.18)",
      weight: 1,
      fillOpacity: 0
    },
    interactive: false
  }).addTo(map);

  let focusLayer = null;

  function activateWard(wardName) {
    document.querySelectorAll(".selected-wards-story__tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.ward === wardName);
    });

    const card = document.getElementById("selected-wards-story-card");

    if (focusLayer) {
      map.removeLayer(focusLayer);
    }

    const target = {
      ...wardData,
      features: wardData.features.filter(
        (f) => f.properties.Name_Eng === wardName
      )
    };

    focusLayer = L.geoJSON(target, {
      style: {
        color: "rgba(255,255,255,0.96)",
        weight: 2.4,
        fillColor: "#d7b98e",
        fillOpacity: 0.14
      },
      onEachFeature: (_feature, layer) => {
        const wardInfo = SELECTED_WARD_STORY[wardName];
        if (!wardInfo || !wardInfo.metrics) return;

        layer.bindTooltip(
          `
          <div class="selected-ward-tooltip">
            <div><strong>Accessibility × Diversity</strong>${(wardInfo.metrics[0] || "").replace("Accessibility × Diversity: ", "")}</div>
            <div><strong>Accessibility × Population</strong>${(wardInfo.metrics[1] || "").replace("Accessibility × Population: ", "")}</div>
            <div><strong>PSMI_Pop</strong>${(wardInfo.metrics[2] || "").replace("PSMI_Pop: ", "")}</div>
            <div><strong>PSMI_Night</strong>${(wardInfo.metrics[3] || "").replace("PSMI_Night: ", "")}</div>
            <div><strong>Urban Heat</strong>${(wardInfo.metrics[4] || "").replace("Urban Heat: ", "")}</div>
            <div><strong>Walkability</strong>${(wardInfo.metrics[5] || "").replace("Walkability: ", "")}</div>
          </div>
          `,
          {
            sticky: true,
            direction: "top",
            opacity: 0.8,
            className: "selected-ward-tooltip-box"
          }
        );
      }
    }).addTo(map);

    const bounds = focusLayer.getBounds();
    if (bounds.isValid()) {
      map.flyToBounds(bounds, {
        paddingTopLeft: [80, 80],
        paddingBottomRight: [520, 80],
        maxZoom: 12,
        duration: 1.15
      });
    }

    renderSelectedWardStory(wardName);
    
  }

  document.querySelectorAll(".selected-wards-story__tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      activateWard(btn.dataset.ward);
      setTimeout(() => map.invalidateSize(), 120);
    });
  });

  const allBounds = baseLayer.getBounds();
  if (allBounds.isValid()) {
    map.fitBounds(allBounds, { padding: [20, 20] });
  }

  activateWard("Thanh My Tay");

  return map;
}

function createEqMap(containerId, legendId, thematicData, boundaryData, title, paletteName = "palette1") {
  const map = createMapBase(containerId);

  addBoundaryLayer(map, boundaryData);

  const thematicLayer = L.geoJSON(thematicData, {
    style: (feature) => ({
      color: "rgba(255,255,255,0.16)",
      weight: 1,
      fillColor: getEqColor(feature.properties.Eq_Type, paletteName),
      fillOpacity: 0.6
    }),
    onEachFeature: (feature, layer) => {
      const wardName = feature.properties.Name_Eng || feature.properties.name || "Unknown ward";
      const eqType = feature.properties.Eq_Type || "N/A";

      layer.bindTooltip(
        formatTooltipHTML(wardName, "Type", eqType),
        {
          sticky: true,
          direction: "top",
          opacity: 1
        }
      );

      layer.on({
        mouseover: () => {
          layer.setStyle({
            weight: 2,
            color: "rgba(255,255,255,0.42)"
          });
        },
        mouseout: () => {
          thematicLayer.resetStyle(layer);
        }
      });
    }
  }).addTo(map);

  fitMapToLayer(map, thematicLayer);

  const paletteLegends = {
    palette1: [
      { color: "#d5b893", label: "High-High" },
      { color: "#6f4d38", label: "High-Low" },
      { color: "#617891", label: "Low-High" },
      { color: "#25344f", label: "Low-Low" }
    ],
    palette2: [
      { color: "#efd4c4", label: "High-High" },
      { color: "#ac5b67", label: "High-Low" },
      { color: "#e2b3c2", label: "Low-High" },
      { color: "#4e0714", label: "Low-Low" }
    ],
    palette3: [
      { color: "#e4c5af", label: "High-High" },
      { color: "#eb8445", label: "High-Low" },
      { color: "#4068bc", label: "Low-High" },
      { color: "#9cbcc6", label: "Low-Low" }
    ],
    palette4: [
      { color: "#d4cab4", label: "High-High" },
      { color: "#7f3025", label: "High-Low" },
      { color: "#4d8a8b", label: "Low-High" },
      { color: "#83b8a2", label: "Low-Low" }
    ]
  };

  const legend = document.getElementById(legendId);
  if (legend) {
    legend.innerHTML = createLegendHTML(
      title,
      paletteLegends[paletteName] || paletteLegends.palette1
    );
  }

  return { map, layer: thematicLayer };
}

function createPSMIMap(containerId, legendId, thematicData, boundaryData, field, title, paletteName = "palette3") {
  const values = thematicData.features
    .map((f) => Number(f.properties[field]))
    .filter((v) => !Number.isNaN(v));

  const breaks = getQuantileBreaks(values, 5);

  const map = createMapBase(containerId);

  addBoundaryLayer(map, boundaryData);

  const thematicLayer = L.geoJSON(thematicData, {
    style: (feature) => {
      const value = Number(feature.properties[field]);
      return {
        color: "rgba(255,255,255,0.16)",
        weight: 1,
        fillColor: getPSMIColor(value, breaks, paletteName),
        fillOpacity: 0.6
      };
    },
    onEachFeature: (feature, layer) => {
      const wardName = feature.properties.Name_Eng || feature.properties.name || "Unknown ward";
      const rawValue = feature.properties[field];
      const value =
        rawValue !== null && rawValue !== undefined && !Number.isNaN(Number(rawValue))
          ? Number(rawValue).toFixed(2)
          : "N/A";

      const label = field === "PSMI_Pop" ? "PSMI_Pop" : "PSMI_Night";

      layer.bindTooltip(
        formatTooltipHTML(wardName, label, value),
        {
          sticky: true,
          direction: "top",
          opacity: 1
        }
      );

      layer.on({
        mouseover: () => {
          layer.setStyle({
            weight: 2,
            color: "rgba(255,255,255,0.42)"
          });
        },
        mouseout: () => {
          thematicLayer.resetStyle(layer);
        }
      });
    }
  }).addTo(map);

  fitMapToLayer(map, thematicLayer);

  const paletteLegends = {
    palette3: [
      { color: "#dfeae9", label: `≤ ${breaks[0].toFixed(2)}` },
      { color: "#accfc5", label: `${breaks[0].toFixed(2)} – ${breaks[1].toFixed(2)}` },
      { color: "#97b6b1", label: `${breaks[1].toFixed(2)} – ${breaks[2].toFixed(2)}` },
      { color: "#97a78c", label: `${breaks[2].toFixed(2)} – ${breaks[3].toFixed(2)}` },
      { color: "#496246", label: `> ${breaks[3].toFixed(2)}` }
    ],
    palette4: [
      { color: "#f2d0b2", label: `≤ ${breaks[0].toFixed(2)}` },
      { color: "#dba370", label: `${breaks[0].toFixed(2)} – ${breaks[1].toFixed(2)}` },
      { color: "#d3d8d6", label: `${breaks[1].toFixed(2)} – ${breaks[2].toFixed(2)}` },
      { color: "#c2bc96", label: `${breaks[2].toFixed(2)} – ${breaks[3].toFixed(2)}` },
      { color: "#61491c", label: `> ${breaks[3].toFixed(2)}` }
    ]
  };

  const legend = document.getElementById(legendId);
  if (legend) {
    legend.innerHTML = createLegendHTML(
      title,
      paletteLegends[paletteName] || paletteLegends.palette3
    );
  }

  return { map, layer: thematicLayer };
}

function filterByExistingWardNames(sourceData, wardNames) {
  return {
    ...sourceData,
    features: sourceData.features.filter((feature) =>
      wardNames.has(feature.properties.Name_Eng)
    )
  };
}

async function initChapterMaps() {
  const map1 = document.getElementById("map-view-1");
  if (!map1) return;

  const [
    accessibilityDiversity,
    accessibilityPopulation,
    boundary,
    psmi
  ] = await Promise.all([
    fetchGeoJSON("gis/Accessibility_Diversity_Equity.geojson"),
    fetchGeoJSON("gis/Accessibility_Population_Equity.geojson"),
    fetchGeoJSON("gis/boundary.geojson"),
    fetchGeoJSON("gis/ward_psmi_v2.geojson")
  ]);
  
  const validWardNames = new Set(
    psmi.features.map((feature) => feature.properties.Name_Eng)
  );

  const filteredAccessibilityDiversity = filterByExistingWardNames(
    accessibilityDiversity,
    validWardNames
  );

  const filteredAccessibilityPopulation = filterByExistingWardNames(
    accessibilityPopulation,
    validWardNames
  );

  const mergedWardData = mergeWardAttributes(
    psmi,
    filteredAccessibilityDiversity,
    filteredAccessibilityPopulation
  );

  window.__selectionLookupMap = initSelectionLookupMap(mergedWardData);
  try {
    const selectedWardsStoryMap = initSelectedWardsStoryMap(psmi);

    if (selectedWardsStoryMap) {
      window.__selectedWardsStoryMap = selectedWardsStoryMap;

      setTimeout(() => {
        selectedWardsStoryMap.invalidateSize();
      }, 150);
    }
  } catch (error) {
    console.error("Selected wards story map failed:", error);
  }

  const mapInstances = [
  createEqMap(
    "map-view-1",
    "map-legend-1",
    filteredAccessibilityDiversity,
    boundary,
    "Accessibility × Diversity",
    "palette1"
  ),
  createEqMap(
    "map-view-2",
    "map-legend-2",
    filteredAccessibilityPopulation,
    boundary,
    "Accessibility × Population",
    "palette2"
  ),
  createPSMIMap(
    "map-view-3",
    "map-legend-3",
    psmi,
    boundary,
    "PSMI_Pop",
    "PSMI × Population Density",
    "palette3"
  ),
  createPSMIMap(
    "map-view-4",
    "map-legend-4",
    psmi,
    boundary,
    "PSMI_Night",
    "PSMI × Night Vitality",
    "palette4"
  )
];

window.__chapterMaps = mapInstances.map((item) => item.map);
window.__chapterMapViews = mapInstances.map((item) => item.layer);



  setTimeout(() => {
    window.__chapterMaps.forEach((map) => map.invalidateSize());
  }, 150);
}

function initChapterNav() {
  const navItems = document.querySelectorAll(".chapter-nav__item");
  if (!navItems.length) return;

  const sections = Array.from(navItems)
    .map((item) => {
      const targetId = item.getAttribute("href");
      if (!targetId || !targetId.startsWith("#")) return null;
      const section = document.querySelector(targetId);
      if (!section) return null;
      return { item, section };
    })
    .filter(Boolean);

  if (!sections.length) return;

  const setActiveNav = (id) => {
    navItems.forEach((item) => {
      item.classList.toggle("active", item.getAttribute("href") === `#${id}`);
    });
  };

  const updateActiveNavOnScroll = () => {
    const triggerY = window.innerHeight * 0.35;

    let currentSectionId = sections[0].section.id;

    sections.forEach(({ section }) => {
      const rect = section.getBoundingClientRect();
      if (rect.top <= triggerY) {
        currentSectionId = section.id;
      }
    });

    setActiveNav(currentSectionId);
  };

  window.addEventListener("scroll", updateActiveNavOnScroll, { passive: true });
  window.addEventListener("resize", updateActiveNavOnScroll);
  updateActiveNavOnScroll();

  navItems.forEach((item) => {
    item.addEventListener("click", (event) => {
      const targetId = item.getAttribute("href");
      const target = document.querySelector(targetId);
      if (!target) return;

      event.preventDefault();
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      setActiveNav(target.id);
    });
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  await loadPartial("prologue-container", "chapters/prologue.html");
  await loadPartial("chapter-1-container", "chapters/chapter1.html");
  await loadPartial("chapter-2-container", "chapters/chapter2.html");
  await loadChapter3();
  await loadPartial("chapter-4-container", "chapters/chapter4.html");

  initMapStory();
  await initChapterMaps();
  await initFieldNotesMaps();
  initChapterNav();
});

/* =========================================================
   CHAPTER 2 — FIELD NOTES MAP WALKTHROUGH
   ========================================================= */

const FIELDNOTES_FACILITY_COLORS = {
  Community: "#d7b98e",
  Culture: "#8f789c",
  Education: "#6f8fb6",
  Healthcare: "#7c9f84"
};

const FIELDNOTES_FACILITY_LABELS = {
  Community: "COM",
  Culture: "CUL",
  Education: "EDU",
  Healthcare: "HEAL"
};

function normalizeFacilityCategory(category) {
  if (!category) return null;

  if (category === "Community & Recreation Service") return "Community";
  if (category === "Green & Open Spaces") return null;

  if (category === "Community") return "Community";
  if (category === "Culture") return "Culture";
  if (category === "Education") return "Education";
  if (category === "Healthcare") return "Healthcare";

  return null;
}

const FIELDNOTES_WARDS = {
  a: {
    wardKey: "a",
    mapId: "fieldnotes-map-a",
    legendId: "fieldnotes-legend-a",
    photoListId: "fieldnotes-photo-list-a",
    boundary: "gis/ward_A_boundary.geojson",
    facilities: "gis/ward_A_facilities.geojson",
    routes: [
      { key: "A_low", path: "gps/WardA_low_income.gpx", label: "Low-income route", color: "#cbda99" },
      { key: "A_high", path: "gps/WardA_high_income.gpx", label: "High-income route", color: "#56765e" }
    ]
  },
  b: {
    wardKey: "b",
    mapId: "fieldnotes-map-b",
    legendId: "fieldnotes-legend-b",
    photoListId: "fieldnotes-photo-list-b",
    boundary: "gis/ward_B_boundary.geojson",
    facilities: "gis/ward_B_facilities.geojson",
    routes: [
      { key: "B", path: "gps/Ward_B.gpx", label: "Recorded route", color: "#c0d3cd" }
    ]
  },
  c: {
    wardKey: "c",
    mapId: "fieldnotes-map-c",
    legendId: "fieldnotes-legend-c",
    photoListId: "fieldnotes-photo-list-c",
    boundary: "gis/ward_C_boundary.geojson",
    facilities: "gis/ward_C_facilities.geojson",
    routes: [
      { key: "C", path: "gps/Ward_C.gpx", label: "Recorded route", color: "#b0dce6" }
    ]
  }
};

const FIELDNOTES_ISSUES = {
  A_low: [
    "Lower-income life is compressed into tight streets and small parcels.",
    "Ground-floor sales, upstairs living—mixed use, but mostly necessity retail.",
    "Medicine is available; clinical care is not.",
    "Profit-led formats replace public convenience infrastructure.",
    "Informal stalls add basics, but cannot replace civic services.",
    "Walking is unsafe; conflicts happen in slow motion.",
    "Narrow segments lock the area into motorbike dominance.",
    "Schools and pharmacies exist; community/culture/leisure are absent."
  ],
  A_high: [
    "Close in space, separate in daily life—flows barely cross.",
    "Managed buildings and better retail raise comfort and choice.",
    "Quality preschool and lifestyle services concentrate advantage.",
    "Healthcare becomes ‘choice’ rather than ‘basic’.",
    "Culture appears as everyday amenity.",
    "Education choice becomes spatially privileged.",
    "Enrichment services reinforce advantage.",
    "The contrast is immediate: high-end education beside informality."
  ],
  B: [
    "Unlit and unobserved—night movement becomes a risk, not a routine.",
    "Parking takes the last usable width; elderly residents have no safe margin.",
    "Dense housing dominates; daily services are missing inside the core.",
    "Poor connectivity turns short distances into long detours.",
    "Motorbikes set the rules; walking becomes negotiation.",
    "One school serves a wide residential catchment.",
    "Early-childhood care is not embedded; trips become time-costly.",
    "Basic care disappears when schedules are most constrained."
  ],
  C: [
    "Local pharmacists turn tiny shops into trusted healthcare.",
    "Childcare sits inside daily walking routines.",
    "Food, basics, social contact, night vitality—delivered informally.",
    "Daily exercise and rest have a real place.",
    "Daytime provisioning, nighttime social energy",
    "Low-threshold care anchors everyday support.",
    "Better pavement and width reduce friction across modes.",
    "Small facilities generate big everyday value."
  ]
};

const FIELDNOTES_TITLES = {
  A_low: [
    "Dense Traditional Blocks",
    "Shop-House Survival Mix",
    "Pharmacies Only",
    "Services That Sell, Not Serve",
    "Vendors Patch the Gaps",
    "Broken Pavement, Mixed Traffic",
    "Cars Don’t Fit",
    "Essentials Without Quality-of-Life"
  ],
  A_high: [
    "Across One Road, A Different City",
    "High-Standard Podium Living",
    "Childcare + Wellness Cluster",
    "Dental Care Nearby",
    "Bookstore + Micro Arts",
    "International Schools Concentrate",
    "Music & Art Education",
    "Luxury Next to a Slum"
  ],
  B: [
    "Narrow Alleys, No Lights, No CCTV",
    "Motorbikes Eat the Sidewalk",
    "Housing-Only Fabric",
    "Dead-end enclosure",
    "Pedestrians Forced to Yield",
    "Edge-based services",
    "Kindergarten Further Away",
    "Limited medical supplu"
  ],
  C: [
    "Micro Pharmacy, Real Care",
    "Kindergarten at the Corner",
    "Vendors as Infrastructure",
    "A Park That Actually Gets Used",
    "Market Rhythms",
    "Community Health Station",
    "Roads That Support Movement",
    "Activity Center as Living Room"
  ]
};

function getFacilityColor(category) {
  return FIELDNOTES_FACILITY_COLORS[category] || "#b0b0b0";
}

function buildFieldnotesLegend(routeItems) {
  const facilityOrder = ["Community", "Culture", "Education", "Healthcare"];

  const facilityRows = facilityOrder
    .map(
      (label) => `
        <div class="map-overlay-legend__item">
          <span class="map-overlay-legend__swatch fieldnotes-legend-facility" style="border-color:${FIELDNOTES_FACILITY_COLORS[label]}; color:${FIELDNOTES_FACILITY_COLORS[label]};">
            ${FIELDNOTES_FACILITY_LABELS[label]}
          </span>
          <span>${label}</span>
        </div>
      `
    )
    .join("");

  const routeRows = routeItems
    .map(
      (item) => `
        <div class="map-overlay-legend__item">
          <span class="map-overlay-legend__swatch" style="background:${item.color};"></span>
          <span>${item.label}</span>
        </div>
      `
    )
    .join("");

  return `
    <p class="map-overlay-legend__title">Facilities</p>
    <div class="map-overlay-legend__items">${facilityRows}</div>
    <p class="map-overlay-legend__title" style="margin-top:10px;">Routes</p>
    <div class="map-overlay-legend__items">${routeRows}</div>
    <p class="map-overlay-legend__title" style="margin-top:10px;">Stops</p>
    <div class="map-overlay-legend__items">
      <div class="map-overlay-legend__item">
        <span class="map-overlay-legend__swatch" style="background:#d7b98e;"></span>
        <span>Photo stop</span>
      </div>
    </div>
  `;
}

async function fetchTextFile(path) {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Failed to load ${path}`);
  }
  return response.text();
}

function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0].split(",").map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const values = line.split(",");
    const row = {};
    headers.forEach((header, index) => {
      row[header] = (values[index] || "").trim();
    });
    return row;
  });
}

function parseDateTimeOriginal(value) {
  if (!value) return 0;
  const normalized = value.replace(/^(\d{4}):(\d{2}):(\d{2})/, "$1-$2-$3");
  return new Date(normalized).getTime();
}

function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;

  return 2 * R * Math.asin(Math.sqrt(a));
}

async function fetchGPXLatLngs(path) {
  const gpxText = await fetchTextFile(path);
  const parser = new DOMParser();
  const xml = parser.parseFromString(gpxText, "application/xml");

  const trackPoints = Array.from(xml.querySelectorAll("trkpt")).map((pt) => [
    Number(pt.getAttribute("lat")),
    Number(pt.getAttribute("lon"))
  ]);

  if (trackPoints.length) return trackPoints;

  return Array.from(xml.querySelectorAll("rtept")).map((pt) => [
    Number(pt.getAttribute("lat")),
    Number(pt.getAttribute("lon"))
  ]);
}

function addFacilitiesLayer(map, facilitiesData) {
  const filtered = {
    ...facilitiesData,
    features: facilitiesData.features.filter((feature) => {
      const rawCategory = feature.properties.Category || "";
      const category = normalizeFacilityCategory(rawCategory);
      return category !== null;
    })
  };

  return L.geoJSON(filtered, {
    pointToLayer: (feature, latlng) => {
      const rawCategory = feature.properties.Category || "";
      const category = normalizeFacilityCategory(rawCategory);
      const shortLabel = FIELDNOTES_FACILITY_LABELS[category] || "";

      return L.marker(latlng, {
        pane: "facilityPane",
        icon: L.divIcon({
          className: "",
          html: `
            <span class="fieldnotes-facility-marker" style="border-color:${FIELDNOTES_FACILITY_COLORS[category]}; color:${FIELDNOTES_FACILITY_COLORS[category]};">
              <span class="fieldnotes-facility-marker__text">${shortLabel}</span>
            </span>
          `,
          iconSize: [34, 34],
          iconAnchor: [17, 17]
        })
      });
    },
    onEachFeature: (feature, layer) => {
      const fclass = feature.properties.fclass || "Unknown facility";

      layer.bindTooltip(
        `
        <div class="facility-tooltip">
          <strong>${fclass}</strong>
        </div>
        `,
        {
          sticky: true,
          direction: "top",
          opacity: 1
        }
      );
    }
  }).addTo(map);
}

function createPhotoIcon(active = false) {
  return L.divIcon({
    className: "",
    html: `
      <span class="fieldnotes-photo-marker${active ? " is-active" : ""}">
        <span class="fieldnotes-photo-marker__icon">+</span>
      </span>
    `,
    iconSize: active ? [24, 24] : [16, 16],
    iconAnchor: active ? [12, 12] : [8, 8]
  });
}

function getNearestRouteKey(photo, routeLookup) {
  let best = null;

  Object.entries(routeLookup).forEach(([routeKey, latlngs]) => {
    latlngs.forEach(([lat, lng]) => {
      const d = haversineDistance(photo.lat, photo.lng, lat, lng);
      if (!best || d < best.distance) {
        best = { routeKey, distance: d };
      }
    });
  });

  return best ? best.routeKey : null;
}

function getRouteLabel(routeKey, config) {
  const route = config.routes.find((item) => item.key === routeKey);
  return route ? route.label : "Recorded route";
}

function buildPhotoCards(container, photos, config, onFocus) {
  container.innerHTML = "";

  const cardMap = new Map();

  photos.forEach((photo, index) => {
    const routeLabel = getRouteLabel(photo.routeKey, config);

    const card = document.createElement("article");
    card.className = "fieldnotes-photo-card";
    card.dataset.photoId = photo.id;

    card.innerHTML = `
      <img class="fieldnotes-photo-card__thumb" src="photos_jpg/${photo.fileName}" alt="${photo.title}">
      <div>
        <p class="fieldnotes-photo-card__meta">Stop ${index + 1}${photo.timeLabel ? ` · ${photo.timeLabel}` : ""}</p>
        <h5 class="fieldnotes-photo-card__title">${photo.title}</h5>
        <p class="fieldnotes-photo-card__issue">${photo.issue}</p>
        <span class="fieldnotes-photo-card__route">${routeLabel}</span>
      </div>
    `;

    card.addEventListener("click", () => onFocus(photo.id));

    container.appendChild(card);
    cardMap.set(photo.id, card);
  });

  return cardMap;
}

function formatTimeLabel(dateTimeOriginal) {
  if (!dateTimeOriginal || !dateTimeOriginal.includes(" ")) return "";
  return dateTimeOriginal.split(" ")[1].slice(0, 5);
}

async function loadAndAssignPhotos(allWardConfigs) {
  const csvText = await fetchTextFile("data/photo_coordinates.csv");
  const rows = parseCSV(csvText);

  const allRoutes = {};
  for (const config of Object.values(allWardConfigs)) {
    for (const route of config.routes) {
      allRoutes[route.key] = await fetchGPXLatLngs(route.path);
    }
  }

  const photos = rows.map((row) => ({
    id: row.FileName,
    fileName: row.FileName,
    lat: Number(row.GPSLatitude),
    lng: Number(row.GPSLongitude),
    dateTimeOriginal: row.DateTimeOriginal,
    timeLabel: formatTimeLabel(row.DateTimeOriginal)
  }));

  photos.forEach((photo) => {
    photo.routeKey = getNearestRouteKey(photo, allRoutes);
  });

  const groupedCounters = {
    A_low: 0,
    A_high: 0,
    B: 0,
    C: 0
  };

  photos
    .sort((a, b) => parseDateTimeOriginal(a.dateTimeOriginal) - parseDateTimeOriginal(b.dateTimeOriginal))
    .forEach((photo) => {
      const routeKey = photo.routeKey;
      const issueList = FIELDNOTES_ISSUES[routeKey] || [];
      const titleList = FIELDNOTES_TITLES[routeKey] || [];
      const issueIndex = groupedCounters[routeKey] || 0;

      photo.title = titleList[issueIndex] || `Stop ${issueIndex + 1}`;
      photo.issue = issueList[issueIndex] || "Add observation text here.";

      groupedCounters[routeKey] = issueIndex + 1;
    });

  return photos;
}

async function initSingleWalkthroughMap(config, allPhotos) {
  const container = document.getElementById(config.mapId);
  if (!container) return null;

  const photoListContainer = document.getElementById(config.photoListId);
  const legend = document.getElementById(config.legendId);

  const map = createMapBase(config.mapId);

  if (!map.getPane("routePane")) {
    map.createPane("routePane");
    map.getPane("routePane").style.zIndex = 410;
  }

  if (!map.getPane("facilityPane")) {
    map.createPane("facilityPane");
    map.getPane("facilityPane").style.zIndex = 420;
  }

  if (!map.getPane("photoPane")) {
    map.createPane("photoPane");
    map.getPane("photoPane").style.zIndex = 650;
  }

  const [boundaryData, facilitiesData] = await Promise.all([
    fetchGeoJSON(config.boundary),
    fetchGeoJSON(config.facilities)
  ]);

  const boundaryLayer = addBoundaryLayer(map, boundaryData);
  const facilitiesLayer = addFacilitiesLayer(map, facilitiesData);

  const routeLayers = [];
  const routeLookup = {};

  for (const route of config.routes) {
    const latlngs = await fetchGPXLatLngs(route.path);
    routeLookup[route.key] = latlngs;

    const line = L.polyline(latlngs, {
      pane: "routePane",
      color: route.color,
      weight: 9,
      opacity: 0.85,
      lineCap: "round",
      lineJoin: "round"
    }).addTo(map);

    line.bindTooltip(
      `<div class="gpx-tooltip"><strong>${route.label}</strong></div>`,
      {
        sticky: true,
        direction: "top",
        opacity: 1
      }
    );

    routeLayers.push(line);
  }

  const routeKeys = config.routes.map((route) => route.key);
  const wardPhotos = allPhotos
    .filter((photo) => routeKeys.includes(photo.routeKey))
    .sort((a, b) => parseDateTimeOriginal(a.dateTimeOriginal) - parseDateTimeOriginal(b.dateTimeOriginal));

  if (legend) {
    legend.innerHTML = buildFieldnotesLegend(config.routes);
  }

  const markerMap = new Map();
  let activePhotoId = null;

  function setActivePhoto(photoId, fly = true) {
    activePhotoId = photoId;

    markerMap.forEach((entry, id) => {
      entry.marker.setIcon(createPhotoIcon(id === photoId));
      entry.card.classList.toggle("is-active", id === photoId);
    });

    const active = markerMap.get(photoId);
    if (!active) return;

    if (fly) {
      map.flyTo([active.photo.lat, active.photo.lng], Math.max(map.getZoom(), 16), {
        duration: 0.8
      });
    }

    active.card.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  const cardMap = buildPhotoCards(photoListContainer, wardPhotos, config, (photoId) => {
    setActivePhoto(photoId, true);
  });

  wardPhotos.forEach((photo, index) => {
    const marker = L.marker([photo.lat, photo.lng], {
      pane: "photoPane",
      icon: createPhotoIcon(false)
    }).addTo(map);

    marker.bindTooltip(
      `
      <div class="fieldnotes-photo-tooltip">
        <strong>Stop ${index + 1}</strong>
        ${photo.fileName}
      </div>
      `,
      {
        sticky: true,
        direction: "top",
        opacity: 1
      }
    );

    marker.on("click", () => setActivePhoto(photo.id, false));

    markerMap.set(photo.id, {
      marker,
      card: cardMap.get(photo.id),
      photo
    });
  });

  if (wardPhotos.length) {
    setActivePhoto(wardPhotos[0].id, false);
  }

  if (photoListContainer && wardPhotos.length) {
    let scrollTicking = false;

    const updateActiveFromScroll = () => {
      const containerRect = photoListContainer.getBoundingClientRect();
      const containerCenter = containerRect.top + containerRect.height * 0.38;

      let bestId = null;
      let bestDistance = Infinity;

      markerMap.forEach((entry, photoId) => {
        if (!entry.card) return;

        const cardRect = entry.card.getBoundingClientRect();
        const cardCenter = cardRect.top + cardRect.height / 2;
        const distance = Math.abs(cardCenter - containerCenter);

        const isVisible =
          cardRect.bottom > containerRect.top + 20 &&
          cardRect.top < containerRect.bottom - 20;

        if (isVisible && distance < bestDistance) {
          bestDistance = distance;
          bestId = photoId;
        }
      });

      if (bestId && bestId !== activePhotoId) {
        setActivePhoto(bestId, false);
      }
    };

    photoListContainer.addEventListener(
      "scroll",
      () => {
        if (scrollTicking) return;
        scrollTicking = true;

        requestAnimationFrame(() => {
          updateActiveFromScroll();
          scrollTicking = false;
        });
      },
      { passive: true }
    );

    setTimeout(updateActiveFromScroll, 120);
  }

  const fitLayers = L.featureGroup([
    facilitiesLayer,
    ...routeLayers,
    ...Array.from(markerMap.values()).map((entry) => entry.marker)
  ]);

  const routeOnlyGroup = L.featureGroup(routeLayers);
  const fallbackGroup = L.featureGroup([
    facilitiesLayer,
    ...routeLayers,
    ...Array.from(markerMap.values()).map((entry) => entry.marker)
  ]);

  const bounds = routeOnlyGroup.getBounds().isValid()
    ? routeOnlyGroup.getBounds()
    : fallbackGroup.getBounds();

  if (bounds.isValid()) {
    map.fitBounds(bounds, {
      paddingTopLeft: [36, 36],
      paddingBottomRight: [36, 36]
    });

    const currentZoom = map.getZoom();
    map.setZoom(Math.min(17, currentZoom + 1));
  }

  setTimeout(() => map.invalidateSize(), 120);

  return map;
}

async function initFieldNotesMaps() {
  const allPhotos = await loadAndAssignPhotos(FIELDNOTES_WARDS);
  const maps = [];

  for (const config of Object.values(FIELDNOTES_WARDS)) {
    try {
      const map = await initSingleWalkthroughMap(config, allPhotos);
      if (map) maps.push(map);
    } catch (error) {
      console.error(`Fieldnotes walkthrough map failed for ward ${config.wardKey}:`, error);
    }
  }

  window.__fieldnotesMaps = maps;

  window.addEventListener("resize", () => {
    if (!window.__fieldnotesMaps) return;
    window.__fieldnotesMaps.forEach((map) => map.invalidateSize());
  });
}

/* ========================================
   CHAPTER 3 EMBED + INTERACTION
======================================== */

async function loadChapter3() {
  const container = document.querySelector('#chapter-3-container');
  if (!container) return;

  try {
    const response = await fetch('chapters/chapter3.html');
    const html = await response.text();
    container.innerHTML = html;
    initChapter3Interactions();
    initModuleGallery('ward-a');
    initModuleGallery('ward-b');
    initModuleGallery('ward-c');
  } catch (error) {
    console.error('Failed to load Chapter 3:', error);
  }
}

function initChapter3Interactions() {
  const controlGroups = document.querySelectorAll('[data-module-controls]');

  controlGroups.forEach((group) => {
    const moduleKey = group.getAttribute('data-module-controls');
    const visual = document.querySelector(`.c3-visual[data-module="${moduleKey}"]`);
    if (!visual) return;

    const steps = group.querySelectorAll('.c3-step');
    const overlays = visual.querySelectorAll('.c3-overlay');
    const paths = visual.querySelectorAll('.c3-path');
    const glows = visual.querySelectorAll('.c3-night-glow');

    const setActiveStep = (stepIndex) => {
      steps.forEach((step) => {
        step.classList.toggle('is-active', step.getAttribute('data-step-target') === stepIndex);
      });

      overlays.forEach((overlay) => {
        overlay.classList.toggle('is-active', overlay.getAttribute('data-step') === stepIndex);
      });

      paths.forEach((path) => {
        path.classList.toggle('is-active', path.getAttribute('data-step') === stepIndex);
      });

      glows.forEach((glow) => {
        glow.classList.toggle('is-active', glow.getAttribute('data-step') === stepIndex);
      });

      visual.setAttribute('data-active-step', stepIndex);
    };

    steps.forEach((step) => {
      step.addEventListener('click', () => {
        const stepIndex = step.getAttribute('data-step-target');
        setActiveStep(stepIndex);
      });
    });
  });
}

function initModuleGallery(galleryName) {
  const gallery = document.querySelector(`[data-gallery="${galleryName}"]`);
  if (!gallery) return;

  const slides = gallery.querySelectorAll('.c3-module-slide');
  const dots = gallery.querySelectorAll('.c3-module-gallery__dot');
  const nextButton = gallery.querySelector('.c3-module-gallery__next');

  let currentIndex = 0;

  const setActiveSlide = (index) => {
    slides.forEach((slide) => {
      slide.classList.toggle('is-active', Number(slide.getAttribute('data-slide')) === index);
    });

    dots.forEach((dot) => {
      dot.classList.toggle('is-active', Number(dot.getAttribute('data-slide-target')) === index);
    });

    currentIndex = index;
  };

  dots.forEach((dot) => {
    dot.addEventListener('click', () => {
      setActiveSlide(Number(dot.getAttribute('data-slide-target')));
    });
  });

  if (nextButton) {
    nextButton.addEventListener('click', () => {
      const nextIndex = (currentIndex + 1) % slides.length;
      setActiveSlide(nextIndex);
    });
  }
}