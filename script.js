'use strict';

// Email delivery and the clinic's text recipient are configured in index.html.
const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#navigation');
function closeMenu() {
  navigation.classList.remove('is-open');
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Open navigation');
  schedulePageChrome();
}
menuButton.addEventListener('click', () => {
  const opened = navigation.classList.toggle('is-open');
  menuButton.setAttribute('aria-expanded', String(opened));
  menuButton.setAttribute('aria-label', opened ? 'Close navigation' : 'Open navigation');
  schedulePageChrome();
});
navigation.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menuButton.focus();
  }
});
document.addEventListener('click', event => {
  if (!event.target.closest('.site-header')) closeMenu();
});
window.matchMedia('(min-width: 981px)').addEventListener('change', event => {
  if (event.matches) closeMenu();
});

const form = document.querySelector('#appointment');
const dateInput = document.querySelector('#preferred-date');
// Stable IDs keep website behavior separate from the administrator's email labels.
const inquiryFields = {
  name: document.querySelector('#client-name'),
  phone: document.querySelector('#client-phone'),
  email: document.querySelector('#client-email'),
  service: document.querySelector('#service'),
  date: dateInput,
  message: document.querySelector('#client-message')
};
function readInquiry() {
  return Object.fromEntries(Object.entries(inquiryFields).map(([key, field]) => [key, field.value.trim()]));
}
function localToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
dateInput.min = localToday();
dateInput.addEventListener('focus', () => { dateInput.min = localToday(); });
document.querySelector('#year').textContent = new Date().getFullYear();

document.querySelectorAll('[data-service]').forEach(button => {
  button.addEventListener('click', () => {
    if (submissionInProgress) return;
    document.querySelector('#service').value = button.dataset.service;
    focusInquiry();
  });
});

function focusInquiry() {
  if (submissionInProgress) return;
  form.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
  inquiryFields.name.focus({ preventScroll: true });
}
document.querySelectorAll('a[href="#appointment"]').forEach(link => {
  link.addEventListener('click', event => {
    event.preventDefault();
    focusInquiry();
  });
});

const inquiryStatus = document.querySelector('#inquiry-status');
const sendInquiry = document.querySelector('#send-inquiry');
const textInquiry = document.querySelector('#text-inquiry');
const inquiryDetails = document.querySelector('#inquiry-details');
const inquiryStorage = window.ClinicInquiryStorage;
const backendConfigurationLoaded = Boolean(window.CLINIC_BACKEND && typeof window.CLINIC_BACKEND.inquiryStorageEnabled === 'boolean');
const storageRequested = inquiryStorage?.mode === 'storage';
let submissionInProgress = false;
let nativeEmailPending = false;
let allowNativeEmailPost = false;
let submissionGeneration = 0;

function updateSendAvailability() {
  const unavailable = !backendConfigurationLoaded || inquiryStorage?.mode === 'configuration-error'
    || (storageRequested && (!inquiryStorage || !inquiryStorage.ready));
  sendInquiry.disabled = submissionInProgress || Boolean(inquiryStorage?.busy) || unavailable;
  if (!backendConfigurationLoaded || inquiryStorage?.mode === 'configuration-error' || (storageRequested && !inquiryStorage)) {
    inquiryStatus.textContent = 'The online inquiry form is unavailable. Please refresh, or call or email the clinic.';
  }
}

function resetSubmission(refreshVerification = false) {
  submissionGeneration++;
  inquiryStorage?.cancelPending();
  submissionInProgress = false;
  nativeEmailPending = false;
  allowNativeEmailPost = false;
  inquiryDetails.disabled = false;
  sendInquiry.textContent = 'Send inquiry';
  form.removeAttribute('aria-busy');
  inquiryStatus.textContent = '';
  if (refreshVerification) inquiryStorage?.resetVerification();
  updateSendAvailability();
}
// Back navigation can restore a page with its submit button still disabled.
window.addEventListener('pageshow', event => {
  if (event.persisted) resetSubmission(true);
});
form.addEventListener('reset', () => {
  resetSubmission(true);
  inquiryStorage?.clearSubmissionIdentity();
});
inquiryStorage?.setStateListener(updateSendAvailability);
updateSendAvailability();

