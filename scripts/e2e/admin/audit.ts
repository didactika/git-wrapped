/** Automatic checks of what is on screen: names of the controls, sideways scroll, touch targets and the rest. */
import type { CdpSession, Page } from '../../utils/playwright.types.ts';
import { bad } from './config.ts';

const NAMED = new Set([
  'button',
  'link',
  'checkbox',
  'switch',
  'radio',
  'combobox',
  'textbox',
  'searchbox',
  'spinbutton',
  'slider',
  'listbox',
  'tab',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
]);
/** Controls without an accessible name, read from the accessibility tree: text hidden by width no longer names anything. */
/**
 * The accessibility tree of the page. Chromium sometimes never answers this call on the story player (#/wrapped), and the
 * walk stayed there for good. The cause is not known: the call has a time limit, and running out of it is reported.
 */
async function axTree(cdp: CdpSession, ms = 30000): Promise<any> {
  let timer;
  const limit = new Promise((done) => {
    timer = setTimeout(() => done(null), ms);
  });
  const tree = await Promise.race([cdp.send('Accessibility.getFullAXTree'), limit]);
  clearTimeout(timer);
  return tree;
}

export async function nameless(page: Page): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page);
  const tree = await axTree(cdp);
  if (!tree) {
    cdp.detach().catch(() => {});
    return [`no accessibility tree after 30 s at ${page.url()}: the names of its controls stay unchecked`];
  }
  const { nodes } = tree;
  const out = [];
  for (const n of nodes) {
    if (n.ignored || !NAMED.has(n.role?.value) || String(n.name?.value || '').trim()) continue;
    const { node } = await cdp
      .send('DOM.describeNode', { backendNodeId: n.backendDOMNodeId })
      .catch(() => ({ node: null }));
    const a = node?.attributes || [];
    const cls = a.indexOf('class');
    out.push(
      `control without accessible name:  ${n.role.value} ${node ? node.localName : '?'}${cls < 0 ? '' : '.' + a[cls + 1].trim().replace(/\s+/g, '.')}`,
    );
  }
  await cdp.detach();
  return out;
}

