// The helpline comes from the app's settings only (verified from an official source). Never hard-coded here.
fetch('/api/safety/helpline').then((r) => (r.ok ? r.json() : { configured: false })).then((h) => {
  if (!h.configured) { document.getElementById('helpline-missing').hidden = false; return; }
  document.getElementById('hl-name').textContent = h.name;
  const phone = document.getElementById('hl-phone');
  phone.textContent = h.phone;
  phone.href = `tel:${h.phone.replace(/[^0-9+]/g, '')}`;
  if (h.url) {
    document.getElementById('hl-link').href = h.url;
    document.getElementById('hl-link-row').hidden = false;
  }
  document.getElementById('helpline').hidden = false;
}).catch(() => { document.getElementById('helpline-missing').hidden = false; });
