import { createContext, useContext, useEffect, useReducer, type ReactNode } from 'react';
import {
  ASSET_BY_ID, DAILY_BASE, SWAP_FEE, FREE_MATCHES,
  planById, carById, arenaById, PLANS, type Plan, type Arena,
} from './data';

export interface State {
  vault: Record<string, number>;
  cardBalance: Record<string, number>;
  /** planId -> 'YYYY-MM' of the last monthly payment. */
  paidMonth: Record<string, string>;
  carsMonth: { month: string; count: number };
  garage: string[];
  freeMatches: number;
  lastLogin: string;
  streak: number;
  log: string[];
}

export const today = () => new Date().toISOString().slice(0, 10);
export const monthKey = () => new Date().toISOString().slice(0, 7);
const yesterday = () => new Date(Date.now() - 864e5).toISOString().slice(0, 10);

export type Action =
  | { type: 'login' }
  | { type: 'topup'; plan: string; amount: number }
  | { type: 'activate'; plan: string }
  | { type: 'swap'; from: string; to: string; qty: number }
  | { type: 'buyCar'; car: string; source: string }
  | { type: 'play'; arena: string; win: boolean };

const initial: State = {
  vault: { pxc: 120, 'silver-mint': 4, 'bronze-token': 20, jade: 2 },
  cardBalance: {},
  paidMonth: { basic: monthKey() },
  carsMonth: { month: monthKey(), count: 0 },
  garage: [],
  freeMatches: FREE_MATCHES,
  lastLogin: '',
  streak: 0,
  log: ['Welcome to PixelCoin'],
};

export function isActive(s: State, planId: string): boolean {
  const p = planById(planId);
  return p.monthly === 0 || s.paidMonth[planId] === monthKey();
}

export function bestPlan(s: State): Plan {
  return PLANS.filter((p) => isActive(s, p.id)).reduce((a, b) => (b.matchDiscount > a.matchDiscount ? b : a));
}

export function entryCost(s: State, arena: Arena): number {
  return Math.round(arena.entry * (1 - bestPlan(s).matchDiscount) * 100) / 100;
}

/** Units of `to` received for `qty` of `from`, after the conversion fee. */
export function swapOut(from: string, to: string, qty: number): number {
  const f = ASSET_BY_ID[from];
  const t = ASSET_BY_ID[to];
  return Math.floor(((qty * f.pxc * (1 - SWAP_FEE)) / t.pxc) * 100) / 100;
}

/** Returns an error message, or null when the action is allowed. */
export function check(s: State, a: Action): string | null {
  const pxc = s.vault.pxc ?? 0;
  switch (a.type) {
    case 'login':
      return s.lastLogin === today() ? 'Daily reward already claimed today.' : null;
    case 'topup': {
      if (!(a.amount > 0)) return 'Enter an amount above zero.';
      if (a.amount > pxc) return 'Not enough Pixel Coin in the vault.';
      if (!isActive(s, a.plan)) return 'Activate this card before topping up.';
      return null;
    }
    case 'activate': {
      const p = planById(a.plan);
      if (p.monthly === 0) return 'Basic is always on.';
      if (isActive(s, p.id)) return 'Already active this month.';
      if (pxc < p.monthly) return `Need ${p.monthly} PXC for this month.`;
      return null;
    }
    case 'swap': {
      if (a.from === a.to) return 'Pick two different assets.';
      if (!(a.qty > 0)) return 'Enter a quantity.';
      if ((s.vault[a.from] ?? 0) < a.qty) return 'Not enough in the vault.';
      if (swapOut(a.from, a.to, a.qty) <= 0) return 'Amount too small to convert.';
      return null;
    }
    case 'buyCar': {
      const car = carById(a.car);
      const extrasOk = Object.entries(car.extra).every(([id, q]) => (s.vault[id] ?? 0) >= q);
      if (!extrasOk) return 'Missing the gems or bars this car needs.';
      if (a.source === 'vault') return pxc < car.pxc ? 'Not enough Pixel Coin.' : null;
      const p = planById(a.source);
      if (!isActive(s, p.id)) return `${p.name} card is not active.`;
      if (p.carLimit === 0) return `${p.name} cannot buy cars.`;
      const used = s.carsMonth.month === monthKey() ? s.carsMonth.count : 0;
      if (p.carLimit !== null && used >= p.carLimit) return `${p.name} monthly car limit reached.`;
      if (Object.keys(car.extra).length > 0 && !p.gemsAllowed) return `${p.name} cannot pay for gem-priced cars.`;
      if ((s.cardBalance[p.id] ?? 0) < car.pxc) return `Top up ${p.name} first.`;
      return null;
    }
    case 'play': {
      const ar = arenaById(a.arena);
      if (s.freeMatches > 0) return null;
      return pxc < entryCost(s, ar) ? 'Not enough Pixel Coin for the entry fee.' : null;
    }
  }
}

