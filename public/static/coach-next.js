// "What next?" after the learner rewrites: ask one more question (up to 3 rounds) or finish and score.
const entryId = location.pathname.split('/').pop();
const $ = (id) => document.getElementById(id);

api('GET', `/api/coach/entries/${entryId}`).then((e) => {
  if (e.pausedForSafety) { location.href = `/coach/review/${entryId}`; return; }
  $('alias').textContent = e.learnerAlias;
  roundsTimeline($('timeline'), e);
  if (e.status !== 'rewritten') {
    // Nothing to decide (question out, or already finished): go to the right place.
    location.href = e.status === 'scored' ? `/coach/score/${entryId}` : `/coach/review/${entryId}`;
    return;
  }
  const done = e.round;
  $('lead').textContent = `They've answered ${done} of up to ${e.maxRounds} rounds. Read how their thinking moved, then decide what's next.`;
  $('choice-sub').textContent = `Round ${done} of up to ${e.maxRounds} is done.`;
  $('finish').href = `/coach/score/${entryId}`;
  if (e.canAskMore) {
    $('next-round').textContent = `${done + 1} (of up to ${e.maxRounds})`;
    $('ask-more').href = `/coach/review/${entryId}`;
  } else {
    $('ask-more').hidden = true;
    $('limit-note').hidden = false;
  }
  $('next').hidden = false;
}).catch((err) => { $('load-error').textContent = err.message; });