/** Automatic checks of what is on screen. */
export async function audit(page: Page, where: string, w: number): Promise<void> {
  const r = await page.evaluate((narrow) => {
    const out = [];
    const de = document.documentElement;
    if (de.scrollWidth > de.clientWidth + 1)
      out.push(`horizontal scroll of the page (${de.scrollWidth} > ${de.clientWidth})`);
    const name = (el: Element) =>
      `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}`;
    const vis = (el: Element) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
    };
    const scope =
      document.querySelector<HTMLElement>('.modal, .drawer') ||
      document.querySelector<HTMLElement>('.adm') ||
      document.body;
    // a dialog or a panel never leaves the screen
    for (const el of document.querySelectorAll<HTMLElement>('.modal, .drawer')) {
      const b = el.getBoundingClientRect();
      if (b.left < -1 || b.right > de.clientWidth + 1)
        out.push(`${name(el)} leaves the screen (${Math.round(b.left)}..${Math.round(b.right)} of ${de.clientWidth})`);
    }
    // controls that are not the 44 px of a finger on narrow screens
    if (narrow) {
      const seen = new Set();
      for (const el of scope.querySelectorAll<HTMLElement>(
        'button, a.btn, a.snav-link, select, input:not([type=hidden]), .chip, .nav-link, [role=tab], [role=menuitem], .more-link, .bnav-link, summary',
      )) {
        if (!vis(el)) continue;
        if (el.closest('thead') && el.closest('thead')!.getBoundingClientRect().width < 3) continue;
        if (
          el.closest('.sr') ||
          el.classList.contains('sr') ||
          (getComputedStyle(el).position === 'absolute' && el.getBoundingClientRect().width < 3)
        )
          continue;
        const r = el.getBoundingClientRect();
        const box = el.matches('input[type=checkbox],input[type=radio]')
          ? (el.closest('label,td,th') || el).getBoundingClientRect()
          : r;
        if (
          (box.height < 43.5 || box.width < 43.5) &&
          !el.matches(
            '[data-region=tokens] .badge .btn, [data-region=tokens] input, .radio-card input, .switch input, .search-box input',
          )
        ) {
          const k = name(el) + (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 18);
          if (!seen.has(k)) {
            seen.add(k);
            out.push(
              `small touch target ${Math.round(box.width)}x${Math.round(box.height)}: ${name(el)} “${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 24)}”`,
            );
          }
        }
      }
    }
    // buttons, chips and switches of one group never touch: at least 6 px between neighbours, sideways and when they wrap
    const tight = new Set();
    for (const parent of [
      ...scope.querySelectorAll<HTMLElement>('*'),
      ...document.querySelectorAll<HTMLElement>('.topbar, .topbar *'),
    ]) {
      if (
        parent.matches(
          '.btn-group, .nav-tabs, .bnav, .dtable-sort, thead, .th-sort, .snav, .snav-group, .more-list, .crumbs, .stepper, [data-region=tokens], .pager, .menu-list, .menu-pop, .dropdown-menu',
        )
      )
        continue;
      const kids = [...parent.children].filter(
        (k) => k.matches('button, a.btn, .chip, .switch, .menu > button') && vis(k),
      );
      for (let i = 0; i < kids.length; i++)
        for (let j = i + 1; j < kids.length; j++) {
          const a = kids[i].getBoundingClientRect(),
            b = kids[j].getBoundingClientRect();
          const dx = Math.max(a.left - b.right, b.left - a.right),
            dy = Math.max(a.top - b.bottom, b.top - a.bottom);
          const sameRow = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.min(a.height, b.height) / 2;
          const sameCol = Math.min(a.right, b.right) - Math.max(a.left, b.left) > Math.min(a.width, b.width) / 2;
          if ((sameRow && dx < 5.5) || (sameCol && !sameRow && dy < 5.5 && !kids[i].matches('.switch')))
            tight.add(
              `${name(parent)}: “${(kids[i].getAttribute('aria-label') || kids[i].textContent || '').trim().slice(0, 18)}” and “${(kids[j].getAttribute('aria-label') || kids[j].textContent || '').trim().slice(0, 18)}” (${Math.round(sameRow ? dx : dy)} px)`,
            );
        }
    }
    for (const t of tight) out.push(`buttons touching ${t}`);
    // boxes whose content spills out sideways
    for (const el of scope.querySelectorAll<HTMLElement>(
      '.card, .kpi, .rule, .pcard, .source, .modal, .drawer, .radio-card, .changes li, .listing li, .runs li, .toolbar',
    )) {
      if (!vis(el)) continue;
      const s = getComputedStyle(el);
      if (el.scrollWidth > el.clientWidth + 2 && !/auto|scroll|hidden/.test(s.overflowX))
        out.push(`overflows ${name(el)} (${el.scrollWidth} > ${el.clientWidth})`);
    }
    for (const el of scope.querySelectorAll<HTMLElement>('button, a.btn'))
      if (vis(el) && !(el.getAttribute('aria-label') || el.textContent || el.title || '').trim())
        out.push(`button without a name: ${name(el)}`);
    for (const el of scope.querySelectorAll<HTMLElement>('img:not([alt])')) out.push('image without alt');
    // Duplicate ids break labels.
    const ids = new Map();
    for (const el of document.querySelectorAll<HTMLElement>('[id]')) ids.set(el.id, (ids.get(el.id) || 0) + 1);
    for (const [id, n] of ids) if (n > 1) out.push(`repeated id: ${id}`);
    return out;
  }, w < 768);
  if (w === 360) for (const m of await nameless(page)) r.push(m);
  for (const m of r) bad(where, m);
  const csp = await page.evaluate(() => window.__csp || []);
  for (const c of csp) bad(where, `CSP: ${c}`);
  await page.evaluate(() => {
    window.__csp = [];
  });
}
