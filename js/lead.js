/* ==========================================================================
   LUMORA — Laser Hair Removal landing page: lead delivery

   Transport, attribution, spam trap, timers and redirect are taken from the
   live skin page (skin-hair-clinic/js/script.js). Only what the new fields
   require has been changed; every change is listed in the build report.
   ========================================================================== */

'use strict';

/* ---------- Configuration (same endpoint and secret as the skin page) ---------- */
const FORM_ENDPOINT = 'https://script.google.com/macros/s/AKfycbxUReKcNz8cp4SbddcLbtYw7-ZsCTo_qOAbfoBwRoCpPlnntNtVm9NLYp9gAso1O66h-g/exec';
const SHARED_SECRET = 'lum_k7x92qmz4vt_2026'; // must equal CONFIG.SHARED_SECRET in the Apps Script
const THANK_YOU_PAGE = 'thank-you.html'; // post-submit redirect destination
const REDIRECT_AFTER_MS = 9000; // safety net: redirect even if the webhook has not answered by then
const SLOW_NOTICE_MS = 3000; // after this long the button says the details are being sent, so a slow network does not look frozen
const LEAD_STORAGE_KEY = 'lumora_lead'; // hands the lead to the thank-you page
const ATTRIBUTION_KEY = 'lumora_attribution'; // first-touch campaign data, shared with the other Lumora pages
const ATTRIBUTION_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'];

/* The deployed Apps Script requires a duration, and derives Priority from it,
   for every form_location that does not begin with "doctors". This page has no
   duration question, so it uses the "doctors" prefix: the duration check is
   skipped and Priority comes from whether a dermatologist was named — HIGH when
   one was, MEDIUM when not. Approved decision; the Apps Script is unchanged. */
const FORM_LOCATION = 'doctors-lhr-hero';

const GTM_LOAD_STRATEGY = 'interaction';
const GTM_CONTAINER_ID = 'GTM-PKZ43QBQ';

const SUBMIT_LABEL = 'Book My Consultation';
const SUBMIT_SENDING_LABEL = 'Booking...';
const SUBMIT_SLOW_LABEL = 'Sending your details...';
const SEND_ERROR_MESSAGE = 'Your request could not be sent. Please check your connection and try again.';

window.dataLayer = window.dataLayer || [];

/* ---------- GTM loader ----------
   The dataLayer array exists from <head>, so events pushed before the container
   arrives queue up and are replayed when it loads. */

let gtmRequested = false;

function loadGTM() {
  if (gtmRequested) return;
  gtmRequested = true;
  window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_CONTAINER_ID;
  document.head.appendChild(s);
}

function initGTM() {
  if (GTM_LOAD_STRATEGY === 'immediate') {
    loadGTM();
    return;
  }
  const events = ['scroll', 'click', 'touchstart', 'keydown'];
  function onFirstInteraction() {
    events.forEach(function (e) { window.removeEventListener(e, onFirstInteraction); });
    loadGTM();
  }
  events.forEach(function (e) {
    window.addEventListener(e, onFirstInteraction, { once: true, passive: true });
  });
  setTimeout(loadGTM, 3000);
}

/* Only non-identifying events reach the dataLayer. The area, hair colour,
   visit timing, doctor, name and phone are never pushed. */
function track(payload) {
  window.dataLayer.push(payload);
}

/* ---------- Campaign attribution ----------
   First touch wins: the key is written once per session, so the original
   UTM/click-id values survive later navigations where the parameters have
   dropped off the URL. Shared with the other Lumora pages by design. */

function captureAttribution() {
  try {
    if (sessionStorage.getItem(ATTRIBUTION_KEY)) return;
    const params = new URLSearchParams(window.location.search);
    const attribution = { referrer: document.referrer };
    ATTRIBUTION_PARAMS.forEach(function (key) {
      attribution[key] = params.get(key) || '';
    });
    sessionStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(attribution));
  } catch (e) {
    /* storage unavailable — leads still submit, just without attribution */
  }
}

function readAttribution() {
  const empty = { referrer: '' };
  ATTRIBUTION_PARAMS.forEach(function (key) { empty[key] = ''; });
  try {
    const stored = JSON.parse(sessionStorage.getItem(ATTRIBUTION_KEY));
    return Object.assign(empty, stored || {});
  } catch (e) {
    return empty;
  }
}

/* ---------- Phone ---------- */

function normalisePhone(raw) {
  let digits = String(raw).replace(/\D/g, '');
  if (digits.length === 12 && digits.indexOf('91') === 0) digits = digits.slice(2);
  if (digits.length === 11 && digits.charAt(0) === '0') digits = digits.slice(1);
  return digits;
}

function isValidPhone(raw) {
  return /^[6-9]\d{9}$/.test(normalisePhone(raw));
}

/* ---------- Submission timing ----------
   Milliseconds from the first focus on the form to now. 0 means "no focus was
   ever recorded"; a real measurement is floored at 1 so it can never collide
   with that sentinel. */

let formStartedAt = 0;

function markFormStarted() {
  if (!formStartedAt) formStartedAt = performance.now();
}

function msToSubmit() {
  if (!formStartedAt) return 0;
  return Math.max(1, Math.round(performance.now() - formStartedAt));
}

/* ---------- Payload ----------
   The sheet has a fixed set of columns, so every answer this page collects
   that has no column of its own goes into the existing Concern field as one
   readable line. */

