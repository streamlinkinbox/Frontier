// PixelCoin economy. All prices are expressed in Pixel Coin (PXC) unless noted.
// Fixed conversion rates: every asset has a fixed PXC value, so swaps are deterministic.

export type Kind = 'coin' | 'bar' | 'token' | 'gem';

export interface Asset {
  id: string;
  name: string;
  symbol: string;
  kind: Kind;
  color: string;
  /** Fixed value of ONE unit, in PXC. */
  pxc: number;
}

export const ASSETS: Asset[] = [
  { id: 'pxc', name: 'Pixel Coin', symbol: 'PXC', kind: 'coin', color: '#ffc94a', pxc: 1 },
  { id: 'gold-mint', name: 'Gold Mint', symbol: 'GMT', kind: 'coin', color: '#f2b233', pxc: 25 },
  { id: 'silver-mint', name: 'Silver Mint', symbol: 'SMT', kind: 'coin', color: '#c9d3dc', pxc: 3 },
  { id: 'platinum-mint', name: 'Platinum Mint', symbol: 'PMT', kind: 'coin', color: '#e4e7ec', pxc: 40 },
  { id: 'gold-bar', name: 'Gold Bar', symbol: 'GBR', kind: 'bar', color: '#e0a526', pxc: 500 },
  { id: 'silver-bar', name: 'Silver Bar', symbol: 'SBR', kind: 'bar', color: '#aeb9c4', pxc: 60 },
  { id: 'bronze-token', name: 'Bronze Token', symbol: 'BTK', kind: 'token', color: '#b87333', pxc: 0.5 },
  { id: 'jade', name: 'Jade', symbol: 'JDE', kind: 'gem', color: '#2fbf7f', pxc: 12 },
  { id: 'amber', name: 'Amber', symbol: 'AMB', kind: 'gem', color: '#ff9f1c', pxc: 8 },
  { id: 'opal', name: 'Opal', symbol: 'OPL', kind: 'gem', color: '#b9a7ff', pxc: 15 },
  { id: 'sapphire', name: 'Sapphire', symbol: 'SPH', kind: 'gem', color: '#2f6bff', pxc: 28 },
  { id: 'emerald', name: 'Emerald', symbol: 'EMR', kind: 'gem', color: '#14b86a', pxc: 26 },
  { id: 'ruby', name: 'Ruby', symbol: 'RBY', kind: 'gem', color: '#e11d48', pxc: 30 },
  { id: 'diamond', name: 'Diamond', symbol: 'DMD', kind: 'gem', color: '#dff6ff', pxc: 90 },
];

export const ASSET_BY_ID: Record<string, Asset> = Object.fromEntries(ASSETS.map((a) => [a.id, a]));

export const SWAP_FEE = 0.02;

// ---- Corn-based price of one Pixel Coin, per country -------------------------
// 1 PXC = the value of 100 maize kernels. Local price = maize price per tonne
// (USD) x kernel weight x local FX. All market figures below are ESTIMATES and
// should be refreshed from a live source before launch.
export const KERNELS_PER_PXC = 100;
export const GRAMS_PER_KERNEL = 0.3;

export interface Country {
  code: string;
  name: string;
  currency: string;
  /** Local currency units per 1 USD (estimate). */
  perUsd: number;
  /** Maize price, USD per tonne (estimate). */
  maizeUsdPerTonne: number;
}

export const COUNTRIES: Country[] = [
  { code: 'ZA', name: 'South Africa', currency: 'ZAR', perUsd: 18.2, maizeUsdPerTonne: 215 },
  { code: 'US', name: 'United States', currency: 'USD', perUsd: 1, maizeUsdPerTonne: 200 },
  { code: 'GB', name: 'United Kingdom', currency: 'GBP', perUsd: 0.79, maizeUsdPerTonne: 230 },
  { code: 'EU', name: 'Eurozone', currency: 'EUR', perUsd: 0.92, maizeUsdPerTonne: 225 },
  { code: 'NG', name: 'Nigeria', currency: 'NGN', perUsd: 1500, maizeUsdPerTonne: 240 },
  { code: 'KE', name: 'Kenya', currency: 'KES', perUsd: 129, maizeUsdPerTonne: 250 },
  { code: 'IN', name: 'India', currency: 'INR', perUsd: 88, maizeUsdPerTonne: 235 },
  { code: 'BR', name: 'Brazil', currency: 'BRL', perUsd: 5.6, maizeUsdPerTonne: 190 },
  { code: 'MX', name: 'Mexico', currency: 'MXN', perUsd: 18.5, maizeUsdPerTonne: 205 },
  { code: 'CN', name: 'China', currency: 'CNY', perUsd: 7.2, maizeUsdPerTonne: 260 },
];

