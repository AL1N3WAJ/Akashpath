/**
 * js/lesson.js
 * Dynamic lesson player (?id=) for Akashpath (আকাশপথ).
 * Renders text, image, KaTeX equations, callouts, simulation iframes,
 * quizzes (mcq, multi, numeric, drag-to-order), flashcards, furtherReading,
 * keyTakeaways, completion tracking, and prev/next navigation.
 */

import { initNav } from './nav.js';
import {
  loadState,
  markLessonComplete,
  isLessonCompleted,
  saveQuizScore,
  markSimComplete
} from './store.js';
import { evaluateBadges } from './progress.js';

initNav('lesson');

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined) continue;
    if (k === 'className') node.className = v;
    else if (k === 'textContent') node.textContent = v;
    else if (k.startsWith('data-')) node.setAttribute(k, String(v));
    else node.setAttribute(k, String(v));
  }
  for (const child of (Array.isArray(children) ? children : [children])) {
    if (child === null || child === undefined) continue;
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

function renderTeX(tex, target, displayMode = false) {
  if (window.katex && typeof window.katex.render === 'function') {
    try {
      window.katex.render(tex, target, { throwOnError: false, displayMode });
      return;
    } catch {
      // fall back to text
    }
  }
  target.textContent = tex;
}

/**
 * Safe DOM-only inline parser for **bold**, *italic*, `code`, $tex$, and \$.
 */
function renderInline(parent, text) {
  if (!text) return;
  const placeholder = '\u0000DOLLAR\u0000';
  const safe = String(text).replace(/\\\$/g, placeholder);
  const pattern = /(\$[^$]+\$|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let last = 0;
  let match;
  while ((match = pattern.exec(safe)) !== null) {
    if (match.index > last) {
      parent.appendChild(document.createTextNode(safe.slice(last, match.index).replaceAll(placeholder, '$')));
    }
    const token = match[0];
    if (token.startsWith('$') && token.endsWith('$')) {
      const span = document.createElement('span');
      renderTeX(token.slice(1, -1), span, false);
      parent.appendChild(span);
    } else if (token.startsWith('**') && token.endsWith('**')) {
      const strong = document.createElement('strong');
      renderInline(strong, token.slice(2, -2).replaceAll(placeholder, '$'));
      parent.appendChild(strong);
    } else if (token.startsWith('*') && token.endsWith('*')) {
      const em = document.createElement('em');
      renderInline(em, token.slice(1, -1).replaceAll(placeholder, '$'));
      parent.appendChild(em);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parent.appendChild(el('code', { textContent: token.slice(1, -1).replaceAll(placeholder, '$') }));
    }
    last = pattern.lastIndex;
  }
  if (last < safe.length) {
    parent.appendChild(document.createTextNode(safe.slice(last).replaceAll(placeholder, '$')));
  }
}

function makeParagraph(text) {
  const p = document.createElement('p');
  renderInline(p, text);
  return p;
}

function renderTextBlock(block) {
  const sec = el('section', { className: 'stack', id: block.id });
  if (block.heading) sec.appendChild(el('h2', { textContent: block.heading }));
  for (const para of block.paragraphs || []) {
    sec.appendChild(makeParagraph(para));
  }
  return sec;
}

function renderImageBlock(block) {
  const fig = el('figure', { className: 'stack', style: '--stack: var(--space-2);', id: block.id });
  const img = el('img', {
    src: block.src,
    alt: block.alt || '',
    loading: 'lazy',
    style: 'border-radius: var(--radius-md); border: 1px solid var(--color-border);'
  });
  if (block.width) img.setAttribute('width', String(block.width));
  if (block.height) img.setAttribute('height', String(block.height));
  img.addEventListener('error', () => {
    const fallback = el('div', { className: 'callout', 'data-variant': 'note' }, [
      el('strong', { className: 'callout__label', textContent: 'Diagram' }),
      el('p', { textContent: block.alt || 'Diagram asset pending.' })
    ]);
    img.replaceWith(fallback);
  });
  fig.appendChild(img);

  if (block.caption || block.credit) {
    const cap = el('figcaption', { className: 'fs-sm text-muted' });
    if (block.caption) renderInline(cap, block.caption);
    if (block.credit) {
      if (block.caption) cap.appendChild(document.createTextNode(' '));
      cap.appendChild(el('span', { textContent: `(${block.credit})` }));
    }
    fig.appendChild(cap);
  }
  return fig;
}

function renderEquationBlock(block) {
  const wrap = el('figure', { className: 'card stack', style: '--stack: var(--space-2);', id: block.id });
  const eqDiv = el('div', { className: 'equation', 'aria-label': block.alt || block.tex });
  renderTeX(block.tex, eqDiv, block.display !== false);
  wrap.appendChild(eqDiv);

  if (block.caption) {
    const cap = el('figcaption', { className: 'equation__caption' });
    renderInline(cap, block.caption);
    wrap.appendChild(cap);
  }
  if (Array.isArray(block.variables) && block.variables.length) {
    const dl = el('dl', { className: 'fs-sm stack', style: '--stack: var(--space-1); margin-block-start: var(--space-2);' });
    for (const v of block.variables) {
      const row = el('div', { className: 'cluster', style: '--gap: var(--space-2);' });
      const dt = el('dt');
      renderTeX(v.tex, dt, false);
      const dd = el('dd', { className: 'text-muted', style: 'margin: 0;' });
      renderInline(dd, `— ${v.meaning}`);
      row.append(dt, dd);
      dl.appendChild(row);
    }
    wrap.appendChild(dl);
  }
  return wrap;
}

function renderCalloutBlock(block) {
  const labels = {
    note: 'Note',
    tip: 'Tip',
    definition: 'Definition',
    example: 'Example',
    misconception: 'Common Misconception',
    warning: 'Warning',
    uncertainty: 'Uncertainty & Approximation'
  };
  const aside = el('aside', {
    className: 'callout',
    'data-variant': block.variant || 'note',
    id: block.id
  });
  aside.appendChild(el('strong', {
    className: 'callout__label',
    textContent: block.title || labels[block.variant] || 'Note'
  }));
  for (const para of block.paragraphs || []) {
    aside.appendChild(makeParagraph(para));
  }
  return aside;
}

function renderSimulationBlock(block, lessonId) {
  const sec = el('section', { className: 'card stack', id: block.id });
  const header = el('div', { className: 'cluster', style: 'justify-content: space-between;' });
  header.appendChild(el('h3', { className: 'card__title', textContent: block.title }));
  const simId = `${lessonId}:${block.id}`;
  const state = loadState();
  const statusBadge = el('span', {
    className: `badge ${state.simCompleted[simId] ? 'badge--success' : ''}`,
    textContent: state.simCompleted[simId] ? '✓ Challenge Complete' : (block.kind === 'game' ? 'Interactive Game' : 'Interactive Lab')
  });
  header.appendChild(statusBadge);
  sec.appendChild(header);

  const frame = el('div', {
    className: 'sim-frame',
    style: block.aspectRatio ? `--ar: ${block.aspectRatio};` : ''
  });

  const isHtmlSim = typeof block.src === 'string' && block.src.endsWith('.html');
  if (isHtmlSim) {
    fetch(block.src, { method: 'HEAD' }).then(r => {
      if (r.ok) {
        const iframe = el('iframe', {
          src: block.src,
          title: block.title,
          loading: 'lazy',
          allow: 'fullscreen'
        });
        frame.appendChild(iframe);
      } else {
        throw new Error('Sim not yet built');
      }
    }).catch(() => {
      frame.appendChild(el('div', {
        style: 'padding: var(--space-5); display: grid; place-items: center; height: 100%; text-align: center;'
      }, [
        el('div', { className: 'stack', style: '--stack: var(--space-2);' }, [
          el('strong', { textContent: `${block.title} (Scheduled in Phase 2/3)` }),
          el('p', { className: 'fs-sm text-muted', textContent: block.description })
        ])
      ]));
    });
  } else {
    frame.appendChild(el('div', {
      style: 'padding: var(--space-5); display: grid; place-items: center; height: 100%; text-align: center;'
    }, el('p', { className: 'fs-sm text-muted', textContent: block.description })));
  }

  sec.appendChild(frame);

  if (Array.isArray(block.tasks) && block.tasks.length) {
    sec.appendChild(el('strong', { className: 'fs-sm', textContent: 'Try this:' }));
    const ul = el('ul', { className: 'stack fs-sm', style: '--stack: var(--space-1);' });
    for (const t of block.tasks) {
      const li = document.createElement('li');
      renderInline(li, t);
      ul.appendChild(li);
    }
    sec.appendChild(ul);
  }

  // Listen for sim-complete postMessage
  window.addEventListener('message', (ev) => {
    if (ev.data && ev.data.type === 'sim-complete' && (ev.data.simId === block.id || ev.data.simId === simId)) {
      markSimComplete(simId);
      statusBadge.className = 'badge badge--success';
      statusBadge.textContent = '✓ Challenge Complete';
    }
  });

  return sec;
}

function renderQuizBlock(block, lessonId) {
  const sec = el('section', { className: 'card stack', id: block.id });
  sec.appendChild(el('h2', { className: 'fs-lg', textContent: block.title || 'Check your understanding' }));

  const questionCheckers = [];

  for (const q of block.questions || []) {
    const fs = el('fieldset', { className: 'quiz-question stack', style: '--stack: var(--space-3);' });
    const legend = el('legend', { className: 'quiz-question__prompt' });
    renderInline(legend, q.prompt);
    fs.appendChild(legend);

    const feedback = el('div', { className: 'callout sr-only', 'data-variant': 'note' });
    let hintEl = null;
    if (q.hint) {
      const hintBtn = el('button', { type: 'button', className: 'btn btn--ghost btn--sm', textContent: 'Show hint' });
      hintEl = el('p', { className: 'fs-sm text-muted', hidden: '' });
      renderInline(hintEl, q.hint);
      hintBtn.addEventListener('click', () => {
        const isHidden = hintEl.hasAttribute('hidden');
        if (isHidden) hintEl.removeAttribute('hidden');
        else hintEl.setAttribute('hidden', '');
        hintBtn.textContent = isHidden ? 'Hide hint' : 'Show hint';
      });
      fs.appendChild(el('div', {}, [hintBtn, hintEl]));
    }

    if (q.type === 'mcq' || q.type === 'multi') {
      const isMulti = q.type === 'multi';
      const optsWrap = el('div', { className: 'quiz-options' });
      const optionRows = [];
      for (const opt of q.options || []) {
        const input = el('input', {
          className: 'option__input',
          type: isMulti ? 'checkbox' : 'radio',
          name: `${block.id}-${q.id}`,
          value: opt.id
        });
        const textSpan = el('span', { className: 'option__text' });
        renderInline(textSpan, opt.text);
        const statusSpan = el('span', { className: 'option__status' });
        const label = el('label', {
          className: `option${isMulti ? ' option--multi' : ''}`,
          'data-state': 'idle'
        }, [input, el('span', { className: 'option__marker', 'aria-hidden': 'true' }), textSpan, statusSpan]);
        optsWrap.appendChild(label);
        optionRows.push({ opt, input, label, statusSpan });
      }
      fs.appendChild(optsWrap);

      questionCheckers.push(() => {
        const correctSet = new Set(Array.isArray(q.correct) ? q.correct : [q.correct]);
        let allCorrect = true;
        let anySelected = false;
        for (const { opt, input, label, statusSpan } of optionRows) {
          if (input.checked) anySelected = true;
          const isRight = correctSet.has(opt.id);
          if (input.checked && isRight) {
            label.setAttribute('data-state', 'correct');
            statusSpan.textContent = 'Correct';
          } else if (input.checked && !isRight) {
            label.setAttribute('data-state', 'incorrect');
            statusSpan.textContent = 'Not quite';
            allCorrect = false;
          } else if (!input.checked && isRight) {
            label.setAttribute('data-state', 'missed');
            statusSpan.textContent = 'Answer';
            allCorrect = false;
          } else {
            label.setAttribute('data-state', 'idle');
            statusSpan.textContent = '';
          }
        }
        showFeedback(feedback, allCorrect && anySelected, q.explanation);
        return allCorrect && anySelected ? 1 : 0;
      });
    } else if (q.type === 'numeric') {
      const input = el('input', {
        type: 'number',
        step: 'any',
        className: 'input-field',
        placeholder: 'Enter number',
        'aria-label': 'Numeric answer'
      });
      const row = el('div', { className: 'numeric-row' }, [
        input,
        q.unit ? el('span', { className: 'fs-sm text-muted', textContent: q.unit }) : null
      ]);
      fs.appendChild(row);

      questionCheckers.push(() => {
        const val = parseFloat(input.value);
        if (!Number.isFinite(val)) {
          showFeedback(feedback, false, `Please enter a valid number. ${q.explanation || ''}`);
          return 0;
        }
        const tol = q.toleranceMode === 'relative'
          ? Math.abs(q.answer) * (q.tolerance || 0)
          : (q.tolerance || 0);
        const ok = Math.abs(val - q.answer) <= tol;
        showFeedback(feedback, ok, q.explanation);
        return ok ? 1 : 0;
      });
    } else if (q.type === 'order') {
      const list = el('ul', { className: 'order-list' });
      const items = [...(q.items || [])];
      // Deterministic initial shuffle if matching correctOrder
      if (items.length > 1 && q.correctOrder && items.every((it, idx) => it.id === q.correctOrder[idx])) {
        items.reverse();
      }

      const renderItems = () => {
        list.innerHTML = '';
        items.forEach((item, idx) => {
          const textSpan = el('span', { style: 'flex: 1;' });
          renderInline(textSpan, item.text);
          const upBtn = el('button', { type: 'button', className: 'btn btn--secondary btn--sm', textContent: '↑', 'aria-label': `Move ${item.text} up` });
          const downBtn = el('button', { type: 'button', className: 'btn btn--secondary btn--sm', textContent: '↓', 'aria-label': `Move ${item.text} down` });
          upBtn.disabled = idx === 0;
          downBtn.disabled = idx === items.length - 1;
          upBtn.addEventListener('click', () => {
            [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
            renderItems();
          });
          downBtn.addEventListener('click', () => {
            [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]];
            renderItems();
          });

          const li = el('li', {
            className: 'order-item',
            draggable: 'true',
            'data-id': item.id
          }, [
            el('span', { className: 'badge', textContent: String(idx + 1) }),
            textSpan,
            el('div', { className: 'order-item__controls' }, [upBtn, downBtn])
          ]);

          li.addEventListener('dragstart', (e) => {
            li.classList.add('is-dragging');
            e.dataTransfer?.setData('text/plain', String(idx));
          });
          li.addEventListener('dragend', () => li.classList.remove('is-dragging'));
          li.addEventListener('dragover', (e) => e.preventDefault());
          li.addEventListener('drop', (e) => {
            e.preventDefault();
            const fromIdx = Number(e.dataTransfer?.getData('text/plain'));
            if (Number.isInteger(fromIdx) && fromIdx !== idx) {
              const [moved] = items.splice(fromIdx, 1);
              items.splice(idx, 0, moved);
              renderItems();
            }
          });
          list.appendChild(li);
        });
      };
      renderItems();
      fs.appendChild(list);

      questionCheckers.push(() => {
        const expected = q.correctOrder || [];
        let allOk = items.length === expected.length;
        const lis = list.querySelectorAll('.order-item');
        items.forEach((it, idx) => {
          const match = it.id === expected[idx];
          if (!match) allOk = false;
          lis[idx]?.setAttribute('data-state', match ? 'correct' : 'incorrect');
        });
        showFeedback(feedback, allOk, q.explanation);
        return allOk ? 1 : 0;
      });
    }

    fs.appendChild(feedback);
    sec.appendChild(fs);
    sec.appendChild(el('hr'));
  }

  const summary = el('p', { className: 'fs-sm text-muted', 'aria-live': 'polite' });
  const checkBtn = el('button', { type: 'button', className: 'btn btn--primary', textContent: 'Check Answers' });
  checkBtn.addEventListener('click', () => {
    let score = 0;
    for (const fn of questionCheckers) score += fn();
    const maxScore = questionCheckers.length;
    saveQuizScore(lessonId, block.id, score, maxScore);
    summary.textContent = `Score: ${score} / ${maxScore} saved.`;
  });

  sec.appendChild(el('div', { className: 'cluster' }, [checkBtn, summary]));
  return sec;
}

function showFeedback(box, isCorrect, explanation) {
  box.className = 'callout';
  box.setAttribute('data-variant', isCorrect ? 'tip' : 'misconception');
  box.innerHTML = '';
  box.appendChild(el('strong', {
    className: 'callout__label',
    textContent: isCorrect ? '✓ Correct' : '✗ Not quite'
  }));
  if (explanation) box.appendChild(makeParagraph(explanation));
}

function renderFlashcardsBlock(block) {
  const sec = el('section', { className: 'card stack', id: block.id });
  sec.appendChild(el('h2', { className: 'fs-lg', textContent: block.title || 'Quick review' }));
  const cards = block.cards || [];
  let idx = 0;
  let flipped = false;

  const cardBtn = el('button', {
    type: 'button',
    className: 'flashcard',
    'data-flipped': 'false',
    'aria-live': 'polite'
  });
  const counter = el('span', { className: 'fs-sm text-muted' });

  const paint = () => {
    const c = cards[idx];
    cardBtn.innerHTML = '';
    cardBtn.setAttribute('data-flipped', String(flipped));
    cardBtn.appendChild(el('span', {
      className: 'badge',
      textContent: flipped ? 'Answer' : 'Prompt (click to flip)'
    }));
    const p = el('p', { className: 'fs-md', style: 'margin-block-start: var(--space-3);' });
    renderInline(p, flipped ? c.back : c.front);
    cardBtn.appendChild(p);
    counter.textContent = `Card ${idx + 1} of ${cards.length}`;
  };

  cardBtn.addEventListener('click', () => { flipped = !flipped; paint(); });

  const prevBtn = el('button', { type: 'button', className: 'btn btn--secondary btn--sm', textContent: '← Prev' });
  const nextBtn = el('button', { type: 'button', className: 'btn btn--secondary btn--sm', textContent: 'Next →' });
  prevBtn.addEventListener('click', () => { idx = (idx - 1 + cards.length) % cards.length; flipped = false; paint(); });
  nextBtn.addEventListener('click', () => { idx = (idx + 1) % cards.length; flipped = false; paint(); });

  paint();
  sec.append(cardBtn, el('div', { className: 'cluster', style: 'justify-content: space-between;' }, [
    el('div', { className: 'cluster' }, [prevBtn, nextBtn]),
    counter
  ]));
  return sec;
}

function renderFurtherReadingBlock(block) {
  const sec = el('section', { className: 'card stack', id: block.id });
  sec.appendChild(el('h2', { className: 'fs-lg', textContent: block.title || 'Go deeper' }));
  const ul = el('ul', { className: 'stack', style: '--stack: var(--space-2);' });
  for (const item of block.items || []) {
    const li = el('li');
    li.appendChild(el('span', { className: 'badge', textContent: item.kind, style: 'margin-inline-end: var(--space-2);' }));
    li.appendChild(el('a', { href: item.url, target: '_blank', rel: 'noopener noreferrer', textContent: item.title }));
    if (item.author) li.appendChild(el('span', { className: 'text-muted fs-sm', textContent: ` — ${item.author}` }));
    if (item.note) {
      const noteSpan = el('span', { className: 'text-muted fs-sm' });
      noteSpan.appendChild(document.createTextNode(': '));
      renderInline(noteSpan, item.note);
      li.appendChild(noteSpan);
    }
    ul.appendChild(li);
  }
  sec.appendChild(ul);
  return sec;
}

function renderWorkedProblemBlock(block) {
  const sec = el('section', { className: 'card stack', id: block.id });
  sec.appendChild(el('span', { className: 'badge badge--info', textContent: 'Worked Problem', style: 'align-self: flex-start;' }));
  sec.appendChild(el('h2', { className: 'fs-lg', textContent: block.title || 'Worked Problem' }));
  sec.appendChild(makeParagraph(block.prompt));

  // Progressive hints
  const hints = block.hints || [];
  let hintIdx = 0;
  const hintsBox = el('div', { className: 'stack', style: '--stack: var(--space-2);' });
  const hintBtn = el('button', { type: 'button', className: 'btn btn--secondary btn--sm', textContent: `Reveal Hint (0/${hints.length})` });
  if (hints.length === 0) hintBtn.style.display = 'none';
  hintBtn.addEventListener('click', () => {
    if (hintIdx < hints.length) {
      const h = el('div', { className: 'callout', 'data-variant': 'note' });
      h.appendChild(el('strong', { className: 'callout__label', textContent: `Hint ${hintIdx + 1}` }));
      h.appendChild(makeParagraph(hints[hintIdx]));
      hintsBox.appendChild(h);
      hintIdx++;
      hintBtn.textContent = hintIdx < hints.length ? `Reveal Hint (${hintIdx}/${hints.length})` : 'All hints shown';
      if (hintIdx >= hints.length) hintBtn.disabled = true;
    }
  });

  // Numeric + unit tolerance checker
  const numIn = el('input', { type: 'number', step: 'any', className: 'input-field', placeholder: 'Numeric answer', 'aria-label': 'Numeric answer' });
  const unitIn = el('input', { type: 'text', className: 'input-field', placeholder: block.unit ? `Unit (e.g. ${block.unit})` : 'Unit', style: 'max-width: 9rem;', 'aria-label': 'Unit' });
  const checkBtn = el('button', { type: 'button', className: 'btn btn--primary btn--sm', textContent: 'Check Answer' });
  const solBtn = el('button', { type: 'button', className: 'btn btn--ghost btn--sm', textContent: 'Show Full Solution' });
  const feedback = el('div');
  const solBox = el('div', { className: 'callout', 'data-variant': 'example', hidden: '' });
  solBox.appendChild(el('strong', { className: 'callout__label', textContent: 'Full Worked Solution' }));
  for (const sp of block.solution || []) solBox.appendChild(makeParagraph(sp));

  checkBtn.addEventListener('click', () => {
    const val = parseFloat(numIn.value);
    const tol = block.toleranceMode === 'relative'
      ? Math.abs(block.answer) * (block.tolerance || 0.05)
      : (block.tolerance || 0);
    const numOk = Number.isFinite(val) && Math.abs(val - block.answer) <= tol;
    const expectedUnit = (block.unit || '').trim().toLowerCase();
    const gotUnit = unitIn.value.trim().toLowerCase();
    const unitOk = !expectedUnit || gotUnit === expectedUnit || gotUnit === '';
    showFeedback(feedback, numOk && unitOk, numOk
      ? `Matched ${block.answer} ${block.unit || ''}!`
      : `Expected ${block.answer} ${block.unit || ''} (±${tol.toPrecision(2)}).`);
  });

  solBtn.addEventListener('click', () => {
    const isH = solBox.hasAttribute('hidden');
    if (isH) solBox.removeAttribute('hidden'); else solBox.setAttribute('hidden', '');
    solBtn.textContent = isH ? 'Hide Solution' : 'Show Full Solution';
  });

  sec.append(
    hintsBox,
    el('div', { className: 'numeric-row' }, [numIn, block.unit ? unitIn : null, checkBtn]),
    el('div', { className: 'cluster' }, [hintBtn, solBtn]),
    feedback,
    solBox
  );
  return sec;
}

let pyodidePromise = null;
async function getPyodideRuntime() {
  if (!pyodidePromise) {
    pyodidePromise = (async () => {
      if (!window.loadPyodide) {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
          s.onload = resolve;
          s.onerror = () => reject(new Error('Failed to load Pyodide CDN (offline?)'));
          document.head.appendChild(s);
        });
      }
      const py = await window.loadPyodide();
      await py.loadPackage(['numpy', 'matplotlib']);
      return py;
    })();
  }
  return pyodidePromise;
}

