/* DOM and artwork for the optional playground. Original mascot artwork is cloned unchanged. */
(() => {
  'use strict';
  let instance = 0;
  const svg = (body, viewBox = '0 0 32 32') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" aria-hidden="true" focusable="false">${body}</svg>`;
  const stroke = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
  const icons = Object.freeze({
    grab: svg(`<g ${stroke}><path d="M11 17V9a2 2 0 0 1 4 0v6-9a2 2 0 0 1 4 0v9-6a2 2 0 0 1 4 0v7-3a2 2 0 0 1 4 0v7c0 6-3 9-8 9h-1c-4 0-6-2-8-5l-5-7a2.4 2.4 0 0 1 3.6-3.2L11 17Z"/><path d="M3 7V3m-2 2h4"/></g>`),
    scene: svg(`<g ${stroke}><path d="M9 13v7m14-7v7M4 17l5-4 5 4m4 0 5-4 5 4M9 20l-4 8m4-8 4 8m10-8-4 8m4-8 4 8"/><circle cx="9" cy="7" r="3"/><circle cx="23" cy="7" r="3"/><path d="m15 3 1-2 1 2m-2 7 1 2 1-2"/></g>`),
    snow: svg(`<g ${stroke}><circle cx="16" cy="18" r="10"/><path d="M11 15c1-3 3-4 6-4M4 4l2 2m20-2-2 2M3 13H1m28 1h2"/></g><circle cx="21" cy="24" r="1" fill="currentColor"/>`),
    follow: svg(`<g fill="currentColor"><ellipse cx="10" cy="19" rx="3.7" ry="5.7" transform="rotate(-20 10 19)"/><ellipse cx="22" cy="12" rx="3.7" ry="5.7" transform="rotate(20 22 12)"/><circle cx="6" cy="10" r="2"/><circle cx="10" cy="8" r="1.6"/><circle cx="22" cy="3" r="1.6"/><circle cx="26" cy="5" r="1.8"/></g><path d="m21 27 3 2 5-5" ${stroke}/>`),
    hide: svg(`<g ${stroke}><path d="M3 25v-8l5-6 4 6v8M20 25V15l5-7 5 7v10M3 25h27"/><path d="M11 19c1-6 8-6 10 0"/><path d="M14 20h.1m4 0h.1" stroke-width="3"/><path d="M17 3v3m-6-1 2 2m9-2-2 2"/></g>`),
    props: svg(`<g ${stroke}><path d="M5 15h22v13H5zM11 15v-4h10v4M5 20h22M13 19v3h6v-3M9 9V3l8 3-8 3M25 4l-3 5"/></g>`),
    reset: svg(`<g ${stroke}><path d="M7 11a10 10 0 1 1-1 9M7 11V4m0 7h7"/></g>`),
    flag: svg(`<g ${stroke}><path d="M9 29V3l17 4-17 7"/></g><path d="m11 5 10 2-10 4Z" fill="currentColor" opacity=".35"/>`),
    pinwheel: svg(`<g ${stroke}><path d="M16 16v14"/><path d="M16 16 6 12l4-9 6 13 4-13 9 5-13 8 12 3-4 9-8-12-4 12-9-5 13-7Z"/></g><circle cx="16" cy="16" r="2" fill="currentColor"/>`),
    shovel: svg(`<g ${stroke}><path d="M11 3h10v4a5 5 0 0 1-10 0V3Zm5 9v8M10 20h12v5a6 6 0 0 1-12 0v-5Z"/></g>`),
    none: svg(`<g ${stroke}><path d="M11 17V9a2 2 0 0 1 4 0v6-9a2 2 0 0 1 4 0v9-6a2 2 0 0 1 4 0v7-3a2 2 0 0 1 4 0v7c0 6-3 9-8 9h-1c-4 0-6-2-8-5l-5-7a2.4 2.4 0 0 1 3.6-3.2L11 17Z"/></g>`)
  });
  const propMarkup = Object.freeze({
    none: '',
    flag: svg('<path d="M8 3v48" fill="none" stroke="#805d45" stroke-width="3" stroke-linecap="round"/><path class="mp-flag-fabric" d="m9 5 23 4-7 7 5 8-21-4Z" fill="#d9aa57"/><path d="m13 9 11 2-4 5-7-2Z" fill="#fff4ce"/>', '0 0 40 56'),
    pinwheel: svg('<path d="M21 20v32" stroke="#805d45" stroke-width="3"/><g class="mp-pinwheel-head"><path d="m21 20-15-5 6-13 9 18Z" fill="#6aadb1"/><path d="m21 20 5-18 12 7-17 11Z" fill="#d7a653"/><path d="m21 20 17 5-7 13-10-18Z" fill="#c77a8f"/><path d="m21 20-5 18-13-7 18-11Z" fill="#86ab80"/><circle cx="21" cy="20" r="3" fill="#fff8df"/></g>', '0 0 42 56'),
    shovel: svg('<path d="M15 3h13v5a6.5 6.5 0 0 1-13 0V3Z" fill="none" stroke="#b18b60" stroke-width="3"/><path d="M21.5 15v22" stroke="#b18b60" stroke-width="3"/><path d="M12 33h19v11c0 13-19 13-19 0V33Z" fill="#679ca9"/><path d="M16 36h4v12h-4Z" fill="#a7cbd1"/>', '0 0 42 56')
  });

  const snowmanMarkup = svg('<ellipse cx="45" cy="104" rx="36" ry="7" fill="#abc5c6" opacity=".32"/><circle cx="45" cy="77" r="28" fill="#fff" stroke="#d0e0df" stroke-width="2"/><circle cx="45" cy="36" r="20" fill="#fff" stroke="#d0e0df" stroke-width="2"/><path d="M26 51h39v8H26zM53 56h10v17H53z" fill="#be7388"/><path d="M30 7h30v17H30zM23 23h44v6H23z" fill="#3a6570"/><circle cx="38" cy="36" r="2" fill="#374d55"/><circle cx="51" cy="36" r="2" fill="#374d55"/><path d="m45 40 13 3-13 3Z" fill="#d99b5b"/><path d="M39 48q6 4 12 0" fill="none" stroke="#58747a" stroke-width="2"/><circle cx="45" cy="73" r="2.6" fill="#72878a"/><circle cx="45" cy="86" r="2.6" fill="#72878a"/><path d="m17 72-13-9m66 9 14-11" stroke="#9a7b5d" stroke-width="3" stroke-linecap="round"/>', '0 0 90 112');
  const coverArt = [
    svg('<ellipse cx="45" cy="105" rx="38" ry="7" fill="#bfd4d3"/><path d="M40 78h10v27H40z" fill="#9a8060"/><path d="m45 6 23 31H57l23 32H65l22 28H3l22-28H10l23-32H22Z" fill="#659087"/><path d="m45 6 16 22H29Zm0 27 24 30H21Zm0 32 30 26H15Z" fill="#f6fbf7"/>', '0 0 90 112'),
    snowmanMarkup,
    svg('<ellipse cx="45" cy="103" rx="39" ry="7" fill="#bfd4d3"/><path d="M3 104c0-23 15-39 32-39 8-23 37-16 39 4 11 3 15 15 14 35Z" fill="#fff" stroke="#cee0de" stroke-width="2"/><path d="M15 85c4-7 10-10 16-9m18-11c6-4 13 0 15 6" fill="none" stroke="#dbe9e5" stroke-width="3" stroke-linecap="round"/>', '0 0 90 112'),
    svg('<ellipse cx="45" cy="105" rx="40" ry="7" fill="#bfd4d3"/><path d="M17 43h56v59H17z" fill="#bc9672"/><path d="M17 61h56M17 79h56M17 95h56" stroke="#997751" stroke-width="2"/><path d="m4 45 41-35 41 35Z" fill="#587983"/><path d="m4 45 41-35 41 35-7 5-34-28L11 50Z" fill="#fff"/><path d="M36 65h19v37H36z" fill="#6b655c"/><path d="M22 54h13v15H22zM57 54h11v15H57z" fill="#f5dca1"/><circle cx="50" cy="84" r="1.5" fill="#e7c793"/>', '0 0 90 112')
  ];

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(className, text) {
    const node = element('button', className, text);
    node.type = 'button';
    return node;
  }
  function iconButton(className, icon, label) {
    const node = button(className);
    node.innerHTML = icon;
    node.append(element('span', '', label));
    return node;
  }
  function clonePerson(sprite, who, prefix) {
    const original = sprite?.querySelector('svg');
    if (!original) throw new Error('Playground needs the original mascot SVG');
    const clone = original.cloneNode(true);
    const ids = new Map();
    clone.querySelectorAll('[id]').forEach(node => {
      const old = node.id;
      ids.set(old, prefix + old);
      node.id = prefix + old;
    });
    for (const node of [clone, ...clone.querySelectorAll('*')]) {
      for (const attr of [...node.attributes]) {
        let value = attr.value;
        if ((attr.name === 'href' || attr.name === 'xlink:href') && value.startsWith('#')) {
          value = '#' + (ids.get(value.slice(1)) || value.slice(1));
        }
        value = value.replace(/url\(#([^)]*)\)/g, (match, id) => ids.has(id) ? `url(#${ids.get(id)})` : match);
        if (value !== attr.value) node.setAttribute(attr.name, value);
      }
    }
    clone.querySelector('.mascot-character--' + (who === 'boy' ? 'girl' : 'boy'))?.remove();
    clone.setAttribute('viewBox', who === 'boy' ? '12 0 54 112' : '73 0 54 112');
    clone.removeAttribute('width'); clone.removeAttribute('height');
    clone.setAttribute('aria-hidden', 'true'); clone.setAttribute('focusable', 'false');
    return clone;
  }

  function create({ sprite }) {
    const prefix = 'mp-' + (++instance) + '-';
    const dialog = element('dialog', 'mascot-play');
    dialog.setAttribute('aria-labelledby', 'mascot-play-title');
    dialog.setAttribute('aria-describedby', 'mascot-play-hint');
    const header = element('div', 'mp-header');
    const heading = element('div', 'mp-heading');
    heading.append(element('p', 'mp-eyebrow', 'WINTER PLAYGROUND'));
    const title = element('h2', 'mp-title', 'ふたりのあそびば'); title.id = 'mascot-play-title';
    heading.append(title);
    const close = button('mp-close'); close.setAttribute('aria-label', 'あそびばを閉じる');
    close.innerHTML = svg(`<path d="m9 9 14 14M23 9 9 23" ${stroke}/>`);
    header.append(heading, close);
    const content = element('div', 'mp-content');
    const stage = element('div', 'mp-stage');
    stage.setAttribute('role', 'group'); stage.setAttribute('aria-label', 'ふたりと遊ぶ場所');
    const backdrop = element('div', 'mp-backdrop'); backdrop.setAttribute('aria-hidden', 'true');
    backdrop.innerHTML = svg('<path d="M0 0h600v360H0z" fill="#e6f0ee"/><circle cx="478" cy="64" r="26" fill="#f5dda6"/><path d="m0 206 112-92 79 62 112-97 129 112 91-64 77 72v161H0Z" fill="#c2d9d6"/><path d="m112 114 29 23-22 5-13-10-17 9Zm191-35 35 30-26-5-12 10-17-6-19 7Z" fill="#f6f8ef"/><path d="M0 242c92-65 151 17 252-9 141-39 232-29 348-7v134H0Z" fill="#f8fcf8"/><path d="M0 294c126-50 223 18 346-15 93-24 165-10 254 4v77H0Z" fill="#eaf4ee"/><g fill="#7caaa0"><path d="m40 153 18 31H47l18 32H16l18-32H22Z"/><path d="m544 166 18 31h-11l18 32h-49l18-32h-12Z"/></g><g fill="#fff"><circle cx="64" cy="56" r="3"/><circle cx="168" cy="89" r="2"/><circle cx="245" cy="39" r="3"/><circle cx="383" cy="81" r="2"/><circle cx="548" cy="109" r="3"/></g><g stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M365 28v10m-5-5h10M89 89v8m-4-4h8M205 145v8m-4-4h8"/></g>', '0 0 600 360');
    backdrop.querySelector('svg').setAttribute('preserveAspectRatio', 'xMidYMid slice');
    stage.append(backdrop);
    const footprint = element('div', 'mp-footprint'); footprint.innerHTML = icons.follow;
    footprint.setAttribute('aria-hidden', 'true'); footprint.hidden = true; stage.append(footprint);
    const snowman = element('div', 'mp-snowman'); snowman.innerHTML = snowmanMarkup;
    snowman.setAttribute('aria-hidden', 'true'); snowman.hidden = true; stage.append(snowman);
    const coverLabels = ['木のうしろをさがす', '雪だるまのうしろをさがす', '雪の山のうしろをさがす', '小屋のうしろをさがす'];
    const covers = coverArt.map((art, i) => {
      const cover = button('mp-cover'); cover.dataset.cover = String(i);
      cover.setAttribute('aria-label', coverLabels[i]); cover.innerHTML = art;
      const peek = element('span', 'mp-cover-peek'); peek.setAttribute('aria-hidden', 'true');
      cover.append(peek); cover.hidden = true; stage.append(cover); return cover;
    });
    const actors = ['boy', 'girl'].map(who => {
      const root = button('mp-character'); root.dataset.who = who; root.dataset.action = 'idle';
      root.setAttribute('aria-label', who === 'boy' ? '青い服の子' : 'ピンクの服の子');
      const motion = element('span', 'mp-actor-motion');
      const art = clonePerson(sprite, who, prefix + who + '-');
      const prop = element('span', 'mp-prop'); prop.setAttribute('aria-hidden', 'true');
      const bubble = element('span', 'mp-bubble'); bubble.hidden = true; bubble.setAttribute('aria-hidden', 'true');
      motion.append(art, prop); root.append(motion, bubble); stage.append(root);
      return {root, motion, svg: art, prop, bubble, who};
    });
    const snowball = button('mp-snowball'); snowball.setAttribute('aria-label', '雪玉をころがす');
    snowball.innerHTML = svg('<circle cx="24" cy="24" r="21" fill="#fff" stroke="#c2d8d7" stroke-width="2"/><path d="M12 22c0-6 4-10 10-11" fill="none" stroke="#d9e9e8" stroke-width="3" stroke-linecap="round"/><circle cx="29" cy="33" r="2" fill="#e1eeeb"/>', '0 0 48 48');
    snowball.hidden = true; stage.append(snowball);
    const hint = element('p', 'mp-hint', 'ふたりをつまんで、そっと動かしてみよう'); hint.id = 'mascot-play-hint';
    const toolbar = element('div', 'mp-modes'); toolbar.setAttribute('role', 'group'); toolbar.setAttribute('aria-label', 'あそびをえらぶ');
    const modeDefinitions = [['grab','つまむ'],['scene','しぐさ'],['snow','ゆきだま'],['follow','おいで'],['hide','かくれんぼ'],['props','どうぐ']];
    const modeButtons = modeDefinitions.map(([mode, label]) => {
      const node = iconButton('mp-mode', icons[mode], label); node.dataset.mode = mode;
      node.setAttribute('aria-pressed', String(mode === 'grab')); toolbar.append(node); return node;
    });
    const propTray = element('div', 'mp-prop-tray'); propTray.hidden = true;
    const whoRow = element('div', 'mp-recipient-row'); whoRow.setAttribute('role', 'group'); whoRow.setAttribute('aria-label', '道具をわたす相手');
    whoRow.append(element('span', 'mp-tray-label', 'だれにわたす？'));
    const actorButtons = ['boy','girl'].map(who => {
      const node = button('mp-recipient', who === 'boy' ? '青い服の子' : 'ピンクの服の子');
      node.dataset.who = who; node.setAttribute('aria-pressed', String(who === 'boy'));
      whoRow.append(node); return node;
    });
    const propRow = element('div', 'mp-prop-options'); propRow.setAttribute('role', 'group'); propRow.setAttribute('aria-label', '道具をえらぶ');
    const propButtons = [['none','てぶら'],['flag','はた'],['pinwheel','かざぐるま'],['shovel','スコップ']].map(([prop, label]) => {
      const node = iconButton('mp-prop-option', icons[prop], label); node.dataset.prop = prop;
      node.setAttribute('aria-pressed', String(prop === 'none')); propRow.append(node); return node;
    });
    propTray.append(whoRow, propRow);
    const hideRoles = element('div', 'mp-hide-roles');
    hideRoles.hidden = true;
    hideRoles.setAttribute('role', 'group');
    hideRoles.setAttribute('aria-label', 'かくれんぼの遊び方');
    const hideRoleButtons = [['find', 'ふたりをさがす'], ['hide', 'きみがかくす']].map(([role, label]) => {
      const node = iconButton('mp-recipient', role === 'find' ? icons.hide : icons.grab, label);
      node.dataset.hideRole = role;
      hideRoles.append(node);
      return node;
    });
    const actions = element('div', 'mp-actions');
    const sceneButton = button('mp-action-button', 'もういっかい'); sceneButton.dataset.action = 'scene'; sceneButton.hidden = true;
    const hideButton = button('mp-action-button', 'もういっかい かくれる'); hideButton.dataset.action = 'hide'; hideButton.hidden = true;
    actions.append(sceneButton, hideButton);
    const status = element('p', 'mp-status', '今日はなにしてあそぼう？');
    status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); status.setAttribute('aria-atomic', 'true');
    const footer = element('div', 'mp-footer');
    footer.append(element('span', 'mp-footer-note', 'ふたりと、ゆっくり。'));
    const resetButton = iconButton('mp-reset', icons.reset, 'はじめから'); footer.append(resetButton);
    const stageFrame = element('div', 'mp-stage-frame'); stageFrame.append(stage);
    content.append(hint, toolbar, hideRoles, propTray, actions, status, footer);
    dialog.append(header, stageFrame, content); document.body.append(dialog);
    return {dialog, stage, close, title, status, hint, actors, snowball, snowman, footprint, covers,
      modeButtons, propButtons, actorButtons, sceneButton, hideButton, hideRoles, hideRoleButtons, resetButton, toolbar, propTray, propMarkup};
  }
  window.MASCOT_PLAY_VIEW = Object.freeze({ create, propMarkup });
})();
