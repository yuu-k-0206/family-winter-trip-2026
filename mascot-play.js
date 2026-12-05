/* A self-contained playground. No network, saved data, or travel-page input. */
(() => {
  'use strict';
  const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const clamp = (value, min, max) => Math.max(min, Math.min(Math.max(min, max), finite(value, min)));
  function fitPosition(x, y, width, height, itemWidth, itemHeight, padding = 8) {
    const axis = (value, size, item) => {
      const room = Math.max(0, finite(size) - Math.max(0, finite(item)));
      const inset = Math.min(Math.max(0, finite(padding)), room / 2);
      return clamp(value, inset, room - inset);
    };
    return {x: axis(x, width, itemWidth), y: axis(y, height, itemHeight)};
  }
  function coverLayout(width, height, coverWidth = 72, coverHeight = 88) {
    const w = Math.max(0, finite(width)), h = Math.max(0, finite(height));
    const cw = Math.max(1, finite(coverWidth, 72)), ch = Math.max(1, finite(coverHeight, 88));
    const gap = 8, cols = clamp(Math.floor((w - 8 + gap) / (cw + gap)), 1, 4);
    const rows = Math.ceil(4 / cols);
    return Array.from({length: 4}, (_, i) => {
      const row = Math.floor(i / cols), count = Math.min(cols, 4 - row * cols);
      const left = (w - count * cw - (count - 1) * gap) / 2;
      return fitPosition(left + (i % cols) * (cw + gap), h - 12 - ch - (rows - row - 1) * (ch + 10), w, h, cw, ch, 4);
    });
  }
  function pickHidingSpots(random = Math.random) {
    const sample = () => clamp(random(), 0, .999999);
    const first = Math.floor(sample() * 4);
    const other = [0, 1, 2, 3].filter(index => index !== first);
    return [first, other[Math.floor(sample() * 3)]];
  }
  function snowTarget(startX, deltaX, width, ballSize = 46) {
    const delta = finite(deltaX), travel = Math.abs(delta) < 5 ? 110 : clamp(delta * 2.2, -260, 260);
    return fitPosition(finite(startX) + travel, 0, width, ballSize, ballSize, ballSize, 8).x;
  }
  const lerp = (a, b, t) => finite(a) + (finite(b) - finite(a)) * clamp(t, 0, 1);
  const core = Object.freeze({clamp, fitPosition, coverLayout, pickHidingSpots, snowTarget, lerp});
  window.MASCOT_PLAY_CORE = core;

  const hints = {
    grab: 'ふたりをつまんで、そっと動かしてみよう',
    scene: 'ふたりの小さなおしばい。次はなにをするかな？',
    snow: 'ゆきだまを指でころころ。タップでも転がせるよ',
    follow: '地面をタップして「ここまでおいで！」',
    hide: 'どこにかくれたかな？ 木や雪をタップしてさがそう',
    props: '渡す子と、好きなどうぐをえらんでみよう'
  };
  const sceneNames = {mimic: 'まねっこ、できるかな？', highfive: 'せーの、ハイタッチ！', freeze: 'だるまさんが、ころんだ！', pose: 'ふたりで決めポーズ！', cheer: 'いっしょに、ぴょん！'};

  function create({sprite, suspend = () => {}, resume = () => {}, reduced}) {
    if (!window.MASCOT_PLAY_VIEW || document.querySelector('.mascot-play-launch')) return null;
    const view = window.MASCOT_PLAY_VIEW.create({sprite});
    const propArt = view.propMarkup;
    const {dialog, stage, actors, snowball, snowman, footprint, covers} = view;
    const launch = document.createElement('button');
    launch.type = 'button'; launch.className = 'mascot-play-launch';
    launch.textContent = 'いっしょにあそぶ';
    launch.setAttribute('aria-haspopup', 'dialog');
    launch.setAttribute('aria-controls', dialog.id || 'mascot-play-dialog');
    if (!dialog.id) dialog.id = 'mascot-play-dialog';
    (document.querySelector('.bottom-nav') || document.body).append(launch);
    const inlineLaunch = launch.cloneNode(true);
    inlineLaunch.className = 'mascot-play-launch mp-inline-launch';
    (document.querySelector('.roam-controls') || document.querySelector('footer') || document.body).append(inlineLaunch);
    let opened = false, mode = 'grab', epoch = 0, frame = 0, selected = 0, pointer = null;
    let lastScene = '', hideRole = 'find', snowTurns = 0, lastFocus = null;
    let scrollLock = null, backgroundState = [], lastSize = '';
    const timers = new Set(), jobs = new Map(), props = ['none', 'none'];
    const ball = {x: 0, y: 0};
    const states = actors.map(() => ({x: 0, y: 0}));
    const bubbleSizes = actors.map(() => ({width: 90, height: 32}));
    const reducedMotion = () => Boolean(reduced?.matches);
    const dimensions = () => ({width: stage.clientWidth, height: stage.clientHeight});
    const actorSize = index => ({width: actors[index].root.offsetWidth || 64, height: actors[index].root.offsetHeight || 128});
    const ground = index => Math.max(0, stage.clientHeight - actorSize(index).height - 16);
    const actorPadding = index => props[index] === 'none' ? 8 : 26;
    function actorPosition(index, x, y) {
      const {width, height} = dimensions(), size = actorSize(index);
      const point = fitPosition(x, y, width, height, size.width, size.height);
      point.x = fitPosition(x, y, width, height, size.width, size.height, actorPadding(index)).x;
      return point;
    }
    function positionBubble(index) {
      if (actors[index].bubble.hidden) return;
      const {width, height} = bubbleSizes[index], state = states[index], size = actorSize(index);
      const x = clamp(state.x + (size.width - width) / 2, 4, stage.clientWidth - width - 4);
      const y = clamp(state.y - height - 5, 4, stage.clientHeight - height - 4);
      Object.assign(actors[index].bubble.style, {left: (x - state.x) + 'px', top: (y - state.y) + 'px', bottom: 'auto', transform: 'none'});
    }
    const writeActor = index => {
      const {x, y} = states[index];
      actors[index].root.style.transform = `translate3d(${x}px,${y}px,0)`;
      positionBubble(index);
    };
    function place(index, x, y) {
      Object.assign(states[index], actorPosition(index, x, y));
      writeActor(index);
    }
    function placeBall(x, y) {
      const size = snowball.offsetWidth || 46, {width, height} = dimensions();
      Object.assign(ball, fitPosition(x, y, width, height, size, size, 8));
      snowball.style.transform = `translate3d(${ball.x}px,${ball.y}px,0) rotate(${ball.x * 2}deg)`;
    }
    const action = (index, name) => { actors[index].root.dataset.action = name; };
    const announce = text => { view.status.textContent = text; };
    const hide = window.MASCOT_HIDE.create({stage, actors, covers, layoutCovers, pickHidingSpots,
      place, move, states, actorSize, ground, pairTargets, action, say, announce, later, reducedMotion});
    const reverse = window.MASCOT_HIDE_TOGETHER.create({view, place, ground, actorSize, layoutCovers,
      move, later, say, action, announce, reducedMotion, states});
    function later(callback, delay, token = epoch) {
      const id = setTimeout(() => { timers.delete(id); if (opened && token === epoch) callback(); }, delay);
      timers.add(id); return id;
    }
    function say(index, text, token = epoch) {
      const bubble = actors[index].bubble;
      bubble.textContent = text; bubble.hidden = false;
      bubbleSizes[index] = {width: bubble.offsetWidth || 90, height: bubble.offsetHeight || 32};
      positionBubble(index);
      later(() => { if (bubble.textContent === text) bubble.hidden = true; }, 1800, token);
    }
    function stopJob(key) {
      const job = jobs.get(key);
      if (job) { jobs.delete(key); job.resolve(false); }
    }
    function tick(now) {
      frame = 0;
      if (!opened || document.hidden) return;
      for (const [key, job] of [...jobs]) {
        if (job.token !== epoch) { stopJob(key); continue; }
        const t = clamp((now - job.start) / job.duration, 0, 1), eased = 1 - Math.pow(1 - t, 3);
        job.update(lerp(job.from.x, job.to.x, eased), lerp(job.from.y, job.to.y, eased));
        if (t >= 1) { jobs.delete(key); job.resolve(true); }
      }
      if (jobs.size) frame = requestAnimationFrame(tick);
    }
    function tween(key, from, to, duration, update, token = epoch) {
      stopJob(key);
      if (!opened || token !== epoch) return Promise.resolve(false);
      if (reducedMotion() || duration <= 0) { update(to.x, to.y); return Promise.resolve(true); }
      return new Promise(resolve => {
        jobs.set(key, {from: {...from}, to: {...to}, start: performance.now(), duration, update, token, resolve});
        if (!frame) frame = requestAnimationFrame(tick);
      });
    }
    async function move(index, x, y = ground(index), duration = 600, token = epoch) {
      const to = actorPosition(index, x, y);
      action(index, 'walk');
      const ok = await tween('actor-' + index, states[index], to, duration, (px, py) => place(index, px, py), token);
      if (ok && token === epoch && !pointer) action(index, 'idle');
      return ok;
    }
    function releasePointer() {
      if (!pointer) return;
      const id = pointer.id; pointer = null;
      if (stage.hasPointerCapture?.(id)) stage.releasePointerCapture(id);
    }
    function cancelWork() {
      epoch++;
      if (mode === 'hide') {
        if (reverse.active()) reverse.stop();
        else hide.reset();
      }
      for (const id of timers) clearTimeout(id); timers.clear();
      releasePointer();
      if (frame) cancelAnimationFrame(frame); frame = 0;
      for (const key of [...jobs.keys()]) stopJob(key);
      delete stage.dataset.mascotScene;
      actors.forEach((actor, i) => { actor.bubble.hidden = true; action(i, 'idle'); });
      footprint.hidden = true;
      stage.querySelectorAll('.mp-snow-puff').forEach(node => node.remove());
      return epoch;
    }
    function selectActor(index) {
      selected = index;
      actors.forEach((actor, i) => actor.root.classList.toggle('is-selected', mode === 'props' && i === index));
      view.actorButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.who === actors[index].who)));
      view.propButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.prop === props[index])));
    }
    function resetPositions() {
      const w = stage.clientWidth;
      actors.forEach((actor, i) => { actor.root.hidden = false; place(i, w * (i ? .66 : .26) - actorSize(i).width / 2, ground(i)); });
    }
    function updateControls() {
      stage.dataset.mode = mode;
      view.hint.textContent = hints[mode];
      view.modeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
      view.propTray.hidden = mode !== 'props';
      view.sceneButton.hidden = !['scene', 'props'].includes(mode);
      view.sceneButton.textContent = mode === 'props' ? 'どうぐであそぶ' : 'もういっかい';
      view.hideRoles.hidden = mode !== 'hide';
      view.hideRoleButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.hideRole === hideRole)));
      view.hideButton.hidden = mode !== 'hide' || hideRole !== 'find';
      if (mode === 'hide' && hideRole === 'hide') view.hint.textContent = 'かくす子と、かくれ場所をえらぼう';
      snowball.hidden = mode !== 'snow'; snowman.hidden = true;
      covers.forEach(cover => { cover.hidden = mode !== 'hide'; });
      actors.forEach(actor => { actor.root.tabIndex = mode === 'hide' ? -1 : 0; });
      stage.tabIndex = mode === 'follow' ? 0 : -1;
      stage.setAttribute('aria-label', mode === 'follow' ? 'ふたりと遊ぶ場所。タップで呼ぶ、矢印キーで行き先を選び、エンターで呼ぶ' : 'ふたりと遊ぶ場所');
      selectActor(selected);
    }
    function pairTargets(center) {
      const a = actorSize(0).width, b = actorSize(1).width, total = a + b + 8;
      const left = clamp(center - total / 2, 8, stage.clientWidth - total - 8);
      return [left, left + a + 8];
    }
    async function doScene(scene) {
      const token = cancelWork();
      const choices = Object.keys(sceneNames).filter(name => name !== lastScene);
      const name = scene || choices[Math.floor(Math.random() * choices.length)];
      lastScene = name;
      actors.forEach(actor => { actor.root.hidden = false; });
      const [a, b] = pairTargets(stage.clientWidth / 2);
      announce(sceneNames[name] || 'ふたりのおしばい');
      const arrived = await Promise.all([move(0, a, ground(0), 450, token), move(1, b, ground(1), 550, token)]);
      if (token !== epoch || !arrived.every(Boolean)) return;
      stage.dataset.mascotScene = name;
      if (reducedMotion()) { say(0, 'せーの！', token); say(1, 'やったね！', token); }
      const duration = reducedMotion() ? 500 : (window.MASCOT_SCENES?.durationFor?.(name) || 3000);
      later(() => { delete stage.dataset.mascotScene; announce('もういっかいで、ちがうおしばいも見られるよ'); }, duration + 50, token);
    }
    async function meet(releasedChild, token) {
      if (token !== epoch) return;
      const width = actorSize(0).width, separation = Math.abs(states[0].x - states[1].x);
      if (separation < width * 1.65) {
        const [a, b] = pairTargets((states[0].x + states[1].x + width) / 2);
        await Promise.all([move(0, a, ground(0), 250, token), move(1, b, ground(1), 250, token)]);
        if (token !== epoch) return;
        stage.dataset.mascotScene = 'highfive';
        later(() => { delete stage.dataset.mascotScene; }, reducedMotion() ? 300 : 2850, token);
        announce('ふたりで、ハイタッチ！');
      } else {
        const buddy = 1 - releasedChild;
        action(buddy, 'wave');
        later(() => action(buddy, 'idle'), 900, token);
      }
    }
    function showFootprint(x, y) {
      footprint.hidden = false;
      footprint.style.transform = `translate(${clamp(x - 18, 4, stage.clientWidth - 40)}px,${clamp(y - 18, 4, stage.clientHeight - 40)}px)`;
    }
    let destination = {x: 0, y: 0};
    function follow(x, y) {
      const token = cancelWork();
      destination = {x, y}; showFootprint(x, y);
      const xs = pairTargets(x);
      const targets = states.map((_, i) => actorPosition(i, xs[i], Math.min(ground(i), y - actorSize(i).height + i * 6)));
      const distanceToTap = states.map((state, i) => {
        const size = actorSize(i);
        return Math.hypot(state.x + size.width / 2 - x, state.y + size.height - y);
      });
      const leader = distanceToTap[0] <= distanceToTap[1] ? 0 : 1, buddy = 1 - leader;
      const nearby = targets.every((point, i) => Math.hypot(point.x - states[i].x, point.y - states[i].y) <= actorSize(i).width * 1.15);
      announce(nearby ? 'ちょこっと、そっちへ！' : 'そっちへ、いくよ！');
      move(leader, targets[leader].x, targets[leader].y, nearby ? 210 : 510, token).then(arrived => {
        if (!arrived || token !== epoch) return;
        if (!nearby) action(leader, states[buddy].x < states[leader].x ? 'wait-left' : 'wait-right');
      });
      async function bringBuddy() {
        const arrived = await move(buddy, targets[buddy].x, targets[buddy].y, nearby ? 270 : 800, token);
        if (!arrived || token !== epoch) return;
        action(leader, 'wave'); action(buddy, nearby ? 'wave' : 'cheer');
        say(buddy, nearby ? 'ここだね！' : 'ついた！', token);
        announce('ついたよ！ つぎは、どこにいこう？');
        later(() => { actors.forEach((_, i) => action(i, 'idle')); footprint.hidden = true; }, 1300, token);
      }
      if (reducedMotion()) bringBuddy();
      else later(bringBuddy, nearby ? 75 : 160, token);
    }
    function layoutCovers() {
      const targetWidth = Math.max(44, Math.min(72, Math.floor((stage.clientWidth - 40) / 4)));
      covers.forEach(cover => { cover.style.width = targetWidth + 'px'; cover.style.height = Math.round(targetWidth * 88 / 72) + 'px'; });
      const cw = covers[0].offsetWidth || 72, ch = covers[0].offsetHeight || 88;
      const positions = coverLayout(stage.clientWidth, stage.clientHeight, cw, ch);
      positions.forEach((position, i) => { covers[i].style.transform = `translate(${position.x}px,${position.y}px)`; });
      return positions;
    }
    function startHideRound() {
      if (hideRole === 'hide') reverse.start();
      else hide.start();
    }
    async function rollSnow(delta = 0) {
      if (!opened || mode !== 'snow') return;
      const token = cancelWork();
      const size = snowball.offsetWidth || 46;
      const target = snowTarget(ball.x, delta, stage.clientWidth, size), y = stage.clientHeight - size - 18;
      const catcher = target > stage.clientWidth / 2 ? 1 : 0;
      announce('ころころ……まてまて！');
      const catchX = target + size / 2 - actorSize(catcher).width / 2;
      const arriving = move(catcher, catchX, ground(catcher), 700, token);
      move(1 - catcher, catchX + (catcher ? -80 : 80), ground(1 - catcher), 900, token);
      const rolled = await tween('ball', ball, {x: target, y}, 650, placeBall, token);
      await arriving;
      if (!rolled || token !== epoch) return;
      action(catcher, 'pose'); say(catcher, 'それっ！', token);
      later(async () => {
        const returnX = stage.clientWidth / 2 - size / 2;
        const back = await tween('ball', ball, {x: returnX, y}, 650, placeBall, token);
        if (!back || token !== epoch) return;
        snowTurns++;
        actors.forEach((_, i) => action(i, 'idle'));
        if (snowTurns % 3 === 0) {
          snowman.hidden = false;
          snowman.style.transform = `translate(${stage.clientWidth / 2 - 39}px,${stage.clientHeight - 116}px)`;
          actors.forEach((_, i) => action(i, 'cheer'));
          announce('ゆきだるま、できた！ ふたりでばんざい！');
          later(() => actors.forEach((_, i) => action(i, 'idle')), 1800, token);
        } else announce('ころころ、返ってきた！ もういっかい転がそう');
      }, reducedMotion() ? 150 : 400, token);
    }
    function renderProps() {
      actors.forEach((actor, i) => {
        actor.prop.innerHTML = propArt[props[i]];
        actor.prop.dataset.prop = props[i]; actor.root.dataset.tool = props[i];
      });
      selectActor(selected);
    }
    async function demonstrate() {
      const token = cancelWork(), i = selected, buddy = 1 - i, tool = props[i];
      const name = {flag: 'はた', pinwheel: 'かざぐるま', shovel: 'スコップ', none: 'てぶら'}[tool];
      announce(name + 'で、あそんでみよう！');
      if (tool === 'none') { action(i, 'wave'); action(buddy, 'wave'); say(i, 'やっほー！', token); }
      else if (tool === 'shovel') {
        action(i, 'dig'); action(buddy, 'mimic'); say(i, 'よいしょ！', token);
        for (let n = 0; n < 3; n++) later(() => {
          const puff = document.createElement('span'); puff.className = 'mp-snow-puff'; puff.setAttribute('aria-hidden', 'true');
          puff.style.left = states[i].x + actorSize(i).width * .8 + 'px'; puff.style.top = states[i].y + actorSize(i).height * .8 + 'px';
          stage.append(puff); later(() => puff.remove(), 900, token);
        }, n * 550, token);
      } else {
        say(i, tool === 'flag' ? 'ついてきて！' : 'まわった！', token);
        const target = states[i].x < stage.clientWidth / 2 ? stage.clientWidth - actorSize(i).width - 24 : 20;
        const ok = await Promise.all([move(i, target, ground(i), 1500, token), move(buddy, target + (target > stage.clientWidth / 2 ? -80 : 80), ground(buddy), 1750, token)]);
        if (token !== epoch || !ok.every(Boolean)) return;
        action(i, 'wave'); action(buddy, 'cheer');
      }
      later(() => { actors.forEach((_, index) => action(index, 'idle')); announce('ほかのどうぐも、渡してみよう'); }, 1900, token);
    }
    function setMode(next, {quiet = false} = {}) {
      if (!Object.hasOwn(hints, next)) return;
      cancelWork();
      if (next !== mode) hideRole = 'find';
      mode = next; updateControls(); resetPositions();
      announce(quiet ? 'ふたりと、のんびり遊ぼう' : hints[mode]);
      if (mode === 'hide') startHideRound();
      if (mode === 'snow') { placeBall(stage.clientWidth / 2 - 23, stage.clientHeight - 64); snowTurns = 0; }
      if (mode === 'scene' && !quiet) doScene();
      if (mode === 'props') renderProps();
    }
    function localPoint(event) {
      const rect = stage.getBoundingClientRect();
      return {x: event.clientX - rect.left, y: event.clientY - rect.top};
    }
    function lift() {
      if (!pointer || pointer.kind !== 'actor' || pointer.lifted) return;
      pointer.lifted = true;
      action(pointer.index, 'lifted'); action(1 - pointer.index, 'wave');
      say(1 - pointer.index, 'おーい！');
      announce('そのまま動かして、好きなところへ');
    }
    // On short landscape stages use the available lift height, so the discovery is still reachable.
    function noticeLift(held) {
      const i = held.index, buddy = 1 - i, size = actorSize(i);
      const height = states[buddy].y - states[i].y;
      const liftRoom = Math.max(0, states[buddy].y - 8);
      const high = height > Math.min(size.height * .35, liftRoom * .45);
      const overHead = high && Math.abs(states[i].x - states[buddy].x) < size.width * .72 &&
        height >= Math.min(size.height * .7, liftRoom * .72) && height <= size.height * 1.25;
      if (!held.reaching) action(buddy, high ? 'look-up' : 'wave');
      if (!overHead && held.hoverTimer) {
        clearTimeout(held.hoverTimer); timers.delete(held.hoverTimer); held.hoverTimer = 0;
      }
      if (!overHead || held.hoverTimer || held.hasReached) return;
      held.hoverTimer = later(() => {
        held.hoverTimer = 0;
        if (held.released) return;
        held.hasReached = true; held.reaching = true;
        action(buddy, 'reach-up'); say(buddy, 'とどくかな？');
        later(() => {
          held.reaching = false;
          if (!held.released) noticeLift(held);
        }, 540);
      }, 160);
    }
    let ignoreClickUntil = 0;
    stage.addEventListener('pointerdown', event => {
      if (!opened || document.hidden || !event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0) || pointer) return;
      const root = event.target.closest('.mp-character'), isBall = event.target.closest('.mp-snowball');
      if (!(mode === 'grab' && root) && !(mode === 'snow' && isBall)) return;
      event.preventDefault();
      cancelWork();
      const point = localPoint(event), index = actors.findIndex(actor => actor.root === root);
      const state = isBall ? ball : states[index];
      pointer = {id: event.pointerId, kind: isBall ? 'ball' : 'actor', index, start: point, previous: point, last: point, time: performance.now(), offsetX: point.x - state.x, offsetY: point.y - state.y, lifted: false, moved: false};
      if (root) { selectActor(index); root.focus({preventScroll: true}); }
      stage.setPointerCapture?.(event.pointerId);
      if (root) later(lift, 160);
    });
    stage.addEventListener('pointermove', event => {
      if (!pointer || pointer.id !== event.pointerId) return;
      event.preventDefault();
      const point = localPoint(event), d = Math.hypot(point.x - pointer.start.x, point.y - pointer.start.y);
      pointer.previous = pointer.last; pointer.last = point;
      if (d > 5) pointer.moved = true;
      if (pointer.kind === 'actor') {
        if (d > 5) lift();
        if (pointer.lifted) {
          place(pointer.index, point.x - pointer.offsetX, point.y - pointer.offsetY);
          noticeLift(pointer);
        }
      } else placeBall(point.x - pointer.offsetX, point.y - pointer.offsetY);
    });
    function endPointer(event, cancelled = false) {
      if (!pointer || (event && pointer.id !== event.pointerId)) return;
      const held = pointer, token = epoch;
      held.released = true;
      releasePointer(); ignoreClickUntil = performance.now() + 500;
      if (held.kind === 'ball') {
        if (!cancelled) rollSnow(held.last.x - held.start.x);
        else placeBall(ball.x, stage.clientHeight - 64);
      } else {
        action(1 - held.index, 'idle');
        if (held.lifted || held.moved || cancelled) {
          move(held.index, states[held.index].x, ground(held.index), 250, token).then(ok => {
            if (!ok || token !== epoch) return;
            action(held.index, 'land');
            if (!cancelled) {
              say(held.index, 'ぽんっ！', token); announce('じょうずに着地！ もうひとりの近くにも置いてみよう');
              later(() => meet(held.index, token), 400, token);
            }
            later(() => action(held.index, 'idle'), 650, token);
          });
        } else { action(held.index, 'wave'); say(held.index, 'やっほー！', token); later(() => action(held.index, 'idle'), 1200, token); }
      }
    }
    stage.addEventListener('pointerup', event => endPointer(event));
    stage.addEventListener('pointercancel', event => endPointer(event, true));
    stage.addEventListener('lostpointercapture', event => endPointer(event, true));
    stage.addEventListener('click', event => {
      if (!opened || (event.detail !== 0 && performance.now() < ignoreClickUntil)) return;
      if (reverse.active()) { reverse.click(event); return; }
      const cover = event.target.closest('[data-cover]');
      if (cover && mode === 'hide') { hide.cover(covers.indexOf(cover)); return; }
      const root = event.target.closest('.mp-character');
      if (root) {
        const index = actors.findIndex(actor => actor.root === root);
        if (mode === 'hide') { hide.helper(index); return; }
        selectActor(index);
        if (mode === 'props') { say(index, 'なにで遊ぶ？'); return; }
        if (mode === 'scene') { doScene(); return; }
        action(index, 'wave'); say(index, 'やっほー！'); later(() => action(index, 'idle'), 1200); return;
      }
      if (mode === 'snow' && event.target.closest('.mp-snowball')) { rollSnow(); return; }
      if (mode === 'follow') { const point = localPoint(event); follow(point.x, point.y); }
    });
    let keyboardHold = null;
    actors.forEach((actor, index) => actor.root.addEventListener('keydown', event => {
      if (!opened || mode !== 'grab' || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      if (keyboardHold?.token !== epoch || keyboardHold.index !== index) keyboardHold = {index, token: cancelWork()};
      const dx = event.key === 'ArrowLeft' ? -18 : event.key === 'ArrowRight' ? 18 : 0;
      const dy = event.key === 'ArrowUp' ? -18 : event.key === 'ArrowDown' ? 18 : 0;
      place(index, states[index].x + dx, states[index].y + dy); action(index, 'lifted');
      noticeLift(keyboardHold);
    }));
    function releaseKeyboard(index) {
      if (keyboardHold?.token !== epoch || keyboardHold.index !== index) return;
      keyboardHold.released = true;
      keyboardHold = null;
      const token = epoch;
      action(1 - index, 'idle');
      move(index, states[index].x, ground(index), 220, token).then(ok => { if (ok && token === epoch) meet(index, token); });
    }
    actors.forEach((actor, index) => {
      actor.root.addEventListener('keyup', event => {
        if (!opened || mode !== 'grab' || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
        event.preventDefault(); releaseKeyboard(index);
      });
      actor.root.addEventListener('blur', () => releaseKeyboard(index));
    });
    stage.addEventListener('keydown', event => {
      if (mode !== 'follow' || event.target !== stage) return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
        event.preventDefault();
        destination.x = clamp(destination.x + (event.key === 'ArrowLeft' ? -25 : event.key === 'ArrowRight' ? 25 : 0), 12, stage.clientWidth - 12);
        destination.y = clamp(destination.y + (event.key === 'ArrowUp' ? -25 : event.key === 'ArrowDown' ? 25 : 0), 24, stage.clientHeight - 12);
        showFootprint(destination.x, destination.y);
      } else if (['Enter', ' '].includes(event.key)) { event.preventDefault(); follow(destination.x, destination.y); }
    });
    view.modeButtons.forEach(button => button.addEventListener('click', () => setMode(button.dataset.mode)));
    view.propButtons.forEach(button => button.addEventListener('click', () => {
      if (mode !== 'props' || !Object.hasOwn(propArt, button.dataset.prop)) return;
      props[selected] = button.dataset.prop; renderProps(); demonstrate();
    }));
    view.actorButtons.forEach(button => button.addEventListener('click', () => selectActor(actors.findIndex(actor => actor.who === button.dataset.who))));
    view.sceneButton.addEventListener('click', () => mode === 'props' ? demonstrate() : doScene());
    view.hideButton.addEventListener('click', () => { if (opened && mode === 'hide') setMode('hide'); });
    view.hideRoleButtons.forEach(button => button.addEventListener('click', () => {
      if (!opened || mode !== 'hide' || hideRole === button.dataset.hideRole) return;
      hideRole = button.dataset.hideRole;
      setMode('hide');
    }));
    view.resetButton.addEventListener('click', () => { props.fill('none'); renderProps(); setMode(mode); });

    function lockBackground() {
      const body = document.body;
      scrollLock = {x: window.scrollX, y: window.scrollY, css: {position: body.style.position, top: body.style.top, left: body.style.left, width: body.style.width, overflow: body.style.overflow}};
      Object.assign(body.style, {position: 'fixed', top: -scrollLock.y + 'px', left: -scrollLock.x + 'px', width: '100%', overflow: 'hidden'});
      backgroundState = [...body.children].filter(node => node !== dialog && !['SCRIPT', 'STYLE', 'LINK'].includes(node.tagName)).map(node => [node, node.inert]);
      backgroundState.forEach(([node]) => { node.inert = true; });
    }
    function unlockBackground() {
      backgroundState.forEach(([node, previous]) => { node.inert = previous; }); backgroundState = [];
      if (!scrollLock) return;
      const previous = scrollLock; scrollLock = null;
      Object.assign(document.body.style, previous.css);
      window.scrollTo({left: previous.x, top: previous.y, behavior: 'instant'});
    }
    function open() {
      if (opened) return;
      lastFocus = document.activeElement; opened = true;
      suspend(); lockBackground();
      try {
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else { dialog.setAttribute('open', ''); dialog.setAttribute('aria-modal', 'true'); dialog.setAttribute('role', 'dialog'); }
      } catch (_) { opened = false; unlockBackground(); resume(); return; }
      renderProps(); setMode(mode, {quiet: true});
      destination = {x: stage.clientWidth / 2, y: stage.clientHeight - 20};
      lastSize = stage.clientWidth + ':' + stage.clientHeight;
      view.close.focus({preventScroll: true});
      launch.setAttribute('aria-expanded', 'true');
      inlineLaunch.setAttribute('aria-expanded', 'true');
    }
    function close() {
      if (!opened) return;
      cancelWork(); opened = false;
      if (typeof dialog.close === 'function' && dialog.open) dialog.close(); else dialog.removeAttribute('open');
      unlockBackground(); launch.setAttribute('aria-expanded', 'false');
      inlineLaunch.setAttribute('aria-expanded', 'false');
      resume();
      if (lastFocus?.isConnected && !document.hidden) lastFocus.focus({preventScroll: true});
    }
    launch.setAttribute('aria-expanded', 'false'); launch.addEventListener('click', open);
    inlineLaunch.setAttribute('aria-expanded', 'false'); inlineLaunch.addEventListener('click', open);
    view.close.addEventListener('click', close);
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    // A native close event is queued and can arrive after the child has reopened the dialog.
    dialog.addEventListener('close', () => { if (!dialog.open) close(); });
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); close(); return; }
      if (event.key !== 'Tab' || !opened) return;
      const focusable = [...dialog.querySelectorAll('button:not([disabled]),[tabindex="0"]')].filter(node => node.getClientRects().length && !node.closest('[hidden]'));
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    });
    function resized() {
      if (!opened || document.hidden) return;
      const size = stage.clientWidth + ':' + stage.clientHeight;
      if (size === lastSize) return;
      lastSize = size; cancelWork();
      resetPositions();
      if (mode === 'hide') startHideRound();
      if (mode === 'snow') placeBall(stage.clientWidth / 2 - 23, stage.clientHeight - 64);
      destination = {x: stage.clientWidth / 2, y: stage.clientHeight - 20};
    }
    if ('ResizeObserver' in window) new ResizeObserver(resized).observe(stage);
    window.addEventListener('resize', resized, {passive: true});
    document.addEventListener('visibilitychange', () => {
      dialog.classList.toggle('is-paused', document.hidden);
      if (!opened) return;
      if (document.hidden) {
        cancelWork();
        return;
      }
      resetPositions();
      if (mode === 'hide') startHideRound();
      if (mode === 'snow') placeBall(stage.clientWidth / 2 - 23, stage.clientHeight - 64);
    });
    window.addEventListener('pagehide', close);
    window.addEventListener('beforeprint', close);
    const motionChanged = () => { if (opened && !document.hidden) { cancelWork(); resetPositions(); if (mode === 'hide') startHideRound(); } };
    if (reduced?.addEventListener) reduced.addEventListener('change', motionChanged); else reduced?.addListener?.(motionChanged);
    return Object.freeze({open, close, isOpen: () => opened});
  }
  window.MASCOT_PLAY = Object.freeze({create});
})();
