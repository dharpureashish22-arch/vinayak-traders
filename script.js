/* Grain rates are indicative INR per quintal. Update them here when needed. */
const BUSINESS = {
  name: "Vinayak Traders",
  whatsappNumber: "919425706301", // Primary
  alternateNumber: "917489908307"
};

const GRAIN_RATES = [
  { id: "maize", name: "Maize", localName: "Makka", rate: null, availability: "Ask for availability", icon: "M" },
  { id: "wheat", name: "Wheat", localName: "Gehu", rate: null, availability: "Ask for availability", icon: "W" },
  { id: "chana", name: "Chana", localName: "Chickpea", rate: null, availability: "Ask for availability", icon: "C" },
  { id: "soybean", name: "Soybean", localName: "Soybean", rate: null, availability: "Ask for availability", icon: "S" },
  { id: "paddy", name: "Paddy", localName: "Dhaan", rate: null, availability: "Ask for availability", icon: "P" },
  { id: "tur", name: "Tur", localName: "Arhar", rate: null, availability: "Ask for availability", icon: "T" },
  { id: "masoor", name: "Masoor", localName: "Lentil", rate: null, availability: "Ask for availability", icon: "L" }
];

const DIAL_CROPS = [
  { id: "maize", name: "Maize", localName: "Makka", icon: "✳", x: 13.5, y: 137 },
  { id: "wheat", name: "Wheat", localName: "Gehu", icon: "❋", x: 28.25, y: 60 },
  { id: "chana", name: "Chana", localName: "Chana", icon: "◉", x: 50, y: 42 },
  { id: "soybean", name: "Soybean", localName: "Soybean", icon: "❉", x: 71.75, y: 60 },
  { id: "other", name: "Other", localName: "Choose crop", icon: "＋", x: 86.5, y: 137 }
];

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const ratesBody = document.querySelector("#rates-body");
const cropSelect = document.querySelector("#crop");
const quantityInput = document.querySelector("#quantity");
const estimateOutput = document.querySelector("#estimate");
const formHelp = document.querySelector("#form-help");
const otherCropField = document.querySelector("#other-crop-field");
const otherCropInput = document.querySelector("#other-crop");
const cropDial = document.querySelector("#crop-dial");
const dialIndicator = document.querySelector("#dial-indicator");
const dialTrackActive = document.querySelector("#dial-track-active");
const dialCropName = document.querySelector("#dial-crop-name");
const dialCropLocal = document.querySelector("#dial-crop-local");
const dialGrain = document.querySelector("#dial-grain");
const priceStatus = document.querySelector("#price-status");
const refreshPricesButton = document.querySelector("#refresh-prices");
const PRICE_CACHE_KEY = "vinayak-traders-mandi-rates-v1";
const PRICE_API = "https://api.dharun.dev/v1/mandi";

function renderRates() {
  ratesBody.innerHTML = GRAIN_RATES.map((crop) => {
    const rateLabel = Number.isFinite(crop.rate) ? money.format(crop.rate) : "Ask for rate";
    const availabilityClass = /limited/i.test(crop.availability) ? "limited" : /ask|check/i.test(crop.availability) ? "check" : "";
    return `<tr>
      <td><div class="crop-cell"><span class="crop-icon" aria-hidden="true">${crop.icon}</span><span><strong>${crop.name}</strong><small>${crop.localName}</small></span></div></td>
      <td><span class="rate-value">${rateLabel}</span> <span class="rate-unit">${Number.isFinite(crop.rate) ? "/ quintal" : ""}</span></td>
      <td><span class="availability ${availabilityClass}">${crop.availability}</span></td>
      <td><a class="row-action whatsapp-link" href="#contact" data-message="Namaste, please share today's ${crop.name} (${crop.localName}) rate and availability at ${BUSINESS.name}.">Enquire &rarr;</a></td>
    </tr>`;
  }).join("");
  if (!cropSelect.options.length) {
    cropSelect.innerHTML = GRAIN_RATES.map((crop) => `<option value="${crop.id}">${crop.name} / ${crop.localName}</option>`).join("") + '<option value="other">Other</option>';
    cropDial.insertAdjacentHTML("beforeend", DIAL_CROPS.map((crop, index) => `<button class="dial-crop-option" type="button" data-crop="${crop.id}" aria-pressed="${index === 0}" aria-label="Select ${crop.name}${crop.localName && crop.localName !== crop.name ? `, ${crop.localName}` : ""}" style="--dial-x:${crop.x}%;--dial-y:${crop.y / 230 * 100}%;--dial-progress:${index * 25}"><span>${crop.name}</span></button>`).join(""));
  }
  updateWhatsAppLinks();
}