/* The sheet's Concern column is narrow and the Apps Script repeats it in the
   notification subject, so the line is kept short and the most useful details
   come first. The chip wording on the page is unchanged; only what is written
   to the sheet is abbreviated. */
const HAIR_FOR_SHEET = {
  'Dark brown or black': 'Dark',
  'White, grey or light': 'Light'
};

function buildConcern(answers) {
  let line = 'Laser Hair Removal: ' + answers.area +
    '. Visit: ' + answers.visit +
    '. Hair: ' + (HAIR_FOR_SHEET[answers.hair] || answers.hair);
  if (answers.consent) line += '. Consent to call: Yes';
  return line;
}

function buildPayload(answers) {
  const attribution = readAttribution();
  return {
    secret: SHARED_SECRET,
    company: answers.company || '', // honeypot — humans leave it empty
    name: answers.name,
    phone: answers.phone, // as typed — the backend normalises +91 / leading 0 / spacing
    concern: buildConcern(answers),
    duration: '', // no duration field on this page; the backend skips the check for doctors-* locations
    preferred_doctor: answers.doctor || 'no_preference', // the skin page's "first available" value
    form_location: FORM_LOCATION,
    utm_source: attribution.utm_source,
    utm_medium: attribution.utm_medium,
    utm_campaign: attribution.utm_campaign,
    utm_term: attribution.utm_term,
    utm_content: attribution.utm_content,
    gclid: attribution.gclid,
    fbclid: attribution.fbclid,
    page_url: window.location.href.split('#')[0],
    referrer: attribution.referrer,
    device: window.innerWidth < 768 ? 'mobile' : 'desktop',
    ms_to_submit: msToSubmit() // 0 when no field was ever focused
  };
}

/* ---------- Transport ----------
   Apps Script web apps cannot answer a CORS preflight, so the body goes as
   text/plain (a "simple request" — no OPTIONS round-trip); it is still JSON.
   redirect:'follow' matters too: Apps Script 302s to script.googleusercontent.com.
   mode:'no-cors' means the browser never blocks that redirected response for a
   missing CORS header — the promise resolves (opaque, unreadable) as soon as the
   request has reached Apps Script, and rejects ONLY on a genuine network failure.
   The response body is therefore not read; the lead is saved server-side.
   (keepalive is deliberately not set: Chromium stalls a keepalive request on a
   cross-origin redirect, which is exactly what Apps Script answers with.) */

function submitLead(payload) {
  if (!FORM_ENDPOINT) return Promise.resolve({ ok: true, leadId: '' }); // dev mode: succeed locally

  return fetch(FORM_ENDPOINT, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
    redirect: 'follow'
  })
    .then(function () { return { ok: true, leadId: '' }; }); // opaque response: delivered
}

/* ---------- Send ----------
   Exactly one outcome per submission: whichever of "webhook answered",
   "webhook failed" or "safety timer expired" happens first wins.
   `onFailure` keeps every answer on screen and re-enables the button. */

function sendLead(answers, button, onFailure) {
  const payload = buildPayload(answers);

  button.disabled = true;
  button.textContent = SUBMIT_SENDING_LABEL;

  let settled = false;

  function goToThankYou(leadId) {
    if (settled) return;
    settled = true;
    clearTimeout(safetyTimer);
    clearTimeout(slowTimer);
    // The conversion event fires on the thank-you page, not here — navigating
    // away could cut the tag's request short, and the dedicated URL doubles as
    // the conversion trigger for the ad platforms. Only the lead id and the
    // form location are stored: no answer, name or phone number.
    try {
      sessionStorage.setItem(LEAD_STORAGE_KEY, JSON.stringify({
        lead_id: leadId || '',
        form_location: payload.form_location
      }));
    } catch (e) {
      /* storage unavailable — the thank-you page simply skips the event */
    }
    window.location.assign(THANK_YOU_PAGE);
  }

  // The request is on its way the moment fetch() is called and Apps Script
  // saves the lead server-side, so a slow answer must not hold the visitor.
  const safetyTimer = setTimeout(function () { goToThankYou(''); }, REDIRECT_AFTER_MS);
  const slowTimer = setTimeout(function () { button.textContent = SUBMIT_SLOW_LABEL; }, SLOW_NOTICE_MS);

  submitLead(payload)
    .then(function (result) {
      goToThankYou(result && result.leadId);
    })
    .catch(function () {
      if (settled) return; // already redirected — the lead was sent
      settled = true;
      clearTimeout(safetyTimer);
      clearTimeout(slowTimer);
      button.disabled = false;
      button.textContent = SUBMIT_LABEL;
      track({ event: 'lhr_form_error' });
      onFailure(SEND_ERROR_MESSAGE);
    });
}

/* ---------- Back/forward cache ----------
   Returning from the thank-you page with the back button can restore this page
   exactly as it was left, with the submit button still disabled and reading
   "Booking...". pageshow with event.persisted is the only signal for that
   restore, so the button is reset there. */

window.addEventListener('pageshow', function (event) {
  if (!event.persisted) return;
  const button = document.getElementById('submit-btn');
  if (button) {
    button.disabled = false;
    button.textContent = SUBMIT_LABEL;
  }
});

captureAttribution(); // before anything can navigate or mutate the URL
initGTM();
