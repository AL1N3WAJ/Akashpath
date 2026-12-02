/**
 * js/store.js
 * Versioned localStorage wrapper for Akashpath (আকাশপথ).
 * Handles progress, quiz scores, simulation completions, XP,
 * 1-day-grace streak logic, preferences, and JSON backup export/import.
 */

const STORAGE_KEY = 'akashpath_v1';
const THEME_KEY = 'theme';
const STATE_VERSION = 1;

let memoryFallback = null;

function localDateStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dayDiff(fromStr, toStr) {
  if (!fromStr || !toStr) return Infinity;
  const [y1, m1, d1] = fromStr.split('-').map(Number);
  const [y2, m2, d2] = toStr.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86400000);
}

function defaultState() {
  return {
    version: STATE_VERSION,
    preferences: { theme: 'auto', lang: 'en' },
    completedLessons: {},
    quizScores: {},
    simCompleted: {},
    flashcards: {},
    xp: 0,
    streak: {
      current: 0,
      longest: 0,
      lastActiveDate: null,
      graceUsedFor: null,
      activeDates: []
    },
    badges: []
  };
}

function mergeDefaults(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    version: STATE_VERSION,
    preferences: {
      theme: ['auto', 'light', 'dark'].includes(raw.preferences?.theme) ? raw.preferences.theme : 'auto',
      lang: ['en', 'bn'].includes(raw.preferences?.lang) ? raw.preferences.lang : 'en'
    },
    completedLessons: (raw.completedLessons && typeof raw.completedLessons === 'object') ? raw.completedLessons : {},
    quizScores: (raw.quizScores && typeof raw.quizScores === 'object') ? raw.quizScores : {},
    simCompleted: (raw.simCompleted && typeof raw.simCompleted === 'object') ? raw.simCompleted : {},
    flashcards: (raw.flashcards && typeof raw.flashcards === 'object') ? raw.flashcards : {},
    xp: Number.isFinite(raw.xp) && raw.xp >= 0 ? Math.floor(raw.xp) : 0,
    streak: {
      current: Number.isFinite(raw.streak?.current) ? raw.streak.current : 0,
      longest: Number.isFinite(raw.streak?.longest) ? raw.streak.longest : 0,
      lastActiveDate: typeof raw.streak?.lastActiveDate === 'string' ? raw.streak.lastActiveDate : null,
      graceUsedFor: typeof raw.streak?.graceUsedFor === 'string' ? raw.streak.graceUsedFor : null,
      activeDates: Array.isArray(raw.streak?.activeDates) ? raw.streak.activeDates.slice(-90) : []
    },
    badges: Array.isArray(raw.badges) ? [...new Set(raw.badges.filter(b => typeof b === 'string'))] : []
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return memoryFallback ? mergeDefaults(memoryFallback) : defaultState();
    return mergeDefaults(JSON.parse(raw));
  } catch {
    return memoryFallback ? mergeDefaults(memoryFallback) : defaultState();
  }
}

export function saveState(state) {
  const clean = mergeDefaults(state);
  memoryFallback = clean;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    if (clean.preferences.theme === 'auto') {
      localStorage.removeItem(THEME_KEY);
    } else {
      localStorage.setItem(THEME_KEY, clean.preferences.theme);
    }
  } catch {
    // Storage unavailable or quota exceeded; memoryFallback retains session state.
  }
  return clean;
}

export function recordActivity(state, xpDelta = 0) {
  const today = localDateStr();
  const s = state.streak;

  if (s.lastActiveDate !== today) {
    if (!s.lastActiveDate) {
      s.current = 1;
    } else {
      const diff = dayDiff(s.lastActiveDate, today);
      if (diff === 1) {
        s.current += 1;
      } else if (diff === 2) {
        // 1-day grace period preserves the streak
        const missed = new Date();
        missed.setDate(missed.getDate() - 1);
        s.graceUsedFor = localDateStr(missed);
        s.current += 1;
      } else if (diff > 2) {
        s.current = 1;
        s.graceUsedFor = null;
      }
    }
    s.lastActiveDate = today;
    s.longest = Math.max(s.longest, s.current);
  }

  if (!s.activeDates.includes(today)) {
    s.activeDates.push(today);
    if (s.activeDates.length > 90) s.activeDates = s.activeDates.slice(-90);
  }

  if (xpDelta > 0) {
    state.xp = (state.xp || 0) + Math.floor(xpDelta);
  }
  return state;
}

