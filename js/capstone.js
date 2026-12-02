/**
 * js/capstone.js
 * 60-question adaptive readiness exam across all 4 levels, domain diagnostics,
 * weak-lesson remediation links, and client-side PDF 1.4 certificate generator.
 */

import { initNav } from './nav.js';
import { loadState, recordActivity, saveState } from './store.js';

initNav('capstone');

// Core 15-question template per level (4 levels * 15 = 60 questions)
const BANK = [
  // Level 1: Foundations (15)
  { lvl: 1, dom: 'Toolkit & Sky', lesson: 'L1-23', q: '1 parsec is approximately equal to how many light-years?', opts: ['3.26 ly', '1.50 ly', '10.0 ly', '0.31 ly'], ans: 0 },
  { lvl: 1, dom: 'Toolkit & Sky', lesson: 'L1-24', q: 'Roughly how many arcseconds are in 1 radian?', opts: ['206,265"', '3,600"', '57.3"', '1,000"'], ans: 0 },
  { lvl: 1, dom: 'Toolkit & Sky', lesson: 'L1-24a', q: 'A star has parallax p = 0.10". Its distance is:', opts: ['10 pc', '0.1 pc', '100 pc', '3.26 pc'], ans: 0 },
  { lvl: 1, dom: 'Toolkit & Sky', lesson: 'L1-01', q: 'How many official IAU constellations cover the celestial sphere?', opts: ['88', '12', '48', '108'], ans: 0 },
  { lvl: 1, dom: 'Toolkit & Sky', lesson: 'L1-02', q: 'In the Northern Hemisphere, Polaris\'s altitude above the horizon equals your:', opts: ['Latitude', 'Longitude', 'Declination', 'Azimuth'], ans: 0 },
  { lvl: 1, dom: 'Toolkit & Sky', lesson: 'L1-03', q: '1 hour of Right Ascension equals how many degrees along the celestial equator?', opts: ['15°', '1°', '24°', '30°'], ans: 0 },
  { lvl: 1, dom: 'Toolkit & Sky', lesson: 'L1-04', q: 'A sidereal day is roughly how long?', opts: ['23 h 56 m', '24 h 04 m', '24 h 00 m', '27.3 d'], ans: 0 },
  { lvl: 1, dom: 'Earth & Solar System', lesson: 'L1-05', q: 'What causes Earth\'s seasons?', opts: ['23.4° axial tilt', 'Changing Sun–Earth distance', 'Solar flares', 'Lunar tides'], ans: 0 },
  { lvl: 1, dom: 'Earth & Solar System', lesson: 'L1-06', q: 'The synodic lunar month (29.5 d) is longer than the sidereal month (27.3 d) because:', opts: ['Earth moves along its orbit around the Sun', 'The Moon slows down at Full Moon', 'Earth\'s shadow delays the phase', 'The Sun orbits Earth'], ans: 0 },
  { lvl: 1, dom: 'Earth & Solar System', lesson: 'L1-07', q: 'Eclipses do not happen every month because the Moon\'s orbit is tilted by:', opts: ['5.1°', '23.4°', '45°', '0°'], ans: 0 },
  { lvl: 1, dom: 'Earth & Solar System', lesson: 'L1-09', q: 'Apparent retrograde motion of Mars occurs when:', opts: ['Earth overtakes Mars on an inner orbit', 'Mars reverses its orbit', 'Earth\'s axis flips', 'Jupiter pulls Mars backward'], ans: 0 },
  { lvl: 1, dom: 'Light & Stars', lesson: 'L1-14', q: 'Which two EM bands have the clearest ground-based atmospheric windows?', opts: ['Visible and Radio', 'X-ray and Gamma-ray', 'Far-UV and X-ray', 'Gamma and Mid-IR'], ans: 0 },
  { lvl: 1, dom: 'Light & Stars', lesson: 'L1-15', q: 'Doubling a telescope\'s mirror diameter increases its light-gathering area by:', opts: ['4×', '2×', '8×', '16×'], ans: 0 },
  { lvl: 1, dom: 'Light & Stars', lesson: 'L1-20', q: 'Stars with initial mass < 8 M☉ end their lives as:', opts: ['White dwarfs', 'Neutron stars', 'Black holes', 'Quasars'], ans: 0 },
  { lvl: 1, dom: 'Math & Stats', lesson: 'L1-33', q: 'Counting N = 10,000 photons gives a Poisson signal-to-noise ratio of:', opts: ['100', '10,000', '10', '50'], ans: 0 },

  // Level 2: Intermediate (15)
  { lvl: 2, dom: 'Classical Mechanics', lesson: 'L2-01', q: 'For a planet orbiting the Sun at a = 4 AU, Kepler\'s Third Law gives period P =', opts: ['8 yr', '4 yr', '16 yr', '2 yr'], ans: 0 },
  { lvl: 2, dom: 'Classical Mechanics', lesson: 'L2-02', q: 'The ratio of escape velocity to circular orbital velocity at radius r is:', opts: ['√2', '2', '1/2', 'π'], ans: 0 },
  { lvl: 2, dom: 'Classical Mechanics', lesson: 'L2-03', q: 'For a bound elliptical orbit, total specific orbital energy ε is:', opts: ['Negative (< 0)', 'Zero', 'Positive (> 0)', 'Infinite'], ans: 0 },
  { lvl: 2, dom: 'Classical Mechanics', lesson: 'L2-04', q: 'Differential tidal acceleration across a body scales with distance d as:', opts: ['1/d³', '1/d²', '1/d', '1/d⁴'], ans: 0 },
  { lvl: 2, dom: 'Optics & Radiation', lesson: 'L2-07', q: 'By Stefan–Boltzmann, doubling a star\'s effective temperature at fixed radius increases L by:', opts: ['16×', '4×', '8×', '2×'], ans: 0 },
  { lvl: 2, dom: 'Optics & Radiation', lesson: 'L2-08', q: 'Optical Hydrogen Balmer lines correspond to transitions ending/starting at:', opts: ['n = 2', 'n = 1', 'n = 3', 'n = 4'], ans: 0 },
  { lvl: 2, dom: 'Optics & Radiation', lesson: 'L2-10', q: 'A difference of 5 magnitudes corresponds to a flux ratio of:', opts: ['100×', '5×', '10×', '2.5×'], ans: 0 },
  { lvl: 2, dom: 'Optics & Radiation', lesson: 'L2-11', q: 'The Rayleigh diffraction limit for a circular aperture of diameter D is:', opts: ['1.22 λ/D', 'λ/D²', '2.44 D/λ', '0.5 λ/D'], ans: 0 },
  { lvl: 2, dom: 'Stellar & Exoplanets', lesson: 'L2-15', q: 'Hydrogen Balmer absorption lines peak in strength at which spectral class?', opts: ['A-type (~9,500 K)', 'O-type', 'G-type', 'M-type'], ans: 0 },
  { lvl: 2, dom: 'Stellar & Exoplanets', lesson: 'L2-16', q: 'Where do White Dwarfs sit on the H-R diagram?', opts: ['Bottom-left (hot, dim)', 'Top-right (cool, bright)', 'Top-left', 'Bottom-right'], ans: 0 },
  { lvl: 2, dom: 'Stellar & Exoplanets', lesson: 'L2-18', q: 'By the Virial Theorem (2K + U = 0), contracting protostars:', opts: ['Heat up as half of |ΔU| raises kinetic energy', 'Cool down immediately', 'Lose all thermal pressure', 'Expand'], ans: 0 },
  { lvl: 2, dom: 'Stellar & Exoplanets', lesson: 'L2-20', q: 'A planet with Rp/R* = 0.1 produces a geometric transit depth of:', opts: ['1%', '10%', '0.1%', '0.01%'], ans: 0 },
  { lvl: 2, dom: 'Galaxies & Cosmology', lesson: 'L2-24', q: 'Flat galaxy rotation curves at large r imply enclosed mass M(<r) scales as:', opts: ['M(<r) ∝ r', 'M(<r) = const', 'M(<r) ∝ 1/r', 'M(<r) ∝ r³'], ans: 0 },
  { lvl: 2, dom: 'Galaxies & Cosmology', lesson: 'L2-28', q: 'The 2.725 K Cosmic Microwave Background was released at recombination around:', opts: ['z ≈ 1100', 'z ≈ 10', 'z ≈ 1', 'z ≈ 0.1'], ans: 0 },
  { lvl: 2, dom: 'Quantum & E&M', lesson: 'L2-30', q: 'Electron degeneracy pressure arises from:', opts: ['Pauli exclusion principle', 'Coulomb attraction', 'Radiation pressure', 'Magnetic reconnection'], ans: 0 },

  // Level 3: Advanced (15)
  { lvl: 3, dom: 'Math Methods', lesson: 'L4-01', q: 'Gravitational potential Φ satisfies Poisson\'s equation:', opts: ['∇²Φ = 4πGρ', '∇·Φ = 4πGρ', '∇×Φ = 0', '∇²Φ = 0 everywhere'], ans: 0 },
  { lvl: 3, dom: 'Astrophysics', lesson: 'L3-01', q: 'Along a ray in vacuum, specific intensity I_ν is:', opts: ['Conserved (constant)', 'Falls as 1/r²', 'Falls as 1/r', 'Grows as r²'], ans: 0 },
  { lvl: 3, dom: 'Astrophysics', lesson: 'L3-03', q: 'Which opacity source dominates in the solar photosphere (~5,800 K)?', opts: ['H⁻ ion bound-free/free-free', 'Thomson scattering', 'Pair production', 'Compton recoil'], ans: 0 },
  { lvl: 3, dom: 'Astrophysics', lesson: 'L3-05', q: 'In the Eddington grey atmosphere, T(τ) equals T_eff at optical depth τ =', opts: ['2/3', '1', '0', '4/3'], ans: 0 },
  { lvl: 3, dom: 'Astrophysics', lesson: 'L3-08', q: 'A fully convective ideal-gas star (P ∝ ρ^(5/3)) corresponds to polytropic index n =', opts: ['1.5', '3.0', '0', '5.0'], ans: 0 },
  { lvl: 3, dom: 'Astrophysics', lesson: 'L3-12', q: 'In non-relativistic white dwarfs, radius scales with mass as:', opts: ['R ∝ M^(-1/3)', 'R ∝ M^(1/3)', 'R ∝ M', 'R = const'], ans: 0 },
  { lvl: 3, dom: 'Astrophysics', lesson: 'L3-14', q: 'Pulsar characteristic age from period P and spindown Ṗ is:', opts: ['P / (2 Ṗ)', '2 P Ṗ', 'Ṗ / P', '√(P Ṗ)'], ans: 0 },
  { lvl: 3, dom: 'Astrophysics', lesson: 'L3-15', q: 'The Schwarzschild radius of a 10 M☉ black hole is roughly:', opts: ['30 km', '3 km', '300 km', '0.3 km'], ans: 0 },
  { lvl: 3, dom: 'Astrophysics', lesson: 'L3-16', q: 'Synchrotron peak frequency ν_sync for an electron of Lorentz factor γ scales as:', opts: ['γ² B', 'γ B²', 'B / γ', '√γ B'], ans: 0 },
  { lvl: 3, dom: 'Astrophysics', lesson: 'L3-18', q: 'The average Milky Way dust extinction ratio R_V = A_V / E(B - V) is:', opts: ['3.1', '1.0', '5.5', '0.5'], ans: 0 },
  { lvl: 3, dom: 'Astrophysics', lesson: 'L3-20', q: 'Gravitational free-fall timescale t_ff of a uniform cloud scales with density ρ as:', opts: ['ρ^(-1/2)', 'ρ', 'ρ^(-2)', 'ρ^(1/2)'], ans: 0 },
  { lvl: 3, dom: 'Astrophysics', lesson: 'L3-21', q: 'In the adiabatic Sedov–Taylor SNR phase, shock radius R(t) grows as:', opts: ['t^(2/5)', 't', 't^(1/2)', 't^(3/5)'], ans: 0 },
  { lvl: 3, dom: 'Astrophysics', lesson: 'L3-22', q: 'For a flat Galactic rotation curve, epicyclic frequency κ equals:', opts: ['√2 Ω', 'Ω', '2 Ω', 'Ω/2'], ans: 0 },
  { lvl: 3, dom: 'Data & Optics', lesson: 'L3-29', q: 'A well-fitted model without overfitting has reduced chi-squared χ²_ν ≈', opts: ['1', '0', '100', 'N'], ans: 0 },
  { lvl: 3, dom: 'Data & Optics', lesson: 'L3-28', q: 'Which periodogram method is tailored to box-shaped exoplanet transits?', opts: ['Box Least Squares (BLS)', 'Fast Fourier Transform', 'Sobel filter', 'CLEAN'], ans: 0 },

  // Level 4: Masters-prep (15)
  { lvl: 4, dom: 'Math Methods', lesson: 'L4-03', q: 'Eigenvalues of any Hermitian operator (H† = H) are guaranteed to be:', opts: ['Real', 'Purely imaginary', 'Zero', 'Negative'], ans: 0 },
  { lvl: 4, dom: 'Math Methods', lesson: 'L4-08', q: 'The angular Laplacian eigenvalue of spherical harmonic Y_l^m is:', opts: ['-l(l+1)/r²', '-m²/r²', 'l²/r²', '0'], ans: 0 },
  { lvl: 4, dom: 'Classical Mechanics', lesson: 'L4-09', q: 'By Noether\'s theorem, invariance under time translation yields conservation of:', opts: ['Energy', 'Momentum', 'Angular momentum', 'Charge'], ans: 0 },
  { lvl: 4, dom: 'Classical Mechanics', lesson: 'L4-11', q: 'By Bertrand\'s theorem, which potentials yield closed orbits for all bound energies?', opts: ['-k/r and kr²', '-k/r² and kr', '-k/r³ only', 'Yukawa potential'], ans: 0 },
  { lvl: 4, dom: 'Electromagnetism', lesson: 'L4-16b', q: 'Complex radio visibilities V(u,v) are related to sky brightness I(l,m) by:', opts: ['2D Fourier transform', 'Laplace transform', 'Legendre expansion', 'Abel transform'], ans: 0 },
  { lvl: 4, dom: 'Electromagnetism', lesson: 'L4-17', q: 'The non-relativistic Thomson scattering cross section σ_T is:', opts: ['Independent of frequency', 'Proportional to ν⁴', 'Proportional to ν⁻²', 'Zero for polarized light'], ans: 0 },
  { lvl: 4, dom: 'Stat Mech', lesson: 'L4-21', q: 'In the canonical ensemble, Helmholtz free energy F relates to partition function Z via:', opts: ['F = -k_B T ln Z', 'F = k_B T Z', 'F = -ln Z', 'F = U + Z'], ans: 0 },
  { lvl: 4, dom: 'Stat Mech', lesson: 'L4-23', q: 'An equilibrium photon gas has chemical potential μ =', opts: ['0', 'k_B T', 'm_e c²', '-∞'], ans: 0 },
  { lvl: 4, dom: 'Quantum Mechanics', lesson: 'L4-25', q: 'The ground-state energy of a 1D quantum harmonic oscillator is:', opts: ['(1/2) ℏω', '0', 'ℏω', '(3/2) ℏω'], ans: 0 },
  { lvl: 4, dom: 'Quantum Mechanics', lesson: 'L4-28', q: 'Electric-dipole (E1) transitions obey the orbital angular momentum rule:', opts: ['Δl = ±1', 'Δl = 0', 'Δl = ±2', 'Any Δl'], ans: 0 },
  { lvl: 4, dom: 'Astrophysics', lesson: 'L4-31', q: 'The strong adiabatic shock compression ratio ρ₂/ρ₁ for γ = 5/3 is:', opts: ['4', '2', '7', '∞'], ans: 0 },
  { lvl: 4, dom: 'Astrophysics', lesson: 'L4-32', q: 'A thin Shakura–Sunyaev accretion disk has radial temperature profile T(R) ∝', opts: ['R^(-3/4)', 'R^(-1/2)', 'R^(-2)', 'R^(-1)'], ans: 0 },
  { lvl: 4, dom: 'Astrophysics', lesson: 'L4-36b', q: 'For a Schwarzschild black hole, the ISCO sits at r =', opts: ['3 R_s (6GM/c²)', '1 R_s', '1.5 R_s', '6 R_s'], ans: 0 },
  { lvl: 4, dom: 'Astrophysics', lesson: 'L4-38', q: 'In FLRW cosmology, radiation energy density ρ_r scales with scale factor a as:', opts: ['a⁻⁴', 'a⁻³', 'a⁻²', 'const'], ans: 0 },
  { lvl: 4, dom: 'Data & Optics', lesson: 'L4-42', q: 'Long-term N-body integrations prefer leapfrog/Verlet over RK4 because symplectic integrators:', opts: ['Bound orbital energy error without secular drift', 'Require larger time steps', 'Ignore gravity', 'Use complex numbers'], ans: 0 }
];

