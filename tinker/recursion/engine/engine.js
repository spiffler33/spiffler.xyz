/*
 * RECURSION engine
 *
 * A pure, deterministic simulation of the game. No DOM, no clock, no globals:
 * the same options and the same inputs always produce the same life.
 * Works as a browser script (window.RecursionEngine) and as a CommonJS module.
 *
 * Two modes:
 *   classic  the v0.2 prototype, reproduced tick for tick (see test/classic.test.js)
 *   life     the rebuilt game: age, time flow, levels, life events, habits,
 *            wants, wear and death, scored by how long you held your shape
 *
 * Units are fictional. Signals are abstract. Nothing here measures a real body.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RecursionEngine = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VERSION = '1.0.0';
  const N = 5;
  const DT = 0.25; // one simulation step, in seconds of play

  const SIGNALS = ['mint', 'apricot', 'blue', 'rose', 'gold'];

  // v0.2 coefficients (recursion-design.md, section 6). Vectors run mint..gold.
  const ACTIONS = [
    { id: 'food', key: 'f', fast: [15, -5, 7, -3, -4], slow: [-3, 3, 0, 6, -1], delay: 4, drive: [1.1, -0.4, 0.3, -0.2, -0.1], decay: 3 },
    { id: 'move', key: 'e', fast: [-3, 12, -4, 2, 5], slow: [4, -2, 9, -3, 3], delay: 6, drive: [0.15, 0.8, -0.3, 0.25, 0.4], decay: 5 },
    { id: 'money', key: 'm', fast: [5, -6, 2, 9, -2], slow: [0, 10, -2, 4, 7], delay: 9, drive: [0.3, -0.4, 0.2, 0.75, -0.1], decay: 9 },
    { id: 'people', key: 'r', fast: [-6, 4, 13, -4, 3], slow: [8, 0, -3, 8, -4], delay: 3, drive: [-0.2, 0.2, 0.85, -0.15, 0.2], decay: 6 },
    { id: 'mind', key: 'h', fast: [2, 3, -6, -2, 14], slow: [5, -3, 7, 3, -4], delay: 12, drive: [0.1, 0.2, -0.3, -0.1, 0.9], decay: 8 }
  ];

  // Life mode wiring. Every act still moves all five signals at once, but over
  // time each one does a single lasting job and charges a single lasting
  // price: it lifts one signal and pushes one other down. Its touches on the
  // other three come back out later (they net to zero), so they wobble but
  // never add up. The prices form a ring (food costs gold, move costs mint,
  // money costs apricot, people costs rose, mind costs blue): every gain is
  // paid for somewhere else, and no act can stand in for another. v0.2's
  // wiring let money and people be skipped; see the design doc.
  const LIFE_ACTIONS = [
    { id: 'food', key: 'f', fast: [14, -2, 3, -2, -4], slow: [-2, 2, -3, 2, -2], delay: 4, drive: [1.3, 0, 0, 0, -0.35], decay: 3 },
    { id: 'move', key: 'e', fast: [-4, 12, -2, 2, 3], slow: [-1, 0, 2, -2, -3], delay: 6, drive: [-0.4, 0.8, 0, 0, 0], decay: 5 },
    { id: 'money', key: 'm', fast: [3, -4, -2, 10, 2], slow: [-3, -1, 2, 2, -2], delay: 9, drive: [0, -0.2, 0, 0.45, 0], decay: 9 },
    { id: 'people', key: 'r', fast: [-2, 2, 12, -4, 3], slow: [2, -2, 0, -1, -3], delay: 3, drive: [0, 0, 0.65, -0.35, 0], decay: 6 },
    { id: 'mind', key: 'h', fast: [2, -2, -4, -2, 12], slow: [-2, 2, -1, 2, -1], delay: 12, drive: [0, 0, -0.25, 0, 0.6], decay: 8 }
  ];

  const CLASSIC = {
    baseline: [43, 50, 45, 55, 48],
    relax: [0.12, 0.045, 0.07, 0.025, 0.09],
    target: [65, 60, 58, 55, 62],
    coupling: 0.012,
    noise: 1.4,
    fatigueGain: 0.38,
    fatigueTau: 8,
    cooldown: 1,
    seconds: 120,
    seed: 71421
  };

  // ---------------------------------------------------------------- terrain
  // Age sets the ground, never the aim. These curves are invented: they exist
  // so that standing still is never the same as holding steady.
  const KNOTS = [0, 15, 25, 40, 55, 70, 85, 100, 120];
  const AGE_BASELINE = [
    [50, 48, 44, 43, 42, 41, 40, 38, 37], // mint: a slow lifelong settling
    [56, 58, 55, 50, 46, 42, 38, 35, 33], // apricot: high early, falls steadily
    [52, 44, 45, 46, 49, 50, 46, 42, 40], // blue: a dip in youth, steadier later
    [40, 42, 48, 55, 58, 56, 52, 48, 46], // rose: climbs to midlife, then eases
    [60, 50, 47, 47, 48, 53, 55, 52, 50]  // gold: a long U
  ];
  const AGE_RELAX = [1.3, 1.25, 1.1, 1, 0.92, 0.84, 0.76, 0.7, 0.7];     // recovery speed
  // Every act matters at every age; age changes which ones are scarce or soft.
  // potency: how hard one press lands. scarcity: how much repetition each
  // press costs (fatigue added; v0.2 used 1 for every act).
  const AGE_POTENCY = [
    [1.1, 1.1, 1.05, 1, 1, 0.95, 0.95, 0.9, 0.9],        // food
    [1.15, 1.15, 1.1, 1, 0.97, 0.93, 0.88, 0.85, 0.85],  // move
    [0.85, 0.85, 0.9, 1, 1.1, 1.1, 1.05, 1, 1],          // money
    [1, 1, 1, 1, 1.05, 1.1, 1.15, 1.15, 1.15],           // people
    [0.9, 0.9, 0.95, 1, 1.05, 1.1, 1.15, 1.15, 1.15]     // mind
  ];
  const AGE_SCARCITY = [
    [0.8, 0.8, 0.9, 1, 1, 1.1, 1.2, 1.3, 1.3],           // food
    [0.7, 0.7, 0.8, 1, 1.15, 1.3, 1.45, 1.6, 1.6],       // move: tires faster with age
    [1.8, 1.8, 1.5, 1.1, 0.9, 1, 1.2, 1.3, 1.3],         // money: scarce when young
    [0.9, 0.9, 1.1, 1.3, 1.2, 1, 0.9, 0.9, 0.9],         // people: scarce in the busy middle
    [1.4, 1.4, 1.3, 1.1, 1, 0.9, 0.8, 0.8, 0.8]          // mind: comes easier later
  ];
  // Life mode relaxation. v0.2 let rose barely drift (0.025), so money was
  // rarely needed; here every signal needs tending.
  const LIFE_RELAX = [0.12, 0.06, 0.08, 0.05, 0.09];
  const AGE_FATIGUE_TAU = [7, 7, 7.5, 8, 9, 10, 11.5, 13, 13]; // seconds to recover from repetition
  const AGE_NOISE = [1.8, 1.9, 1.6, 1.4, 1.35, 1.4, 1.55, 1.7, 1.7];

  // Weather: every signal breathes on its own slow cycle (seconds of play).
  const RHYTHM_PERIOD = [37, 53, 29, 61, 43];
  const RHYTHM_AMP = [5, 4, 5, 3.5, 4.5];

  function interp(knots, values, a) {
    if (a <= knots[0]) return values[0];
    for (let k = 1; k < knots.length; k++) {
      if (a <= knots[k]) {
        const f = (a - knots[k - 1]) / (knots[k] - knots[k - 1]);
        return values[k - 1] + f * (values[k] - values[k - 1]);
      }
    }
    return values[values.length - 1];
  }

  // ------------------------------------------------------------------- aims
  // What you are living for. A starting shape, and how that shape answers
  // when life happens. No aim is better than another; each is a different song.
  const AIMS = {
    build: { id: 'build', shape: [58, 66, 60, 70, 56] },
    heal: { id: 'heal', shape: [64, 60, 58, 62, 70] },
    connect: { id: 'connect', shape: [56, 58, 70, 64, 64] }
  };

  // ------------------------------------------------------------------ levels
  const LEVELS = {
    1: { id: 'year', title: 'one year', years: 1, seconds: 100, aging: false, events: false, habits: false, wants: false, death: false },
    2: { id: 'decade', title: 'ten years', years: 10, seconds: 150, aging: true, events: true, habits: true, wants: false, death: false },
    3: { id: 'life', title: 'a life', years: null, seconds: 240, aging: true, events: true, habits: true, wants: true, death: true }
  };

  // ------------------------------------------------------------ life events
  // Each event has an age curve `w`: how likely it is at each age, as
  // [age, weight] points joined by straight lines, zero outside them. Events
  // land only where life plausibly puts them: children in the twenties and
  // thirties, a career's demands in the thirties and forties, parents needing
  // you in the forties to sixties, health asking more as the years go on.
  // A life that starts at 44 gets a life from 44 on, not a young life shifted.
  //   shock   instant change to the signals (mint, apricot, blue, rose, gold)
  //   offset  a lasting shift in where signals rest, fading over tau years
  //   gain    one act lands softer for a while
  //   pull    what this moment makes you want; your aim decides how much of it
  //           reshapes your target (see AIM_WEIGHT), fading over targetTau years
  //   max     how many times it can happen in one life
  //   text    words, chosen by age and by how many times it has happened
  //   parent  needs children: a child arrived in this life, or the life began
  //           at 36 or later (old enough to have had them already)
  //   blockedBy  cannot follow these events
  const EVENTS = [
    { id: 'school', w: [[5, 0], [6, 1], [14, 1], [15, 0]], max: 1, text: () => 'a new school',
      shock: [0, 2, -8, 0, -4], offset: { v: [0, 0, -3, 0, 0], tau: 1 } },
    { id: 'bestfriend', w: [[6, 0], [7, 1], [16, 1], [18, 0.5], [25, 0]], max: 1, text: () => 'a best friend',
      shock: [2, 2, 8, 0, 6], offset: { v: [0, 0, 3, 0, 2], tau: 2 } },
    { id: 'exams', w: [[14, 0], [15, 1], [18, 1], [19, 0]], max: 1, text: () => 'exams',
      shock: [-4, -4, -4, 0, -10], fatigue: 1.5 },
    { id: 'heartbreak', w: [[13, 0], [15, 1], [21, 1], [24, 0.3], [26, 0]], max: 1, text: () => 'your first heartbreak',
      shock: [-4, -2, -8, 0, -12], pull: [0, 0, -4, 0, 4], targetTau: 3 },
    { id: 'leavehome', w: [[16, 0], [18, 1], [22, 1], [25, 0]], max: 1, text: () => 'you leave home',
      shock: [-4, 2, -6, -8, 4], offset: { v: [0, 0, 0, -4, 0], tau: 3 }, pull: [0, 4, 0, 6, 0], targetTau: 8 },
    { id: 'love', w: [[16, 0], [18, 1], [30, 1.2], [40, 0.5], [50, 0.2], [65, 0.08], [80, 0]], max: 2,
      text: (a, n) => (n === 0 && a < 40 ? 'you fall in love' : 'you fall in love again'),
      shock: [4, 2, 8, -2, 8], offset: { v: [0, 0, 4, 0, 3], tau: 3 }, pull: [0, 0, 6, 0, 4], targetTau: 10 },
    { id: 'child', w: [[19, 0], [22, 0.6], [27, 1.4], [34, 1.4], [38, 0.5], [41, 0.08], [43, 0]], max: 2,
      text: (a, n) => (n === 0 ? 'a child arrives' : 'another child arrives'),
      shock: [-4, -7, 8, -5, -6], offset: { v: [0, -5, 6, -4, -4], tau: 6 }, pull: [0, -4, 8, 4, -2], targetTau: 15 },
    { id: 'work', w: [[23, 0], [27, 0.8], [32, 1.2], [45, 1.2], [52, 0.5], [57, 0]], max: 2,
      text: () => 'your work asks for everything',
      shock: [-2, -5, -8, 10, -6], offset: { v: [0, -3, -5, 5, -5], tau: 3 }, gain: { i: 3, f: 0.75, tau: 2 }, pull: [0, 0, -3, 8, 0], targetTau: 6 },
    { id: 'firstjob', w: [[18, 0], [20, 1], [26, 1], [28, 0]], max: 1, text: () => 'the first real job',
      shock: [0, -4, -4, 12, 0], offset: { v: [0, -2, -2, 4, 0], tau: 3 }, pull: [0, 0, 0, 4, 0], targetTau: 6 },
    { id: 'noticed', w: [[26, 0], [30, 0.8], [48, 0.8], [56, 0]], max: 1, text: () => 'a bigger role at work',
      shock: [2, 0, -2, 10, 6] },
    { id: 'jobloss', w: [[22, 0], [25, 0.4], [58, 0.4], [62, 0]], max: 1, text: () => 'you lose your job',
      shock: [-4, 0, 2, -14, -8], offset: { v: [0, 0, 0, -5, -2], tau: 2 }, pull: [0, 0, 2, 6, 0], targetTau: 4 },
    { id: 'city', w: [[18, 0], [20, 1], [32, 1], [42, 0.4], [55, 0.1], [62, 0]], max: 1, text: () => 'a new city',
      shock: [3, 4, -9, -2, 5], offset: { v: [0, 3, -5, 0, 3], tau: 4 }, pull: [0, 2, 4, 0, 0], targetTau: 6 },
    { id: 'burnout', w: [[26, 0], [32, 0.8], [50, 0.8], [58, 0]], max: 1, text: () => 'you burn out',
      shock: [-4, -6, -4, 2, -12], fatigue: 3, pull: [2, 0, 0, -6, 6], targetTau: 8 },
    { id: 'windfall', w: [[18, 0], [20, 0.5], [90, 0.5], [92, 0]], max: 2, text: () => 'a windfall',
      shock: [4, 0, 2, 14, 6], offset: { v: [0, 0, 0, 4, 2], tau: 4 } },
    { id: 'friend', w: [[22, 0], [25, 0.6], [95, 0.6]], max: 2, text: () => 'an old friend comes back',
      shock: [2, 2, 8, 0, 6], offset: { v: [0, 0, 4, 0, 3], tau: 3 } },
    { id: 'wind', w: [[28, 0], [32, 0.5], [80, 0.5], [88, 0]], max: 2, text: () => 'a second wind',
      shock: [2, 10, 0, 0, 6], fatigue: -99 },
    { id: 'parents', w: [[36, 0], [42, 0.6], [50, 1.2], [60, 1], [68, 0.3], [72, 0]], max: 1, text: () => 'a parent needs looking after', blockedBy: ['parentgone'],
      shock: [-2, -4, 4, -6, -8], offset: { v: [0, -3, 0, -3, -4], tau: 4 }, pull: [0, -2, 6, 0, -2], targetTau: 8 },
    { id: 'parentgone', w: [[35, 0], [45, 0.5], [55, 1], [65, 0.8], [75, 0.2], [80, 0]], max: 1, text: () => 'you lose a parent',
      shock: [-4, -2, -10, 0, -12], offset: { v: [0, 0, -4, 0, -6], tau: 3 }, pull: [0, 0, 4, 0, 2], targetTau: 5 },
    { id: 'nest', w: [[44, 0], [48, 0.8], [56, 0.8], [62, 0]], max: 1, text: () => 'the children leave home', parent: true,
      shock: [0, 2, -8, 0, -4], offset: { v: [0, 0, -4, 0, 0], tau: 5 }, pull: [0, 2, -4, 0, 4], targetTau: 10 },
    { id: 'grandchild', w: [[50, 0], [56, 0.5], [62, 1], [75, 0.6], [85, 0]], max: 2, parent: true,
      text: (a, n) => (n === 0 ? 'a grandchild arrives' : 'another grandchild'),
      shock: [2, 0, 10, -2, 8], offset: { v: [0, 0, 4, 0, 3], tau: 4 }, pull: [0, 0, 6, 0, 2], targetTau: 10 },
    { id: 'retire', w: [[56, 0], [60, 0.8], [64, 1.4], [68, 0.8], [72, 0]], max: 1, text: () => 'you stop working',
      shock: [-2, 4, 4, -10, 6], offset: { v: [0, 2, 3, -8, 3], tau: 10 }, pull: [0, 2, 4, -8, 4], targetTau: 12 },
    { id: 'body', w: [[38, 0], [45, 0.4], [60, 0.9], [80, 1.2], [110, 1.2]], max: 2,
      text: a => (a < 58 ? 'a health scare' : a < 75 ? 'the body asks for more' : 'the body slows down'),
      shock: [-8, -12, -2, -4, -6], gain: { i: 1, f: 0.75, tau: 2 }, wear: 1, pull: [2, 6, 0, 0, 0], targetTau: 10 },
    { id: 'illness', w: [[45, 0], [55, 0.3], [70, 0.8], [90, 1], [110, 1]], max: 1, text: () => 'a long illness',
      shock: [-10, -14, -4, -6, -10], offset: { v: [-2, -5, 0, 0, -3], tau: 3 }, gain: { i: 1, f: 0.7, tau: 3 }, wear: 2.5, pull: [4, 4, 0, 0, 4], targetTau: 6 },
    { id: 'loss', w: [[20, 0], [22, 0.04], [45, 0.1], [55, 0.4], [70, 0.9], [95, 1.2], [110, 1.2]], max: 2,
      text: a => (a < 50 ? 'you lose someone close' : 'someone you love is gone'),
      shock: [-6, -4, -12, -4, -14], offset: { v: [0, 0, -6, 0, -8], tau: 3 }, pull: [0, 0, 4, 0, 4], targetTau: 5 },
    { id: 'plateau', w: [[46, 0], [50, 0.7], [57, 0.7], [60, 0]], max: 1, text: () => 'work plateaus, something else calls',
      shock: [0, 0, 4, -8, 10], offset: { v: [0, 0, 2, -3, 4], tau: 4 }, pull: [0, 2, 4, -6, 6], targetTau: 10 },
    { id: 'smaller', w: [[74, 0], [78, 0.8], [110, 1]], max: 1, text: () => 'the world gets smaller',
      shock: [-4, -8, -6, -4, 2], offset: { v: [0, -4, -3, -2, 0], tau: 6 }, pull: [2, 0, 4, -4, 4], targetTau: 12 },
    { id: 'friendgone', w: [[60, 0], [66, 0.6], [110, 0.8]], max: 1, text: () => 'friends begin to go',
      shock: [-2, -2, -8, 0, -8], offset: { v: [0, 0, -3, 0, -3], tau: 2 } }
  ];
  const EVENT_BY_ID = Object.fromEntries(EVENTS.map(e => [e.id, e]));

  function eventWeight(e, a) {
    const w = e.w;
    if (a < w[0][0] || a > w[w.length - 1][0]) return 0;
    for (let k = 1; k < w.length; k++) {
      if (a <= w[k][0]) {
        const f = (a - w[k - 1][0]) / (w[k][0] - w[k - 1][0] || 1);
        return w[k - 1][1] + f * (w[k][1] - w[k - 1][1]);
      }
    }
    return w[w.length - 1][1];
  }

  // How much of an event's pull each aim takes to heart, per signal.
  const AIM_WEIGHT = {
    build: [0.4, 1, 0.4, 1, 0.5],
    heal: [1, 0.5, 0.5, 0.4, 1],
    connect: [0.4, 0.4, 1, 0.5, 1]
  };

  // ------------------------------------------------------------ randomness
  // Separate seeded streams, so play never changes what life deals.
  function hash32(a, b) {
    let h = (Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x846ca68b) >>> 0; h ^= h >>> 16;
    return h >>> 0;
  }
  function mulberry(state) { // state: {s}
    state.s = (state.s + 0x6d2b79f5) >>> 0;
    let t = state.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function lcg(state) { // the v0.2 generator, kept for the noise stream
    state.s = (Math.imul(1664525, state.s) + 1013904223) >>> 0;
    return state.s / 4294967296;
  }
  function gauss(state) {
    const u = Math.max(1e-12, mulberry(state)), v = mulberry(state);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  const clamp = (v, min = 0, max = 100) => Math.max(min, Math.min(max, v));

  // --------------------------------------------------------------- scoring
  const SCORING = { tol: 4, sigma: 6 };
  function closeness(err, tol = SCORING.tol, sigma = SCORING.sigma) {
    const e = Math.abs(err);
    if (e <= tol) return 1;
    const z = (e - tol) / sigma;
    return Math.exp(-z * z);
  }

  // ------------------------------------------------------------------ fate
  const FATE_MEAN = 84, FATE_SD = 7;
  function expectedFate(age) { return Math.max(FATE_MEAN, age + 8); }

  // ------------------------------------------------------------------ create
  function create(options = {}) {
    const mode = options.mode === 'classic' ? 'classic' : 'life';
    const seed = (options.seed == null ? (mode === 'classic' ? CLASSIC.seed : 1) : options.seed) >>> 0;
    const s = {
      version: VERSION, mode, seed,
      phase: 'ready', endReason: null,
      t: 0, tick: 0,
      x: CLASSIC.baseline.slice(),
      drives: ACTIONS.map(() => [0, 0, 0, 0, 0]),
      fatigue: [0, 0, 0, 0, 0],
      last: [-Infinity, -Infinity, -Infinity, -Infinity, -Infinity],
      pending: [],
      presses: 0,
      inputs: [],
      noise: { s: seed },
      actions: mode === 'classic' ? ACTIONS : LIFE_ACTIONS,
      // classic score (v0.2): mean of 100 - mean |x - target| over ticks
      classicTotal: 0, samples: 0,
      log: []
    };
    if (mode === 'classic') {
      s.rules = { classic: true, seconds: options.seconds || CLASSIC.seconds };
      s.target = (options.target || CLASSIC.target).slice();
      s.aimShape = s.target.slice();
      s.age = 0; s.startAge = 0;
      initScore(s);
      s.span = s.rules.seconds;
      return s;
    }

    const level = LEVELS[options.level] ? Number(options.level) : 1;
    const L = LEVELS[level];
    const age = clamp(Math.round(Number(options.age == null ? 30 : options.age)), 5, 110);
    const aim = AIMS[options.aim] ? options.aim : 'build';
    s.rules = Object.assign({ level, classic: false }, L, options.rules || {});
    s.level = level; s.aim = aim; s.startAge = age; s.age = age;
    s.aimShape = (options.shape || AIMS[aim].shape).slice();
    s.target = s.aimShape.slice();
    s.want = [0, 0, 0, 0, 0];
    s.habit = [0, 0, 0, 0, 0];
    s.offsets = []; s.gains = []; s.shifts = [];
    s.wear = 0;      // years lost: to life events (lifeWear) and to living at the edges
    s.lifeWear = 0;
    s.eventRng = { s: hash32(seed, 1) };
    const fateRng = { s: hash32(seed, 2) };
    const rhythmRng = { s: hash32(seed, 3) };
    s.phase0 = SIGNALS.map(() => mulberry(rhythmRng) * Math.PI * 2);
    // fate: the age you would reach with no wear at all. Hidden until the end.
    let fate = FATE_MEAN + FATE_SD * gauss(fateRng);
    for (let k = 0; k < 20 && fate < age + 3; k++) fate = FATE_MEAN + FATE_SD * gauss(fateRng);
    if (fate < age + 3) fate = age + 3 + Math.abs(gauss(fateRng)) * 3;
    s.fate = Math.min(fate, 112);
    // time: years per second of play
    if (s.rules.years) {
      s.speed = { type: 'const', yps: s.rules.years / s.rules.seconds };
      s.endAge = age + s.rules.years;
      s.span = s.rules.years;
    } else {
      const a0 = Math.max(age, 12), F = expectedFate(age);
      const c = (Math.max(0, 12 - age) / 12 + Math.log(F / a0)) / s.rules.seconds;
      s.speed = { type: 'janet', c, floor: 12 };
      s.endAge = Infinity;
      s.span = s.fate - age;
    }
    s.x = terrainBaseline(s, age, 0).map((b, j) => clamp(b + 0)); // start at rest
    s.restStart = s.x.slice();
    s.schedule = s.rules.events ? scheduleEvents(s) : [];
    s.nextEvent = 0;
    initScore(s);
    return s;
  }

  function initScore(s) {
    s.held = 0;              // integral of closeness over years (life) or seconds (classic)
    s.elapsedSpan = 0;
    s.heldShape = [0, 0, 0, 0, 0];
    s.chosenShape = [0, 0, 0, 0, 0];
    s.inTuneSpan = [0, 0, 0, 0, 0];
    s.chordSpan = 0;
    s.close = [0, 0, 0, 0, 0];
    s.now = 0;
  }

  function yearsPerSecond(s, age) {
    if (s.rules.classic) return 0;
    if (s.speed.type === 'const') return s.speed.yps;
    return s.speed.c * Math.max(age, s.speed.floor);
  }

  // age -> seconds of play, for scheduling (deterministic, ignores actions)
  function secondsAtAge(s, a) {
    if (s.speed.type === 'const') return (a - s.startAge) / s.speed.yps;
    const c = s.speed.c, f = s.speed.floor, a0 = s.startAge;
    let t = 0, from = a0;
    if (from < f) { const to = Math.min(a, f); t += (to - from) / (c * f); from = to; }
    if (a > from) t += Math.log(a / from) / c;
    return t;
  }

  // seconds of play -> age (inverse of secondsAtAge)
  function ageAtSeconds(s, t) {
    if (s.speed.type === 'const') return s.startAge + s.speed.yps * t;
    const c = s.speed.c, f = s.speed.floor, a0 = s.startAge;
    if (a0 < f) {
      const tf = (f - a0) / (c * f);
      if (t <= tf) return a0 + c * f * t;
      return f * Math.exp(c * (t - tf));
    }
    return a0 * Math.exp(c * t);
  }

  // Life events, spread through the stretch at a steady pace (one every
  // ~24-30 seconds of play), each placed at random within its own window.
  // Which event comes is drawn from the age curves at the age it lands at.
  function scheduleEvents(s) {
    const rng = s.eventRng, out = [];
    const end = s.rules.years ? s.startAge + s.rules.years : s.fate;
    const T = secondsAtAge(s, end);
    const spacing = s.rules.years ? 30 : 24;
    // about one event per 24-30 s of play, but no more than one per ~2.5 years
    const K = Math.max(2, Math.min(Math.round(T / spacing), Math.round((end - s.startAge) / 2.5) + 1));
    const count = {}, lastAt = {};
    for (let k = 0; k < K; k++) {
      const t = T * (k + 0.25 + 0.5 * mulberry(rng)) / K;
      const u = mulberry(rng);
      if (t < 12 || t > T - 6) continue;
      const a = ageAtSeconds(s, t);
      const prev = out.length ? out[out.length - 1].id : null;
      const pool = [];
      let total = 0;
      for (const e of EVENTS) {
        if ((count[e.id] || 0) >= e.max || e.id === prev) continue;
        if (lastAt[e.id] != null && a - lastAt[e.id] < 6) continue; // no repeat within six years
        if (e.parent && !count.child && s.startAge < 36) continue;
        if (e.blockedBy && e.blockedBy.some(id => count[id])) continue;
        const w = eventWeight(e, a);
        if (w > 0) { pool.push([e, w]); total += w; }
      }
      // A thin pool means nothing much is likely at this age: let the year be quiet
      // rather than force a rare event.
      if (total < 0.4) continue;
      let r = total * u, pick = pool[pool.length - 1][0];
      for (const [e, w] of pool) { if ((r -= w) <= 0) { pick = e; break; } }
      const n = count[pick.id] || 0;
      count[pick.id] = n + 1;
      lastAt[pick.id] = a;
      out.push({ id: pick.id, t, age: a, text: pick.text(a, n) });
    }
    return out;
  }

  function terrainAge(s) { return s.rules.aging ? s.age : s.startAge; }

  function terrainBaseline(s, a, t) {
    const b = [0, 0, 0, 0, 0];
    for (let j = 0; j < N; j++) {
      let v = interp(KNOTS, AGE_BASELINE[j], a);
      v += RHYTHM_AMP[j] * Math.sin(2 * Math.PI * t / RHYTHM_PERIOD[j] + s.phase0[j]);
      b[j] = v;
    }
    return b;
  }

  function fade(list, age) {
    const v = [0, 0, 0, 0, 0];
    for (const o of list) {
      const k = Math.exp(-(age - o.age) / o.tau);
      for (let j = 0; j < N; j++) v[j] += o.v[j] * k;
    }
    return v;
  }

  function actionGain(s, i) {
    if (s.rules.classic) return 1;
    let g = interp(KNOTS, AGE_POTENCY[i], terrainAge(s));
    for (const m of s.gains) if (m.i === i) g *= 1 - (1 - m.f) * Math.exp(-(s.age - m.age) / m.tau);
    return g;
  }

  // ------------------------------------------------------------------ input
  function canPress(s, i) {
    return s.phase !== 'ended' && s.t - s.last[i] >= CLASSIC.cooldown;
  }

  function scarcity(s, i) {
    return s.rules.classic ? 1 : interp(KNOTS, AGE_SCARCITY[i], terrainAge(s));
  }

  function strengthOf(s, i) {
    return 1 / (1 + CLASSIC.fatigueGain * s.fatigue[i]);
  }

  function press(s, i) {
    if (!(i >= 0 && i < N)) return { ok: false, reason: 'unknown' };
    if (s.phase === 'ended') return { ok: false, reason: 'ended' };
    if (s.phase === 'ready') s.phase = 'running';
    if (s.t - s.last[i] < CLASSIC.cooldown) return { ok: false, reason: 'cooldown' };
    const move = s.actions[i];
    const strength = 1 / (1 + CLASSIC.fatigueGain * s.fatigue[i]);
    const e = strength * actionGain(s, i);
    s.last[i] = s.t; s.presses++;
    if (s.rules.classic) s.fatigue[i]++; else s.fatigue[i] += scarcity(s, i);
    s.x = s.x.map((v, j) => clamp(v + move.fast[j] * e));
    s.drives[i] = s.drives[i].map((v, j) => v + move.drive[j] * e);
    s.pending.push({ at: s.t + move.delay, values: move.slow.map(v => v * e), from: i, t0: s.t });
    s.inputs.push({ t: s.t, i });
    return { ok: true, strength, effect: e };
  }

  // ------------------------------------------------------------------- step
  function step(s) {
    if (s.phase === 'ended') return [];
    if (s.phase === 'ready') s.phase = 'running';
    return s.rules.classic ? stepClassic(s) : stepLife(s);
  }

  // Bit-for-bit the v0.2 update (recursion.html, function step).
  function stepClassic(s) {
    s.t += DT; s.tick++;
    s.pending = s.pending.filter(ev => {
      if (ev.at > s.t) return true;
      s.x = s.x.map((v, j) => clamp(v + ev.values[j]));
      return false;
    });
    ACTIONS.forEach((m, i) => {
      s.fatigue[i] *= Math.exp(-DT / CLASSIC.fatigueTau);
      s.drives[i] = s.drives[i].map(v => v * Math.exp(-DT / m.decay));
    });
    const previous = s.x;
    s.x = previous.map((v, j) => {
      const drive = s.drives.reduce((total, row) => total + row[j], 0);
      const drift = CLASSIC.relax[j] * (CLASSIC.baseline[j] - v);
      const coupling = CLASSIC.coupling * (previous[(j + 1) % N] - v);
      return clamp(v + DT * (drive + drift + coupling) + (s.quiet ? 0 : (lcg(s.noise) - 0.5) * CLASSIC.noise * Math.sqrt(DT)));
    });
    s.classicTotal += 100 - s.x.reduce((sum, x, j) => sum + Math.abs(x - s.target[j]), 0) / N;
    s.samples++;
    accumulate(s, DT);
    if (s.t >= s.rules.seconds) { s.phase = 'ended'; s.endReason = 'time'; return [{ type: 'end', reason: 'time' }]; }
    return [];
  }

  function stepLife(s) {
    const out = [];
    const yps = yearsPerSecond(s, s.age);
    const dy = yps * DT;
    s.t += DT; s.tick++;
    s.age += dy;

    // delayed impulses land
    s.pending = s.pending.filter(ev => {
      if (ev.at > s.t) return true;
      s.x = s.x.map((v, j) => clamp(v + ev.values[j]));
      out.push({ type: 'land', from: ev.from, values: ev.values });
      return false;
    });

    // life happens
    while (s.nextEvent < s.schedule.length && s.schedule[s.nextEvent].t <= s.t) {
      const ev = s.schedule[s.nextEvent++];
      fire(s, ev, out);
    }

    const ta = terrainAge(s);
    const ftau = interp(KNOTS, AGE_FATIGUE_TAU, ta);
    for (let i = 0; i < N; i++) {
      s.fatigue[i] *= Math.exp(-DT / ftau);
      const k = Math.exp(-DT / s.actions[i].decay);
      for (let j = 0; j < N; j++) s.drives[i][j] *= k;
    }

    const base = terrainBaseline(s, ta, s.t);
    const off = fade(s.offsets, s.age);
    const relaxK = interp(KNOTS, AGE_RELAX, ta);
    const amp = interp(KNOTS, AGE_NOISE, ta);
    const prev = s.x;
    const next = [0, 0, 0, 0, 0];
    for (let j = 0; j < N; j++) {
      let drive = 0;
      for (let i = 0; i < N; i++) drive += s.drives[i][j];
      const b = base[j] + off[j] + s.habit[j];
      const drift = LIFE_RELAX[j] * relaxK * (b - prev[j]);
      const coupling = CLASSIC.coupling * (prev[(j + 1) % N] - prev[j]);
      next[j] = clamp(prev[j] + DT * (drive + drift + coupling) + (s.quiet ? 0 : (lcg(s.noise) - 0.5) * amp * Math.sqrt(DT)));
    }
    s.x = next;

    // habits: where you keep a signal, it slowly learns to rest
    if (s.rules.habits && dy > 0) {
      const restAge = AGE_BASELINE.map(row => interp(KNOTS, row, ta));
      const k = 1 - Math.exp(-dy / 6);
      for (let j = 0; j < N; j++) {
        const want = clamp(s.x[j] - restAge[j] - off[j], -10, 10);
        s.habit[j] += (want - s.habit[j]) * k;
      }
    }

    // the target: your aim, as life has reshaped it, plus what you crave
    const shift = fade(s.shifts, s.age);
    if (s.rules.wants) {
      for (let j = 0; j < N; j++) {
        const over = s.x[j] - s.target[j] - 4;
        if (over > 0) s.want[j] = Math.min(12, s.want[j] + 0.06 * over * DT);
        else s.want[j] *= Math.exp(-DT / 14);
      }
    }
    for (let j = 0; j < N; j++) s.target[j] = clamp(s.aimShape[j] + shift[j] + s.want[j], 10, 92);

    // wear: years taken by living at the edges
    if (dy > 0) {
      for (let j = 0; j < N; j++) {
        const v = s.x[j];
        if (v < 10) s.wear += 0.8 * (10 - v) / 10 * dy;
        else if (v > 90) s.wear += 0.8 * (v - 90) / 10 * dy;
      }
    }

    accumulate(s, dy);

    if (s.rules.death && s.age + s.wear >= s.fate) {
      s.phase = 'ended'; s.endReason = 'death';
      out.push({ type: 'end', reason: 'death' });
    } else if (s.age >= s.endAge - 1e-9) {
      s.phase = 'ended'; s.endReason = 'time';
      out.push({ type: 'end', reason: 'time' });
    }
    return out;
  }

  function fire(s, ev, out) {
    const def = EVENT_BY_ID[ev.id];
    s.x = s.x.map((v, j) => clamp(v + def.shock[j]));
    if (def.offset) s.offsets.push({ v: def.offset.v, tau: def.offset.tau, age: s.age });
    if (def.gain) s.gains.push({ i: def.gain.i, f: def.gain.f, tau: def.gain.tau, age: s.age });
    if (def.fatigue) for (let i = 0; i < N; i++) s.fatigue[i] = Math.max(0, s.fatigue[i] + def.fatigue);
    if (def.wear) {
      s.wear += def.wear; s.lifeWear += def.wear;
      // years taken by what life dealt are not yours to hold: only play-made
      // wear counts against the score
      if (s.rules.death) s.span = Math.max(0.5, s.span - def.wear);
    }
    if (def.pull) {
      const k = AIM_WEIGHT[s.aim] || [1, 1, 1, 1, 1];
      s.shifts.push({ v: def.pull.map((p, j) => p * k[j]), tau: def.targetTau || 8, age: s.age });
    }
    const record = { type: 'event', id: def.id, text: ev.text, age: s.age, t: s.t };
    s.log.push(record);
    out.push(record);
  }

  function accumulate(s, w) {
    let sum = 0, all = true;
    for (let j = 0; j < N; j++) {
      const err = s.x[j] - s.target[j];
      const c = closeness(err);
      s.close[j] = c; sum += c;
      const inTune = Math.abs(err) <= SCORING.tol;
      if (!inTune) all = false;
      s.heldShape[j] += s.x[j] * w;
      s.chosenShape[j] += s.target[j] * w;
      if (inTune) s.inTuneSpan[j] += w;
    }
    s.now = sum / N;
    s.held += s.now * w;
    s.elapsedSpan += w;
    if (all) s.chordSpan += w;
  }

  // ------------------------------------------------------------------- views
  function score(s) { // 0..100: share of your span held in shape
    // The span is never shorter than the life actually lived: an illness that
    // arrives after the years it takes have already passed takes only the rest.
    return 100 * s.held / Math.max(s.span, s.elapsedSpan || 0);
  }
  function classicScore(s) { return s.samples ? s.classicTotal / s.samples : 0; }

  function view(s) {
    return {
      phase: s.phase, endReason: s.endReason, t: s.t, age: s.age, startAge: s.startAge,
      x: s.x.slice(), target: s.target.slice(), aimShape: s.aimShape.slice(),
      close: s.close.slice(), inTune: s.x.map((v, j) => Math.abs(v - s.target[j]) <= SCORING.tol),
      now: s.now, sofar: s.elapsedSpan ? s.held / s.elapsedSpan : 0,
      keys: ACTIONS.map((a, i) => ({ ready: s.phase !== 'ended' && s.t - s.last[i] >= CLASSIC.cooldown, strength: strengthOf(s, i) })),
      pending: s.pending.map(p => ({ from: p.from, t0: p.t0, at: p.at, values: p.values })),
      progress: s.rules.classic ? s.t / s.rules.seconds : (s.rules.years ? (s.age - s.startAge) / s.rules.years : Math.min(1, (s.age - s.startAge) / Math.max(1, expectedFate(s.startAge) - s.startAge))),
      yps: yearsPerSecond(s, s.age), wear: s.wear || 0
    };
  }

  function summary(s) {
    const w = s.elapsedSpan || 1;
    return {
      mode: s.mode, level: s.level, aim: s.aim, seed: s.seed,
      score: score(s), classicScore: classicScore(s),
      startAge: s.startAge, age: s.age, fate: s.fate, wear: s.wear || 0, lifeWear: s.lifeWear || 0, endReason: s.endReason,
      span: s.span, presses: s.presses,
      heldShape: s.heldShape.map(v => v / w), chosenShape: s.chosenShape.map(v => v / w),
      inTune: s.inTuneSpan.map(v => v / w), chord: s.chordSpan / w,
      events: s.log.slice()
    };
  }

  function clone(s) {
    const c = Object.assign({}, s);
    c.x = s.x.slice(); c.drives = s.drives.map(r => r.slice()); c.fatigue = s.fatigue.slice(); c.last = s.last.slice();
    c.pending = s.pending.slice(); c.noise = { s: s.noise.s }; c.target = s.target.slice();
    c.heldShape = s.heldShape.slice(); c.chosenShape = s.chosenShape.slice(); c.inTuneSpan = s.inTuneSpan.slice(); c.close = s.close.slice();
    if (s.want) { c.want = s.want.slice(); c.habit = s.habit.slice(); c.offsets = s.offsets.slice(); c.gains = s.gains.slice(); c.shifts = s.shifts.slice(); }
    c.log = s.log.slice(); c.inputs = s.inputs.slice();
    return c;
  }

  // Replay a life from its options and inputs. With no inputs, this is the
  // life that would have happened without you.
  function replay(options, inputs = []) {
    const s = create(options);
    let k = 0;
    const sorted = inputs.slice().sort((a, b) => a.t - b.t);
    while (s.phase !== 'ended' && s.tick < 100000) {
      while (k < sorted.length && sorted[k].t <= s.t + 1e-9) { press(s, sorted[k].i); k++; }
      step(s);
    }
    return s;
  }

  function counterfactual(s) {
    const opts = s.mode === 'classic' ? { mode: 'classic', seed: s.seed, target: s.target } :
      { mode: 'life', level: s.level, age: s.startAge, aim: s.aim, seed: s.seed, shape: s.aimShape, rules: s.rules };
    return summary(replay(opts, []));
  }

  return {
    VERSION, DT, N, SIGNALS, ACTIONS, LIFE_ACTIONS, AIMS, AIM_WEIGHT, LEVELS, EVENTS, CLASSIC, SCORING, eventWeight,
    create, press, step, view, summary, score, classicScore, clone, replay, counterfactual,
    canPress, strengthOf, gainOf: actionGain, scarcity, closeness, yearsPerSecond, secondsAtAge, ageAtSeconds,
    _internal: { interp, KNOTS, AGE_BASELINE, AGE_RELAX, AGE_POTENCY, AGE_SCARCITY, LIFE_RELAX, AGE_FATIGUE_TAU, AGE_NOISE, RHYTHM_PERIOD, RHYTHM_AMP, hash32, mulberry, lcg, expectedFate }
  };
}));