export function getEffectiveStreak(state = loadState()) {
  const s = state.streak;
  if (!s.lastActiveDate || s.current === 0) return { current: 0, longest: s.longest || 0, inGrace: false };
  const diff = dayDiff(s.lastActiveDate, localDateStr());
  if (diff <= 1) return { current: s.current, longest: s.longest, inGrace: false };
  if (diff === 2) return { current: s.current, longest: s.longest, inGrace: true };
  return { current: 0, longest: s.longest, inGrace: false };
}

export function markLessonComplete(lessonId, level = 1) {
  const state = loadState();
  const already = Boolean(state.completedLessons[lessonId]);
  const xpReward = already ? 0 : (level * 50 + 50);
  if (!already) {
    state.completedLessons[lessonId] = {
      completedAt: new Date().toISOString(),
      level
    };
  }
  recordActivity(state, xpReward);
  saveState(state);
  return { state, xpAwarded: xpReward, newlyCompleted: !already };
}

export function isLessonCompleted(lessonId, state = loadState()) {
  return Boolean(state.completedLessons[lessonId]);
}

export function saveQuizScore(lessonId, quizId, score, maxScore) {
  const state = loadState();
  if (!state.quizScores[lessonId]) state.quizScores[lessonId] = {};
  const prev = state.quizScores[lessonId][quizId];
  const bestScore = prev ? Math.max(prev.bestScore, score) : score;
  const attempts = (prev?.attempts || 0) + 1;
  const xpReward = prev ? Math.max(0, (bestScore - prev.bestScore) * 15) : score * 15;

  state.quizScores[lessonId][quizId] = {
    score,
    maxScore,
    bestScore,
    attempts,
    updatedAt: new Date().toISOString()
  };

  recordActivity(state, xpReward);
  saveState(state);
  return { state, xpAwarded: xpReward };
}

export function markSimComplete(simId) {
  const state = loadState();
  const already = Boolean(state.simCompleted[simId]);
  const xpReward = already ? 0 : 40;
  if (!already) {
    state.simCompleted[simId] = { completedAt: new Date().toISOString() };
  }
  recordActivity(state, xpReward);
  saveState(state);
  return { state, xpAwarded: xpReward, newlyCompleted: !already };
}

export function setTheme(theme) {
  const state = loadState();
  state.preferences.theme = ['auto', 'light', 'dark'].includes(theme) ? theme : 'auto';
  saveState(state);
  if (state.preferences.theme === 'auto') {
    delete document.documentElement.dataset.theme;
  } else {
    document.documentElement.dataset.theme = state.preferences.theme;
  }
  return state.preferences.theme;
}

export function setLang(lang) {
  const state = loadState();
  state.preferences.lang = lang === 'bn' ? 'bn' : 'en';
  saveState(state);
  document.documentElement.lang = state.preferences.lang;
  window.dispatchEvent(new CustomEvent('akashpath:lang-change', { detail: { lang: state.preferences.lang } }));
  return state.preferences.lang;
}

export function exportBackupJSON() {
  const state = loadState();
  return JSON.stringify({
    app: 'Akashpath',
    exportedAt: new Date().toISOString(),
    state
  }, null, 2);
}

export function importBackupJSON(rawText) {
  try {
    const parsed = JSON.parse(rawText);
    const candidate = parsed?.state && typeof parsed.state === 'object' ? parsed.state : parsed;
    if (!candidate || typeof candidate !== 'object' || candidate.version !== STATE_VERSION) {
      return { ok: false, error: 'Invalid or unsupported Akashpath backup file.' };
    }
    const saved = saveState(candidate);
    return { ok: true, state: saved };
  } catch (err) {
    return { ok: false, error: err?.message || 'Could not parse JSON backup.' };
  }
}

export function resetProgress() {
  const current = loadState();
  const fresh = defaultState();
  fresh.preferences = current.preferences;
  return saveState(fresh);
}
