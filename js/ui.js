/* ==========================================================================
   LUMORA — Laser Hair Removal landing page: form steps and page interaction

   Depends on js/lead.js for sendLead(), isValidPhone(), markFormStarted()
   and track(). Both files are plain scripts loaded with defer, so lead.js has
   already run by the time this does.
   ========================================================================== */

'use strict';

(function () {

  const answers = { area: '', hair: '', visit: '', doctor: '' };

  const form = document.getElementById('lead-form');
  const step1 = document.getElementById('step-1');
  const step2 = document.getElementById('step-2');

  const continueBtn = document.getElementById('continue-btn');
  const changeBtn = document.getElementById('change-btn');
  const submitBtn = document.getElementById('submit-btn');

  const step1Error = document.getElementById('step-1-error');
  const step2Error = document.getElementById('step-2-error');
  const lightHairNotice = document.getElementById('light-hair-notice');
  const doctorNote = document.getElementById('doctor-note');
  const summaryText = document.getElementById('summary-text');

  const areaLabel = document.getElementById('label-area');
  const visitLabel = document.getElementById('label-visit');

  const bookCard = document.getElementById('book');

  if (!form) return;

  /* ---------- Chip groups ----------
     One selection per group. The chip is the control; the answer is held in
     `answers` and written into the payload at submit time. */

  function selectChip(button) {
    const group = button.closest('.chips');
    group.querySelectorAll('.chip').forEach(function (chip) {
      chip.setAttribute('aria-pressed', String(chip === button));
    });
  }

  function setArea(value) {
    answers.area = value;
    form.querySelectorAll('.chip[data-area]').forEach(function (chip) {
      chip.setAttribute('aria-pressed', String(chip.dataset.area === value));
    });
  }

  function setHair(value) {
    answers.hair = value;
    form.querySelectorAll('.chip[data-hair]').forEach(function (chip) {
      chip.setAttribute('aria-pressed', String(chip.dataset.hair === value));
    });
    // Informs, never blocks: a light-hair visitor may still book.
    lightHairNotice.hidden = value !== 'White, grey or light';
  }

  function setVisit(value) {
    answers.visit = value;
    form.querySelectorAll('.chip[data-visit]').forEach(function (chip) {
      chip.setAttribute('aria-pressed', String(chip.dataset.visit === value));
    });
  }

  form.addEventListener('click', function (event) {
    const chip = event.target.closest('.chip');
    if (!chip || !form.contains(chip)) return;
    markFormStarted();
    selectChip(chip);
    if (chip.dataset.area) { setArea(chip.dataset.area); step1Error.hidden = true; }
    if (chip.dataset.hair) { setHair(chip.dataset.hair); step1Error.hidden = true; }
    if (chip.dataset.visit) { setVisit(chip.dataset.visit); step2Error.hidden = true; }
  });

  form.addEventListener('focusin', markFormStarted);

  /* ---------- Steps ---------- */

  function summarise() {
    let text = answers.area + '. ' + answers.hair + ' hair.';
    if (answers.doctor) text += ' ' + answers.doctor + '.';
    summaryText.textContent = text;
  }

  function showStep(n) {
    step1.hidden = n !== 1;
    step2.hidden = n !== 2;
  }

  function goToStep2() {
    if (!answers.area || !answers.hair) {
      step1Error.hidden = false;
      // Send focus to the question that still needs an answer.
      const target = answers.area ? form.querySelector('.chip[data-hair]') : form.querySelector('.chip[data-area]');
      if (target) target.focus();
      return;
    }
    step1Error.hidden = true;
    summarise();
    showStep(2);
    track({ event: 'lhr_step_1_complete' });
    if (visitLabel) {
      visitLabel.setAttribute('tabindex', '-1');
      visitLabel.focus();
    }
  }

  function goToStep1() {
    step2Error.hidden = true;
    showStep(1);
    if (areaLabel) {
      areaLabel.setAttribute('tabindex', '-1');
      areaLabel.focus();
    }
  }

  continueBtn.addEventListener('click', goToStep2);
  changeBtn.addEventListener('click', goToStep1);

  /* Enter submits from step 2 only. Step 1 holds no submit control, so Enter
     there activates whichever chip or Continue button has focus, natively —
     intercepting it would stop the chips being chosen from the keyboard. The
     submit handler below refuses anything sent while step 1 is showing. */

  /* ---------- Validation and submit ---------- */

  function showStep2Error(message) {
    step2Error.textContent = message;
    step2Error.hidden = false;
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (step2.hidden) return; // step 2 is not showing: nothing to submit

    const nameField = form.elements.name;
    const phoneField = form.elements.phone;
    const consentField = form.elements.consent;

    if (!answers.visit) {
      showStep2Error('Please choose when you would like to visit.');
      const firstChip = form.querySelector('.chip[data-visit]');
      if (firstChip) firstChip.focus();
      return;
    }
    if (nameField.value.trim() === '') {
      showStep2Error('Please enter your name.');
      nameField.focus();
      return;
    }
    if (!isValidPhone(phoneField.value)) {
      showStep2Error('Enter a 10-digit mobile number.');
      phoneField.focus();
      return;
    }
    if (!consentField.checked) {
      showStep2Error('Please confirm you are 18 or above and agree to be called.');
      consentField.focus();
      return;
    }

    step2Error.hidden = true;

    sendLead({
      area: answers.area,
      hair: answers.hair,
      visit: answers.visit,
      doctor: answers.doctor,
      name: nameField.value.trim(),
      phone: phoneField.value.trim(),
      consent: consentField.checked,
      company: form.elements.company ? form.elements.company.value : ''
    }, submitBtn, showStep2Error);
  });

  /* ---------- Area rows and doctor buttons fill the form ---------- */

  /* A behavior passed to scrollIntoView overrides the CSS scroll-behavior, so
     reduced motion has to be read here rather than left to the stylesheet. */
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function scrollToForm() {
    if (!bookCard) return;
    bookCard.scrollIntoView({
      behavior: reduceMotion.matches ? 'auto' : 'smooth',
      block: 'center'
    });
  }

  document.querySelectorAll('.area[data-area]').forEach(function (row) {
    row.addEventListener('click', function (event) {
      event.preventDefault();
      goToStep1();
      setArea(row.dataset.area);
      step1Error.hidden = true;
      scrollToForm();
    });
  });

  document.querySelectorAll('[data-doctor]').forEach(function (button) {
    button.addEventListener('click', function (event) {
      event.preventDefault();
      answers.doctor = button.dataset.doctor;
      doctorNote.textContent = 'Booking with ' + answers.doctor;
      doctorNote.hidden = false;
      if (!step2.hidden) summarise();
      scrollToForm();
    });
  });

  /* ---------- Sticky booking bar ----------
     620px and below only (CSS decides that). It hides while the form card is
     on screen and returns once the form is scrolled past. */

  const bar = document.querySelector('[data-sticky-cta]');

  if (bar && bookCard && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        bar.style.visibility = entry.isIntersecting ? 'hidden' : '';
      });
    }, { threshold: 0 });
    observer.observe(bookCard);
  }

  /* ---------- Smooth scroll to the form, honouring reduced motion ---------- */

  document.querySelectorAll('a[href="#book"]').forEach(function (link) {
    if (link.dataset.doctor || link.dataset.area) return; // handled above, with their own scroll
    link.addEventListener('click', function (event) {
      if (!bookCard) return;
      event.preventDefault();
      scrollToForm();
    });
  });

})();
