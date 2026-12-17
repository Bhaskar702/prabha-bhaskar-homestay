(() => {
  const WA_NUMBER = '917021558466';
  const EMAIL = 'prabhabhaskarhomestay@gmail.com';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* One rAF-throttled scroll loop for every scroll-linked effect. */
  const onScroll = [];
  let ticking = false;
  const runScroll = () => { ticking = false; onScroll.forEach(fn => fn()); };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(runScroll); } }, { passive: true });
  window.addEventListener('resize', runScroll, { passive: true });

  /* Header turns solid once the hero is scrolled past; mobile action bar slides in.
     Frequency of use: the action people need most (WhatsApp / Call) stays within thumb reach. */
  const header = document.querySelector('[data-header]');
  const bar = document.querySelector('.action-bar');
  const hero = document.querySelector('.hero');
  if (hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      const past = !entry.isIntersecting;
      header.classList.toggle('is-solid', past);
      bar && bar.classList.toggle('is-visible', past);
    }, { rootMargin: '-72px 0px 0px 0px' }).observe(hero);
  } else {
    header.classList.add('is-solid');
    bar && bar.classList.add('is-visible');
  }

  /* Scroll choreography: add .in once an element enters the viewport (plays once). */
  const animated = document.querySelectorAll('[data-anim]');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
    animated.forEach(el => io.observe(el));
  } else {
    animated.forEach(el => el.classList.add('in'));
  }

  /* Statement: words colour in as the paragraph scrolls through the viewport. */
  const reveal = document.querySelector('[data-reveal]');
  if (reveal && !reduceMotion) {
    const words = reveal.textContent.trim().split(/\s+/);
    reveal.innerHTML = words.map(w => `<span class="w">${w}</span>`).join(' ');
    const spans = reveal.querySelectorAll('.w');
    onScroll.push(() => {
      const r = reveal.getBoundingClientRect();
      const vh = window.innerHeight;
      const start = vh * 0.85, end = vh * 0.45;
      const progress = Math.min(1, Math.max(0, (start - r.top) / (start - end + r.height)));
      const lit = Math.round(progress * spans.length);
      spans.forEach((s, i) => s.classList.toggle('on', i < lit));
    });
  }

  /* Food: the Marathi watermark slides slowly sideways behind the heading (secondary action). */
  const dev = document.querySelector('.food-dev');
  if (dev && !reduceMotion) {
    onScroll.push(() => {
      const r = dev.parentElement.getBoundingClientRect();
      const p = (window.innerHeight - r.top) / (window.innerHeight + r.height); // 0 → 1 across the viewport
      if (p < 0 || p > 1) return;
      dev.style.transform = `translateX(${((0.5 - p) * 18).toFixed(2)}%)`;
    });
  }

  /* Room photos: the frame tilts toward the cursor in 3D (solid drawing); the photo itself stays still. */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll('[data-tilt]').forEach(tile => {
      tile.addEventListener('pointermove', e => {
        const r = tile.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        tile.classList.add('is-tilting');
        tile.style.transform = `rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg) translateZ(0)`;
      });
      tile.addEventListener('pointerleave', () => {
        tile.classList.remove('is-tilting');
        tile.style.transform = '';
      });
    });
  }

  runScroll();

  /* ---------------- Enquiry form ----------------
     Postel's law: accept loose input (any guest count, dates in either order are caught kindly),
     send out a clean, consistent message. */
  const form = document.getElementById('enquiry');
  const checkin = document.getElementById('f-in');
  const checkout = document.getElementById('f-out');
  const status = form.querySelector('[data-status]');
  const today = new Date();
  const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  checkin.min = iso(today);
  checkout.min = iso(new Date(today.getTime() + 86400000));
  checkin.addEventListener('change', () => {
    if (!checkin.value) return;
    const next = new Date(checkin.value + 'T00:00');
    next.setDate(next.getDate() + 1);
    checkout.min = iso(next);
    if (!checkout.value || checkout.value <= checkin.value) checkout.value = iso(next);
    setError(checkout, '');
  });

  function setError(input, msg) {
    const el = document.getElementById(input.getAttribute('aria-describedby'));
    el.textContent = msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }

  const shake = el => {
    if (reduceMotion) return;
    el.classList.remove('shake');
    void el.offsetWidth; // restart the animation
    el.classList.add('shake');
  };

  const fmt = v => new Date(v + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  const validate = () => {
    const name = form.name;
    const invalid = [];
    setError(name, name.value.trim() ? '' : 'Enter your name so we know who to reply to.');
    if (!name.value.trim()) invalid.push(name);
    setError(checkin, checkin.value ? '' : 'Choose your check-in date.');
    if (!checkin.value) invalid.push(checkin);
    let outMsg = '';
    if (!checkout.value) outMsg = 'Choose your check-out date.';
    else if (checkin.value && checkout.value <= checkin.value) outMsg = 'Check-out must be after check-in.';
    setError(checkout, outMsg);
    if (outMsg) invalid.push(checkout);
    invalid.forEach(i => shake(i.closest('.field')));
    if (invalid.length) invalid[0].focus();
    return !invalid.length;
  };

  const guestsValue = () => {
    const n = parseInt(String(form.guests.value).replace(/\D/g, ''), 10);
    return Number.isFinite(n) && n > 0 ? Math.min(n, 20) : 2;
  };

  const message = () => {
    const nights = Math.round((new Date(checkout.value) - new Date(checkin.value)) / 86400000);
    const lines = [
      'Hi, I would like to check availability at Prabha Bhaskar Homestay.',
      '',
      `Name: ${form.name.value.trim().replace(/\s+/g, ' ')}`,
      `Check-in: ${fmt(checkin.value)}`,
      `Check-out: ${fmt(checkout.value)} (${nights} night${nights === 1 ? '' : 's'})`,
      `Guests: ${guestsValue()}`,
      `Rooms: ${form.rooms.value}`,
    ];
    if (form.message.value.trim()) lines.push(`Note: ${form.message.value.trim()}`);
    return lines.join('\n');
  };

  form.name.addEventListener('blur', () => { if (form.name.value.trim()) setError(form.name, ''); });
  [checkin, checkout].forEach(i => i.addEventListener('change', () => setError(i, '')));
  form.guests.addEventListener('blur', () => { form.guests.value = guestsValue(); });

  /* Exaggerated feedback: the button confirms with a tick before handing off. */
  const confirm = (btn, text) => {
    const label = btn.querySelector('.btn-label');
    btn.classList.add('is-done');
    label.innerHTML = `<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/></svg> ${text}`;
    status.textContent = text;
    setTimeout(() => {
      btn.classList.remove('is-done');
      label.textContent = btn.dataset.label;
    }, 2400);
  };

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!validate()) return;
    const btn = form.querySelector('button[type=submit]');
    confirm(btn, 'Opening WhatsApp…');
    window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(message())}`, '_blank', 'noopener');
  });

  form.querySelector('[data-email]').addEventListener('click', e => {
    if (!validate()) return;
    confirm(e.currentTarget, 'Opening email…');
    const subject = `Availability enquiry: ${fmt(checkin.value)} to ${fmt(checkout.value)}`;
    window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message())}`;
  });

  const year = document.querySelector('[data-year]');
  if (year) year.textContent = new Date().getFullYear();
})();
