(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (window.initCleaningScene) window.initCleaningScene($('#cleaning-story'));
  if (window.initDryingScene) window.initDryingScene($('#drying-story'));

  const menu = $('.menu-toggle');
  const nav = $('#navigation');
  function closeMenu() { menu.setAttribute('aria-expanded', 'false'); menu.setAttribute('aria-label', 'Otwórz menu'); nav.classList.remove('open'); }
  menu.addEventListener('click', () => { const open = menu.getAttribute('aria-expanded') !== 'true'; menu.setAttribute('aria-expanded', String(open)); menu.setAttribute('aria-label', open ? 'Zamknij menu' : 'Otwórz menu'); nav.classList.toggle('open', open); });
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) closeMenu(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.site-header')) closeMenu(); });
  matchMedia('(min-width: 761px)').addEventListener('change', closeMenu);

  const hero = $('.hero'); const ribbon = $('.ribbon-track');
  const sofa = $('.hero-sofa'), badge = $('.floating-price'), note = $('.material-note');
  const ribbonHost = $('.service-ribbon');
  let raf = 0, heroHeight = hero.offsetHeight, lastHeroProgress = -1;
  function paintScroll() {
    raf = 0;
    if (reduced.matches) {
      sofa.style.transform = badge.style.transform = note.style.transform = ribbon.style.transform = '';
      lastHeroProgress = -1;
      return;
    }
    // Read geometry before writing styles; keep transforms on the moving layers.
    const y = window.scrollY, rect = ribbonHost.getBoundingClientRect();
    const progress = Math.min(Math.max(y / Math.max(1, heroHeight), 0), 1);
    if (progress !== lastHeroProgress) {
      sofa.style.transform = `translate3d(0,${progress * 32}px,0) rotateZ(${progress * -2}deg) scale(${1 + progress * .025})`;
      badge.style.transform = `translate3d(0,${progress * -18}px,0) rotate(-4deg)`;
      note.style.transform = `translate3d(0,${progress * -18}px,0)`;
      lastHeroProgress = progress;
    }
    if (rect.bottom > 0 && rect.top < innerHeight) ribbon.style.transform = `translate3d(${-y * .22}px,0,0)`;
  }
  const scheduleScroll = () => { if (!raf) raf = requestAnimationFrame(paintScroll); };
  addEventListener('scroll', scheduleScroll, { passive: true });
  const measureHero = () => { heroHeight = hero.offsetHeight; scheduleScroll(); };
  addEventListener('resize', measureHero, { passive: true });
  if (typeof ResizeObserver === 'function') new ResizeObserver(measureHero).observe(hero);
  reduced.addEventListener('change', scheduleScroll); paintScroll();

  const priceFilters = $('.price-filters');
  const filterButtons = [...priceFilters.querySelectorAll('button')];
  const priceCards = $$('.price-card');
  function showPrices(filter) {
    filterButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === filter)));
    priceCards.forEach(card => { card.hidden = filter !== 'all' && card.dataset.category !== filter; });
  }
  function revealLinkedPrice() {
    const card = priceCards.find(item => '#' + item.id === location.hash);
    if (!card?.hidden) return;
    showPrices('all');
    card.scrollIntoView();
  }
  filterButtons.forEach(button => button.addEventListener('click', () => showPrices(button.dataset.filter)));
  priceFilters.hidden = false;
  revealLinkedPrice();
  addEventListener('hashchange', revealLinkedPrice);

  // The service ribbon uses the same filters, without selecting a service for the visitor.
  $$('[data-price-filter]').forEach(link => link.addEventListener('click', () => {
    const filter = filterButtons.find(button => button.dataset.filter === link.dataset.priceFilter);
    filter?.click();
  }));
  $$('a[href="#cennik"]:not([data-price-filter])').forEach(link => link.addEventListener('click', () => showPrices('all')));

  const form = $('#bookingForm');
  const select = $('#serviceSelect');
  const summary = $('#selectionSummary');
  const toast = $('.selection-toast');
  const drying = $('#expressDrying');
  // One line per type in the request, one price per item in the existing estimator.
  const chosen = new Map();
  const controls = new Map();
  const handoffLinks = $$('a[data-booking-calendar-entry]');
  const originalBookingLinks = new Map(handoffLinks.map(link => [link,link.getAttribute('href')]));
  function updateCalendarLinks() {
    const state = new URLSearchParams({ cart: [...chosen].map(([id,n]) => id+':'+n).join(','), dry: drying.checked ? '1' : '0' });
    const target = new URL('/calendar', document.querySelector('meta[name="cleanzone-api"]').content);
    target.hash = state.toString();
    for (const link of handoffLinks) link.setAttribute('href', chosen.size ? target.href : originalBookingLinks.get(link));
  }
  function selectionText() {
    return [...chosen].map(([id,n]) => controls.get(id).title + (n > 1 ? ' × ' + n : '')).join(', ');
  }
  function selectedIds() {
    if (!chosen.size) return select.value ? [select.value] : [];
    return [...chosen].flatMap(([id,n]) => Array(n).fill(id));
  }
  function renderDrying() {
    const estimate = window.cleanzoneDryingPrice.estimate(selectedIds(), drying.checked);
    const free = estimate && estimate.cleaning[0] >= 400;
    $('#dryingOptionLabel').textContent = free ? 'Ekspresowe suszenie — GRATIS' : 'Ekspresowe suszenie +50 zł';
    const range = ([min,max]) => max === null ? 'od ' + min + ' zł' : min === max ? min + ' zł' : min + '–' + max + ' zł';
    const output = $('#bookingQuote');
    output.replaceChildren();
    output.hidden = !select.value;
    const line = (label,text) => {
      const p = document.createElement('p');
      const strong = document.createElement('strong');
      strong.textContent = label;
      p.append(strong, ' ' + text);
      output.append(p);
    };
    let price = 'Wycena po ustaleniu szczegółów';
    if (estimate) {
      price = 'Pranie ' + range(estimate.cleaning);
      if (drying.checked) {
        line('Pranie:', range(estimate.cleaning));
        if (estimate.drying === 'confirm') {
          line('Suszenie:', '+50 zł lub gratis, jeśli samo pranie wyniesie min. 400 zł.');
          price += ' · suszenie do potwierdzenia';
        } else {
          line('Suszenie:', free ? 'GRATIS' : '+50 zł za całe zamówienie');
          price = 'Razem ' + range(estimate.total);
        }
      }
      if (estimate.total) line('Razem orientacyjnie:', range(estimate.total));
      line('Minimum 150 zł uwzględnione.', 'Cenę potwierdzimy przed wizytą.');
    } else {
      line('Wycena po ustaleniu szczegółów.', chosen.has('rug') ? 'Podaj wymiary dywanu w uwagach.' : 'Minimum zamówienia to 150 zł.');
    }
    $('#toastQuote').textContent = price;
    updateCalendarLinks();
  }
  drying.addEventListener('change', renderDrying);
  $$('[data-add-drying]').forEach(link => link.addEventListener('click', () => { drying.checked = true; renderDrying(); }));

  function renderSelection() {
    const hasItems = chosen.size > 0;
    for (const [id, {plus,minus,count,title,card}] of controls) {
      const n = chosen.get(id) || 0;
      card.classList.toggle('selected', n > 0);
      minus.hidden = count.hidden = !n;
      count.textContent = String(n);
      plus.setAttribute('aria-label', (n ? 'Dodaj kolejną sztukę: ' : 'Wybierz: ') + title + (n ? ', wybrano ' + n : ''));
      plus.firstElementChild.textContent = n ? '' : 'Wybierz';
      plus.lastElementChild.textContent = '+';
    }
    if (hasItems) select.value = chosen.size === 1 ? chosen.keys().next().value : 'multiple';
    select.closest('label').hidden = hasItems;
    summary.hidden = !hasItems;
    summary.replaceChildren();
    toast.hidden = !hasItems || $('#quickBookingDialog').open;
    if (hasItems) {
      const description = selectionText();
      $('#toastText').textContent = 'Wybrano: ' + description;
      const heading = document.createElement('strong');
      heading.textContent = 'Wybrano: ';
      const edit = document.createElement('a');
      edit.href = '#cennik';
      edit.addEventListener('click', () => showPrices('all'));
      edit.textContent = 'Zmień wybór';
      const clear = document.createElement('button');
      clear.type = 'button';
      clear.textContent = 'Wyczyść wybór';
      clear.addEventListener('click', () => {
        chosen.clear();
        select.value = '';
        renderSelection();
        select.focus();
      });
      const links = document.createElement('div');
      links.append(edit,clear);
      summary.append(heading,description,links);
    }
    renderDrying();
  }
  for (const plus of $$('.choose-service')) {
    const id = plus.dataset.service;
    const card = plus.closest('.price-card');
    const title = card.querySelector('h3').textContent;
    const minus = document.createElement('button');
    minus.type = 'button';
    minus.className = 'remove-unit';
    minus.dataset.remove = id;
    minus.setAttribute('aria-label', 'Odejmij jedną sztukę: ' + title);
    minus.textContent = '−';
    const count = document.createElement('span');
    count.className = 'unit-count';
    const wrap = document.createElement('div');
    wrap.className = 'quantity';
    plus.before(wrap);
    plus.removeAttribute('aria-pressed');
    wrap.append(minus,count,plus);
    controls.set(id,{plus,minus,count,title,card});
    plus.addEventListener('click', () => {
      chosen.set(id,Math.min(20,(chosen.get(id) || 0) + 1));
      renderSelection();
    });
    minus.addEventListener('click', () => {
      const n = chosen.get(id) - 1;
      if (n) chosen.set(id,n);
      else {
        chosen.delete(id);
        if (!chosen.size) select.value = '';
      }
      renderSelection();
      if (!n) plus.focus({preventScroll:true});
    });
  }
  select.addEventListener('change', () => {
    chosen.clear();
    if (controls.has(select.value)) chosen.set(select.value,1);
    if (select.value === 'multiple' || select.value === 'other' || select.value === 'rug') $('.booking-extra').open = true;
    renderSelection();
  });
  if (location.hash.startsWith('#cennik?')) {
    const state = new URLSearchParams(location.hash.slice(8));
    const saved = state.get('cart') || '';
    if (saved.length <= 300) for (const part of saved.split(',')) {
      const [id,n,...rest] = part.split(':');
      if (!rest.length && controls.has(id) && /^[0-9]+$/.test(n) && Number(n) >= 1 && Number(n) <= 20) chosen.set(id,Number(n));
    }
    drying.checked = state.get('dry') === '1';
    history.replaceState(history.state,'','#cennik');
    requestAnimationFrame(() => $('#cennik').scrollIntoView());
  }
  renderSelection();

  $$('.compare-images input').forEach(range => { range.addEventListener('input', () => range.closest('.compare-images').style.setProperty('--split', `${range.value}%`)); });
  const dock = $('.mobile-dock');
  const dockObserver = new IntersectionObserver(([entry]) => {
    dock.classList.toggle('dock-hidden', entry.isIntersecting);
    toast.classList.toggle('inline-form-visible', entry.isIntersecting);
  }, { threshold: .1 });
  dockObserver.observe(form);

  const dialog = $('#privacyDialog');
  $$('.privacy-open').forEach(button => button.addEventListener('click', () => dialog.showModal()));
  $('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { const r = dialog.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close(); });

  const apiBase = document.querySelector('meta[name="cleanzone-api"]')?.content || '';
  const production = document.body.dataset.release === 'production';
  let bookingEnabled = false, ticket = null, ticketFetchedAt = 0;
  async function loadBookingConfig() {
    if (location.protocol === 'file:') return;
    try {
      const response = await fetch(apiBase + '/api/config', { headers: {Accept: 'application/json'}, credentials: 'omit', signal: AbortSignal.timeout(10000) });
      const config = response.ok ? await response.json() : {};
      bookingEnabled = config.bookingEnabled === true;
      ticket = config.ticket || null; ticketFetchedAt = Date.now();
    } catch (_) { bookingEnabled = false; ticket = null; }
    $('#previewNotice').hidden = bookingEnabled;
    if (production && !bookingEnabled) $('#previewNotice').textContent = 'Formularz jest chwilowo niedostępny. Zadzwoń: 730 135 133.';
  }
  const configReady = loadBookingConfig();
  const startedAt = Date.now();
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const phoneInput = form.elements.namedItem('phone'); const digits = phoneInput.value.replace(/\D/g, '');
    phoneInput.setCustomValidity(/^[+\d\s()\-]+$/.test(phoneInput.value.trim()) && digits.length >= 9 && digits.length <= 15 ? '' : 'Wpisz poprawny numer telefonu (9–15 cyfr).');
    if (!form.reportValidity()) return;
    const status = $('#bookingStatus'); const button = $('.submit-button');
    if (button.disabled) return;
    window.cleanzoneJourney?.submitAttempt();
    button.disabled = true; button.firstElementChild.textContent = 'Wysyłanie…';
    status.className = ''; status.textContent = '';
    await configReady;
    if (production && (!bookingEnabled || Date.now() - ticketFetchedAt > 12 * 60 * 1000)) await loadBookingConfig();
    if (!bookingEnabled) {
      window.cleanzoneJourney?.submitError('config_unavailable');
      status.className = 'error';
      status.textContent = production ? 'Formularz jest chwilowo niedostępny. Zapytanie nie zostało wysłane. Zadzwoń: 730 135 133.' : 'To podgląd nowej strony — zapytanie nie zostało wysłane. Aby zamówić usługę teraz, zadzwoń: 730 135 133.';
      button.disabled = false; button.firstElementChild.textContent = 'Wyślij zapytanie';
      return;
    }
    const {serviceArea, ...data} = Object.fromEntries(new FormData(form));
    const locality = data.city.trim();
    data.city = serviceArea === 'other' ? locality : [serviceArea, locality].filter(Boolean).join(' — ');
    // The booking API needs an explicit name field even if the visitor omits it.
    data.name = data.name.trim() || 'Nie podano';
    const selectedDescription = selectionText();
    data.service = selectedDescription || select.selectedOptions[0].textContent;
    if (drying.checked) {
      const subtotal = window.cleanzoneDryingPrice.selection(selectedIds());
      const quote = subtotal === null ? null : window.cleanzoneDryingPrice.quote(subtotal, true);
      data.service += quote !== null && quote.cleaning >= 400
        ? ' | Ekspresowe suszenie: GRATIS (pranie od 400 zł)'
        : ' | Ekspresowe suszenie: +50 zł za całe zamówienie; GRATIS, jeśli wycena samego prania wyniesie min. 400 zł';
    }
    data.startedAt = startedAt;
    if (ticket) data.ticket = ticket;
    button.disabled = true; button.firstElementChild.textContent = 'Wysyłanie…';
    let deliveryError = 'network', deliveryStatus;
    try {
      if (ticket && Date.now() - ticketFetchedAt < 1100) await new Promise(resolve => setTimeout(resolve, 1100 - (Date.now() - ticketFetchedAt)));
      const response = await fetch(apiBase + '/api/booking', { method: 'POST', headers: {'Content-Type': 'application/json'}, credentials: 'omit', body: JSON.stringify(data), signal: AbortSignal.timeout(16000) });
      deliveryStatus = response.status;
      deliveryError = response.ok ? 'invalid_response' : 'http_error';
      const result = await response.json();
      if (!response.ok) throw new Error('delivery');
      deliveryError = 'delivery_unconfirmed';
      if (result.ok !== true) throw new Error('delivery');
      window.cleanzoneJourney?.submitSuccess(result.requestId);
      status.className = 'success'; status.textContent = 'Dziękujemy! Zapytanie dotarło. Skontaktujemy się, aby potwierdzić cenę i termin.';
      form.reset(); chosen.clear(); renderSelection();
      if (ticket) { ticket = null; ticketFetchedAt = 0; }
      // Conversion fires only after server-confirmed delivery and only if consented analytics was configured separately.
      // Analytics is optional: its failure must never change a confirmed delivery into an error.
      if (typeof window.cleanzoneConfirmedConversion === 'function') {
        try { await window.cleanzoneConfirmedConversion(); } catch (_) { /* Delivery already confirmed. */ }
      }
      try { window.cleanzoneMarkConfirmedLead?.(); } catch (_) { /* Delivery already confirmed. */ }
      try { window.location.assign('/dziekujemy/'); } catch (_) { /* Keep the confirmed-success message. */ }
    } catch (error) {
      window.cleanzoneJourney?.submitError(['TimeoutError','AbortError'].includes(error.name) ? 'timeout' : deliveryError, deliveryStatus);
      if (production) { ticket = null; ticketFetchedAt = 0; }
      status.className = 'error'; status.textContent = 'Nie udało się potwierdzić wysłania. Twoje dane pozostały w formularzu. Zadzwoń: 730 135 133, aby ustalić termin.';
    } finally { button.disabled = false; button.firstElementChild.textContent = 'Wyślij zapytanie'; }
  });
  form.elements.namedItem('phone').addEventListener('input', e => e.target.setCustomValidity(''));
})();