// Deterministic option shuffle per question index so correct answer isn't always index 0
const EXAM = BANK.map((item, idx) => {
  const shift = (idx * 3 + 1) % 4;
  const opts = item.opts.map((_, i) => item.opts[(i + shift) % 4]);
  const correctIdx = opts.indexOf(item.opts[item.ans]);
  return { ...item, idx, opts, correctIdx };
});

function generateCertificatePDF(name, score, total, pct) {
  const dateStr = new Date().toISOString().slice(0, 10);
  const safeName = (name || 'Astrophysics Scholar').replace(/[()\\]/g, '');
  const stream = [
    'BT',
    '/F1 24 Tf 72 700 Td (AKASHPATH ASTROPHYSICS PATHWAY) Tj',
    '/F2 14 Tf 0 -30 Td (Certificate of Readiness - Zero to Master\'s Preparation) Tj',
    '/F2 12 Tf 0 -45 Td (This certifies that) Tj',
    `/F1 20 Tf 0 -32 Td (${safeName}) Tj`,
    `/F2 12 Tf 0 -32 Td (has successfully passed the 60-Question Comprehensive Capstone Exam) Tj`,
    `/F2 12 Tf 0 -20 Td (with a score of ${score}/${total} (${pct}%) on ${dateStr}.) Tj`,
    '/F2 10 Tf 0 -50 Td (Covers Foundations, Intermediate, Advanced, and Masters-prep Astrophysics.) Tj',
    'ET',
    '2 w 40 40 532 712 re S'
  ].join('\n');

  const objs = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >> endobj',
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
    '6 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj'
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const o of objs) {
    offsets.push(pdf.length);
    pdf += o + '\n';
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

document.getElementById('start-exam-btn')?.addEventListener('click', () => {
  const learnerName = document.getElementById('learner-name')?.value || 'Astrophysics Scholar';
  const root = document.getElementById('capstone-root');
  const progBadge = document.getElementById('cap-progress');
  const answers = new Array(EXAM.length).fill(null);

  root.innerHTML = '';
  EXAM.forEach((item, i) => {
    const fs = document.createElement('fieldset');
    fs.className = 'card quiz-question stack';
    fs.style.setProperty('--stack', 'var(--space-2)');
    const leg = document.createElement('legend');
    leg.className = 'quiz-question__prompt';
    leg.textContent = `Q${i + 1} (Level ${item.lvl} · ${item.dom}): ${item.q}`;
    fs.appendChild(leg);

    const optsDiv = document.createElement('div');
    optsDiv.className = 'quiz-options';
    item.opts.forEach((optText, oi) => {
      const inp = document.createElement('input');
      inp.type = 'radio';
      inp.name = `cap-q-${i}`;
      inp.value = String(oi);
      inp.className = 'option__input';
      inp.addEventListener('change', () => {
        answers[i] = oi;
        const count = answers.filter(a => a !== null).length;
        progBadge.textContent = `${count} / ${EXAM.length} answered`;
      });
      const lbl = document.createElement('label');
      lbl.className = 'option';
      lbl.innerHTML = `<span class="option__marker" aria-hidden="true"></span><span class="option__text"></span>`;
      lbl.prepend(inp);
      lbl.querySelector('.option__text').textContent = optText;
      optsDiv.appendChild(lbl);
    });
    fs.appendChild(optsDiv);
    root.appendChild(fs);
  });

  const submitBtn = document.createElement('button');
  submitBtn.type = 'button';
  submitBtn.className = 'btn btn--primary';
  submitBtn.textContent = 'Submit 60-Question Exam';
  const resBox = document.createElement('div');
  resBox.className = 'stack';
  root.append(submitBtn, resBox);

  submitBtn.addEventListener('click', () => {
    let totalCorrect = 0;
    const domStats = {};
    const weakLessons = new Set();

    EXAM.forEach((item, i) => {
      if (!domStats[item.dom]) domStats[item.dom] = { ok: 0, tot: 0 };
      domStats[item.dom].tot++;
      if (answers[i] === item.correctIdx) {
        totalCorrect++;
        domStats[item.dom].ok++;
      } else {
        weakLessons.add(item.lesson);
      }
    });

    const pct = Math.round((totalCorrect / EXAM.length) * 100);
    const passed = pct >= 75;
    const st = loadState();
    recordActivity(st, passed ? 250 : 50);
    saveState(st);

    resBox.innerHTML = `
      <div class="callout" data-variant="${passed ? 'tip' : 'warning'}">
        <strong class="callout__label">Exam Result: ${totalCorrect} / ${EXAM.length} (${pct}%)</strong>
        <p>${passed ? 'Congratulations! You passed the ≥75% readiness threshold and unlocked your Akashpath PDF Certificate.' : 'Keep practicing! Review the weak domains below and retake the exam anytime.'}</p>
      </div>
      <div class="card stack">
        <h2 class="fs-lg">Domain Breakdown</h2>
        <div class="grid">
          ${Object.entries(domStats).map(([dom, d]) => {
            const dp = Math.round((d.ok / d.tot) * 100);
            return `<div class="stat-box"><span class="stat-box__val">${d.ok}/${d.tot} (${dp}%)</span><span class="stat-box__label">${dom}</span></div>`;
          }).join('')}
        </div>
        ${weakLessons.size ? `<p class="fs-sm"><strong>Recommended Review Lessons:</strong> ${[...weakLessons].slice(0, 10).map(id => `<a href="lesson.html?id=${id}">${id}</a>`).join(', ')}</p>` : ''}
        ${passed ? `<div class="cluster"><button type="button" id="dl-cert" class="btn btn--primary">Download PDF Certificate</button></div>` : ''}
      </div>
    `;

    document.getElementById('dl-cert')?.addEventListener('click', () => {
      const blob = generateCertificatePDF(learnerName, totalCorrect, EXAM.length, pct);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Akashpath-Certificate-${learnerName.replace(/\s+/g, '-')}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    });
    resBox.scrollIntoView({ behavior: 'smooth' });
  });
});