/** Price of 1 PXC in the country's local currency. */
export function pxcLocal(c: Country): number {
  const kernelKg = GRAMS_PER_KERNEL / 1000;
  const tonnesPerPxc = (KERNELS_PER_PXC * kernelKg) / 1000;
  return tonnesPerPxc * c.maizeUsdPerTonne * c.perUsd;
}

export function money(n: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(n);
  } catch {
    return `${n.toFixed(2)} ${currency}`;
  }
}

export const fmt = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });

// ---- Daily login and free matches ----------------------------------------------
export const DAILY_BASE = 10;
export const FREE_MATCHES = 3;

// ---- Subscription cards -------------------------------------------------------
export interface Plan {
  id: string;
  name: string;
  last4: string;
  /** Monthly fee in PXC. 0 = always on. */
  monthly: number;
  tint: string;
  matchDiscount: number;
  dailyBonus: number;
  /** Car purchases allowed per month. 0 = none, null = unlimited. */
  carLimit: number | null;
  /** Whether this card may pay for cars that also need gems/bars. */
  gemsAllowed: boolean;
  perks: string[];
}

export const PLANS: Plan[] = [
  {
    id: 'basic', name: 'Basic', last4: '0001', monthly: 0, tint: '#64748b',
    matchDiscount: 0, dailyBonus: 0, carLimit: 0, gemsAllowed: false,
    perks: ['Daily login reward', 'Play matches at full entry'],
  },
  {
    id: 'pulse', name: 'Pulse', last4: '2048', monthly: 40, tint: '#14b8a6',
    matchDiscount: 0.1, dailyBonus: 5, carLimit: 1, gemsAllowed: false,
    perks: ['10% off match entries', '+5 PXC daily', '1 car per month'],
  },
  {
    id: 'vanguard', name: 'Vanguard', last4: '7731', monthly: 120, tint: '#3b82f6',
    matchDiscount: 0.25, dailyBonus: 15, carLimit: 3, gemsAllowed: true,
    perks: ['25% off match entries', '+15 PXC daily', '3 cars per month', 'Gem-priced cars'],
  },
  {
    id: 'obsidian', name: 'Obsidian', last4: '9999', monthly: 350, tint: '#f5c542',
    matchDiscount: 0.4, dailyBonus: 40, carLimit: null, gemsAllowed: true,
    perks: ['40% off match entries', '+40 PXC daily', 'Unlimited cars', 'Gem-priced cars'],
  },
];

export const planById = (id: string): Plan => PLANS.find((p) => p.id === id) ?? PLANS[0];

// ---- Garage ---------------------------------------------------------------------
export type CarShape = 'hatch' | 'coupe' | 'suv' | 'pickup';

export interface Car {
  id: string;
  name: string;
  shape: CarShape;
  color: string;
  pxc: number;
  /** Extra assets required from the vault, e.g. { ruby: 2 }. */
  extra: Record<string, number>;
}

export const CARS: Car[] = [
  { id: 'volt', name: 'Volt R', shape: 'hatch', color: '#22d3ee', pxc: 320, extra: {} },
  { id: 'sahara', name: 'Sahara Pickup', shape: 'pickup', color: '#d98b3a', pxc: 650, extra: { amber: 3 } },
  { id: 'ember', name: 'Ember GT', shape: 'coupe', color: '#ef4444', pxc: 900, extra: { ruby: 2 } },
  { id: 'glacier', name: 'Glacier SUV', shape: 'suv', color: '#e8f1ff', pxc: 1400, extra: { 'silver-bar': 1 } },
  { id: 'obsidian', name: 'Obsidian Hyper', shape: 'coupe', color: '#14161c', pxc: 4200, extra: { 'gold-bar': 1, diamond: 2 } },
];

export const carById = (id: string): Car => CARS.find((c) => c.id === id) ?? CARS[0];

// ---- Match arenas ----------------------------------------------------------------
export interface Arena {
  id: string;
  name: string;
  entry: number;
  multiplier: number;
}

export const ARENAS: Arena[] = [
  { id: 'neon', name: 'Neon Sprint', entry: 5, multiplier: 2 },
  { id: 'dune', name: 'Dune Cup', entry: 20, multiplier: 2.5 },
  { id: 'titan', name: 'Titan Final', entry: 60, multiplier: 3 },
];

export const arenaById = (id: string): Arena => ARENAS.find((a) => a.id === id) ?? ARENAS[0];

export const SWAP_NOTE = `${SWAP_FEE * 100}% conversion fee`;
