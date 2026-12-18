(() => {
  const form = document.getElementById('lead-form');
  if (!form) return;
  const steps = [...form.querySelectorAll('.lead-step')];
  const label = form.querySelector('[data-step-label]');
  const back = form.querySelector('[data-back]');
  const next = form.querySelector('[data-next]');
  const error = form.querySelector('.lead-error');
  const done = document.getElementById('lead-done');
  let current = 0;
  let advanceTimer;
  const hasAnswer = (step) => Boolean(step.querySelector('input[type="radio"]:checked'));

  form.classList.add('is-js');

  const show = (i, focus) => {
    clearTimeout(advanceTimer);
    current = i;
    steps.forEach((s, n) => { s.hidden = n !== i; });
    label.textContent = `Pasul ${i + 1} din ${steps.length}`;
    back.hidden = i === 0;
    next.hidden = i === steps.length - 1;
    next.disabled = next.hidden || !hasAnswer(steps[i]);
    error.hidden = true;
    if (focus) {
      const target = steps[i].querySelector('input:not([type=hidden])');
      if (target) target.focus({ preventScroll: true });
    }
  };

  steps.slice(0, -1).forEach((step, i) => {
    step.addEventListener('change', (e) => {
      if (e.target.type !== 'radio' || current !== i) return;
      clearTimeout(advanceTimer);
      next.disabled = false;
      advanceTimer = setTimeout(() => show(i + 1, true), 180);
    });
  });

  back.addEventListener('click', () => show(Math.max(0, current - 1), true));
  next.addEventListener('click', () => {
    if (current < steps.length - 1 && hasAnswer(steps[current])) show(current + 1, true);
  });

  let sending = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending) return;
    const email = form.elements.email;
    if (!email.value || !email.checkValidity()) {
      error.textContent = 'Scrie o adresă de e-mail validă.';
      error.hidden = false;
      email.focus();
      return;
    }
    if (form.elements._honey.value) return;

    sending = true;
    const button = form.querySelector('button[type=submit]');
    button.disabled = true;
    button.textContent = 'Se trimite…';
    back.disabled = true;
    error.hidden = true;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);

    try {
      const data = Object.fromEntries(new FormData(form));
      data._replyto = data.email;
      const res = await fetch('https://formsubmit.co/ajax/office@apov.ro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data),
        signal: controller.signal
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || String(json.success) !== 'true') throw new Error(json.message || res.status);
      form.hidden = true;
      done.hidden = false;
      done.scrollIntoView({ behavior: 'smooth', block: 'center' });
      done.focus({ preventScroll: true });
    } catch {
      sending = false;
      button.disabled = false;
      back.disabled = false;
      button.textContent = 'Vreau o discuție';
      error.innerHTML = 'Mesajul nu a putut fi trimis. Sună-mă la <a href="tel:+40753111521">0753 111 521</a> sau scrie-mi la <a href="mailto:office@apov.ro">office@apov.ro</a>.';
      error.hidden = false;
    } finally {
      clearTimeout(timer);
    }
  });

  show(0, false);
})();
