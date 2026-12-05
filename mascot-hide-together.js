/* The player hides one child while the other waits, then sends the seeker to look. */
(() => {
  'use strict';

  const places = ['木', '雪だるま', '雪の山', '小屋'];

  function create({view, place, actorSize, ground, layoutCovers, move, later, action, say, announce, reducedMotion, states}) {
    const {stage, actors, covers} = view;
    const originalLabels = covers.map(cover => cover.getAttribute('aria-label'));
    const actorNames = actors.map(actor => actor.root.getAttribute('aria-label'));
    const roles = document.createElement('div');
    roles.className = 'mp-reverse-roles';
    roles.hidden = true;
    roles.setAttribute('role', 'group');
    roles.setAttribute('aria-label', 'かくす子をえらぶ');
    const roleButtons = actorNames.map((name, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'mp-recipient';
      button.textContent = name + 'をかくす';
      button.dataset.who = actors[index].who;
      button.addEventListener('click', () => {
        if (phase === 'choose' || phase === 'ready') prepare(index);
      });
      roles.append(button);
      return button;
    });
    view.hideButton.parentElement.append(roles);

    // Keep the next action within the stage even when its controls are scrolled away.
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'mp-action-button mp-reverse-go';
    go.hidden = true;
    stage.append(go);
    let phase = '', hider = 0, nextHider = 0, target = -1, drag = null;
    let generation = 0, completed = 0;

    function setPhase(value) {
      phase = value;
      stage.dataset.reversePhase = phase;
      go.hidden = phase === 'choose';
      // Keep the button focusable while the seeker is walking.
      go.setAttribute('aria-disabled', String(phase === 'seek'));
      go.textContent = {ready: 'もういいよ！', seek: 'さがしてるよ…', found: 'もういっかい'}[phase] || '';
      view.hint.textContent = {
        choose: 'かくす子を運ぶか、すきなかくれ場所をタップしてね',
        ready: '「もういいよ！」で、さがしにきてくれるよ',
        seek: 'しーっ。どこで気づくかな？',
        found: 'みつかった！ こんどは交代してあそぼう'
      }[phase];
      roles.hidden = phase !== 'choose' && phase !== 'ready';
      covers.forEach(cover => { cover.disabled = phase === 'seek' || phase === 'found'; });
    }

    function releaseDrag() {
      if (!drag) return;
      const id = drag.id;
      drag = null;
      if (stage.hasPointerCapture?.(id)) stage.releasePointerCapture(id);
      covers.forEach(cover => { delete cover.dataset.drop; });
    }

    function resetCovers() {
      covers.forEach((cover, index) => {
        delete cover.dataset.who;
        delete cover.dataset.found;
        delete cover.dataset.drop;
        delete cover.dataset.chosen;
        cover.setAttribute('aria-label', places[index] + 'のうしろにかくす');
      });
    }

    function prepare(index) {
      generation++;
      releaseDrag();
      hider = index;
      target = -1;
      setPhase('choose');
      resetCovers();
      covers.forEach(cover => { cover.hidden = false; });
      layoutCovers();
      actors.forEach((actor, i) => {
        actor.root.hidden = false;
        actor.root.dataset.reverseRole = i === hider ? 'hider' : 'seeker';
        roleButtons[i].setAttribute('aria-pressed', String(i === hider));
        actor.bubble.hidden = true;
        action(i, i === hider ? 'idle' : 'count');
        const {width, height} = actorSize(i);
        // The rear snowbank sits at about two thirds of the stage height.
        // Park the hider between covers and leave the upper right clear for the call.
        place(i, stage.clientWidth * (i === hider ? .5 : .23) - width / 2,
          stage.clientHeight * .70 - height);
      });
      announce(actorNames[hider] + 'を、すきな場所に運んでね。場所をタップしてもかくせるよ');
    }

    function hideAt(index, byKeyboard = false) {
      if ((phase !== 'choose' && phase !== 'ready') || index < 0 || index >= covers.length) return;
      target = index;
      resetCovers();
      actors[hider].root.hidden = true;
      covers[index].dataset.who = actors[hider].who;
      covers[index].dataset.chosen = 'true';
      covers[index].setAttribute('aria-label', places[index] + 'にかくれているよ');
      setPhase('ready');
      announce(places[index] + 'にかくれたよ。「もういいよ」で、さがしにくるよ');
      if (byKeyboard) go.focus({preventScroll: true});
    }

    async function search() {
      if (phase !== 'ready') return;
      const current = ++generation, seeker = 1 - hider, locations = layoutCovers();
      const center = index => locations[index].x + covers[index].offsetWidth / 2;
      const x = center(target), size = actorSize(seeker).width;
      const reach = side => Math.max(8, Math.min(stage.clientWidth - size - 8, side));
      const beside = x < stage.clientWidth / 2 ? size * .58 : -size * .58;
      const arrived = async (px, ms) => (await move(seeker, reach(px), ground(seeker), ms)) && current === generation;
      setPhase('seek');
      action(seeker, 'idle');
      announce('もういいかい？ どこかな、どこかな？');
      if (completed % 2 === 0 && !reducedMotion()) {
        // Walk past the hiding place. At the edge, approaching from the other side
        // leaves enough room for the return trip to read on a small screen.
        const fromLeft = x > stage.clientWidth / 2;
        const beyond = fromLeft ? x + size * .3 : x - size * 1.3;
        const startX = fromLeft ? size * .4 : stage.clientWidth - size * 1.4;
        if (!await arrived(startX, 520)) return;
        if (!await arrived(beyond, 950)) return;
        action(seeker, 'look');
        say(seeker, 'あれっ？');
        later(() => { if (generation === current) finish(); }, 600);
      } else {
        finish();
      }

      async function finish() {
        if (!await arrived(x - size / 2 + beside, 620)) return;
        delete covers[target].dataset.who;
        delete covers[target].dataset.chosen;
        actors[hider].root.hidden = false;
        place(hider, reach(x - actorSize(hider).width / 2 - beside), ground(hider));
        action(hider, 'cheer');
        action(seeker, 'wave');
        say(hider, 'ばあ！');
        say(seeker, 'みつけた！');
        announce(places[target] + 'で、みつけた！ こんどは交代してあそぼう');
        nextHider = seeker;
        completed++;
        setPhase('found');
        later(() => {
          if (generation !== current) return;
          action(hider, 'idle');
          action(seeker, 'idle');
        }, 1600);
      }
    }

    function advance() {
      if (phase === 'found') {
        prepare(nextHider);
        // The replay button is now hidden. Keep keyboard focus on a usable choice.
        roleButtons[hider].focus({preventScroll: true});
      } else if (phase === 'ready') search();
    }

    // After dragging a child, mobile browsers can suppress the next synthetic click.
    // Accept one clean touch release, then discard only its compatibility click.
    let goTouch = null, lastTouchEnd = -Infinity;
    go.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch' && event.isPrimary) {
        goTouch = {id: event.pointerId, x: event.clientX, y: event.clientY};
      }
    });
    go.addEventListener('pointercancel', () => { goTouch = null; });
    go.addEventListener('pointerup', event => {
      if (!goTouch || event.pointerId !== goTouch.id) return;
      const rect = go.getBoundingClientRect(), touch = goTouch;
      goTouch = null;
      lastTouchEnd = performance.now();
      if (Math.hypot(event.clientX - touch.x, event.clientY - touch.y) <= 10 &&
          event.clientX >= rect.left && event.clientX <= rect.right &&
          event.clientY >= rect.top && event.clientY <= rect.bottom) advance();
    });
    go.addEventListener('click', event => {
      if (event.detail && (!event.pointerType || event.pointerType === 'touch') &&
          performance.now() - lastTouchEnd < 700) return;
      advance();
    });

    function coverAtPoint(event) {
      return covers.findIndex(cover => {
        const rect = cover.getBoundingClientRect();
        return event.clientX >= rect.left && event.clientX <= rect.right &&
          event.clientY >= rect.top && event.clientY <= rect.bottom;
      });
    }
    stage.addEventListener('pointerdown', event => {
      if (phase !== 'choose' || drag || !event.isPrimary || event.button !== 0 ||
        event.target.closest('.mp-character') !== actors[hider].root) return;
      event.preventDefault();
      const rect = actors[hider].root.getBoundingClientRect();
      drag = {id: event.pointerId, dx: event.clientX - rect.left, dy: event.clientY - rect.top, home: {...states[hider]}};
      stage.setPointerCapture?.(event.pointerId);
      action(hider, 'lifted');
    });
    stage.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.id) return;
      event.preventDefault();
      const rect = stage.getBoundingClientRect();
      place(hider, event.clientX - rect.left - drag.dx, event.clientY - rect.top - drag.dy);
      const index = coverAtPoint(event);
      covers.forEach((cover, i) => {
        if (i === index) cover.dataset.drop = 'true';
        else delete cover.dataset.drop;
      });
    });
    function endDrag(event, cancelled) {
      if (!drag || event.pointerId !== drag.id) return;
      const index = cancelled ? -1 : coverAtPoint(event), home = drag.home;
      releaseDrag();
      action(hider, 'idle');
      if (index >= 0) hideAt(index);
      else place(hider, home.x, home.y);
    }
    stage.addEventListener('pointerup', event => endDrag(event, false));
    stage.addEventListener('pointercancel', event => endDrag(event, true));
    stage.addEventListener('lostpointercapture', event => endDrag(event, true));

    function click(event) {
      if (drag) return;
      const index = covers.indexOf(event.target.closest('[data-cover]'));
      if (index >= 0) hideAt(index, event.detail === 0);
    }

    function stop() {
      if (!phase) return;
      generation++;
      releaseDrag();
      phase = '';
      delete stage.dataset.reversePhase;
      go.hidden = roles.hidden = true;
      goTouch = null;
      covers.forEach((cover, index) => {
        delete cover.dataset.who;
        delete cover.dataset.chosen;
        cover.disabled = false;
        cover.setAttribute('aria-label', originalLabels[index]);
      });
      actors.forEach((actor, i) => {
        delete actor.root.dataset.reverseRole;
        actor.root.hidden = false;
        actor.bubble.hidden = true;
        action(i, 'idle');
      });
    }
    return Object.freeze({start: () => prepare(nextHider), stop, click, active: () => Boolean(phase)});
  }
  window.MASCOT_HIDE_TOGETHER = Object.freeze({create});
})();
