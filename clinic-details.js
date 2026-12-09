'use strict';
(() => {
  const cards = [...document.querySelectorAll('[data-gallery]')];
  const dialog = document.querySelector('#gallery-dialog');
  let position = 0;
  function show(index) {
    position = (index + cards.length) % cards.length;
    const card = cards[position]; const image = card.querySelector('img');
    document.querySelector('#gallery-full-image').src = image.getAttribute('src');
    document.querySelector('#gallery-full-image').alt = image.alt;
    document.querySelector('#gallery-caption').textContent = card.querySelector('strong').textContent + ' · Stock inspiration photograph, not the actual clinic.';
  }
  cards.forEach((card, index) => card.addEventListener('click', () => { show(index); dialog.showModal(); }));
  document.querySelector('#gallery-close').addEventListener('click', () => dialog.close());
  document.querySelector('#gallery-previous').addEventListener('click', () => show(position - 1));
  document.querySelector('#gallery-next').addEventListener('click', () => show(position + 1));
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); show(position - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); show(position + 1); }
  });
  document.querySelector('#load-clinic-map').addEventListener('click', () => {
    const panel = document.querySelector('#clinic-map');
    const iframe = document.createElement('iframe');
    iframe.title = panel.dataset.mapConfirmed === 'true' ? 'Clinic location on Google Maps' : 'Sample Makati City area on Google Maps. Clinic location is not confirmed.';
    iframe.src = 'https://www.google.com/maps?q=' + encodeURIComponent(panel.dataset.mapQuery) + '&output=embed';
    iframe.loading = 'lazy'; iframe.referrerPolicy = 'no-referrer';
    iframe.allowFullscreen = true;
    panel.replaceChildren(iframe);
  });
})();