function validateInquiry() {
  dateInput.min = localToday();
  if (!form.reportValidity()) return false;
  const { name, phone } = readInquiry();
  if (!name || !phone) {
    const field = !name ? inquiryFields.name : inquiryFields.phone;
    field.setCustomValidity('Please enter your ' + (!name ? 'name.' : 'phone number.'));
    field.reportValidity();
    field.addEventListener('input', () => field.setCustomValidity(''), { once: true });
    return false;
  }
  return true;
}

function openEmailSubmission(saved = false) {
  submissionInProgress = true;
  nativeEmailPending = true;
  inquiryDetails.disabled = false;
  sendInquiry.disabled = true;
  sendInquiry.textContent = 'Sending…';
  form.setAttribute('aria-busy', 'true');
  inquiryStatus.textContent = saved
    ? 'Your inquiry was saved for the clinic. Complete the email step if prompted.'
    : 'Opening secure email submission. Complete the spam check if prompted.';
}

form.addEventListener('submit', async event => {
  if (nativeEmailPending || (submissionInProgress && !allowNativeEmailPost)) {
    event.preventDefault();
    return;
  }
  if (!validateInquiry() || form.elements._honey.value) {
    event.preventDefault();
    return;
  }
  if (!backendConfigurationLoaded || inquiryStorage?.mode === 'configuration-error' || (storageRequested && !inquiryStorage)) {
    event.preventDefault();
    updateSendAvailability();
    return;
  }
  if (!storageRequested || allowNativeEmailPost) {
    const saved = allowNativeEmailPost;
    allowNativeEmailPost = false;
    openEmailSubmission(saved);
    // The existing real POST continues to FormSubmit after any required database save.
    return;
  }
  event.preventDefault();
  if (!inquiryStorage.ready) {
    inquiryStatus.textContent = 'Please complete the verification check before sending your inquiry.';
    return;
  }
  const snapshot = readInquiry();
  const snapshotFingerprint = JSON.stringify(snapshot);
  const generation = ++submissionGeneration;
  submissionInProgress = true;
  inquiryDetails.disabled = true;
  sendInquiry.disabled = true;
  sendInquiry.textContent = 'Saving inquiry…';
  form.setAttribute('aria-busy', 'true');
  inquiryStatus.textContent = 'Saving your inquiry for the clinic…';
  try {
    const result = await inquiryStorage.submit(snapshot);
    if (generation !== submissionGeneration) return;
    if (result.ok !== true || !result.inquiry_id) throw new Error('Saving the inquiry could not be confirmed. Please try again or contact the clinic directly.');
    if (JSON.stringify(readInquiry()) !== snapshotFingerprint) {
      throw new Error('Your original inquiry was saved, but the form changed before the email step. Review your details before sending another inquiry.');
    }
    inquiryDetails.disabled = false;
    allowNativeEmailPost = true;
    form.requestSubmit();
    if (!nativeEmailPending) {
      allowNativeEmailPost = false;
      submissionInProgress = false;
      sendInquiry.textContent = 'Send inquiry';
      form.removeAttribute('aria-busy');
      inquiryStatus.textContent = 'Your inquiry was saved. Check the highlighted fields before continuing to the email step.';
      updateSendAvailability();
    }
  } catch (error) {
    if (generation !== submissionGeneration) return;
    submissionInProgress = false;
    nativeEmailPending = false;
    allowNativeEmailPost = false;
    inquiryDetails.disabled = false;
    sendInquiry.textContent = 'Send inquiry';
    form.removeAttribute('aria-busy');
    inquiryStatus.textContent = error?.message || 'We could not confirm that your inquiry was saved. Please try again, or contact the clinic directly.';
    updateSendAvailability();
  }
});