function readField(record, ...names) {
  const keys = Object.keys(record || {});
  const key = keys.find((candidate) => names.some((name) => candidate.toLowerCase().replace(/[^a-z]/g, "") === name.toLowerCase().replace(/[^a-z]/g, "")));
  return key ? record[key] : "";
}

function dateValue(value) {
  const text = String(value || "").trim();
  const parsed = Date.parse(text) || (() => {
    const parts = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    return parts ? Date.UTC(Number(parts[3]), Number(parts[2]) - 1, Number(parts[1])) : 0;
  })();
  return Number.isFinite(parsed) ? parsed : 0;
}

function displayDate(value) {
  const timestamp = dateValue(value);
  return timestamp ? new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(timestamp) : "Date unavailable";
}

function applyMarketPrices(records, updatedAt = Date.now()) {
  for (const crop of GRAIN_RATES) {
    crop.rate = null;
    crop.availability = "No recent mandi data";
  }
  const latestByCrop = new Map();
  const matches = {
    maize: /maize|makka/i,
    wheat: /wheat|gehu/i,
    chana: /chana|gram|chickpea/i,
    soybean: /soyabean|soybean/i,
    paddy: /paddy|dhan/i,
    tur: /tur|arhar|pigeon\s*pea|red\s*gram/i,
    masoor: /masoor|lentil/i
  };
  records.forEach((record) => {
    const name = String(readField(record, "commodity", "commodity_name"));
    const modalRaw = String(readField(record, "modal_price", "modal price", "modalPrice")).replace(/,/g, "");
    const modal = Number(modalRaw);
    if (!name || !Number.isFinite(modal) || modal <= 0) return;
    const crop = GRAIN_RATES.find((item) => matches[item.id]?.test(name));
    if (!crop) return;
    const date = String(readField(record, "arrival_date", "reported_date", "price_date", "date"));
    const timestamp = dateValue(date);
    const market = String(readField(record, "market", "market_name")) || "Chhindwara district mandi";
    const current = latestByCrop.get(crop.id) || { timestamp: -1, date, entries: new Map() };
    if (timestamp > current.timestamp) {
      current.timestamp = timestamp;
      current.date = date;
      current.entries.clear();
    }
    if (timestamp === current.timestamp) current.entries.set(market, modal);
    latestByCrop.set(crop.id, current);
  });

  const cache = { updatedAt, prices: {} };
  for (const crop of GRAIN_RATES) {
    const result = latestByCrop.get(crop.id);
    if (!result?.entries.size) continue;
    const values = [...result.entries.values()];
    const value = Math.round(values.reduce((total, price) => total + price, 0) / values.length);
    crop.rate = value;
    crop.availability = displayDate(result.date);
    cache.prices[crop.id] = { value, date: result.date, availability: crop.availability };
  }
  renderRates();
  return cache;
}

function applyCachedPrices(cache) {
  if (!cache?.prices) return false;
  let found = false;
  for (const crop of GRAIN_RATES) {
    const saved = cache.prices[crop.id];
    if (saved && Number.isFinite(saved.value)) {
      crop.rate = saved.value;
      crop.availability = saved.availability || displayDate(saved.date);
      found = true;
    }
  }
  if (found) renderRates();
  return found;
}

