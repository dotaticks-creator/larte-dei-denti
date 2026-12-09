'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const api = window.ClinicPublicApi;
  const statuses = {
    pending: ['Pending review', 'Your request is being reviewed.', 'The clinic has received your request. Please wait for approval before visiting.'],
    approved: ['Approved', 'Your appointment is confirmed.', 'The clinic has approved this appointment. Please confirm the location and arrive a little before your scheduled time.'],
    confirmed: ['Confirmed', 'Your appointment is confirmed.', 'The clinic has confirmed this appointment. Please confirm the clinic location before your visit.'],
    rescheduled: ['Rescheduled', 'Your appointment time has changed.', 'The clinic has moved your appointment. Review the date and time below and contact the team if you need help.'],
    rejected: ['Not approved', 'Please contact the clinic.', 'The clinic could not approve this request. Contact the team to discuss another date or time.'],
    cancelled: ['Cancelled', 'This appointment was cancelled.', 'This booking is no longer scheduled. Contact the clinic if you’d like to arrange another visit.'],
    completed: ['Completed', 'Your visit is marked complete.', 'The clinic has marked this appointment as completed. Contact the team if you have a follow-up question.'],
    no_show: ['Missed appointment', 'Please contact the clinic.', 'The clinic has marked this appointment as missed. Contact the team to discuss the next step.']
  };
  function el(tag, attributes = {}, ...children) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) {
      if (value == null) continue;
      if (key === 'text') element.textContent = String(value);
      else if (key === 'className') element.className = value;
      else if (key === 'onClick') element.addEventListener('click', value);
      else element.setAttribute(key, String(value));
    }
    for (const child of children) element.append(child);
    return element;
  }
  function formatDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return 'Contact the clinic';
    const date = new Date(value + 'T12:00:00Z');
    return Number.isNaN(date.getTime()) ? 'Contact the clinic' : date.toLocaleDateString('en-PH', { dateStyle: 'long', timeZone: 'UTC' });
  }
  function formatTime(value) {
    if (!/^\d{2}:\d{2}(?::\d{2})?$/.test(String(value))) return 'Contact the clinic';
    const [hour, minute] = value.split(':').map(Number);
    return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
  }
  function details(target, items) {
    target.replaceChildren(...items.map(([label, value]) => el('div', {}, el('dt', { text: label }), el('dd', { text: value }))));
  }
  function connectionNotice() {
    if (api?.configured) return true;
    $('booking-connection').hidden = false;
    $('booking-connection').textContent = api?.reason || 'Online booking is unavailable. Please call, text, or email the clinic to arrange a visit.';
    return false;
  }
  async function copyText(value, status) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error();
      await navigator.clipboard.writeText(value);
      status.textContent = 'Copied. Save this somewhere private so you can find it again.';
    } catch {
      status.textContent = 'Copy is unavailable in this browser. Open “Show my booking access code” and save the reference and code manually.';
    }
  }
  function validBooking(booking) {
    return booking && typeof booking.reference === 'string' && booking.reference.length > 0 && booking.reference.length <= 64
      && typeof booking.status === 'string' && typeof booking.date === 'string' && typeof booking.time === 'string';
  }
  if (document.body.dataset.page === 'booking') setupBooking();
  else if (document.body.dataset.page === 'status') setupStatus();

  function setupBooking() {
    const form = $('booking-form');
    const service = $('booking-service');
    const date = $('booking-date');
    const selectedTime = $('booking-time');
    const submit = $('booking-submit');
    let services = [];
    let servicesReady = false;
    let availabilityReady = false;
    let loadingAvailability = false;
    let availabilityController;
    let availabilityGeneration = 0;
    let busy = false;
    let lastFingerprint = '';
    let submissionId = '';
    let savedPrivateLink = '';
    let savedBookingDetails = '';
    date.min = api?.today() || '';

    function updateSubmit() { submit.disabled = busy || !servicesReady || !availabilityReady || !selectedTime.value; }
    function clearSelection() {
      selectedTime.value = '';
      availabilityReady = false;
      $('selection-summary').hidden = true;
      $('booking-slots').replaceChildren();
      updateSubmit();
    }
    function selectionSummary() {
      if (!selectedTime.value) { $('selection-summary').hidden = true; return; }
      const chosen = services.find(item => String(item.id) === service.value);
      $('selection-summary').textContent = `${chosen?.name || 'Your visit'} · ${formatDate(date.value)} · ${formatTime(selectedTime.value)} (UTC+8)`;
      $('selection-summary').hidden = false;
    }
    async function loadServices() {
      if (!connectionNotice()) { service.replaceChildren(el('option', { value: '', text: 'Contact the clinic to arrange a visit' })); return; }
      try {
        const result = await api.request('/api/public/services');
        if (!Array.isArray(result.services)) throw new Error('The service list could not be loaded.');
        services = result.services.filter(item => item && ['string', 'number'].includes(typeof item.id) && typeof item.name === 'string');
        service.replaceChildren(el('option', { value: '', text: 'Choose a dental service' }), ...services.map(item => el('option', { value: item.id, text: item.name })));
        servicesReady = services.length > 0;
        service.disabled = !servicesReady;
        if (!servicesReady) {
          $('booking-connection').textContent = 'Online services are not available yet. Please contact the clinic to arrange your visit.';
          $('booking-connection').hidden = false;
        }
      } catch (error) {
        service.replaceChildren(el('option', { value: '', text: 'Services could not be loaded' }));
        $('booking-connection').textContent = error.message || 'The booking service is unavailable. Please contact the clinic directly.';
        $('booking-connection').hidden = false;
        $('slot-status').textContent = 'You can retry the connection, or call or email the clinic.';
        $('retry-slots').textContent = 'Retry booking connection';
        $('retry-slots').hidden = false;
      }
      updateSubmit();
    }
    async function loadSlots() {
      if (busy) return;
      availabilityController?.abort();
      const generation = ++availabilityGeneration;
      clearSelection();
      $('retry-slots').hidden = true;
      if (!service.value || !date.value || !servicesReady) {
        $('slot-status').textContent = 'Select a service and date to see available times.';
        return;
      }
      date.min = api.today();
      if (!date.checkValidity()) { $('slot-status').textContent = 'Please choose today or a future date.'; return; }
      loadingAvailability = true;
      $('slot-status').textContent = 'Checking the clinic’s availability…';
      $('booking-slots').setAttribute('aria-busy', 'true');
      availabilityController = new AbortController();
      const snapshot = { serviceId: service.value, date: date.value };
      try {
        const result = await api.request('/api/public/availability?' + new URLSearchParams(snapshot), { signal: availabilityController.signal });
        if (generation !== availabilityGeneration || snapshot.serviceId !== service.value || snapshot.date !== date.value) return;
        if (!Array.isArray(result.slots)) throw new Error('Available times could not be checked. Please retry.');
        const times = [...new Set(result.slots.filter(slot => slot && slot.available !== false && /^\d{2}:\d{2}$/.test(slot.time)).map(slot => slot.time))];
        availabilityReady = true;
        if (!times.length) {
          $('slot-status').textContent = 'No online times are available for this service on this date. Choose another date or contact the clinic.';
        } else {
          $('slot-status').textContent = `${times.length} available ${times.length === 1 ? 'time' : 'times'}. Choose one below. All times are UTC+8.`;
          $('booking-slots').replaceChildren(...times.map(time => el('button', {
            type: 'button', className: 'slot-button', text: formatTime(time), 'aria-pressed': 'false', 'data-time': time,
            onClick: event => {
              selectedTime.value = time;
              for (const button of $('booking-slots').querySelectorAll('button')) button.setAttribute('aria-pressed', String(button === event.currentTarget));
              selectionSummary();
              $('booking-error').textContent = '';
              updateSubmit();
            }
          })));
        }
      } catch (error) {
        if (generation !== availabilityGeneration || error.code === 'cancelled') return;
        $('slot-status').textContent = error.message || 'Availability could not be checked. Please retry or contact the clinic.';
        $('retry-slots').textContent = 'Check availability again';
        $('retry-slots').hidden = false;
      } finally {
        if (generation === availabilityGeneration) {
          loadingAvailability = false;
          $('booking-slots').removeAttribute('aria-busy');
          updateSubmit();
        }
      }
    }
    service.addEventListener('change', () => {
      const chosen = services.find(item => String(item.id) === service.value);
      $('service-description').textContent = chosen ? `${chosen.description || 'Discuss your care with the clinic.'}${Number(chosen.durationMinutes) > 0 ? ` Allow approximately ${chosen.durationMinutes} minutes.` : ''}` : 'The clinic will discuss suitable care with you at your visit.';
      loadSlots();
    });
    date.addEventListener('change', loadSlots);
    $('retry-slots').addEventListener('click', async () => {
      if (loadingAvailability || busy) return;
      if (!servicesReady) { $('retry-slots').hidden = true; $('booking-connection').hidden = true; await loadServices(); }
      else await loadSlots();
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (busy || !servicesReady) return;
      date.min = api.today();
      $('booking-error').textContent = '';
      if (!form.reportValidity()) return;
      if (!selectedTime.value || !availabilityReady) { $('booking-error').textContent = 'Choose an available appointment time before continuing.'; $('booking-error').focus(); return; }
      if (form.elements.website.value) return;
      const payload = Object.fromEntries(['patientName', 'phone', 'email', 'serviceId', 'date', 'time', 'message'].map(key => [key, String(form.elements[key].value || '').trim()]));
      if (!payload.patientName || payload.phone.replace(/\D/g, '').length < 7) { $('booking-error').textContent = 'Enter your name and a phone number where the clinic can reach you.'; $('booking-error').focus(); return; }
      const fingerprint = JSON.stringify(payload);
      if (fingerprint !== lastFingerprint || !submissionId) {
        if (!window.crypto?.randomUUID) { $('booking-error').textContent = 'Please use a current browser or contact the clinic directly to arrange a visit.'; return; }
        lastFingerprint = fingerprint;
        submissionId = crypto.randomUUID();
      }
      busy = true;
      $('booking-fields').disabled = true;
      submit.disabled = true;
      submit.textContent = 'Saving your request…';
      form.setAttribute('aria-busy', 'true');
      $('booking-progress').textContent = 'Checking your time and saving your appointment request…';
      try {
        const result = await api.request('/api/public/bookings', { method: 'POST', body: { ...payload, submissionId } });
        if (!validBooking(result.booking) || typeof result.trackingToken !== 'string' || result.trackingToken.length < 20 || result.trackingToken.length > 256) throw new Error('The booking response could not be confirmed. Retry this request or contact the clinic before submitting a different one.');
        const booking = result.booking;
        const privateUrl = new URL('booking-status.html', location.href);
        privateUrl.hash = new URLSearchParams({ reference: booking.reference, token: result.trackingToken }).toString();
        savedPrivateLink = privateUrl.href;
        savedBookingDetails = `L’Arte Dei Denti booking\nReference: ${booking.reference}\nPrivate access code: ${result.trackingToken}\nStatus: ${statuses[booking.status]?.[0] || booking.status}\n${formatDate(booking.date)}, ${formatTime(booking.time)} (UTC+8)\nKeep this code private.`;
        $('confirmation-reference').textContent = booking.reference;
        $('confirmation-badge').textContent = statuses[booking.status]?.[0] || 'Request received';
        $('confirmation-badge').dataset.status = booking.status;
        $('confirmation-token').textContent = result.trackingToken;
        $('check-booking-link').href = savedPrivateLink;
        details($('confirmation-details'), [['Service', booking.serviceName || services.find(item => String(item.id) === payload.serviceId)?.name || 'Dental consultation'], ['Date', formatDate(booking.date)], ['Time', formatTime(booking.time) + ' (UTC+8)']]);
        $('confirmation-email').textContent = result.notificationStatus === 'queued' ? 'Email notifications have been queued where an email address was provided. This does not confirm inbox delivery. Save your booking reference and private access code.' : 'Your request is saved. Email notifications are not available for this request; save your reference and private access code to check its status.';
        $('booking-form-view').hidden = true;
        $('booking-confirmation').hidden = false;
        $('booking-confirmation').focus();
        $('booking-confirmation').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
      } catch (error) {
        $('booking-error').textContent = error.message || 'We could not confirm your request. Your details are still here. Retry or contact the clinic.';
        $('booking-progress').textContent = '';
        $('booking-error').focus();
        if (error.code === 'slot_unavailable' || error.status === 409) {
          busy = false;
          await loadSlots();
        }
      } finally {
        busy = false;
        $('booking-fields').disabled = false;
        submit.textContent = 'Request appointment';
        form.removeAttribute('aria-busy');
        updateSubmit();
      }
    });
    $('copy-booking-link').addEventListener('click', () => savedPrivateLink && copyText(savedPrivateLink, $('copy-status')));
    $('copy-booking-details').addEventListener('click', () => savedBookingDetails && copyText(savedBookingDetails, $('copy-status')));
    loadServices();
  }

  function setupStatus() {
    const form = $('status-form');
    let busy = false;
    $('status-submit').disabled = !connectionNotice();
    function render(booking) {
      const information = statuses[booking.status] || ['Updated', 'Your booking has an update.', 'Contact the clinic if you need help understanding this update.'];
      $('status-badge').textContent = information[0];
      $('status-badge').dataset.status = booking.status;
      $('status-result-heading').textContent = information[1];
      $('status-explanation').textContent = information[2];
      const rows = [['Reference', booking.reference], ['Service', booking.serviceName || 'Dental consultation'], ['Date', formatDate(booking.date)], ['Time', formatTime(booking.time) + ' (UTC+8)']];
      if (booking.updatedAt) {
        const updated = new Date(booking.updatedAt);
        if (!Number.isNaN(updated.getTime())) rows.push(['Last updated', updated.toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila' }) + ' (UTC+8)']);
      }
      details($('status-details'), rows);
      $('status-reason-wrap').hidden = !booking.reason;
      $('status-reason').textContent = typeof booking.reason === 'string' ? booking.reason : '';
      $('status-result').hidden = false;
      $('status-result').focus();
    }
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (busy || !api?.configured || !form.reportValidity()) return;
      const reference = $('status-reference').value.trim().toUpperCase();
      const token = $('status-token').value.trim();
      if (!reference || !token) return;
      $('status-error').textContent = '';
      $('status-result').hidden = true;
      $('status-details').replaceChildren();
      busy = true;
      $('status-fields').disabled = true;
      $('status-submit').disabled = true;
      $('status-submit').textContent = 'Checking your request…';
      $('status-progress').textContent = 'Looking up your private booking status…';
      form.setAttribute('aria-busy', 'true');
      try {
        const result = await api.request('/api/public/bookings/status', { method: 'POST', body: { reference, token } });
        if (!validBooking(result.booking)) throw new Error('The booking status could not be confirmed. Please retry or contact the clinic.');
        render(result.booking);
      } catch (error) {
        $('status-error').textContent = error.status === 404 || error.status === 401 ? 'We couldn’t find a booking with that reference and access code. Check both details, or contact the clinic.' : error.message || 'The status could not be checked. Please try again.';
        $('status-error').focus();
      } finally {
        busy = false;
        $('status-fields').disabled = false;
        $('status-submit').disabled = !api.configured;
        $('status-submit').textContent = 'Check booking status';
        $('status-progress').textContent = '';
        form.removeAttribute('aria-busy');
      }
    });
    $('toggle-status-token').addEventListener('click', event => {
      const show = $('status-token').type === 'password';
      $('status-token').type = show ? 'text' : 'password';
      event.currentTarget.textContent = show ? 'Hide access code' : 'Show access code';
      event.currentTarget.setAttribute('aria-pressed', String(show));
    });
    if (location.hash) {
      const fragment = new URLSearchParams(location.hash.slice(1));
      const reference = fragment.get('reference') || '';
      const token = fragment.get('token') || '';
      // Remove the access code from the address bar/history once it is in memory.
      try { history.replaceState(null, '', location.pathname + location.search); } catch { /* Manual entry remains available. */ }
      if (reference.length <= 64 && token.length >= 20 && token.length <= 256) {
        $('status-reference').value = reference;
        $('status-token').value = token;
        if (api?.configured) form.requestSubmit();
      }
    }
  }
})();
