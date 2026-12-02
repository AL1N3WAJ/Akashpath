/**
 * scripts/generate-sitemap.js
 * Generates sitemap.xml for Akashpath (আকাশপথ) from data/curriculum.json.
 * Usage: node scripts/generate-sitemap.js [baseUrl]
 */

const fs = require('fs');
const path = require('path');

const baseUrl = (process.argv[2] || 'https://akashpath.org').replace(/\/+$/, '');
const curriculumPath = path.join(__dirname, '..', 'data', 'curriculum.json');
const outPath = path.join(__dirname, '..', 'sitemap.xml');

const curriculum = JSON.parse(fs.readFileSync(curriculumPath, 'utf8'));

const staticPages = [
  'index.html',
  'map.html',
  'profile.html',
  'review.html',
  'capstone.html',
  'masters-guide.html',
  'games/daily.html',
  'games/build-a-star/index.html',
  'games/mission/index.html',
  'sims/moon-phases/index.html',
  'sims/scale-zoom/index.html',
  'sims/sky-view/index.html',
  'sims/orrery/index.html',
  'sims/em-spectrum/index.html',
  'sims/orbits/index.html',
  'sims/hr-diagram/index.html',
  'sims/spectra/index.html',
  'sims/transit/index.html',
  'sims/telescope/index.html',
  'sims/hubble/index.html'
];

const urls = [
  ...staticPages.map(p => `${baseUrl}/${p}`),
  ...curriculum.lessons.map(l => `${baseUrl}/lesson.html?id=${encodeURIComponent(l.id)}`)
];

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map(u => `  <url><loc>${u.replace(/&/g, '&amp;')}</loc></url>`),
  '</urlset>'
].join('\n');

fs.writeFileSync(outPath, xml, 'utf8');
console.log(`Generated sitemap.xml with ${urls.length} URLs.`);
