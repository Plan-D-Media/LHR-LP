/* ==========================================================================
   LUMORA — Laser Hair Removal landing page: floating call button

   Self-contained on purpose. It runs on the landing page and the thank-you
   page, and js/lead.js (which owns track()) is only loaded on the first, so
   this file touches nothing but window.dataLayer.

   Only non-identifying data is pushed: the event name and which button on the
   page was tapped. The number itself is public, so it carries no PII.
   ========================================================================== */

'use strict';

(function () {

  window.dataLayer = window.dataLayer || [];

  document.querySelectorAll('[data-call-cta]').forEach(function (link) {
    link.addEventListener('click', function () {
      window.dataLayer.push({
        event: 'lhr_call_click',
        call_location: link.dataset.callCta || 'unknown'
      });
    });
  });

})();