const note = (s: State, text: string) => [text, ...s.log].slice(0, 12);

export function reduce(s: State, a: Action): State {
  const vault = { ...s.vault };
  const pxcNow = vault.pxc ?? 0;
  switch (a.type) {
    case 'login': {
      const streak = s.lastLogin === yesterday() ? s.streak + 1 : 1;
      const reward = DAILY_BASE + bestPlan(s).dailyBonus;
      vault.pxc = pxcNow + reward;
      const weekly = streak % 7 === 0;
      if (weekly) vault.jade = (vault.jade ?? 0) + 1;
      return {
        ...s, vault, streak, lastLogin: today(),
        log: note(s, `Daily login +${reward} PXC${weekly ? ' and 1 Jade' : ''} · day ${streak}`),
      };
    }
    case 'topup': {
      vault.pxc = pxcNow - a.amount;
      const cardBalance = { ...s.cardBalance, [a.plan]: (s.cardBalance[a.plan] ?? 0) + a.amount };
      return { ...s, vault, cardBalance, log: note(s, `Topped up ${planById(a.plan).name} with ${a.amount} PXC`) };
    }
    case 'activate': {
      const p = planById(a.plan);
      vault.pxc = pxcNow - p.monthly;
      return {
        ...s, vault, paidMonth: { ...s.paidMonth, [p.id]: monthKey() },
        log: note(s, `${p.name} card paid for ${monthKey()}`),
      };
    }
    case 'swap': {
      const out = swapOut(a.from, a.to, a.qty);
      vault[a.from] = (vault[a.from] ?? 0) - a.qty;
      vault[a.to] = (vault[a.to] ?? 0) + out;
      return {
        ...s, vault,
        log: note(s, `Converted ${a.qty} ${ASSET_BY_ID[a.from].name} → ${out} ${ASSET_BY_ID[a.to].name}`),
      };
    }
    case 'buyCar': {
      const car = carById(a.car);
      for (const [id, q] of Object.entries(car.extra)) vault[id] = (vault[id] ?? 0) - q;
      let carsMonth = s.carsMonth;
      let cardBalance = s.cardBalance;
      if (a.source === 'vault') {
        vault.pxc = pxcNow - car.pxc;
      } else {
        cardBalance = { ...s.cardBalance, [a.source]: (s.cardBalance[a.source] ?? 0) - car.pxc };
        const used = s.carsMonth.month === monthKey() ? s.carsMonth.count : 0;
        carsMonth = { month: monthKey(), count: used + 1 };
      }
      return {
        ...s, vault, cardBalance, carsMonth, garage: [...s.garage, car.id],
        log: note(s, `Bought ${car.name} (${a.source === 'vault' ? 'vault' : planById(a.source).name})`),
      };
    }
    case 'play': {
      const ar = arenaById(a.arena);
      const free = s.freeMatches > 0;
      const entry = free ? 0 : entryCost(s, ar);
      if (!free) vault.pxc = pxcNow - entry;
      const base = free ? ar.entry : entry;
      const payout = Math.round(base * ar.multiplier * 100) / 100;
      if (a.win) vault.pxc = (vault.pxc ?? 0) + payout;
      const text = a.win
        ? `Match: won ${ar.name} +${payout} PXC${free ? ' (free entry)' : ''}`
        : `Match: lost ${ar.name}${free ? ' (free entry)' : ` −${entry} PXC`}`;
      return {
        ...s, vault, freeMatches: free ? s.freeMatches - 1 : s.freeMatches,
        log: note(s, text),
      };
    }
  }
}

const KEY = 'pixelcoin.wallet.v1';

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initial;
    const parsed = JSON.parse(raw) as Partial<State>;
    return { ...initial, ...parsed, vault: { ...initial.vault, ...(parsed.vault ?? {}) } };
  } catch {
    return initial;
  }
}

interface StoreValue {
  state: State;
  send: (a: Action) => string | null;
}

const Ctx = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reduce, undefined, load);
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);
  const send = (a: Action): string | null => {
    const err = check(state, a);
    if (err) return err;
    dispatch(a);
    return null;
  };
  return <Ctx.Provider value={{ state, send }}>{children}</Ctx.Provider>;
}

export function useStore(): StoreValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore must be used inside StoreProvider');
  return v;
}
