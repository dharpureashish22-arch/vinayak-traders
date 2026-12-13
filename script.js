/* Grain rates are indicative INR per quintal. Update them here when needed. */
const BUSINESS = {
  name: "Vinayak Trader",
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

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const ratesBody = document.querySelector("#rates-body");
const cropSelect = document.querySelector("#crop");
const quantityInput = document.querySelector("#quantity");
const estimateOutput = document.querySelector("#estimate");
const formHelp = document.querySelector("#form-help");
const otherCropField = document.querySelector("#other-crop-field");
const otherCropInput = document.querySelector("#other-crop");

function renderRates() {
  ratesBody.innerHTML = GRAIN_RATES.map((crop) => {
    const rateLabel = Number.isFinite(crop.rate) ? money.format(crop.rate) : "Ask for rate";
    const availabilityClass = /limited/i.test(crop.availability) ? "limited" : /ask|check/i.test(crop.availability) ? "check" : "";
    return `<tr>
      <td><div class="crop-cell"><span class="crop-icon" aria-hidden="true">${crop.icon}</span><span><strong>${crop.name}</strong><small>${crop.localName}</small></span></div></td>
      <td><span class="rate-value">${rateLabel}</span> <span class="rate-unit">${Number.isFinite(crop.rate) ? "/ quintal" : ""}</span></td>
      <td><span class="availability ${availabilityClass}">${crop.availability}</span></td>
      <td><a class="row-action whatsapp-link" href="#contact" data-message="Namaste, please share today's ${crop.name} (${crop.localName}) rate and availability.">Enquire &rarr;</a></td>
    </tr>`;
  }).join("");
  cropSelect.innerHTML = GRAIN_RATES.map((crop) => `<option value="${crop.id}">${crop.name} / ${crop.localName}</option>`).join("") + '<option value="other">Other</option>';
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

function updateEstimate() {
  const quantity = Number(quantityInput.value);
  const crop = selectedCrop();
  estimateOutput.textContent = quantity > 0 && Number.isFinite(crop.rate) ? money.format(quantity * crop.rate) : "Rate on confirmation";
}

renderRates();
updateWhatsAppLinks();
document.querySelector("#year").textContent = new Date().getFullYear();
updateEstimate();
cropSelect.addEventListener("change", () => {
  const isOther = cropSelect.value === "other";
  otherCropField.hidden = !isOther;
  otherCropInput.required = isOther;
  if (isOther) otherCropInput.focus();
  updateEstimate();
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

const animatedItems = document.querySelectorAll(".section-heading, .rate-card, .services-intro, .service-item, .enquiry-intro, .enquiry-card, .footer-block");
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
