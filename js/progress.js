/**
 * js/progress.js
 * XP rank calculation, level completion metrics, and badge evaluation.
 */

import { loadState, saveState } from './store.js';

export const RANKS = [
  { level: 1, minXp: 0,     title: 'Stargazer',              titleBn: 'তারা-দর্শক' },
  { level: 2, minXp: 250,   title: 'Horizon Watcher',        titleBn: 'দিগন্ত পর্যবেক্ষক' },
  { level: 3, minXp: 650,   title: 'Celestial Navigator',    titleBn: 'নভোনাবিক' },
  { level: 4, minXp: 1200,  title: 'Orbital Analyst',        titleBn: 'কক্ষপথ বিশ্লেষক' },
  { level: 5, minXp: 2000,  title: 'Stellar Spectroscopist', titleBn: 'নাক্ষত্রিক বর্ণালীবিদ' },
  { level: 6, minXp: 3200,  title: 'Galactic Cartographer',  titleBn: 'ছায়াপথ মানচিত্রকর' },
  { level: 7, minXp: 5000,  title: 'Cosmology Fellow',       titleBn: 'মহাবিশ্বতত্ত্ব ফেলো' },
  { level: 8, minXp: 8000,  title: 'Astrophysicist',         titleBn: 'জ্যোতির্পদার্থবিজ্ঞানী' }
];

export function getRankInfo(xp = 0) {
  let current = RANKS[0];
  let next = RANKS[1] || null;
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].minXp) {
      current = RANKS[i];
      next = RANKS[i + 1] || null;
    }
  }
  const span = next ? (next.minXp - current.minXp) : 1;
  const into = next ? (xp - current.minXp) : 1;
  const fraction = next ? Math.min(1, Math.max(0, into / span)) : 1;
  return { current, next, fraction, xp };
}

export function getLevelStats(curriculum, state = loadState()) {
  return curriculum.levels.map(lvl => {
    const levelLessons = curriculum.lessons.filter(l => l.level === lvl.id);
    const completed = levelLessons.filter(l => Boolean(state.completedLessons[l.id])).length;
    const total = levelLessons.length;
    const pct = total ? Math.round((completed / total) * 100) : 0;
    const guidedMinutes = levelLessons.reduce((acc, l) => acc + (l.estimatedMinutes || 0), 0);
    return {
      ...lvl,
      completed,
      total,
      pct,
      guidedHours: +(guidedMinutes / 60).toFixed(1)
    };
  });
}

export function getNextRecommendedLesson(curriculum, state = loadState()) {
  for (const lesson of curriculum.lessons) {
    if (state.completedLessons[lesson.id]) continue;
    const prereqsMet = (lesson.prerequisites || []).every(pid => Boolean(state.completedLessons[pid]));
    if (prereqsMet) return lesson;
  }
  return curriculum.lessons[0] || null;
}

export function evaluateBadges(badgesList, curriculum, state = loadState()) {
  const completedCount = Object.keys(state.completedLessons).length;
  const simCount = Object.keys(state.simCompleted).length;
  let perfectQuizCount = 0;
  for (const lq of Object.values(state.quizScores)) {
    for (const q of Object.values(lq)) {
      if (q.maxScore > 0 && q.bestScore >= q.maxScore) perfectQuizCount++;
    }
  }
  const levelStats = getLevelStats(curriculum, state);
  const longestStreak = Math.max(state.streak?.longest || 0, state.streak?.current || 0);

  const newlyUnlocked = [];
  const results = badgesList.map(badge => {
    const c = badge.criteria || {};
    let unlocked = false;
    if (c.type === 'lessons_completed') unlocked = completedCount >= c.count;
    else if (c.type === 'level_complete') {
      const st = levelStats.find(s => s.id === c.level);
      unlocked = Boolean(st && st.total > 0 && st.completed >= st.total);
    }
    else if (c.type === 'perfect_quiz') unlocked = perfectQuizCount >= c.count;
    else if (c.type === 'sims_completed') unlocked = simCount >= c.count;
    else if (c.type === 'streak_longest') unlocked = longestStreak >= c.days;
    else if (c.type === 'xp_total') unlocked = (state.xp || 0) >= c.xp;

    if (unlocked && !state.badges.includes(badge.id)) {
      state.badges.push(badge.id);
      newlyUnlocked.push(badge);
    }
    return { ...badge, unlocked: unlocked || state.badges.includes(badge.id) };
  });

  if (newlyUnlocked.length > 0) {
    saveState(state);
  }
  return { badges: results, newlyUnlocked };
}
