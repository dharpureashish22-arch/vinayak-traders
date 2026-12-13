/* Update the WhatsApp number and rate list below to keep this page current.
   Use international format without +, spaces or dashes, e.g. 919876543210. */
const BUSINESS = {
  name: "Sajkuhi Galla",
  whatsappNumber: "", // Add the business WhatsApp number here.
  phoneDisplay: "" // Optional display number, e.g. +91 98765 43210.
};

// Rates are indicative INR per quintal. Set rate to null to show "Ask for rate".
const GRAIN_RATES = [
  { id: "maize", name: "Maize", localName: "Makka", rate: null, availability: "Ask for availability", icon: "✳" },
  { id: "wheat", name: "Wheat", localName: "Gehu", rate: null, availability: "Ask for availability", icon: "❋" },
  { id: "chana", name: "Chana", localName: "Chickpea", rate: null, availability: "Ask for availability", icon: "◉" },
  { id: "soybean", name: "Soybean", localName: "Soybean", rate: null, availability: "Ask for availability", icon: "❉" }
];

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const ratesBody = document.querySelector("#rates-body");
const cropSelect = document.querySelector("#crop");
const quantityInput = document.querySelector("#quantity");
const estimateOutput = document.querySelector("#estimate");
const formHelp = document.querySelector("#form-help");

function renderRates() {
  ratesBody.innerHTML = GRAIN_RATES.map((crop) => {
    const rateLabel = Number.isFinite(crop.rate) ? money.format(crop.rate) : "Ask for rate";
    const availabilityClass = /limited/i.test(crop.availability) ? "limited" : /ask|check/i.test(crop.availability) ? "check" : "";
    return `<tr>
      <td><div class="crop-cell"><span class="crop-icon" aria-hidden="true">${crop.icon}</span><span><strong>${crop.name}</strong><small>${crop.localName}</small></span></div></td>
      <td><span class="rate-value">${rateLabel}</span> <span class="rate-unit">${Number.isFinite(crop.rate) ? "/ quintal" : ""}</span></td>
      <td><span class="availability ${availabilityClass}">${crop.availability}</span></td>
      <td><a class="row-action whatsapp-link" href="#contact" data-message="Namaste, please share today’s ${crop.name} (${crop.localName}) rate and availability.">Enquire ↗</a></td>
    </tr>`;
  }).join("");

  cropSelect.innerHTML = GRAIN_RATES.map((crop) => `<option value="${crop.id}">${crop.name} / ${crop.localName}</option>`).join("");
}

function whatsappUrl(message) {
  const number = BUSINESS.whatsappNumber.replace(/\D/g, "");
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

function updateWhatsAppLinks() {
  document.querySelectorAll(".whatsapp-link").forEach((link) => {
    const url = whatsappUrl(link.dataset.message || `Namaste, I would like to enquire with ${BUSINESS.name}.`);
    if (url) {
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    } else {
      link.href = "#contact";
      link.addEventListener("click", (event) => {
        event.preventDefault();
        document.querySelector("#contact-number").textContent = "Add your WhatsApp number in script.js to enable enquiries.";
        document.querySelector("#contact-number").scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }
  });
}

function selectedCrop() {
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
document.querySelector("#contact-number").textContent = BUSINESS.phoneDisplay || (BUSINESS.whatsappNumber ? `+${BUSINESS.whatsappNumber}` : "WhatsApp number to be added");
updateEstimate();
cropSelect.addEventListener("change", updateEstimate);
quantityInput.addEventListener("input", updateEstimate);

document.querySelector("#enquiry-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const quantity = Number(quantityInput.value);
  if (!quantity || quantity < 1) {
    quantityInput.focus();
    formHelp.textContent = "Please enter a quantity of at least 1 quintal.";
    return;
  }
  const crop = selectedCrop();
  const deal = document.querySelector('input[name="deal"]:checked').value;
  const estimate = Number.isFinite(crop.rate) ? ` Indicative value at the listed rate: ${money.format(quantity * crop.rate)}.` : " Please share your latest rate and availability.";
  const message = `Namaste, I would like to ${deal.toLowerCase()} ${quantity} quintal(s) of ${crop.name} (${crop.localName}) at Sajkuhi Galla.${estimate} Please confirm the current price and next steps.`;
  const url = whatsappUrl(message);
  if (!url) {
    formHelp.textContent = "Add the business WhatsApp number in script.js to send this enquiry.";
    return;
  }
  formHelp.textContent = "Your enquiry is ready in WhatsApp. Review it before sending.";
  window.open(url, "_blank", "noopener,noreferrer");
});
