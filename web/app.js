// The page doesn't know where the API is: it comes from the address, ?api=http://...
const API_URL = new URLSearchParams(location.search).get("api");
const SERBIA_CENTER = [44.0165, 21.0059];

const status = document.querySelector("#status");

// The map of Serbia, with OpenStreetMap tiles. The markers go into one group, so they are easy to clear.
const map = L.map("map").setView(SERBIA_CENTER, 7);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap contributors",
}).addTo(map);
const markers = L.layerGroup().addTo(map);

// TODO: the popup for one charger: naziv, adresa, grad i poštanski broj, broj priključaka, verifikovan, ID.
//       Write "N/A" when a value is missing. Use textContent, not innerHTML: the text comes from OCM.
// const popupFor = (charger) => { ... };
const orNA = (value) =>
  value === undefined || value === null || value === "" ? "N/A" : value;

const popupFor = (charger) => {
  const popup = document.createElement("div");
  const id = charger.id ?? charger.chargerId;
  const address = charger.address ?? charger.addressLine1;
  const numPoints = charger.numPoints ?? charger.numberOfPoints;
  const isVerified = charger.isVerified ?? charger.isRecentlyVerified;

  const cityAndZip = [orNA(charger.town), orNA(charger.postcode)]
    .filter((v) => v !== "N/A")
    .join(" ");
    
  const verifiedText =
    isVerified === true ? "Da" : isVerified === false ? "Ne" : "N/A";

  const rows = [
    ["Naziv", orNA(charger.title)],
    ["Adresa", orNA(address)],
    ["Grad i poštanski broj", cityAndZip || "N/A"],
    ["Broj priključaka", orNA(numPoints)],
    ["Verifikovan", verifiedText],
    ["ID", orNA(id)],
  ];

  for (const [label, value] of rows) {
    const row = document.createElement("div");
    row.textContent = `${label}: ${value}`;
    popup.append(row);
  }
  return popup;
};

const markerStyleFor = (charger) => {
  const isVerified = charger.isVerified ?? charger.isRecentlyVerified;
  if (isVerified === true) {
    return {
      radius: 8,
      color: "#14532d",
      weight: 2,
      fillColor: "#16a34a",
      fillOpacity: 0.9,
    };
  }
  return {
    radius: 7,
    color: "#374151",
    weight: 2,
    fillColor: "#6b7280",
    fillOpacity: 0.85,
  };
};

let lastChargers = [];
let lastTotalCount = 0;

const onlyVerifiedEl = document.querySelector("#only-verified");
const minConnectorsEl = document.querySelector("#min-connectors");

const renderMarkers = () => {
  const onlyVerified = Boolean(onlyVerifiedEl?.checked);
  const minConnectors = Number(minConnectorsEl?.value || 0);

  const filtered = lastChargers.filter((charger) => {
  const isVerified = charger.isVerified ?? charger.isRecentlyVerified;
  if (onlyVerified && isVerified !== true) {
    return false;
  }
  const rawPoints = charger.numPoints ?? charger.numberOfPoints;
  const points = typeof rawPoints === "number" ? rawPoints : Number(rawPoints) || 0;
  return points >= minConnectors;
});

  markers.clearLayers();
  const bounds = [];

  for (const charger of filtered) {
    if (typeof charger.latitude !== "number" || typeof charger.longitude !== "number") {
      continue;
    }
    L.circleMarker([charger.latitude, charger.longitude], markerStyleFor(charger))
      .bindPopup(popupFor(charger))
      .addTo(markers);
    bounds.push([charger.latitude, charger.longitude]);
  }

  if (bounds.length > 0) {
    map.fitBounds(bounds, { padding: [40, 40] });
  }

  const hasActiveFilter = onlyVerified || minConnectors > 0;
  status.textContent = hasActiveFilter
    ? `Prikazano ${filtered.length} od ${lastTotalCount} punjača`
    : `Prikazano ${lastTotalCount} punjača`;
};

// TODO: one marker per charger, L.marker([latitude, longitude]).bindPopup(...).addTo(markers),
//       zoom the map to them (map.fitBounds) and write "Prikazano N punjača" into status.
// const showChargers = (data) => { ... };
const showChargers = (data) => {
  lastChargers = Array.isArray(data.chargers) ? data.chargers : [];
  lastTotalCount = typeof data.count === "number" ? data.count : lastChargers.length;
  renderMarkers();
};

const buildChargersUrl = (town) => {
  const trimmed = API_URL.replace(/\/+$/, "");
  const base = trimmed.endsWith("/chargers") ? trimmed : `${trimmed}/chargers`;
  const params = new URLSearchParams();
  if (town && town.trim()) {
    params.set("town", town.trim());
  }
  return `${base}?${params.toString()}`;
};

const loadChargers = async (town) => {
  // TODO: GET `${API_URL}/chargers?town=...` with fetch, then showChargers(...) with the answer
  //status.textContent = `TODO: pretraga za "${town}" još nije napravljena`;
  if (!API_URL) {
    status.textContent = "Dodaj ?api=<URL iz npm run url> na kraj adrese stranice.";
    return;
  }
  status.textContent = `Učitavanje punjača za grad "${town}"...`;
  const response = await fetch(buildChargersUrl(town));
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `HTTP ${response.status}`);
  }

  showChargers(data);
};

document.querySelector("#search").addEventListener("submit", (event) => {
  event.preventDefault();
  loadChargers(document.querySelector("#town").value).catch((error) => {
    status.textContent = `Greška: ${error.message}. Detalji su u konzoli browsera.`;
  });
});

if (!API_URL) {
  status.textContent = "Dodaj ?api=<URL iz npm run url> na kraj adrese stranice.";
}

onlyVerifiedEl?.addEventListener("change", renderMarkers);
minConnectorsEl?.addEventListener("change", renderMarkers);