(() => {
  const form = document.getElementById('lead-form');
  if (!form) return;
  const steps = [...form.querySelectorAll('.lead-step')];
  const label = form.querySelector('[data-step-label]');
  const back = form.querySelector('[data-back]');
  const error = form.querySelector('.lead-error');
  const done = document.getElementById('lead-done');
  let current = 0;

  form.classList.add('is-js');

  const show = (i, focus) => {
    current = i;
    steps.forEach((s, n) => { s.hidden = n !== i; });
    label.textContent = `Pasul ${i + 1} din ${steps.length}`;
    back.hidden = i === 0;
    error.hidden = true;
    if (focus) {
      const target = steps[i].querySelector('input:not([type=hidden])');
      if (target) target.focus({ preventScroll: true });
    }
  };

  steps.slice(0, -1).forEach((step, i) => {
    step.addEventListener('change', (e) => {
      if (e.target.type === 'radio') setTimeout(() => show(i + 1, true), 180);
    });
  });

  back.addEventListener('click', () => show(Math.max(0, current - 1), true));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = form.elements.email;
    if (!email.value || !email.checkValidity()) {
      error.textContent = 'Scrie o adresă de e-mail validă.';
      error.hidden = false;
      email.focus();
      return;
    }
    if (form.elements._honey.value) return;

    const button = form.querySelector('button[type=submit]');
    button.disabled = true;
    button.textContent = 'Se trimite…';

    try {
      const data = Object.fromEntries(new FormData(form));
      data._replyto = data.email;
      const res = await fetch('https://formsubmit.co/ajax/office@apov.ro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data)
      });
      if (!res.ok) throw new Error(res.status);
      form.hidden = true;
      done.hidden = false;
      done.focus();
    } catch {
      button.disabled = false;
      button.textContent = 'Vreau o discuție';
      error.innerHTML = 'Nu s-a putut trimite. Sună-mă la <a href="tel:+40753111521">0753 111 521</a> sau scrie-mi la <a href="mailto:office@apov.ro">office@apov.ro</a>.';
      error.hidden = false;
    }
  });

  show(0, false);
})();
