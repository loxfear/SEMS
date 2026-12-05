// Drawn icons in place of emojis. Every emoji that has an icon in assets/icons.svg (see tools/icons.py) is
// swapped for it wherever it shows up as text on the page: buttons, menus, toasts, speech bubbles. The code
// keeps writing plain emojis; anything without an icon yet just stays an emoji. (Games drawn on a canvas don't
// go through here.)
import { ICON_OF, PNG, FEM } from './iconmap.js';

const SKIP = new Set(['IMG', 'SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'CANVAS', 'svg', 'title']);
const NS = 'http://www.w3.org/2000/svg';
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const keys = Object.keys(ICON_OF).map(k => k.replace(/️/g, '')).sort((a, b) => b.length - a.length);
const of = Object.fromEntries(Object.entries(ICON_OF).map(([k, v]) => [k.replace(/️/g, ''), v]));
const FIND = keys.length ? new RegExp(`(${keys.map(esc).join('|')})️?`, 'gu') : null;

const PNG_DIR = new URL('../assets/icons/png/', import.meta.url).href;

// Faces come as him and her: a face shows whoever it's about. Something inside an element with data-form
// (a character's speech bubble) follows that character; everything else (the top bar, menus, toasts) is about
// you, so it follows your character (data-form on <html>, see setMyForm).
const formAt = (el) => (el?.closest?.('[data-form]') || document.documentElement).dataset.form;
const src = (id, form) => PNG_DIR + id + (form === 'f' && FEM.has(id) ? '_f' : '') + '.webp';

function icon(id, emoji, form) {
  if (PNG.has(id)) { // painted icon
    const img = document.createElement('img');
    img.className = 'ico ico-' + id; img.alt = emoji; img.src = src(id, form); img.decoding = 'async'; img.draggable = false;
    if (FEM.has(id)) img.dataset.face = id;
    return img;
  }
  const svg = document.createElementNS(NS, 'svg'), use = document.createElementNS(NS, 'use');
  svg.setAttribute('class', 'ico ico-' + id); svg.setAttribute('aria-label', emoji); svg.setAttribute('role', 'img');
  use.setAttribute('href', '#i-' + id); svg.append(use); // (prefixed: the sprite's ids must never clash with the page's, like #menu)
  return svg;
}

function swapText(node) {
  const s = node.nodeValue;
  FIND.lastIndex = 0;
  if (!s || !FIND.test(s)) return;
  for (let p = node.parentNode; p && p !== document.body; p = p.parentNode) if (SKIP.has(p.nodeName) || p.dataset?.noicon != null) return;
  const out = document.createDocumentFragment(), form = formAt(node.parentElement);
  let at = 0;
  FIND.lastIndex = 0;
  for (const m of s.matchAll(FIND)) {
    if (m.index > at) out.append(s.slice(at, m.index));
    out.append(icon(of[m[1]], m[0], form));
    at = m.index + m[0].length;
  }
  if (at < s.length) out.append(s.slice(at));
  node.replaceWith(out);
}

function swapIn(root) {
  if (root.nodeType === 3) return swapText(root);
  if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), found = [];
  while (walk.nextNode()) found.push(walk.currentNode);
  found.forEach(swapText);
}

/** Your character's body ('f' or 'm'): faces about you show her or him. */
export function setMyForm(form) {
  if (document.documentElement.dataset.form === form) return;
  document.documentElement.dataset.form = form;
  for (const img of document.querySelectorAll('img[data-face]')) img.src = src(img.dataset.face, formAt(img));
}

/** Loads the drawn icons and keeps swapping emojis for them from now on. */
export async function startIcons() {
  if (!FIND) return;
  try {
    const text = await (await fetch(new URL('../assets/icons.svg', import.meta.url))).text();
    const box = document.createElement('div');
    box.hidden = true; box.innerHTML = text; // (our own file)
    document.body.prepend(box);
  } catch { return; } // offline with nothing cached: emojis it is
  swapIn(document.body);
  new MutationObserver((changes) => {
    for (const c of changes) {
      if (c.type === 'characterData') swapText(c.target);
      else c.addedNodes.forEach(swapIn);
    }
  }).observe(document.body, { childList: true, characterData: true, subtree: true });
}
