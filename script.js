'use strict';

// Email delivery and the clinic's text recipient are configured in index.html.
const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#navigation');
function closeMenu() {
  navigation.classList.remove('is-open');
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Open navigation');
}
menuButton.addEventListener('click', () => {
  const opened = navigation.classList.toggle('is-open');
  menuButton.setAttribute('aria-expanded', String(opened));
  menuButton.setAttribute('aria-label', opened ? 'Close navigation' : 'Open navigation');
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
window.matchMedia('(min-width: 851px)').addEventListener('change', event => {
  if (event.matches) closeMenu();
});

const form = document.querySelector('#appointment');
const dateInput = document.querySelector('#preferred-date');
function localToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
dateInput.min = localToday();
dateInput.addEventListener('focus', () => { dateInput.min = localToday(); });
document.querySelector('#year').textContent = new Date().getFullYear();

document.querySelectorAll('[data-service]').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelector('#service').value = button.dataset.service;
    form.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
    form.elements.name.focus({ preventScroll: true });
  });
});

const inquiryStatus = document.querySelector('#inquiry-status');
const sendInquiry = document.querySelector('#send-inquiry');
const textInquiry = document.querySelector('#text-inquiry');

function resetSubmission() {
  sendInquiry.disabled = false;
  sendInquiry.textContent = 'Send inquiry';
  form.removeAttribute('aria-busy');
  inquiryStatus.textContent = '';
}
// Back navigation can restore a page with its submit button still disabled.
window.addEventListener('pageshow', resetSubmission);
form.addEventListener('reset', resetSubmission);

function validateInquiry() {
  dateInput.min = localToday();
  if (!form.reportValidity()) return false;
  const data = new FormData(form);
  const name = String(data.get('name')).trim();
  const phone = String(data.get('phone')).trim();
  if (!name || !phone) {
    const field = !name ? form.elements.name : form.elements.phone;
    field.setCustomValidity('Please enter your ' + (!name ? 'name.' : 'phone number.'));
    field.reportValidity();
    field.addEventListener('input', () => field.setCustomValidity(''), { once: true });
    return false;
  }
  return true;
}

form.addEventListener('submit', event => {
  if (!validateInquiry() || form.elements._honey.value) {
    event.preventDefault();
    return;
  }
  sendInquiry.disabled = true;
  sendInquiry.textContent = 'Sending…';
  form.setAttribute('aria-busy', 'true');
  inquiryStatus.textContent = 'Opening secure email submission. Complete the spam check if prompted.';
  // Allow the browser's real POST to FormSubmit; do not show a local "sent" confirmation.
});

textInquiry.addEventListener('click', event => {
  if (!validateInquiry()) {
    event.preventDefault();
    return;
  }
  const data = new FormData(form);
  const name = String(data.get('name')).trim();
  const phone = String(data.get('phone')).trim();
  const email = String(data.get('email') || '').trim();
  const date = String(data.get('date') || '');
  const message = String(data.get('message') || '').trim();
  const formattedDate = date ? new Date(date + 'T12:00:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : 'Flexible — please contact me';
  const body = [
    'Hello L’Arte Dei Denti! I would like to make an inquiry.',
    '',
    `Name: ${name}`,
    `Phone: ${phone}`,
    ...(email ? [`Email: ${email}`] : []),
    `Interested in: ${data.get('service')}`,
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
