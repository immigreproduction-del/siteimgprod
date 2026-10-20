// Le Juste Kafpoint : 5 manches, le serveur garde les prix et note chaque réponse.
// Le téléphone ne reçoit que les produits (nom, image), et le prix une fois la manche jouée.
import { CATALOG } from "./_juste-kafpoint-catalog.js";

export const GRACE_MS = 3000;
// Le chrono d'une manche démarre après l'écran de transition (révélation du prix, titre de la manche).
export const LEAD_MS = 3500;
export const ROUNDS = [
  { kind: "plusmoins", title: "Plus ou moins", seconds: 30, tries: 6 },
  { kind: "bonprix", title: "Le bon prix", seconds: 15 },
  { kind: "duel", title: "Le duel", seconds: 20, duels: 5 },
  { kind: "caddie", title: "Le caddie", seconds: 30 },
  { kind: "vitrine", title: "La vitrine", seconds: 30 },
];
const TRY_POINTS = [1000, 800, 650, 500, 400, 300];
export const TIERS = [
  { score: 1500, kp: 5, label: "Client" },
  { score: 2500, kp: 10, label: "Bon acheteur" },
  { score: 3500, kp: 20, label: "Négociateur" },
  { score: 4500, kp: 35, label: "Expert du bled" },
  { score: 5500, kp: 50, label: "Le Juste Kafpoint" },
];

export function tierFor(points) {
  let reached = null;
  for (const tier of TIERS) if (points >= tier.score) reached = tier;
  return reached;
}

