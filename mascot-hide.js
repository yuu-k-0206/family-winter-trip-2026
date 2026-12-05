/* Two children hide, then the first discovery becomes a partner in the search. */
(() => {
  'use strict';

  const PILE = 2;
  const names = ['木', '雪だるま', '雪の山', '小屋'];
  const completion = 'ふたりとも、みつけた！';
  const emptyLines = ['枝から雪が、ぱらぱら！', '雪だるまが、こっくり。', '雪玉がころん！', 'とびらが、ぱたん。'];
  const rabbitArt = '<svg aria-hidden="true" focusable="false" viewBox="0 0 48 40"><ellipse cx="22" cy="36" rx="20" ry="3" fill="#bfd4d3"/><g fill="#fbfffd" stroke="#789d9c" stroke-width="1.5"><circle cx="7" cy="25" r="5"/><ellipse cx="21" cy="26" rx="15" ry="10"/><path d="M25 21c-1-6-5-15-2-17 4-1 8 6 9 12 1-7 4-14 7-13 4 2 0 11-2 16 7 7 1 15-7 13-6-1-8-5-5-11Z"/></g><path d="m25 8 4 9m7-10-3 10" fill="none" stroke="#dbafba" stroke-width="2"/><circle cx="36" cy="23" r="1.6" fill="#455968"/><path d="m40 26-3 1" stroke="#bb8794" stroke-linecap="round"/></svg>';

  function create({stage, actors, covers, layoutCovers, pickHidingSpots, place, move,
    states, actorSize, ground, pairTargets, action, say, announce, later, reducedMotion}) {
    const labels = covers.map(cover => cover.getAttribute('aria-label'));
    const actorLabels = actors.map(({root}) => root.getAttribute('aria-label'));
    const rabbit = document.createElement('span');
    rabbit.className = 'mp-hide-rabbit';
    rabbit.setAttribute('aria-hidden', 'true');
    rabbit.innerHTML = rabbitArt;
    covers[PILE].append(rabbit);

    let round = null, completed = 0;

    // Crop the same SVG parts as the visible child, without duplicating SVG IDs.
    function setPeek(cover, who, style) {
      cover.dataset.peek = style;
      const container = cover.querySelector('.mp-cover-peek');
      if (!container) return;
      const actor = actors[who], isBoot = style === 'boot';
      const part = actor.svg.querySelector('[id$="-' + actor.who + (isBoot ? '-leg' : '-upper') + '"]');
      if (!part) return;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', isBoot ? '-2 6 15 15' : '2 8 45 44');
      svg.setAttribute('aria-hidden', 'true');
      const image = part.cloneNode(true);
      image.removeAttribute('id'); svg.append(image);
      if (!isBoot) svg.append(actor.svg.querySelector('.mascot-eyes').cloneNode(true));
      container.replaceChildren(svg);
    }

    function reset() {
      if (!round) return;
      round = null;
      delete stage.dataset.hideRound;
      for (const [index, cover] of covers.entries()) {
        for (const key of ['peek', 'who', 'found', 'rabbit', 'rustle', 'hint']) delete cover.dataset[key];
        cover.setAttribute('aria-label', labels[index]);
        cover.querySelector('.mp-cover-peek')?.replaceChildren();
      }
      actors.forEach(({root}, i) => {
        delete root.dataset.hideLook; delete root.dataset.hideRole;
        if (actorLabels[i]) root.setAttribute('aria-label', actorLabels[i]);
        root.tabIndex = -1;
      });
    }

    function start() {
      reset();
      const spots = pickHidingSpots(), bonus = (completed + 1) % 3 === 0;
      // Leave the snowbank available on a rabbit round even when a child initially chose it.
      if (bonus && spots.includes(PILE)) {
        const empty = covers.map((_, i) => i).filter(i => !spots.includes(i));
        spots[spots.indexOf(PILE)] = empty[Math.floor(Math.random() * empty.length)];
      }
      const positions = layoutCovers();
      round = {spots, positions, found: [], bonus};
      stage.dataset.hideRound = 'search';
      const firstStyle = Math.random() < .5 ? 'hat' : 'boot';
      actors.forEach((actor, i) => {
        const index = spots[i], cover = covers[index];
        actor.root.hidden = true; actor.root.tabIndex = -1;
        place(i, positions[index].x, ground(i));
        cover.dataset.who = actor.who;
        setPeek(cover, i, i === 0 ? firstStyle : firstStyle === 'hat' ? 'boot' : 'hat');
      });
      announce('ふたりがかくれたよ。ちらっと見えているかも？');
    }

    function look(who, index) {
      const center = round.positions[index].x + covers[index].offsetWidth / 2;
      const dir = center < states[who].x + actorSize(who).width / 2 ? 'left' : 'right';
      actors[who].root.dataset.hideLook = dir;
    }

    function helper(who) {
      if (round?.found.length !== 1 || round.found[0] !== who) return;
      const index = round.spots[1 - who], cover = covers[index];
      if (cover.dataset.hint) return;
      look(who, index);
      action(who, 'hide-point'); say(who, 'あっちかな？');
      cover.dataset.hint = 'peek';
      announce(names[index] + 'のほうを指さしているよ');
      later(() => {
        if (round?.found.length !== 1) return;
        delete cover.dataset.hint; action(who, 'idle');
      }, 1450);
    }

    function clearPoint(who) {
      const root = actors[who].root;
      delete root.dataset.hideLook; delete root.dataset.hideRole;
      if (actorLabels[who]) root.setAttribute('aria-label', actorLabels[who]);
      root.tabIndex = -1;
    }

    async function rabbitCue(current) {
      if (round !== current || !current.bonus || current.rabbitFound) return;
      // Gather on the same side so both children's pointing arms lead to the snowbank.
      const pileX = current.positions[PILE].x + covers[PILE].offsetWidth / 2;
      const side = pileX >= stage.clientWidth / 2 ? 0 : stage.clientWidth;
      const positions = pairTargets(side);
      const arrived = await Promise.all(actors.map((_, i) => move(i, positions[i], ground(i), 420)));
      if (round !== current || !arrived.every(Boolean)) return;
      covers[PILE].dataset.rabbit = 'waiting';
      covers[PILE].setAttribute('aria-label', 'ふたりが気にしている雪の山をのぞく');
      actors.forEach((_, i) => { look(i, PILE); action(i, 'hide-point'); });
      announce(completion + ' あれ？ ふたりが雪の山を見てるよ。');
    }

    async function reunion(last) {
      const current = round, first = 1 - last;
      if (completed % 2 === 1) {
        action(last, 'cheer');
        later(() => { action(first, 'cheer'); say(first, 'わあ！'); }, reducedMotion() ? 100 : 290);
        later(() => { action(first, 'idle'); action(last, 'idle'); rabbitCue(current); }, 1750);
      } else {
        action(first, 'cheer');
        const positions = pairTargets(stage.clientWidth / 2);
        const arrived = await Promise.all(actors.map((_, i) => move(i, positions[i], ground(i), 480)));
        if (round !== current || !arrived.every(Boolean)) return;
        stage.dataset.mascotScene = 'highfive';
        say(first, 'タッチ！');
        later(() => { delete stage.dataset.mascotScene; rabbitCue(current); }, reducedMotion() ? 350 : 2800);
      }
    }

    function cover(index) {
      if (!round || !covers[index]) return;
      const target = covers[index], who = round.spots.indexOf(index);
      if (round.found.length === 2) {
        if (index === PILE && target.dataset.rabbit === 'waiting') {
          round.rabbitFound = true; target.dataset.rabbit = 'found';
          target.setAttribute('aria-label', '雪の山から雪うさぎが出てきた');
          actors.forEach((_, i) => { clearPoint(i); action(i, 'cheer'); });
          later(() => actors.forEach((_, i) => action(i, 'idle')), 1500);
          announce(completion + ' 雪うさぎも、ぴょん！');
        } else if (!covers[PILE].dataset.rabbit) announce(completion + ' もういっかい遊ぼう');
        return;
      }
      if (who < 0) {
        target.dataset.found = 'empty';
        if (!target.dataset.rustle) {
          target.dataset.rustle = 'yes';
          later(() => { delete target.dataset.rustle; }, 760);
        }
        announce(emptyLines[index] + ' ここにはいないみたい。');
        return;
      }
      if (round.found.includes(who)) { helper(who); return; }
      round.found.push(who);
      delete target.dataset.who; delete target.dataset.hint; delete target.dataset.peek;
      target.dataset.found = 'yes';
      const actor = actors[who], position = round.positions[index];
      actor.root.hidden = false;
      place(who, position.x + (target.offsetWidth - actorSize(who).width) / 2, position.y + target.offsetHeight - actorSize(who).height);
      action(who, 'cheer'); say(who, round.found.length === 1 ? 'みつかった！' : 'ばあ！');
      if (round.found.length === 1) {
        actor.root.tabIndex = 0; actor.root.dataset.hideRole = 'helper';
        actor.root.setAttribute('aria-label', 'みつけた子に、もうひとりのヒントを聞く');
        target.setAttribute('aria-label', 'みつけた子にヒントを聞く');
        look(who, round.spots[1 - who]);
        announce('ひとり、みつけた！ この子に聞いてみる？');
        later(() => {
          if (round?.found.length === 1 && actor.root.dataset.action === 'cheer') action(who, 'idle');
        }, 1500);
      } else {
        completed++;
        stage.dataset.hideRound = 'found';
        clearPoint(1 - who); action(1 - who, 'idle');
        for (const spot of round.spots) covers[spot].setAttribute('aria-label', 'みつけた！');
        announce(completion + ' もういっかい遊ぼう');
        reunion(who);
      }
    }

    return Object.freeze({start, reset, helper, cover});
  }

  window.MASCOT_HIDE = Object.freeze({create});
})();
