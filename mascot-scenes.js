/* 自動掛け合いのタイミングを制御。会話内容や旅行データから独立。 */
(() => {
  'use strict';
  const SCENES = Object.freeze(['glance', 'poke', 'cheer', 'mimic', 'highfive', 'freeze', 'pose']);
  // 最短・最長を同値にして待機を5秒に固定。演出の種類だけはランダム抽選。
  const MIN_DELAY_MS = 5000;
  const MAX_DELAY_MS = 5000;
  const DURATION_MS = 2200;
  // 動作の間合いをCSSと揃える。既存3種の長さは変更しない。
  const SCENE_DURATIONS = Object.freeze({
    glance: DURATION_MS, poke: DURATION_MS, cheer: DURATION_MS,
    mimic: 3400, highfive: 2800, freeze: 3600, pose: 3000
  });
  const durationFor = scene => Object.hasOwn(SCENE_DURATIONS, scene)
    ? SCENE_DURATIONS[scene] : DURATION_MS;

  function create({ onScene, random = Math.random, setTimer = setTimeout, clearTimer = clearTimeout }) {
    if (typeof onScene !== 'function') throw new TypeError('onScene is required');
    let running = false;
    let waitTimer = null;
    let endTimer = null;
    let active = null;
    let previous = null;

    const sample = () => {
      const value = Number(random());
      return Number.isFinite(value) ? Math.max(0, Math.min(value, 0.999999999)) : 0;
    };
    const show = scene => {
      if (active === scene) return;
      active = scene;
      onScene(scene);
    };
    const clearAll = () => {
      if (waitTimer !== null) clearTimer(waitTimer);
      if (endTimer !== null) clearTimer(endTimer);
      waitTimer = null;
      endTimer = null;
    };
    const schedule = () => {
      if (!running) return;
      const wait = MIN_DELAY_MS + Math.floor(sample() * (MAX_DELAY_MS - MIN_DELAY_MS + 1));
      waitTimer = setTimer(() => {
        waitTimer = null;
        if (!running) return;
        const choices = SCENES.filter(scene => scene !== previous);
        const next = choices[Math.floor(sample() * choices.length)];
        previous = next;
        show(next);
        // onScene側が表示直後に中断した場合も、残るタイマーを作らない。
        if (!running || active !== next) return;
        endTimer = setTimer(() => {
          endTimer = null;
          if (!running) return;
          show(null);
          schedule();
        }, durationFor(next));
      }, wait);
    };
    return Object.freeze({
      start() {
        if (running) return;
        running = true;
        schedule();
      },
      stop() {
        running = false;
        clearAll();
        show(null);
      },
      interrupt() {
        if (!running) return;
        clearAll();
        show(null);
        schedule();
      }
    });
  }
  window.MASCOT_SCENES = Object.freeze({ create, SCENES, MIN_DELAY_MS, MAX_DELAY_MS, DURATION_MS, SCENE_DURATIONS, durationFor });
})();
