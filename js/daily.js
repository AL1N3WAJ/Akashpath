/**
 * js/daily.js
 * Deterministic date-seeded daily astronomy puzzle + Fermi log-error scoring + share card.
 */

import { initNav } from './nav.js';
import { loadState, recordActivity, saveState } from './store.js';

initNav('daily', '../');

const DAILY_KEY = 'akashpath_daily_v1';

function dateStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function hashDate(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function loadDailyStore() {
  try { return JSON.parse(localStorage.getItem(DAILY_KEY) || '{}'); } catch { return {}; }
}
function saveDailyStore(obj) {
  try { localStorage.setItem(DAILY_KEY, JSON.stringify(obj)); } catch {}
}

let puzzles = [];
let activeDate = dateStr(0);

function renderPuzzle() {
  const card = document.getElementById('puzzle-card');
  const badge = document.getElementById('daily-date-badge');
  badge.textContent = activeDate;

  const p = puzzles[hashDate(activeDate) % puzzles.length];
  const dailyStore = loadDailyStore();
  const prev = dailyStore[activeDate];

  card.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'cluster';
  head.innerHTML = `<span class="badge badge--info">${p.type.toUpperCase()}</span><h2 class="fs-lg">${p.title}</h2>`;
  card.appendChild(head);

  const promptEl = document.createElement('p');
  promptEl.textContent = p.prompt;
  card.appendChild(promptEl);

  const body = document.createElement('div');
  body.className = 'stack';
  card.appendChild(body);

  const resultBox = document.createElement('div');
  card.appendChild(resultBox);

  const showResult = (ok, scoreLabel, emoji) => {
    const storeObj = loadDailyStore();
    if (!storeObj[activeDate]) {
      storeObj[activeDate] = { ok, scoreLabel, emoji };
      saveDailyStore(storeObj);
      const st = loadState();
      recordActivity(st, ok ? 35 : 10);
      saveState(st);
    }
    resultBox.className = 'callout';
    resultBox.setAttribute('data-variant', ok ? 'tip' : 'misconception');
    const shareText = `Akashpath Daily (${activeDate})\n${p.title}\n${emoji} ${scoreLabel}\nhttps://akashpath.org`;
    resultBox.innerHTML = `
      <strong class="callout__label">${ok ? '✓ Solved' : 'Attempt Recorded'} · ${scoreLabel}</strong>
      <p>${p.explanation}</p>
      <div class="cluster">
        <button type="button" class="btn btn--secondary btn--sm" id="copy-share">Copy Share Card</button>
        <span id="copy-msg" class="fs-sm text-muted"></span>
      </div>
    `;
    document.getElementById('copy-share')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(shareText);
        document.getElementById('copy-msg').textContent = 'Copied!';
      } catch {
        document.getElementById('copy-msg').textContent = shareText;
      }
    });
  };

  if (p.type === 'identify' || p.type === 'tf') {
    const opts = p.type === 'tf' ? ['True', 'False'] : p.options;
    const expected = p.type === 'tf' ? (p.answer ? 'True' : 'False') : p.answer;
    const wrap = document.createElement('div');
    wrap.className = 'cluster';
    opts.forEach(opt => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--secondary';
      btn.textContent = opt;
      btn.addEventListener('click', () => {
        const ok = opt === expected;
        showResult(ok, ok ? '100%' : '0%', ok ? '🌟🔭' : '🌑');
      });
      wrap.appendChild(btn);
    });
    body.appendChild(wrap);
  } else if (p.type === 'fermi') {
    const row = document.createElement('div');
    row.className = 'numeric-row';
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.step = 'any';
    inp.className = 'input-field';
    inp.placeholder = `Estimate in ${p.unit}`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn--primary';
    btn.textContent = 'Submit Estimate';
    btn.addEventListener('click', () => {
      const val = parseFloat(inp.value);
      if (!(val > 0)) return;
      const logErr = Math.abs(Math.log10(val / p.target));
      const ok = logErr <= 0.5;
      const stars = logErr <= 0.15 ? '🌟🌟🌟' : logErr <= 0.5 ? '🌟🌟' : '🌑';
      showResult(ok, `Log₁₀ error: ${logErr.toFixed(2)} dex`, stars);
    });
    row.append(inp, document.createTextNode(p.unit), btn);
    body.appendChild(row);
  } else if (p.type === 'order') {
    const items = [...p.items].reverse();
    const ul = document.createElement('ul');
    ul.className = 'order-list';
    const paint = () => {
      ul.innerHTML = '';
      items.forEach((it, idx) => {
        const li = document.createElement('li');
        li.className = 'order-item';
        const up = document.createElement('button');
        up.type = 'button'; up.className = 'btn btn--secondary btn--sm'; up.textContent = '↑'; up.disabled = idx === 0;
        const dn = document.createElement('button');
        dn.type = 'button'; dn.className = 'btn btn--secondary btn--sm'; dn.textContent = '↓'; dn.disabled = idx === items.length - 1;
        up.addEventListener('click', () => { [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]]; paint(); });
        dn.addEventListener('click', () => { [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]]; paint(); });
        li.innerHTML = `<span class="badge">${idx + 1}</span><span style="flex:1;">${it}</span>`;
        const ctrls = document.createElement('div');
        ctrls.className = 'order-item__controls';
        ctrls.append(up, dn);
        li.appendChild(ctrls);
        ul.appendChild(li);
      });
    };
    paint();
    const checkBtn = document.createElement('button');
    checkBtn.type = 'button'; checkBtn.className = 'btn btn--primary'; checkBtn.textContent = 'Check Order';
    checkBtn.addEventListener('click', () => {
      const ok = items.every((it, i) => it === p.correctOrder[i]);
      showResult(ok, ok ? 'Exact Order!' : 'Try reordering', ok ? '🌟📏' : '🌑');
    });
    body.append(ul, checkBtn);
  }

  if (prev) {
    showResult(prev.ok, prev.scoreLabel, prev.emoji);
  }
}

async function init() {
  const res = await fetch('../data/daily.json');
  puzzles = await res.json();

  const arch = document.getElementById('archive-list');
  for (let i = 0; i < 7; i++) {
    const ds = dateStr(-i);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn btn--sm ${i === 0 ? 'btn--primary' : 'btn--secondary'}`;
    btn.textContent = i === 0 ? `Today (${ds})` : ds;
    btn.addEventListener('click', () => {
      activeDate = ds;
      arch.querySelectorAll('button').forEach(b => b.className = 'btn btn--sm btn--secondary');
      btn.className = 'btn btn--sm btn--primary';
      renderPuzzle();
    });
    arch.appendChild(btn);
  }

  renderPuzzle();
}

init().catch(err => console.error(err));
