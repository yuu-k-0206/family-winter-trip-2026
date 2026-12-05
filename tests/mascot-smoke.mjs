import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const pages = ['index', 'hotel', 'schedule', 'budget', 'packing', 'stamps'];
const scripts = [
  'mascot-dialogues.js?v=1.5.3', 'mascot-conversation.js?v=1.5.3',
  'mascot-scenes.js?v=1.7.0', 'mascot-roam.js?v=1.7.0', 'mascot-play-view.js?v=1.7.0',
  'mascot-hide.js?v=1.7.0', 'mascot-hide-together.js?v=1.7.0',
  'mascot-play.js?v=1.7.0', 'mascot.js?v=1.7.0'
];
const styles = ['mascot.css', 'mascot-play.css', 'mascot-hide.css', 'mascot-hide-together.css'];
for (const page of pages) {
  const html = readFileSync(new URL('../' + page + '.html', import.meta.url), 'utf8');
  const loadedScripts = [...html.matchAll(/<script defer src="(mascot[^"]+)"/g)].map(match => match[1]);
  const loadedStyles = [...html.matchAll(/<link rel="stylesheet" href="(mascot[^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(loadedScripts, scripts, page + ' loads the versioned controllers once, before initialization');
  assert.deepEqual(loadedStyles, styles.map(name => name + '?v=1.7.0'), page + ' loads the matching mascot styles');
}
const guide = readFileSync(new URL('../guide.html', import.meta.url), 'utf8');
assert.doesNotMatch(guide, /(?:src|href)="mascot[^"]+\.(?:js|css)/, 'printable guide stays independent of the playground');

const source = readFileSync(new URL('../mascot.js', import.meta.url), 'utf8');
const mascotCss = readFileSync(new URL('../mascot.css', import.meta.url), 'utf8');
assert.match(mascotCss, /trip-mascot-swing-a/);
assert.match(mascotCss, /trip-mascot-swing-b/);
assert.match(mascotCss, /trip-scene-glance-boy/);
assert.match(mascotCss, /trip-scene-poke-arm/);
assert.match(mascotCss, /trip-scene-cheer-girl/);
assert.doesNotMatch(mascotCss, /trip-mascot-walk|--trip-mascot-frames/, 'sliding sprite must not return');
function initialize({ observer = true, navPresent = true, hidden = false } = {}) {
  let navHeight = 104;
  const appended = [];
  const documentEvents = {};
  const windowEvents = {};
  let observed;
  let observedBox;
  let resizeObserverCallback;
  const nav = { getBoundingClientRect: () => ({ height: navHeight }) };
  const doc = {
    hidden,
    body: { append: element => appended.push(element) },
    querySelector: selector => selector === '.bottom-nav' ? (navPresent ? nav : null) : appended[0] || null,
    createElement: tag => ({
      tag, children: [], attributes: {}, properties: {}, classes: new Set(),
      append(child) { this.children.push(child); },
      setAttribute(name, value) { this.attributes[name] = value; },
      style: { setProperty(name, value) { appended[0].properties[name] = value; } },
      classList: { toggle(name, enabled) { if (enabled) appended[0].classes.add(name); else appended[0].classes.delete(name); } }
    }),
    addEventListener: (name, callback) => { documentEvents[name] = callback; }
  };
  const window = { addEventListener: (name, callback) => { windowEvents[name] = callback; } };
  class Observer {
    constructor(callback) { resizeObserverCallback = callback; }
    observe(element, options) { observed = element; observedBox = options.box; }
  }
  if (observer) window.ResizeObserver = Observer;
  const context = { document: doc, window, ResizeObserver: Observer };
  runInNewContext(source, context);
  const mascot = appended[0];
  assert.equal(mascot.attributes['aria-hidden'], undefined);
  assert.equal(mascot.children[0].attributes['aria-hidden'], 'true');
  assert.match(mascot.children[0].innerHTML, /mascot-character--boy/);
  assert.match(mascot.children[0].innerHTML, /mascot-character--girl/);
  assert.match(mascot.children[0].innerHTML, /mascot-actor--girl/);
  assert.match(mascot.children[0].innerHTML, /mascot-eyes--boy/);
  assert.ok(!mascot.children[0].innerHTML.includes('translate(128'), 'no sprite-sheet traverse');
  assert.equal(mascot.properties['--trip-mascot-nav-height'], navPresent ? '104px' : '0px');
  if (observer && navPresent) {
    assert.equal(observed, nav);
    assert.equal(observedBox, 'border-box', 'safe-area padding must trigger repositioning');
    navHeight = 124;
    resizeObserverCallback();
    assert.equal(mascot.properties['--trip-mascot-nav-height'], '124px');
  }
  navHeight = 70;
  windowEvents.resize();
  assert.equal(mascot.properties['--trip-mascot-nav-height'], navPresent ? '70px' : '0px');
  doc.hidden = true;
  documentEvents.visibilitychange();
  assert.ok(mascot.classes.has('is-paused'));
  doc.hidden = false;
  documentEvents.visibilitychange();
  assert.ok(!mascot.classes.has('is-paused'));
  runInNewContext(source, context);
  assert.equal(appended.length, 1, 'duplicate initializer must not duplicate decoration');
}
initialize();
initialize({ observer: false });
initialize({ navPresent: false });
initialize({ hidden: true });
console.log('PASS: six mascot pages, printable guide, navigation resize and fallback, hidden-tab pause, decorative semantics, duplicate initialization');
