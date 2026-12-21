/** The shared header, side menu and footer, rendered into every page. */
import { api } from './api.js';
import { GROUPS } from './catalogue.js';
import { isHardMode, setHardMode } from './hardmode.js';
import { h, toast } from './ui.js';
import { isXrayOn, setXray } from './xray.js';

const THEME_KEY = 'testlab.theme';

const darkQuery = matchMedia('(prefers-color-scheme: dark)');
let themeSwitch;

export function isDark() {
  const chosen = document.documentElement.dataset.theme;
  if (chosen) return chosen === 'dark';
  return darkQuery.matches;
}

/** The saved choice: 'light', 'dark', or 'system' when none is saved. */
export function themeChoice() {
  const chosen = document.documentElement.dataset.theme;
  return chosen === 'light' || chosen === 'dark' ? chosen : 'system';
}

/**
 * Sets the theme to 'light', 'dark' or 'system' (follow the operating system), saves it, keeps
 * the header's Dark theme switch in step and fires `testlab:themechange` on the document.
 */
export function setTheme(choice) {
  if (choice === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = choice;
  try {
    if (choice === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Storage blocked: the theme still changes for this page.
  }
  syncThemeSwitch();
}

function syncThemeSwitch() {
  themeSwitch?.setAttribute('aria-checked', String(isDark()));
  document.dispatchEvent(new CustomEvent('testlab:themechange'));
}

// Following the system: a change there (or an emulated one in a test) changes the page too.
darkQuery.addEventListener('change', () => {
  if (themeChoice() === 'system') syncThemeSwitch();
});

/** An on/off switch: a button with role="switch" whose state is aria-checked. */
function switchButton({ label, testid, checked, onChange }) {
  const button = h(
    'button',
    {
      type: 'button',
      role: 'switch',
      class: 'switch',
      'aria-checked': String(checked),
      dataset: { testid },
      on: {
        click: () => {
          const next = button.getAttribute('aria-checked') !== 'true';
          button.setAttribute('aria-checked', String(next));
          onChange(next);
        },
      },
    },
    h(
      'span',
      { class: 'switch-track', 'aria-hidden': 'true' },
      h('span', { class: 'switch-thumb' }),
    ),
    h('span', { class: 'switch-label' }, label),
  );
  return button;
}

/** The brand mark: a dashed selection box around a solid square (an inspected element). */
function brandMark() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'brand-mark');
  svg.innerHTML =
    '<rect x="1.5" y="1.5" width="21" height="21" rx="2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 2.2"/>' +
    '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor"/>';
  return svg;
}

function navLink(href, text, testid) {
  const here = location.pathname === href || (href === '/' && location.pathname === '/index.html');
  return h(
    'li',
    {},
    h('a', { href, dataset: { testid }, 'aria-current': here ? 'page' : null }, text),
  );
}

function renderHeader() {
  const hard = isHardMode();
  const band = hard
    ? h(
        'div',
        { class: 'hard-band', dataset: { testid: 'hard-mode-banner' } },
        h(
          'div',
          { class: 'wrap hard-band-inner' },
          h(
            'p',
            {},
            h('strong', {}, 'Hard mode is on. '),
            'Test IDs are removed, and every id and class gets a new random name on each load.',
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-small btn-on-hazard',
              dataset: { testid: 'hard-mode-off' },
              on: { click: () => setHardMode(false) },
            },
            'Turn off Hard mode',
          ),
        ),
      )
    : null;

  return h(
    'header',
    { class: 'site-header' },
    band,
    h(
      'div',
      { class: 'wrap site-bar' },
      h(
        'a',
        { href: '/', class: 'brand', dataset: { testid: 'nav-home' } },
        brandMark(),
        'TestLab',
      ),
      h(
        'nav',
        { class: 'site-nav', 'aria-label': 'Main' },
        h(
          'ul',
          {},
          navLink('/#pages', 'Pages', 'nav-pages'),
          navLink('/api-docs', 'API docs', 'nav-api-docs'),
        ),
      ),
      h(
        'div',
        { class: 'site-switches', role: 'group', 'aria-label': 'View options' },
        switchButton({
          label: 'Show test IDs',
          testid: 'show-testids-toggle',
          checked: isXrayOn(),
          onChange: setXray,
        }),
        switchButton({
          label: 'Hard mode',
          testid: 'hard-mode-toggle',
          checked: hard,
          onChange: setHardMode,
        }),
        (themeSwitch = switchButton({
          label: 'Dark theme',
          testid: 'theme-toggle',
          checked: isDark(),
          onChange: (dark) => setTheme(dark ? 'dark' : 'light'),
        })),
      ),
    ),
  );
}

/** One page in the side menu, with its related pages nested under it. */
function sideNavItem({ slug, title, related = [] }) {
  const href = `/pages/${slug}.html`;
  return h(
    'li',
    {},
    h(
      'a',
      {
        href,
        dataset: { testid: `side-nav-${slug}` },
        'aria-current': location.pathname === href ? 'page' : null,
      },
      title,
    ),
    related.length > 0 && h('ul', {}, related.map(sideNavItem)),
  );
}

