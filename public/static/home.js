// Shared by the placeholder home pages: shows who is logged in and handles logout.
fetch('/api/auth/me').then((r) => r.json()).then(({ user }) => {
  if (!user) { location.href = '/login'; return; }
  const occ = user.occupation && user.occupation.category
    ? ` · ${user.occupation.category}${user.occupation.detail ? ' / ' + user.occupation.detail : ''}` : '';
  document.getElementById('who').textContent = `${user.alias} (${user.role})${user.age ? ' · age ' + user.age : ''}${occ}`;
});
document.getElementById('logout').onclick = async () => {
  const r = await fetch('/api/auth/logout', { method: 'POST' });
  location.href = (await r.json()).redirect || '/login';
};
