/* ==========================================================================
   LUMORA — Laser Hair Removal thank-you page

   index.html stores the lead reference in sessionStorage and redirects here.
   This script fires the lead_submit conversion event exactly once per
   submission. It carries no personal data and no answers: only the event
   name, the backend's lead id and the form location.
   ========================================================================== */

'use strict';

const GTM_CONTAINER_ID = 'GTM-PKZ43QBQ';
const LEAD_STORAGE_KEY = 'lumora_lead';

window.dataLayer = window.dataLayer || [];

/* ---------- GTM: loaded immediately — this is the conversion page ---------- */

function loadGTM() {
  window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_CONTAINER_ID;
  document.head.appendChild(s);
}

/* ---------- Conversion event ----------
   The stored reference is read and *removed* in one go, before it is parsed,
   so a refresh, a back/forward return, or a direct visit to this URL never
   fires the conversion twice. Events pushed before the container arrives
   queue in the dataLayer array and replay when it loads. */

function fireLeadEvent() {
  let lead = null;
  try {
    const raw = sessionStorage.getItem(LEAD_STORAGE_KEY);
    if (raw) {
      sessionStorage.removeItem(LEAD_STORAGE_KEY);
      lead = JSON.parse(raw);
    }
  } catch (e) {
    /* storage unavailable or unparsable — page still works, no event */
  }
  if (!lead) return;

  const payload = { event: 'lead_submit' };
  // lead_id ties the GA4 conversion, the Google Ads conversion and the sheet
  // row together — it is the backend's LUM-… id.
  if (lead.lead_id) payload.lead_id = lead.lead_id;
  if (lead.form_location) payload.form_location = lead.form_location;
  window.dataLayer.push(payload);
}

document.addEventListener('DOMContentLoaded', function () {
  loadGTM();
  fireLeadEvent();
});
