'use strict';

// Clinic recipients are defined on the inquiry form in index.html.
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

const result = document.querySelector('#form-result');
const inquiryPreview = document.querySelector('#inquiry-preview');
const inquiryStatus = document.querySelector('#inquiry-status');
const emailInquiry = document.querySelector('#email-inquiry');
const smsInquiry = document.querySelector('#sms-inquiry');
const copyInquiry = document.querySelector('#copy-inquiry');

function clearInquiry() {
  result.hidden = true;
  inquiryPreview.value = '';
  inquiryStatus.textContent = '';
  emailInquiry.removeAttribute('href');
  smsInquiry.removeAttribute('href');
}
form.addEventListener('input', clearInquiry);
form.addEventListener('change', clearInquiry);
form.addEventListener('reset', clearInquiry);
// A service-card selection changes the form programmatically.
document.querySelectorAll('[data-service]').forEach(button => {
  button.addEventListener('click', clearInquiry);
});
form.addEventListener('submit', event => {
  event.preventDefault();
  clearInquiry();
  dateInput.min = localToday();
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const name = String(data.get('name')).trim();
  const phone = String(data.get('phone')).trim();
  if (!name || !phone) {
    const field = !name ? form.elements.name : form.elements.phone;
    field.setCustomValidity('Please enter your ' + (!name ? 'name.' : 'phone number.'));
    field.reportValidity();
    field.addEventListener('input', () => field.setCustomValidity(''), { once: true });
    return;
  }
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
  inquiryPreview.value = body;
  const subject = encodeURIComponent('Dental inquiry - L’Arte Dei Denti');
  emailInquiry.href = `mailto:${form.dataset.clinicEmail}?subject=${subject}&body=${encodeURIComponent(body)}`;
  // RFC 5724 format. Some devices ignore body text; the copy option is always available.
  smsInquiry.href = `sms:${form.dataset.clinicPhone}?body=${encodeURIComponent(body)}`;
  result.hidden = false;
  inquiryStatus.textContent = 'Choose email or text, then review and send in your app. Your message has not been sent yet.';
  result.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'nearest' });
  document.querySelector('#inquiry-heading').focus({ preventScroll: true });
});

copyInquiry.addEventListener('click', async () => {
  if (result.hidden || !inquiryPreview.value) return;
  const message = inquiryPreview.value;
  try {
    await navigator.clipboard.writeText(message);
    if (!result.hidden && inquiryPreview.value === message) {
      inquiryStatus.textContent = 'Inquiry copied. Paste it into your email or text message, then press Send.';
    }
  } catch {
    if (!result.hidden && inquiryPreview.value === message) {
      inquiryPreview.focus();
      inquiryPreview.select();
      inquiryStatus.textContent = 'Your inquiry is selected. Copy it, then paste it into your email or text message and press Send.';
    }
  }
});
// Keep the form from submitting visitor details to a static page if JS is unavailable.
document.querySelector('#prepare-inquiry').disabled = false;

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
