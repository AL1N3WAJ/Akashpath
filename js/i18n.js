/**
 * js/i18n.js
 * Bilingual EN / বাংলা UI translation engine for Akashpath (আকাশপথ).
 * Loads data/ui-bn.json and updates [data-i18n] elements + document.lang.
 */

import { loadState } from './store.js';

let bnDict = null;
const enCache = new WeakMap();

async function getBnDict(base = '') {
  if (bnDict) return bnDict;
  try {
    const res = await fetch(`${base}data/ui-bn.json`);
    if (res.ok) bnDict = await res.json();
  } catch {
    bnDict = {};
  }
  return bnDict || {};
}

export async function applyTranslations(lang, base = '') {
  document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
  const nodes = document.querySelectorAll('[data-i18n]');
  if (lang === 'bn') {
    const dict = await getBnDict(base);
    nodes.forEach(el => {
      if (!enCache.has(el)) enCache.set(el, el.textContent);
      const key = el.getAttribute('data-i18n');
      if (dict[key]) el.textContent = dict[key];
    });
  } else {
    nodes.forEach(el => {
      if (enCache.has(el)) el.textContent = enCache.get(el);
    });
  }
}

export function initI18n(base = '') {
  const lang = loadState().preferences.lang || 'en';
  applyTranslations(lang, base);
  window.addEventListener('akashpath:lang-change', (ev) => {
    applyTranslations(ev.detail?.lang || 'en', base);
  });
}
