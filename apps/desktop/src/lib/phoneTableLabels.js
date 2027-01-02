import { PHONE_MEDIA_QUERY } from '../hooks/useIsPhone.js';

const BLANK = new Set(['', '—', '-', '–']);
const TITLES = new Set(['name', 'product', 'product name', 'item', 'customer name', 'title']);
const ACTIONS = new Set(['action', 'actions']);

function roleOf(td, label, isFirstTitle) {
  const key = label.toLowerCase();
  if (ACTIONS.has(key)) return 'actions';
  if (key === '#' || (!label && td.querySelector('[draggable="true"]'))) return 'hide';
  if (isFirstTitle && TITLES.has(key)) return 'title';
  return td.querySelectorAll('select').length > 1 ? 'wide' : '';
}

/** Headings are split over lines without spaces between them ("Taxable" / "Rent"). */
function headingText(th) {
  const words = [];
  const walker = document.createTreeWalker(th, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) words.push(walker.currentNode.textContent.trim());
  return words.filter(Boolean).join(' ');
}

/** Writes each cell's column heading on the cell, which index.css shows once the row is a card. */
export function labelPhoneTable(table) {
  const heads = [];
  for (const th of table.tHead?.rows?.[0]?.cells || []) {
    const text = headingText(th);
    for (let i = 0; i < (th.colSpan || 1); i += 1) heads.push(text);
  }
  for (const body of table.tBodies) {
    for (const tr of body.rows) {
      let at = 0;
      let titled = false;
      for (const td of tr.cells) {
        const span = td.colSpan || 1;
        const label = span > 1 ? '' : heads[at] || '';
        if (td.dataset.label !== label) td.dataset.label = label;
        const role = roleOf(td, label, !titled);
        if (role === 'title') titled = true;
        if ((td.dataset.phone || '') !== role) td.dataset.phone = role;
        const blank =
          span === 1 &&
          BLANK.has(td.textContent.trim()) &&
          !td.querySelector('input,select,textarea,button,a,img,svg');
        if (blank !== 'blank' in td.dataset) {
          if (blank) td.dataset.blank = '';
          else delete td.dataset.blank;
        }
        at += span;
      }
    }
  }
}

/**
 * Keeps tables marked `phone-cards` labelled while the app runs on a phone. Only data attributes
 * are written, which React does not manage, and nothing runs on tablet or desktop.
 * @returns {() => void} stop
 */
export function watchPhoneTables(root = document.body) {
  const media = window.matchMedia(PHONE_MEDIA_QUERY);
  let frame = 0;
  const run = () => {
    frame = 0;
    root.querySelectorAll('table.phone-cards').forEach(labelPhoneTable);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(run);
  };
  const observer = new MutationObserver(schedule);
  const sync = () => {
    observer.disconnect();
    if (!media.matches) return;
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    schedule();
  };
  media.addEventListener('change', sync);
  sync();
  return () => {
    media.removeEventListener('change', sync);
    observer.disconnect();
    if (frame) cancelAnimationFrame(frame);
  };
}