function emailVisitDate(value) {
  if (!value) return 'Date flexible — contact the client to arrange a visit.';
  // The input is a calendar date; formatting in UTC prevents a device timezone changing its day.
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return 'Preferred date: ' + date.toLocaleDateString('en-PH', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC'
  });
}

form.addEventListener('formdata', event => {
  const data = event.formData;
  const details = readInquiry();
  data.set('Client', details.name);
  data.set('Phone', details.phone);
  data.set('Service', details.service);
  data.set('Visit', emailVisitDate(details.date));
  data.set('Message', details.message || 'No additional message provided.');
  if (details.email) {
    // FormSubmit recognizes this exact field name when setting the email's Reply-To.
    data.set('email', details.email);
  } else {
    data.delete('email');
  }
  data.set('Follow-up', details.email
    ? 'Use Reply to contact the client at their email address, or call/text their phone number. Confirm appointment availability directly; this is an inquiry only.'
    : 'No client email was provided. Call or text their phone number to discuss the inquiry and confirm availability. No appointment is reserved.');
  const consultation = inquiryFields.service.options[inquiryFields.service.options.length - 1].value;
  const topic = !details.service || details.service === consultation ? 'Consultation' : details.service;
  const safeTopic = topic.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  data.set('_subject', `L’Arte Dei Denti | New inquiry - ${safeTopic}`);
});

