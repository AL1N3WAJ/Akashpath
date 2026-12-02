/**
 * js/review.js
 * SM-2 spaced-repetition flashcard engine auto-populated from completed lessons.
 */

import { initNav } from './nav.js';
import { loadState, saveState, recordActivity } from './store.js';

initNav('review');

function renderInline(parent, text) {
  if (!text) return;
  const pattern = /(\$[^$]+\$|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let last = 0, match;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) parent.appendChild(document.createTextNode(text.slice(last, match.index)));
    const tok = match[0];
    if (tok.startsWith('$') && tok.endsWith('$')) {
      const sp = document.createElement('span');
      if (window.katex?.render) {
        try { window.katex.render(tok.slice(1, -1), sp, { throwOnError: false }); } catch { sp.textContent = tok; }
      } else sp.textContent = tok;
      parent.appendChild(sp);
    } else if (tok.startsWith('**')) {
      const s = document.createElement('strong'); s.textContent = tok.slice(2, -2); parent.appendChild(s);
    } else if (tok.startsWith('*')) {
      const e = document.createElement('em'); e.textContent = tok.slice(1, -1); parent.appendChild(e);
    } else if (tok.startsWith('`')) {
      const c = document.createElement('code'); c.textContent = tok.slice(1, -1); parent.appendChild(c);
    }
    last = pattern.lastIndex;
  }
  if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
}

function sm2Update(cardState, quality) {
  let { interval = 0, ease = 2.5, reps = 0 } = cardState || {};
  if (quality < 3) {
    reps = 0;
    interval = 1;
  } else {
    if (reps === 0) interval = 1;
    else if (reps === 1) interval = 6;
    else interval = Math.round(interval * ease);
    reps += 1;
  }
  ease = Math.max(1.3, ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + interval);
  return { interval, ease: +ease.toFixed(2), reps, due: dueDate.toISOString().slice(0, 10) };
}

async function loadCardsForLessons(lessonIds) {
  const deck = [];
  for (const lid of lessonIds) {
    try {
      const r = await fetch(`lessons/en/${lid}.json`);
      if (!r.ok) continue;
      const lesson = await r.json();
      for (const b of lesson.blocks || []) {
        if (b.type === 'flashcards') {
          for (const c of b.cards || []) {
            deck.push({ key: `${lid}/${b.id}/${c.id}`, lessonId: lid, front: c.front, back: c.back });
          }
        }
      }
    } catch { /* ignore */ }
  }
  return deck;
}

let queue = [];
let flipped = false;
let reviewedToday = 0;

function renderStage() {
  const stage = document.getElementById('review-stage');
  const dueBadge = document.getElementById('due-badge');
  dueBadge.textContent = `${queue.length} due`;
  stage.innerHTML = '';

  if (queue.length === 0) {
    const st = loadState();
    if (reviewedToday > 0) {
      const today = new Date().toISOString().slice(0, 10);
      if (st.flashcards._lastBonus !== today) {
        st.flashcards._lastBonus = today;
        recordActivity(st, 20);
        saveState(st);
      }
    }
    stage.innerHTML = `
      <div class="callout" data-variant="tip">
        <strong class="callout__label">✓ All Caught Up</strong>
        <p>${reviewedToday > 0 ? `You reviewed ${reviewedToday} card(s) and earned +20 daily review XP!` : 'No cards due right now. Complete more lessons or practice the starter deck.'}</p>
      </div>
      <div class="cluster">
        <a href="map.html" class="btn btn--primary">Explore Pathway Map</a>
        <button type="button" id="starter-btn" class="btn btn--secondary">Practice Starter Deck (L1-23 &amp; L1-06)</button>
      </div>
    `;
    document.getElementById('starter-btn')?.addEventListener('click', async () => {
      queue = await loadCardsForLessons(['L1-23', 'L1-06']);
      flipped = false;
      renderStage();
    });
    return;
  }

  const card = queue[0];
  const cardBtn = document.createElement('button');
  cardBtn.type = 'button';
  cardBtn.className = 'flashcard';
  cardBtn.setAttribute('data-flipped', String(flipped));

  const tag = document.createElement('span');
  tag.className = 'badge';
  tag.textContent = `${card.lessonId} · ${flipped ? 'Answer' : 'Prompt (click to reveal)'}`;
  const textP = document.createElement('p');
  textP.className = 'fs-md';
  textP.style.marginBlockStart = 'var(--space-3)';
  renderInline(textP, flipped ? card.back : card.front);
  cardBtn.append(tag, textP);

  cardBtn.addEventListener('click', () => {
    flipped = !flipped;
    renderStage();
  });
  stage.appendChild(cardBtn);

  if (flipped) {
    const rateRow = document.createElement('div');
    rateRow.className = 'cluster';
    rateRow.style.justifyContent = 'center';
    const ratings = [
      { label: 'Again (1d)', q: 1, cls: 'btn--secondary' },
      { label: 'Hard', q: 3, cls: 'btn--secondary' },
      { label: 'Good', q: 4, cls: 'btn--primary' },
      { label: 'Easy', q: 5, cls: 'btn--secondary' }
    ];
    ratings.forEach(r => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `btn ${r.cls} btn--sm`;
      b.textContent = r.label;
      b.addEventListener('click', () => {
        const st = loadState();
        st.flashcards[card.key] = sm2Update(st.flashcards[card.key], r.q);
        recordActivity(st, 0);
        saveState(st);
        reviewedToday++;
        queue.shift();
        flipped = false;
        renderStage();
      });
      rateRow.appendChild(b);
    });
    stage.appendChild(rateRow);
  }
}

async function init() {
  const st = loadState();
  const completed = Object.keys(st.completedLessons || {});
  const deck = await loadCardsForLessons(completed);
  const today = new Date().toISOString().slice(0, 10);
  queue = deck.filter(c => {
    const rec = st.flashcards?.[c.key];
    return !rec || !rec.due || rec.due <= today;
  });
  renderStage();
}

init().catch(err => console.error(err));