function random(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6D2B79F5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const byId = new Map(CATALOG.map((product) => [product.id, product]));
const priceOf = (id) => byId.get(id).price;
const ABSURD = 1_000_000;
const DUEL_MIN_RATIO = 1.12;
const DUEL_MAX_RATIOS = [1.8, 2.6, 4];

// Un faux prix qui ressemble à un vrai : mêmes centimes, même ordre de grandeur.
export function lookAlike(real, value) {
  const cents = Math.round(real * 100) % 100;
  let result;
  // Sous 10 € : un prix rond garde des leurres ronds, sinon les centimes trahiraient la bonne réponse.
  if (real < 10 && !cents) result = Math.max(1, Math.round(value));
  else if (real < 10) {
    result = Math.max(.1, Math.round(value * 10) / 10) + (cents % 10) / 100;
    if (Number.isInteger(result)) result += .5;
  }
  else if (real < 1000) result = Math.max(1, Math.round(value)) - (cents ? 1 : 0) + cents / 100;
  else if (real < ABSURD) result = Math.round(value / 10) * 10;
  else result = Math.round(value / 100000) * 100000;
  return Math.max(.09, Math.round(result * 100) / 100);
}

function pick(next, list) {
  return list.splice(Math.floor(next() * list.length), 1)[0];
}

// Une partie : les produits de chaque manche, tirés au hasard en évitant ceux que le joueur a vus récemment.
export function newGame(seed, recent = [], now = Date.now()) {
  const next = random(seed);
  const seen = new Set(recent);
  let pool = CATALOG.filter((product) => !seen.has(product.id));
  if (pool.length < 30) pool = CATALOG.slice();
  const take = (test) => {
    const fits = pool.filter(test);
    const chosen = pick(next, fits.length ? fits : pool.filter((product) => product.price < ABSURD));
    pool = pool.filter((product) => product.id !== chosen.id);
    return chosen;
  };
  const r1 = take((product) => product.price >= 8 && product.price <= 2000);
  const r5 = take((product) => product.price >= 300 && product.price < ABSURD);
  const r2 = take(() => true);
  const factors = [.5, .65, .8, 1.25, 1.5, 1.8, 2.4];
  const options = [r2.price];
  while (options.length < 4) {
    const factor = factors.length ? factors.splice(Math.floor(next() * factors.length), 1)[0] : 2 + options.length;
    const fake = lookAlike(r2.price, r2.price * factor);
    if (!options.includes(fake)) options.push(fake);
  }
  for (let index = options.length - 1; index > 0; index -= 1) {
    const other = Math.floor(next() * (index + 1));
    [options[index], options[other]] = [options[other], options[index]];
  }
  const r4 = [take((product) => product.price < 150), take((product) => product.price < 150), take((product) => product.price < 150)];
  // Duels serrés : deux produits de prix proches (pas une Ferrari contre un Sopalin).
  // On élargit l'écart seulement s'il ne reste rien d'assez proche.
  const close = (first, max) => (product) => {
    const ratio = Math.max(product.price, first.price) / Math.min(product.price, first.price);
    return product.price < ABSURD && ratio >= DUEL_MIN_RATIO && ratio <= max;
  };
  const duels = [];
  for (let index = 0; index < ROUNDS[2].duels; index += 1) {
    const first = take((product) => product.price < ABSURD && pool.some((other) => other !== product && close(product, DUEL_MAX_RATIOS[0])(other)));
    const max = DUEL_MAX_RATIOS.find((ratio) => pool.some(close(first, ratio))) ?? Infinity;
    const second = take(close(first, max));
    duels.push([first.id, second.id]);
  }
  return {
    step: 0,
    startedAt: now,
    roundAt: now + LEAD_MS,
    scores: [0, 0, 0, 0, 0],
    done: false,
    r1: { id: r1.id, tries: [] },
    r2: { id: r2.id, options },
    r3: { duels, index: 0, streak: 0, picks: [] },
    r4: { ids: r4.map((product) => product.id) },
    r5: { id: r5.id },
  };
}

export function usedIds(state) {
  return [state.r1.id, state.r2.id, ...state.r3.duels.flat(), ...state.r4.ids, state.r5.id];
}

const show = (id) => {
  const product = byId.get(id);
  return { id, name: product.name, detail: product.detail, emoji: product.emoji, image: product.image || "" };
};

// Ce que le téléphone voit de la manche en cours : jamais un prix pas encore joué.
export function publicRound(state, now = Date.now()) {
  if (state.done) return null;
  const round = ROUNDS[state.step];
  const base = { index: state.step, kind: round.kind, title: round.title, seconds: round.seconds, leftMs: Math.min(round.seconds * 1000, Math.max(0, round.seconds * 1000 - (now - state.roundAt))) };
  if (round.kind === "plusmoins") return { ...base, products: [show(state.r1.id)], triesLeft: round.tries - state.r1.tries.length, tries: state.r1.tries };
  if (round.kind === "bonprix") return { ...base, products: [show(state.r2.id)], options: state.r2.options };
  if (round.kind === "duel") return { ...base, products: state.r3.duels[state.r3.index].map(show), duel: state.r3.index, duels: state.r3.duels.length, streak: state.r3.streak };
  if (round.kind === "caddie") return { ...base, products: state.r4.ids.map(show) };
  return { ...base, products: [show(state.r5.id)] };
}

function closeRound(state, points, now) {
  state.scores[state.step] = Math.max(0, Math.round(points));
  state.step += 1;
  state.roundAt = now + LEAD_MS;
  if (state.step >= ROUNDS.length) state.done = true;
}

const total = (state) => state.scores.reduce((sum, value) => sum + value, 0);
const whole = (value) => {
  const number = Math.round(Number(value));
  return Number.isFinite(number) && number >= 0 && number <= 1e9 ? number : null;
};

// Une réponse du joueur. Renvoie ce qu'il faut afficher (indice, prix révélé, points).
export function answer(state, input = {}, now = Date.now()) {
  if (state.done) return { error: "Partie terminée." };
  const round = ROUNDS[state.step];
  const elapsed = now - state.roundAt;
  const late = Boolean(input.timeout) || elapsed > round.seconds * 1000 + GRACE_MS;
  const speed = (max, perSecond) => Math.min(max, Math.max(0, (round.seconds * 1000 - elapsed) / 1000) * perSecond);
  const kind = round.kind;

  if (kind === "plusmoins") {
    const target = Math.round(priceOf(state.r1.id));
    const guess = late ? null : whole(input.value);
    if (!late && guess === null) return { error: "Donne un prix." };
    if (late) {
      closeRound(state, 0, now);
      return { kind, end: true, timeout: true, price: priceOf(state.r1.id), points: 0 };
    }
    state.r1.tries.push(guess);
    if (guess === target) {
      const points = TRY_POINTS[state.r1.tries.length - 1] + speed(150, 5);
      closeRound(state, points, now);
      return { kind, end: true, hint: "juste", guess, price: priceOf(state.r1.id), points: state.scores[0] };
    }
    const hint = guess < target ? "plus" : "moins";
    if (state.r1.tries.length >= round.tries) {
      closeRound(state, 0, now);
      return { kind, end: true, hint, guess, price: priceOf(state.r1.id), points: 0 };
    }
    return { kind, end: false, hint, guess, triesLeft: round.tries - state.r1.tries.length };
  }

  if (kind === "bonprix") {
    const choice = late ? -1 : Math.trunc(Number(input.value));
    const price = priceOf(state.r2.id);
    const right = state.r2.options[choice] === price;
    closeRound(state, right ? 400 + speed(150, 10) : 0, now);
    return { kind, end: true, timeout: late, choice, correct: right, price, answer: state.r2.options.indexOf(price), points: state.scores[1] };
  }

  if (kind === "duel") {
    const pair = state.r3.duels[state.r3.index];
    const prices = pair.map(priceOf);
    if (late) {
      const points = state.r3.picks.reduce((sum, pick) => sum + pick.points, 0);
      closeRound(state, points, now);
      return { kind, end: true, timeout: true, prices, points };
    }
    const choice = Math.trunc(Number(input.value)) === 1 ? 1 : 0;
    const right = prices[choice] >= prices[1 - choice];
    state.r3.streak = right ? state.r3.streak + 1 : 0;
    const points = right ? 50 + 50 * state.r3.streak : 0;
    state.r3.picks.push({ choice, right, points });
    state.r3.index += 1;
    const end = state.r3.index >= state.r3.duels.length;
    const sum = state.r3.picks.reduce((all, pick) => all + pick.points, 0);
    if (end) closeRound(state, sum, now);
    return { kind, end, choice, correct: right, prices, points, streak: state.r3.streak, roundPoints: sum };
  }

  if (kind === "caddie") {
    const prices = state.r4.ids.map(priceOf);
    const sum = Math.round(prices.reduce((all, value) => all + value, 0) * 100) / 100;
    const guess = late ? null : whole(input.value);
    if (!late && guess === null) return { error: "Donne un total." };
    let points = 0;
    let exact = false;
    if (guess !== null) {
      exact = Math.abs(guess - sum) <= 1;
      points = exact ? 1250 : 1000 * Math.max(0, 1 - 2 * (Math.abs(guess - sum) / sum));
    }
    closeRound(state, points, now);
    return { kind, end: true, timeout: late, guess, prices, total: sum, exact, points: state.scores[3] };
  }

  const price = priceOf(state.r5.id);
  const guess = late ? null : whole(input.value);
  if (!late && guess === null) return { error: "Donne un prix." };
  let points = 0;
  let over = false;
  let exact = false;
  if (guess !== null) {
    over = guess > Math.round(price);
    if (!over) {
      const gap = price - guess;
      exact = gap <= Math.max(1, price * .01);
      points = 1500 * Math.max(0, 1 - 2.5 * (gap / price)) + (exact ? 1000 : 0);
    }
  }
  closeRound(state, points, now);
  return { kind, end: true, timeout: late, guess, price, over, exact, points: state.scores[4] };
}

export function summary(state) {
  const score = total(state);
  return { score, rounds: state.scores.slice(), tier: tierFor(score), done: state.done };
}
