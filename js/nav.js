/**
 * js/nav.js
 * Shared responsive header, theme toggle, and EN / বাংলা language toggle
 * for Akashpath (আকাশপথ). Supports root and subdirectory pages via basePath.
 */

import { loadState, setTheme, setLang } from './store.js';
import { initI18n } from './i18n.js';

const THEME_ORDER = ['auto', 'dark', 'light'];
const THEME_LABELS = {
  auto: 'Theme: Auto',
  dark: 'Theme: Dark',
  light: 'Theme: Light'
};

export function initNav(activePage = '', base = '') {
  const state = loadState();
  document.documentElement.lang = state.preferences.lang;
  if (state.preferences.theme !== 'auto') {
    document.documentElement.dataset.theme = state.preferences.theme;
  }

  const headerHost = document.getElementById('site-header');
  if (headerHost) {
    headerHost.className = 'site-header';
    headerHost.innerHTML = `
      <nav class="container site-nav" aria-label="Primary">
        <a class="brand" href="${base}index.html">
          <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <circle cx="16" cy="16" r="13" stroke="currentColor" stroke-width="2"/>
            <circle cx="16" cy="16" r="6" stroke="var(--color-accent)" stroke-width="1.75"/>
            <path d="M16 1v5M16 26v5M1 16h5M26 16h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            <circle cx="16" cy="16" r="2" fill="var(--color-accent)"/>
          </svg>
          <span>Akashpath <span class="brand__sub">আকাশপথ</span></span>
        </a>

        <div class="nav-actions">
          <button type="button" class="btn btn--secondary btn--sm" id="lang-toggle" aria-label="Switch language">
            ${state.preferences.lang === 'bn' ? 'বাংলা / EN' : 'EN / বাংলা'}
          </button>
          <button type="button" class="btn btn--secondary btn--sm" id="theme-toggle" aria-label="Toggle color theme">
            ${THEME_LABELS[state.preferences.theme] || 'Theme: Auto'}
          </button>
          <button type="button" class="btn btn--secondary btn--sm nav-toggle" id="nav-toggle" aria-expanded="false" aria-controls="nav-menu">
            Menu
          </button>
        </div>

        <div class="nav-menu" id="nav-menu">
          <ul class="nav-links">
            <li><a href="${base}index.html" data-i18n="nav.home" ${activePage === 'home' ? 'aria-current="page"' : ''}>Home</a></li>
            <li><a href="${base}map.html" data-i18n="nav.map" ${activePage === 'map' ? 'aria-current="page"' : ''}>Pathway Map</a></li>
            <li><a href="${base}lesson.html?id=L1-23" data-i18n="nav.lessons" ${activePage === 'lesson' ? 'aria-current="page"' : ''}>Lessons</a></li>
            <li><a href="${base}games/daily.html" data-i18n="nav.daily" ${activePage === 'daily' ? 'aria-current="page"' : ''}>Daily</a></li>
            <li><a href="${base}review.html" data-i18n="nav.review" ${activePage === 'review' ? 'aria-current="page"' : ''}>Review</a></li>
            <li><a href="${base}capstone.html" data-i18n="nav.capstone" ${activePage === 'capstone' ? 'aria-current="page"' : ''}>Capstone</a></li>
            <li><a href="${base}masters-guide.html" data-i18n="nav.masters" ${activePage === 'masters' ? 'aria-current="page"' : ''}>MSc Guide</a></li>
            <li><a href="${base}profile.html" data-i18n="nav.profile" ${activePage === 'profile' ? 'aria-current="page"' : ''}>Profile</a></li>
          </ul>
        </div>
      </nav>
    `;

    const themeBtn = document.getElementById('theme-toggle');
    themeBtn?.addEventListener('click', () => {
      const cur = loadState().preferences.theme;
      const next = THEME_ORDER[(THEME_ORDER.indexOf(cur) + 1) % THEME_ORDER.length];
      setTheme(next);
      themeBtn.textContent = THEME_LABELS[next];
    });

    const langBtn = document.getElementById('lang-toggle');
    langBtn?.addEventListener('click', () => {
      const cur = loadState().preferences.lang;
      const next = cur === 'en' ? 'bn' : 'en';
      setLang(next);
      langBtn.textContent = next === 'bn' ? 'বাংলা / EN' : 'EN / বাংলা';
    });

    const navToggle = document.getElementById('nav-toggle');
    const navMenu = document.getElementById('nav-menu');
    navToggle?.addEventListener('click', () => {
      const open = navMenu.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navMenu?.classList.contains('is-open')) {
        navMenu.classList.remove('is-open');
        navToggle?.setAttribute('aria-expanded', 'false');
        navToggle?.focus();
      }
    });
  }

  const footerHost = document.getElementById('site-footer');
  if (footerHost) {
    footerHost.className = 'site-footer';
    footerHost.innerHTML = `
      <div class="container cluster" style="justify-content: space-between;">
        <p data-i18n="footer.tagline"><strong>Akashpath (আকাশপথ)</strong> · Free, offline-first astronomy &amp; astrophysics from zero to Master's readiness.</p>
        <p class="cluster" style="--gap: var(--space-4);">
          <a href="${base}map.html">Pathway Map</a>
          <a href="${base}games/daily.html">Daily Puzzle</a>
          <a href="${base}review.html">Flashcards</a>
          <a href="${base}profile.html">Backup</a>
        </p>
      </div>
    `;
  }

  initI18n(base);

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register(`${base}sw.js`).catch(() => {});
  }
}
