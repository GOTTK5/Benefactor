// Daily check-in + low-mood episode banner on the learner home.
const REASON_LABELS = {
  study: 'Study', work: 'Work', relationship: 'A relationship', money: 'Money', health: 'Health',
  other: 'Something else', prefer_not_to_say: 'Prefer not to say',
};
const form = document.getElementById('checkin-form');
let episodeId = null;

function showEpisode(ep) {
  const box = document.getElementById('episode');
  box.hidden = !ep;
  if (!ep) return;
  episodeId = ep.id;
  document.getElementById('episode-days').textContent = ep.days;
  document.getElementById('episode-reason').value = ep.userReason || '';
}

function fill(checkIn) {
  if (!checkIn) return;
  const radio = form.querySelector(`input[name=mood][value="${checkIn.mood}"]`);
  if (radio) radio.checked = true;
  form.sleepHours.value = checkIn.sleepHours ?? '';
  form.exercised.checked = checkIn.exercised;
  form.exerciseMinutes.value = checkIn.exerciseMinutes || '';
  form.note.value = checkIn.note || '';
  document.getElementById('minutes-label').hidden = !checkIn.exercised;
  document.getElementById('checkin-btn').textContent = 'Update check-in';
}

document.getElementById('exercised').onchange = (e) => {
  document.getElementById('minutes-label').hidden = !e.target.checked;
};

fetch('/api/checkins/today').then((r) => r.json()).then((d) => {
  document.getElementById('checkin-date').textContent = d.date;
  const select = document.getElementById('episode-reason');
  for (const r of d.episodeReasons) {
    const o = document.createElement('option');
    o.value = r;
    o.textContent = REASON_LABELS[r] || r;
    select.append(o);
  }
  fill(d.checkIn);
  showEpisode(d.episode);
});

form.onsubmit = async (e) => {
  e.preventDefault();
  const ok = document.getElementById('checkin-ok');
  const err = document.getElementById('checkin-error');
  ok.textContent = ''; err.textContent = '';
  const f = new FormData(form);
  const body = {
    mood: Number(f.get('mood')),
    sleepHours: f.get('sleepHours') === '' ? null : Number(f.get('sleepHours')),
    exercised: form.exercised.checked,
    exerciseMinutes: form.exercised.checked ? Number(f.get('exerciseMinutes') || 0) : 0,
    note: f.get('note'),
  };
  try {
    const res = await fetch('/api/checkins', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Could not save your check-in');
    ok.textContent = 'Saved. Thanks for checking in.';
    document.getElementById('checkin-btn').textContent = 'Update check-in';
    document.getElementById('support').hidden = !data.support;
    showEpisode(data.episode);
  } catch (ex) {
    err.textContent = ex.message;
  }
};

document.getElementById('episode-reason').onchange = async (e) => {
  if (!episodeId || !e.target.value) return;
  const res = await fetch(`/api/checkins/episodes/${episodeId}/reason`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: e.target.value }),
  });
  document.getElementById('reason-saved').textContent = res.ok ? 'Thanks, saved.' : 'Could not save that.';
};