textInquiry.addEventListener('click', event => {
  if (submissionInProgress || !validateInquiry()) {
    event.preventDefault();
    return;
  }
  const { name, phone, email, date, message, service } = readInquiry();
  const formattedDate = date ? new Date(date + 'T12:00:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : 'Flexible — please contact me';
  const body = [
    'Hello L’Arte Dei Denti! I would like to make an inquiry.',
    '',
    `Name: ${name}`,
    `Phone: ${phone}`,
    ...(email ? [`Email: ${email}`] : []),
    `Interested in: ${service}`,
    `Preferred visit: ${formattedDate}`,
    ...(message ? ['', `Message: ${message}`] : []),
    '',
    'Please contact me to discuss my inquiry and confirm availability. Thank you!'
  ].join('\r\n');
  // RFC 5724 format. Some devices open a blank draft instead of prefilling the body.
  textInquiry.href = `sms:${form.dataset.clinicPhone}?body=${encodeURIComponent(body)}`;
});

if ('IntersectionObserver' in window) {
  const links = [...navigation.querySelectorAll('a[href^="#"]:not(.button)')];
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      links.forEach(link => {
        if (link.hash === '#' + entry.target.id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-15% 0px -55% 0px', threshold: 0 });
  links.forEach(link => { const section = document.querySelector(link.hash); if (section) observer.observe(section); });
}

// Motion enhances the page; content stays visible without JavaScript or when motion is reduced.
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const smileGoals = {
  brighter: {
    title: 'Let’s talk about a brighter smile.',
    description: 'Share what you would like to change and ask about cosmetic options. A consultation is the place to discuss what may suit your smile.',
    service: 'Cosmetic dentistry',
    action: 'Ask about cosmetic care'
  },
  everyday: {
    title: 'Start with the everyday essentials.',
    description: 'Ask about a check-up, cleaning, or a dental concern. Tell the clinic what you have in mind so you can discuss an appropriate next step.',
    service: 'General dentistry',
    action: 'Ask about everyday care'
  },
  alignment: {
    title: 'Bring your alignment questions.',
    description: 'Curious about braces or the way your teeth line up? Start a conversation about a consultation and the questions you would like answered.',
    service: 'Orthodontic care',
    action: 'Ask about alignment care'
  },
  questions: {
    title: 'A question is a good place to start.',
    description: 'Tell us what you’re curious about, what you’d like to change, or what would help you feel more comfortable about visiting.',
    service: 'Not sure — consultation',
    action: 'Ask about a consultation'
  }
};
const goalPanel = document.querySelector('#smile-start');
const goalChoices = [...document.querySelectorAll('[data-smile-goal]')];
const goalResult = document.querySelector('#goal-result');
const goalInquiry = document.querySelector('#goal-inquiry');
let goalAnimation;
goalChoices.forEach(button => {
  button.addEventListener('click', () => {
    const goal = smileGoals[button.dataset.smileGoal];
    if (!goal) return;
    goalChoices.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
    document.querySelector('#goal-title').textContent = goal.title;
    document.querySelector('#goal-description').textContent = goal.description;
    goalInquiry.dataset.service = goal.service;
    goalInquiry.textContent = goal.action;
    document.querySelector('#goal-status').textContent = `${goal.service} inquiry topic selected. Continue with “${goal.action}”.`;
    goalAnimation?.cancel();
    if (!motionPreference.matches && typeof goalResult.animate === 'function') {
      goalAnimation = goalResult.animate([
        { opacity: .5, transform: 'translateY(7px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ], { duration: 240, easing: 'ease-out' });
    }
  });
});
goalPanel.hidden = false;

const revealElements = [...document.querySelectorAll('.section-heading, .service-card, .smile-start, .journey-step, .journey-invitation, .about-art, .about-copy, .dentist-section, .gallery-card, .testimonial-card, .booking-invitation, .location-section > div, .faq > div, .contact-copy, .appointment-form, .footer-invitation, .footer-contact-card')];
let revealObserver;

function revealElement(element) {
  element.classList.add('is-revealed');
  revealObserver?.unobserve(element);
}

if ('IntersectionObserver' in window && !motionPreference.matches) {
  try {
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) revealElement(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px 30px 0px' });
    revealElements.forEach(element => {
      // Never hide content already on screen, including a direct link to the contact form.
      if (element.getBoundingClientRect().top < window.innerHeight) return;
      element.classList.add('reveal-target');
      revealObserver.observe(element);
    });
  } catch {
    revealElements.forEach(revealElement);
  }
}

document.addEventListener('focusin', event => {
  const target = event.target.closest('.reveal-target');
  if (target) revealElement(target);
  schedulePageChrome();
});
document.addEventListener('focusout', schedulePageChrome);
motionPreference.addEventListener('change', event => {
  if (event.matches) {
    revealObserver?.disconnect();
    revealElements.forEach(revealElement);
    goalAnimation?.cancel();
  }
});

const header = document.querySelector('.site-header');
const hero = document.querySelector('.hero');
const contactSection = document.querySelector('#contact');
const inquiryDock = document.querySelector('#mobile-inquiry-dock');
const readingProgress = document.querySelector('#reading-progress-fill');
const phoneLayout = window.matchMedia('(max-width: 620px)');
let pageChromeFrame = 0;
function updatePageChrome() {
  pageChromeFrame = 0;
  header.classList.toggle('is-scrolled', window.scrollY > 16);
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  const progress = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
  readingProgress.style.transform = `scaleX(${progress})`;
  const formIsFocused = Boolean(document.activeElement?.closest('#appointment'));
  const showDock = phoneLayout.matches
    && hero.getBoundingClientRect().bottom < -40
    && contactSection.getBoundingClientRect().top > window.innerHeight + 40
    && menuButton.getAttribute('aria-expanded') !== 'true'
    && !formIsFocused;
  // Keep the focused shortcut available until focus moves to its destination.
  if (!showDock && inquiryDock.contains(document.activeElement)) return;
  inquiryDock.hidden = !showDock;
}
function schedulePageChrome() {
  if (!pageChromeFrame) pageChromeFrame = window.requestAnimationFrame(updatePageChrome);
}
window.addEventListener('scroll', schedulePageChrome, { passive: true });
window.addEventListener('resize', schedulePageChrome);
phoneLayout.addEventListener('change', schedulePageChrome);
updatePageChrome();