function renderCodeLabBlock(block) {
  const sec = el('section', { className: 'card stack', id: block.id });
  sec.appendChild(el('span', { className: 'badge badge--accent', textContent: 'Python Code Lab (Pyodide)', style: 'align-self: flex-start;' }));
  sec.appendChild(el('h2', { className: 'fs-lg', textContent: block.title || 'Interactive Python Lab' }));
  if (block.description) sec.appendChild(makeParagraph(block.description));

  const editor = el('textarea', {
    className: 'input-field',
    rows: '10',
    spellcheck: 'false',
    style: 'font-family: var(--font-mono); font-size: var(--fs-sm); width: 100%; resize: vertical;'
  });
  editor.value = block.starterCode || '';

  const runBtn = el('button', { type: 'button', className: 'btn btn--primary btn--sm', textContent: '▶ Run Python' });
  const resetBtn = el('button', { type: 'button', className: 'btn btn--secondary btn--sm', textContent: 'Reset Code' });
  const status = el('span', { className: 'fs-sm text-muted' });
  const outPre = el('pre', {
    style: 'margin:0; padding:var(--space-3); background:var(--color-surface-2); border-radius:var(--radius-md); overflow-x:auto; font-family:var(--font-mono); font-size:var(--fs-sm);',
    textContent: 'Click "Run Python" to lazy-load Pyodide and execute.'
  });
  const plotImg = el('img', { alt: 'Matplotlib output plot', hidden: '', style: 'border-radius: var(--radius-md); border: 1px solid var(--color-border);' });

  resetBtn.addEventListener('click', () => { editor.value = block.starterCode || ''; });
  runBtn.addEventListener('click', async () => {
    runBtn.disabled = true;
    status.textContent = 'Loading Pyodide runtime…';
    plotImg.setAttribute('hidden', '');
    try {
      const py = await getPyodideRuntime();
      status.textContent = 'Running…';
      await py.runPythonAsync(`
import sys, io, base64
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
plt.close('all')
_buf = io.StringIO()
sys.stdout = _buf
`);
      await py.runPythonAsync(editor.value);
      if (block.tests) {
        await py.runPythonAsync(block.tests);
      }
      const stdout = await py.runPythonAsync(`sys.stdout = sys.__stdout__; _buf.getvalue()`);
      const pngB64 = await py.runPythonAsync(`
_img_b64 = ""
if plt.get_fignums():
    _bio = io.BytesIO()
    plt.savefig(_bio, format='png', dpi=120, bbox_inches='tight')
    _img_b64 = base64.b64encode(_bio.getvalue()).decode('ascii')
_img_b64
`);
      outPre.textContent = (stdout || '(No stdout)') + (block.tests ? '\n✓ All hidden assertion tests passed!' : '');
      if (pngB64) {
        plotImg.src = `data:image/png;base64,${pngB64}`;
        plotImg.removeAttribute('hidden');
      }
      status.textContent = 'Done.';
    } catch (err) {
      outPre.textContent = `Error:\n${err.message || err}`;
      status.textContent = 'Failed';
    } finally {
      runBtn.disabled = false;
    }
  });

  sec.append(editor, el('div', { className: 'cluster' }, [runBtn, resetBtn, status]), outPre, plotImg);
  return sec;
}

