/**
 * js/map.js
 * Visual 4-level pathway map with prerequisite status (locked, available, completed).
 */

import { initNav } from './nav.js';
import { loadState } from './store.js';

initNav('map');

const STATUS_BADGES = {
  completed: { label: '✓ Completed', cls: 'badge--success' },
  available: { label: '▶ Available', cls: 'badge--accent' },
  locked:    { label: '🔒 Locked',    cls: '' }
};

let curriculumData = null;
let selectedLevel = 'all';

function getLessonStatus(lesson, completedMap) {
  if (completedMap[lesson.id]) return 'completed';
  const prereqsMet = (lesson.prerequisites || []).every(pid => Boolean(completedMap[pid]));
  return prereqsMet ? 'available' : 'locked';
}

function renderMap() {
  const container = document.getElementById('map-container');
  if (!container || !curriculumData) return;

  const state = loadState();
  const completedMap = state.completedLessons || {};
  const query = (document.getElementById('map-search')?.value || '').trim().toLowerCase();
  const statusFilter = document.getElementById('status-filter')?.value || 'all';

  const visibleLevels = curriculumData.levels.filter(
    lvl => selectedLevel === 'all' || String(lvl.id) === String(selectedLevel)
  );

  const html = visibleLevels.map(lvl => {
    const levelModules = curriculumData.modules.filter(m => m.level === lvl.id);
    const modulesHtml = levelModules.map(mod => {
      const modLessons = curriculumData.lessons.filter(l => {
        if (l.module !== mod.id) return false;
        const st = getLessonStatus(l, completedMap);
        if (statusFilter !== 'all' && st !== statusFilter) return false;
        if (query && !l.title.toLowerCase().includes(query) && !l.id.toLowerCase().includes(query)) return false;
        return true;
      });
      if (modLessons.length === 0) return '';

      const cards = modLessons.map(lesson => {
        const status = getLessonStatus(lesson, completedMap);
        const badge = STATUS_BADGES[status];
        const prereqText = lesson.prerequisites.length
          ? `Prerequisites: ${lesson.prerequisites.join(', ')}`
          : 'No prerequisites';

        return `
          <article class="card card--interactive map-node" data-status="${status}">
            <div class="cluster">
              <span class="badge ${badge.cls}">${badge.label}</span>
              <span class="badge">${lesson.id}</span>
              <span class="badge">${lesson.estimatedMinutes} min</span>
            </div>
            <h4 class="card__title">
              <a class="card__link" href="lesson.html?id=${encodeURIComponent(lesson.id)}">${lesson.title}</a>
            </h4>
            <p class="card__meta">${prereqText}</p>
          </article>
        `;
      }).join('');

      return `
        <section class="stack" style="--stack: var(--space-3);">
          <h3>Module ${mod.id} · ${mod.name}</h3>
          <div class="grid">${cards}</div>
        </section>
      `;
    }).join('');

    if (!modulesHtml.trim()) return '';
    return `
      <section class="stack" style="--stack: var(--space-5); padding-block-end: var(--space-5); border-block-end: 1px solid var(--color-border);">
        <div class="cluster">
          <span class="badge badge--accent">Level ${lvl.id}</span>
          <h2>${lvl.name} · ${lvl.nameBn}</h2>
        </div>
        ${modulesHtml}
      </section>
    `;
  }).join('');

  container.innerHTML = html.trim() || '<p class="text-muted">No lessons match your current filter.</p>';
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  const lvlParam = params.get('level');
  if (lvlParam && ['1', '2', '3', '4'].includes(lvlParam)) {
    selectedLevel = lvlParam;
  }

  const res = await fetch('data/curriculum.json');
  curriculumData = await res.json();

  const tabs = document.querySelectorAll('#level-tabs button');
  const syncTabButtons = () => {
    tabs.forEach(btn => {
      const isSelected = btn.dataset.level === selectedLevel;
      btn.className = `btn btn--sm ${isSelected ? 'btn--primary' : 'btn--secondary'}`;
    });
  };
  tabs.forEach(btn => {
    btn.addEventListener('click', () => {
      selectedLevel = btn.dataset.level;
      syncTabButtons();
      renderMap();
    });
  });
  syncTabButtons();

  document.getElementById('map-search')?.addEventListener('input', renderMap);
  document.getElementById('status-filter')?.addEventListener('change', renderMap);

  renderMap();
}

init().catch(err => {
  console.error(err);
  const c = document.getElementById('map-container');
  if (c) c.textContent = 'Could not load curriculum map.';
});