/** A button that shows and hides the element with id `controls`; the state is aria-expanded. */
function disclosureButton({ label, className, testid, controls, open = false, onToggle }) {
  const button = h(
    'button',
    {
      type: 'button',
      class: className,
      'aria-expanded': String(open),
      'aria-controls': controls,
      dataset: { testid },
      on: {
        click: () => {
          const next = button.getAttribute('aria-expanded') !== 'true';
          button.setAttribute('aria-expanded', String(next));
          onToggle?.(next);
        },
      },
    },
    label,
  );
  return button;
}

/** One section of the side menu. Its pages are hidden until its button is clicked. */
function sideNavGroup(group) {
  const pages = group.pages.filter((page) => page.built);
  const listId = `side-nav-pages-${group.key}`;
  const list = h('ul', { id: listId, 'aria-label': group.title }, pages.map(sideNavItem));
  // The section of the page you are on starts open.
  const open = list.querySelector('[aria-current]') !== null;
  list.hidden = !open;
  return h(
    'div',
    { class: 'side-nav-group', dataset: { group: group.key } },
    disclosureButton({
      label: group.title,
      className: 'side-nav-title',
      testid: `side-nav-group-${group.key}`,
      controls: listId,
      open,
      onToggle: (next) => {
        list.hidden = !next;
      },
    }),
    list,
  );
}

/**
 * The menu of every page, by section, left of the content. On narrower screens it sits above
 * the content, folded behind its "All pages" button (the CSS reads the button's aria-expanded).
 */
function renderSideNav() {
  return h(
    'nav',
    { class: 'side-nav', 'aria-label': 'All pages', dataset: { testid: 'side-nav' } },
    disclosureButton({
      label: 'All pages',
      className: 'side-nav-toggle',
      testid: 'side-nav-toggle',
      controls: 'side-nav-list',
    }),
    h('p', { class: 'side-nav-heading', dataset: { testid: 'side-nav-heading' } }, 'Menu'),
    h('div', { class: 'side-nav-list', id: 'side-nav-list' }, GROUPS.map(sideNavGroup)),
  );
}

/** Lets keyboard users jump over the header and the side menu. */
function renderSkipLink(main) {
  main.id ||= 'main-content';
  main.tabIndex = -1;
  return h(
    'a',
    { href: `#${main.id}`, class: 'skip-link', dataset: { testid: 'skip-link' } },
    'Skip to content',
  );
}

/** Scrolls the menu itself, never the page, so the current page's link is in view. */
function revealCurrent(nav) {
  const current = nav.querySelector('[aria-current]');
  if (!current) return;
  const overflow = current.getBoundingClientRect().bottom - nav.getBoundingClientRect().bottom;
  if (overflow > 0) nav.scrollTop = overflow + nav.clientHeight / 2;
}

function renderFooter() {
  const version = h('span', { dataset: { testid: 'footer-version' } }, 'Server version unknown');
  api
    .get('/api/health')
    .then((health) => {
      version.textContent = `Server ${health.version}`;
    })
    .catch(() => {
      version.textContent = 'Server not reachable';
    });

  const reset = h(
    'button',
    {
      type: 'button',
      class: 'btn btn-quiet',
      dataset: { testid: 'reset-data-button' },
      on: {
        click: async () => {
          reset.disabled = true;
          try {
            await api.post('/api/reset');
            toast('Practice data reset to the seed data.', { tone: 'success' });
          } catch (err) {
            toast(`Could not reset the data: ${err.message}`, { tone: 'error' });
          } finally {
            reset.disabled = false;
          }
        },
      },
    },
    'Reset practice data',
  );

  return h(
    'footer',
    { class: 'site-footer' },
    h(
      'div',
      { class: 'wrap site-footer-inner' },
      h(
        'p',
        { class: 'site-footer-note' },
        'TestLab is a practice site. Its users, products and orders are made up, and resetting brings them back exactly as they were.',
      ),
      h(
        'ul',
        { class: 'site-footer-links' },
        h(
          'li',
          {},
          h('a', { href: '/api-docs', dataset: { testid: 'footer-api-docs' } }, 'API docs'),
        ),
        h(
          'li',
          {},
          h(
            'a',
            { href: '/api-docs/openapi.yaml', dataset: { testid: 'footer-openapi' } },
            'OpenAPI spec',
          ),
        ),
        h('li', {}, version),
      ),
      reset,
    ),
  );
}

/**
 * Replaces `<div data-slot="header">` and `<div data-slot="footer">` with the real thing, and
 * puts the side menu between the header and `<main>`.
 */
export function renderLayout() {
  document.querySelector('[data-slot="header"]')?.replaceWith(renderHeader());
  const main = document.querySelector('main');
  if (main) {
    const nav = renderSideNav();
    main.before(nav);
    document.body.prepend(renderSkipLink(main));
    revealCurrent(nav);
  }
  document.querySelector('[data-slot="footer"]')?.replaceWith(renderFooter());
}