async function refreshMarketPrices({ quiet = false } = {}) {
  if (!quiet) {
    priceStatus.textContent = "Checking Chhindwara mandi prices…";
    refreshPricesButton.classList.add("is-loading");
  }
  const url = new URL(PRICE_API);
  url.search = new URLSearchParams({ state: "Madhya Pradesh", district: "Chhindwara", limit: "1000" });
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Mandi feed returned ${response.status}`);
    const body = await response.json();
    const records = Array.isArray(body.data) ? body.data : Array.isArray(body.data?.records) ? body.data.records : [];
    const cache = applyMarketPrices(records);
    const hasPrices = Object.keys(cache.prices).length > 0;
    if (!hasPrices) {
      let hasCache = false;
      try { hasCache = applyCachedPrices(JSON.parse(localStorage.getItem(PRICE_CACHE_KEY) || "null")); } catch { /* Use the no-quote state. */ }
      priceStatus.textContent = hasCache ? "Showing saved reference · no newer quote" : "No current Chhindwara quote available";
      return;
    }
    try { localStorage.setItem(PRICE_CACHE_KEY, JSON.stringify(cache)); } catch { /* Local cache is optional. */ }
    const refreshed = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(cache.updatedAt));
    priceStatus.textContent = `Chhindwara mandi · checked ${refreshed}`;
  } catch (error) {
    let hasCache = false;
    try { hasCache = applyCachedPrices(JSON.parse(localStorage.getItem(PRICE_CACHE_KEY) || "null")); } catch { /* Cache may be unavailable or invalid. */ }
    priceStatus.textContent = hasCache ? "Showing saved mandi reference · refresh failed" : "Mandi feed unavailable · call to confirm rates";
  } finally {
    clearTimeout(timeoutId);
    refreshPricesButton.classList.remove("is-loading");
  }
}

function whatsappUrl(message, number = BUSINESS.whatsappNumber) {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

function updateWhatsAppLinks() {
  document.querySelectorAll(".whatsapp-link").forEach((link) => {
    link.href = whatsappUrl(link.dataset.message || `Namaste, I would like to enquire with ${BUSINESS.name}.`, link.dataset.number || BUSINESS.whatsappNumber);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  });
}

function selectedCrop() {
  if (cropSelect.value === "other") {
    const name = otherCropInput.value.trim();
    return { name: name || "Other crop", localName: "", rate: null };
  }
  return GRAIN_RATES.find((crop) => crop.id === cropSelect.value) || GRAIN_RATES[0];
}

function setSelectedCrop(cropId) {
  cropSelect.value = cropId;
  const isOther = cropId === "other";
  otherCropField.hidden = !isOther;
  otherCropInput.required = isOther;
  const dialCrop = DIAL_CROPS.find((crop) => crop.id === cropId);
  document.querySelectorAll(".dial-crop-option").forEach((button) => {
    const active = button.dataset.crop === cropId;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  const crop = dialCrop || GRAIN_RATES.find((item) => item.id === cropId);
  if (crop) {
    dialCropName.textContent = crop.name;
    dialCropLocal.textContent = crop.localName || "Selected crop";
    dialGrain.textContent = crop.icon || "✳";
    dialGrain.classList.remove("is-spinning");
    requestAnimationFrame(() => dialGrain.classList.add("is-spinning"));
  }
  if (dialCrop) {
    dialIndicator.style.setProperty("--dial-x", `${dialCrop.x}%`);
    dialIndicator.style.setProperty("--dial-y", `${dialCrop.y / 230 * 100}%`);
    dialIndicator.style.opacity = "1";
    dialTrackActive.style.strokeDasharray = `${DIAL_CROPS.indexOf(dialCrop) * 25} 100`;
  } else {
    dialIndicator.style.opacity = "0";
    dialTrackActive.style.strokeDasharray = "0 100";
  }
  updateEstimate();
}

function chooseNearestDialCrop(clientX, clientY) {
  const bounds = cropDial.getBoundingClientRect();
  const localX = clientX - bounds.left;
  const localY = clientY - bounds.top;
  const option = [...document.querySelectorAll(".dial-crop-option")].reduce((nearest, button) => {
    const centerX = (Number.parseFloat(button.style.getPropertyValue("--dial-x")) / 100) * bounds.width;
    const centerY = Number.parseFloat(button.style.getPropertyValue("--dial-y")) / 100 * bounds.height;
    const distance = Math.hypot(centerX - localX, centerY - localY);
    return !nearest || distance < nearest.distance ? { button, distance } : nearest;
  }, null);
  if (option && option.distance < 115) setSelectedCrop(option.button.dataset.crop);
}

function updateEstimate() {
  const quantity = Number(quantityInput.value);
  const crop = selectedCrop();
  estimateOutput.textContent = quantity > 0 && Number.isFinite(crop.rate) ? money.format(quantity * crop.rate) : "Rate on confirmation";
}

renderRates();
updateWhatsAppLinks();
document.querySelector("#year").textContent = new Date().getFullYear();
setSelectedCrop(cropSelect.value);
try {
  const hasSavedPrices = applyCachedPrices(JSON.parse(localStorage.getItem(PRICE_CACHE_KEY) || "null"));
  if (hasSavedPrices) priceStatus.textContent = "Showing saved rates while updating…";
} catch { /* Start without a saved snapshot if browser storage is disabled. */ }
refreshMarketPrices();
refreshPricesButton.addEventListener("click", () => refreshMarketPrices());
setInterval(() => refreshMarketPrices({ quiet: true }), 6 * 60 * 60 * 1000);
cropSelect.addEventListener("change", () => setSelectedCrop(cropSelect.value));
document.querySelectorAll(".dial-crop-option").forEach((button) => button.addEventListener("click", () => setSelectedCrop(button.dataset.crop)));
let dialDragging = false;
cropDial.addEventListener("pointerdown", (event) => {
  if (!event.target.closest(".dial-crop-option")) return;
  dialDragging = true;
  cropDial.setPointerCapture(event.pointerId);
  chooseNearestDialCrop(event.clientX, event.clientY);
});
cropDial.addEventListener("pointermove", (event) => {
  if (dialDragging) chooseNearestDialCrop(event.clientX, event.clientY);
});
cropDial.addEventListener("pointerup", () => { dialDragging = false; });
cropDial.addEventListener("pointercancel", () => { dialDragging = false; });
cropDial.addEventListener("wheel", (event) => {
  if (!event.shiftKey && Math.abs(event.deltaX) < Math.abs(event.deltaY)) return;
  event.preventDefault();
  const activeIndex = Math.max(0, DIAL_CROPS.findIndex((crop) => crop.id === cropSelect.value));
  const nextIndex = (activeIndex + (event.deltaY > 0 || event.deltaX > 0 ? 1 : DIAL_CROPS.length - 1)) % DIAL_CROPS.length;
  setSelectedCrop(DIAL_CROPS[nextIndex].id);
}, { passive: false });
cropDial.addEventListener("keydown", (event) => {
  if (!event.target.matches(".dial-crop-option") || !["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"].includes(event.key)) return;
  event.preventDefault();
  const currentIndex = DIAL_CROPS.findIndex((crop) => crop.id === event.target.dataset.crop);
  const step = event.key === "ArrowLeft" || event.key === "ArrowDown" ? -1 : 1;
  const nextIndex = (currentIndex + step + DIAL_CROPS.length) % DIAL_CROPS.length;
  setSelectedCrop(DIAL_CROPS[nextIndex].id);
  cropDial.querySelector(`[data-crop="${DIAL_CROPS[nextIndex].id}"]`).focus();
});
otherCropInput.addEventListener("input", updateEstimate);
quantityInput.addEventListener("input", updateEstimate);

document.querySelector("#enquiry-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const quantity = Number(quantityInput.value);
  if (!quantity || quantity < 1) {
    quantityInput.focus();
    formHelp.textContent = "Please enter a quantity of at least 1 quintal.";
    return;
  }
  if (cropSelect.value === "other" && !otherCropInput.value.trim()) {
    otherCropInput.focus();
    formHelp.textContent = "Please enter the crop name.";
    return;
  }
  const crop = selectedCrop();
  const deal = document.querySelector('input[name="deal"]:checked').value;
  const cropLabel = crop.localName ? `${crop.name} (${crop.localName})` : crop.name;
  const estimate = Number.isFinite(crop.rate) ? ` Indicative value at the listed rate: ${money.format(quantity * crop.rate)}.` : " Please share your latest rate and availability.";
  const message = `Namaste, I would like to ${deal.toLowerCase()} ${quantity} quintal(s) of ${cropLabel} at ${BUSINESS.name}.${estimate} Please confirm the current price and next steps.`;
  formHelp.textContent = "Your enquiry is ready in WhatsApp. Review it before sending.";
  window.open(whatsappUrl(message), "_blank", "noopener,noreferrer");
});

const menuToggle = document.querySelector(".menu-toggle");
const mainNav = document.querySelector("#main-nav");
menuToggle.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Open menu" : "Close menu");
  mainNav.classList.toggle("is-open", !isOpen);
});
mainNav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open menu");
  mainNav.classList.remove("is-open");
}));

const animatedItems = document.querySelectorAll("main > section, .section-heading, .rate-card, .services-intro, .service-item, .enquiry-intro, .enquiry-card, .footer-block");
animatedItems.forEach((item) => item.classList.add("reveal"));
if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  animatedItems.forEach((item) => revealObserver.observe(item));
} else {
  animatedItems.forEach((item) => item.classList.add("is-visible"));
}

const heroArt = document.querySelector(".hero-art");
let parallaxFrame = 0;
heroArt.addEventListener("pointermove", (event) => {
  if (event.pointerType === "touch") return;
  const bounds = heroArt.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width - 0.5;
  const y = (event.clientY - bounds.top) / bounds.height - 0.5;
  if (parallaxFrame) cancelAnimationFrame(parallaxFrame);
  parallaxFrame = requestAnimationFrame(() => {
    heroArt.style.setProperty("--parallax-x", `${(x * 7).toFixed(1)}px`);
    heroArt.style.setProperty("--parallax-y", `${(y * 5).toFixed(1)}px`);
    parallaxFrame = 0;
  });
});
heroArt.addEventListener("pointerleave", () => {
  heroArt.style.setProperty("--parallax-x", "0px");
  heroArt.style.setProperty("--parallax-y", "0px");
});