async function init() {
  const root = document.getElementById('lesson-root');
  const params = new URLSearchParams(window.location.search);
  const lessonId = params.get('id') || 'L1-23';

  const curRes = await fetch('data/curriculum.json');
  const curriculum = await curRes.json();
  const idx = curriculum.lessons.findIndex(l => l.id === lessonId);
  const meta = idx >= 0 ? curriculum.lessons[idx] : null;
  if (!meta) {
    root.innerHTML = '';
    root.appendChild(el('div', { className: 'callout', 'data-variant': 'warning' }, [
      el('strong', { className: 'callout__label', textContent: 'Lesson Not Found' }),
      el('p', { textContent: `No lesson with ID "${lessonId}" exists in the curriculum.` }),
      el('a', { href: 'map.html', className: 'btn btn--secondary', textContent: 'Return to Pathway Map' })
    ]));
    return;
  }

  const levelObj = curriculum.levels.find(l => l.id === meta.level);
  const modObj = curriculum.modules.find(m => m.id === meta.module);
  document.title = `${meta.id}: ${meta.title} · Akashpath (আকাশপথ)`;

  const lang = loadState().preferences.lang || 'en';
  let lessonData = null;
  let fallbackNotice = false;
  try {
    const r = await fetch(`lessons/${lang}/${lessonId}.json`);
    if (r.ok) lessonData = await r.json();
  } catch { /* ignore */ }

  if (!lessonData && lang !== 'en') {
    try {
      const r = await fetch(`lessons/en/${lessonId}.json`);
      if (r.ok) {
        lessonData = await r.json();
        fallbackNotice = true;
      }
    } catch { /* ignore */ }
  }

  root.innerHTML = '';

  // Breadcrumb & Header
  const header = el('header', { className: 'stack', style: '--stack: var(--space-3); padding-block-end: var(--space-4); border-block-end: 1px solid var(--color-border);' });
  header.appendChild(el('p', {
    className: 'fs-sm text-muted',
    textContent: `Level ${meta.level} (${levelObj?.name || ''}) · Module ${meta.module} (${modObj?.name || ''}) · ${meta.id}`
  }));
  header.appendChild(el('h1', { textContent: lessonData?.title || meta.title }));

  const badgesRow = el('div', { className: 'cluster' }, [
    el('span', { className: 'badge badge--accent', textContent: `Guided: ${meta.estimatedMinutes} min` }),
    el('span', { className: 'badge', textContent: `Practice: ${meta.practiceHours} h` }),
    isLessonCompleted(meta.id)
      ? el('span', { className: 'badge badge--success', id: 'completion-badge', textContent: '✓ Completed' })
      : el('span', { className: 'badge', id: 'completion-badge', textContent: 'In Progress' })
  ]);
  header.appendChild(badgesRow);

  if (fallbackNotice) {
    header.appendChild(el('div', { className: 'callout', 'data-variant': 'note' }, [
      el('strong', { className: 'callout__label', textContent: 'Language Fallback' }),
      el('p', { textContent: 'Bangla translation for this lesson is pending; showing the English edition.' })
    ]));
  }

  // Outcomes
  const outcomesList = lessonData?.outcomes || meta.outcomes.map((t, i) => ({ id: `o${i + 1}`, text: t }));
  const outCard = el('section', { className: 'card stack', style: '--stack: var(--space-2);' });
  outCard.appendChild(el('h2', { className: 'fs-md', textContent: 'Learning Outcomes' }));
  const ol = el('ol', { className: 'stack fs-sm', style: '--stack: var(--space-1);' });
  for (const o of outcomesList) {
    const li = document.createElement('li');
    renderInline(li, o.text);
    ol.appendChild(li);
  }
  outCard.appendChild(ol);
  header.appendChild(outCard);
  root.appendChild(header);

  if (lessonData) {
    for (const block of lessonData.blocks || []) {
      switch (block.type) {
        case 'text': root.appendChild(renderTextBlock(block)); break;
        case 'image': root.appendChild(renderImageBlock(block)); break;
        case 'equation': root.appendChild(renderEquationBlock(block)); break;
        case 'callout': root.appendChild(renderCalloutBlock(block)); break;
        case 'simulation': root.appendChild(renderSimulationBlock(block, lessonId)); break;
        case 'quiz': root.appendChild(renderQuizBlock(block, lessonId)); break;
        case 'flashcards': root.appendChild(renderFlashcardsBlock(block)); break;
        case 'furtherReading': root.appendChild(renderFurtherReadingBlock(block)); break;
        case 'worked-problem': root.appendChild(renderWorkedProblemBlock(block)); break;
        case 'code-lab': root.appendChild(renderCodeLabBlock(block)); break;
        default: console.warn('Skipping unknown block type:', block.type);
      }
    }

    if (Array.isArray(lessonData.keyTakeaways) && lessonData.keyTakeaways.length) {
      const kt = el('section', { className: 'callout', 'data-variant': 'tip' });
      kt.appendChild(el('strong', { className: 'callout__label', textContent: 'Key Takeaways' }));
      const ul = el('ul', { className: 'stack', style: '--stack: var(--space-1);' });
      for (const item of lessonData.keyTakeaways) {
        const li = document.createElement('li');
        renderInline(li, item);
        ul.appendChild(li);
      }
      kt.appendChild(ul);
      root.appendChild(kt);
    }
  } else {
    root.appendChild(el('div', { className: 'callout', 'data-variant': 'note' }, [
      el('strong', { className: 'callout__label', textContent: 'Lesson Content Scheduled' }),
      el('p', { textContent: `Full interactive content for ${meta.id} (${meta.title}) will be populated in an upcoming content batch. Suggested interactive element: ${meta.interactive}` })
    ]));
  }

  // Completion & Prev/Next Footer
  const navCard = el('section', { className: 'card stack' });
  const completeBtn = el('button', {
    type: 'button',
    className: isLessonCompleted(meta.id) ? 'btn btn--secondary' : 'btn btn--primary',
    textContent: isLessonCompleted(meta.id) ? '✓ Lesson Completed' : 'Mark Lesson Complete'
  });
  const rewardNote = el('span', { className: 'fs-sm text-muted', 'aria-live': 'polite' });

  completeBtn.addEventListener('click', async () => {
    const { state, xpAwarded, newlyCompleted } = markLessonComplete(meta.id, meta.level);
    completeBtn.className = 'btn btn--secondary';
    completeBtn.textContent = '✓ Lesson Completed';
    const badge = document.getElementById('completion-badge');
    if (badge) {
      badge.className = 'badge badge--success';
      badge.textContent = '✓ Completed';
    }
    try {
      const badgesRes = await fetch('data/badges.json');
      const badgesList = await badgesRes.json();
      const { newlyUnlocked } = evaluateBadges(badgesList, curriculum, state);
      const badgeMsg = newlyUnlocked.length ? ` Unlocked badge: ${newlyUnlocked.map(b => b.title).join(', ')}!` : '';
      rewardNote.textContent = newlyCompleted ? `+${xpAwarded} XP earned!${badgeMsg}` : 'Already completed.';
    } catch {
      rewardNote.textContent = newlyCompleted ? `+${xpAwarded} XP earned!` : 'Already completed.';
    }
  });

  const prevLesson = idx > 0 ? curriculum.lessons[idx - 1] : null;
  const nextLesson = idx < curriculum.lessons.length - 1 ? curriculum.lessons[idx + 1] : null;

  const navRow = el('div', { className: 'cluster', style: 'justify-content: space-between;' }, [
    prevLesson
      ? el('a', { href: `lesson.html?id=${encodeURIComponent(prevLesson.id)}`, className: 'btn btn--secondary btn--sm', textContent: `← ${prevLesson.id}` })
      : el('span'),
    el('a', { href: 'map.html', className: 'btn btn--ghost btn--sm', textContent: 'Pathway Map' }),
    nextLesson
      ? el('a', { href: `lesson.html?id=${encodeURIComponent(nextLesson.id)}`, className: 'btn btn--primary btn--sm', textContent: `${nextLesson.id} →` })
      : el('span')
  ]);

  navCard.append(el('div', { className: 'cluster' }, [completeBtn, rewardNote]), el('hr', { style: 'margin: var(--space-2) 0;' }), navRow);
  root.appendChild(navCard);
}

init().catch(err => {
  console.error(err);
  const root = document.getElementById('lesson-root');
  if (root) root.textContent = 'Error loading lesson.';
});
