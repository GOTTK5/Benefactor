// Daily check-in + low-mood episode banner on the learner home.
const REASON_LABELS = {
  study: 'Study', work: 'Work', relationship: 'A relationship', money: 'Money', health: 'Health',
  other: 'Something else', prefer_not_to_say: "I'd rather not say",
};
const form = document.getElementById('checkin-form');
let episodeId = null;

function showEpisode(ep) {
  document.getElementById('episode').hidden = !ep;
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
  document.getElementById('checkin-ok').textContent = "You've checked in today. Change anything and save again if you like.";
}

document.getElementById('exercised').onchange = (e) => {
  document.getElementById('minutes-label').hidden = !e.target.checked;
};

api('GET', '/api/checkins/today').then((d) => {
  document.getElementById('checkin-date').textContent = new Date(`${d.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const select = document.getElementById('episode-reason');
  for (const r of d.episodeReasons) {
    const o = el('option', REASON_LABELS[r] || r);
    o.value = r;
    select.append(o);
  }
  fill(d.checkIn);
  showEpisode(d.episode);
}).catch(() => {});

form.onsubmit = async (e) => {
  e.preventDefault();
  const ok = document.getElementById('checkin-ok');
  const err = document.getElementById('checkin-error');
  ok.textContent = ''; err.textContent = '';
  const f = new FormData(form);
  if (!f.get('mood')) { err.textContent = 'Pick how you feel today first.'; return; }
  const body = {
    mood: Number(f.get('mood')),
    sleepHours: f.get('sleepHours') === '' ? null : Number(f.get('sleepHours')),
    exercised: form.exercised.checked,
    exerciseMinutes: form.exercised.checked ? Number(f.get('exerciseMinutes') || 0) : 0,
    note: f.get('note'),
  };
  try {
    const data = await api('POST', '/api/checkins', body);
    ok.textContent = 'Saved. Thanks for checking in, see you tomorrow.';
    document.getElementById('checkin-btn').textContent = 'Update check-in';
    document.getElementById('support').hidden = !data.support;
    showEpisode(data.episode);
  } catch (ex) {
    err.textContent = ex.message;
  }
};

document.getElementById('episode-reason').onchange = async (e) => {
  if (!episodeId || !e.target.value) return;
  try {
    await api('PUT', `/api/checkins/episodes/${episodeId}/reason`, { reason: e.target.value });
    document.getElementById('reason-saved').textContent = 'Thanks.';
  } catch {
    document.getElementById('reason-saved').textContent = '';
  }
};
