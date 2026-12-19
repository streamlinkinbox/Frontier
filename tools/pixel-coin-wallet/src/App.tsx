import { useState } from 'react';
import { Stage3D } from './Stage3D';
import { useStore, isActive, bestPlan, entryCost, swapOut, monthKey, today, type State } from './store';
import {
  ASSETS, ASSET_BY_ID, CARS, ARENAS, PLANS, COUNTRIES, KERNELS_PER_PXC, GRAMS_PER_KERNEL,
  SWAP_NOTE, FREE_MATCHES, carById, planById, pxcLocal, money, fmt, type Kind,
} from './data';

type Tab = 'wallet' | 'vault' | 'garage' | 'matches' | 'plans';

const TABS: { id: Tab; label: string }[] = [
  { id: 'wallet', label: 'Wallet' },
  { id: 'vault', label: 'Vault' },
  { id: 'garage', label: 'Garage' },
  { id: 'matches', label: 'Matches' },
  { id: 'plans', label: 'Cards' },
];

const KIND_LABEL: Record<Kind, string> = { coin: 'Coins', bar: 'Bars', token: 'Tokens', gem: 'Gemstones' };

export function App() {
  const { state, send } = useStore();
  const [tab, setTab] = useState<Tab>('wallet');
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string | null) => {
    setToast(msg);
    if (msg) setTimeout(() => setToast((t) => (t === msg ? null : t)), 2600);
  };

  const dailyDone = state.lastLogin === today();
  const pxc = state.vault.pxc ?? 0;
  const claim = () => notify(send({ type: 'login' }) ?? 'Daily reward +' + (10 + bestPlan(state).dailyBonus) + ' PXC');

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="coin-mark" />
          <span>PixelCoin</span>
        </div>
        <div className="topbar-right">
          <span className="balance-pill">{fmt(pxc)} PXC</span>
          <button className="btn ghost" onClick={claim} disabled={dailyDone}>
            {dailyDone ? 'Claimed' : 'Daily login'}
          </button>
        </div>
      </header>

      <nav className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'tab on' : 'tab'} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>

      <main className="main">
        {tab === 'wallet' && <WalletScreen state={state} send={send} notify={notify} />}
        {tab === 'vault' && <VaultScreen state={state} send={send} notify={notify} />}
        {tab === 'garage' && <GarageScreen state={state} send={send} notify={notify} />}
        {tab === 'matches' && <MatchesScreen state={state} send={send} notify={notify} />}
        {tab === 'plans' && <PlansScreen state={state} send={send} notify={notify} />}
      </main>

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

type Send = ReturnType<typeof useStore>['send'];
type Notify = (msg: string | null) => void;

function Chip({ id }: { id: string }) {
  const a = ASSET_BY_ID[id];
  return <span className={`chip chip-${a.kind}`} style={{ background: a.color }}>{a.symbol.slice(0, 3)}</span>;
}

/* ---------------- Wallet ---------------- */

function WalletScreen({ state, send, notify }: { state: State; send: Send; notify: Notify }) {
  const [countryCode, setCountryCode] = useState('ZA');
  const [selected, setSelected] = useState('vanguard');
  const [amount, setAmount] = useState('');
  const country = COUNTRIES.find((c) => c.code === countryCode) ?? COUNTRIES[0];
  const local = pxcLocal(country);

  const holdingsPxc = ASSETS.reduce((sum, a) => sum + (state.vault[a.id] ?? 0) * a.pxc, 0);
  const plan = planById(selected);
  const active = isActive(state, plan.id);

  const topUp = () => {
    const err = send({ type: 'topup', plan: plan.id, amount: Number(amount) });
    if (err) notify(err);
    else { setAmount(''); notify(`Added ${amount} PXC to ${plan.name}`); }
  };

  return (
    <section className="screen">
      <div className="hero panel">
        <div>
          <p className="label">Total vault value</p>
          <h1 className="big">{fmt(holdingsPxc)} <span>PXC</span></h1>
          <p className="muted">≈ {money(holdingsPxc * local, country.currency)}</p>
        </div>
        <div className="rate">
          <label className="label" htmlFor="country">Country</label>
          <select id="country" value={countryCode} onChange={(e) => setCountryCode(e.target.value)}>
            {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
          <p className="rate-line">1 PXC ≈ <strong>{money(local, country.currency)}</strong></p>
          <p className="muted small">
            Value of {KERNELS_PER_PXC} maize kernels ({GRAMS_PER_KERNEL} g each) at local prices. Estimate.
          </p>
        </div>
      </div>

      <p className="label section-title">Your cards</p>
      <div className="card-stack">
        {PLANS.map((p) => {
          const on = isActive(state, p.id);
          return (
            <button
              key={p.id}
              className={`wallet-card ${selected === p.id ? 'picked' : ''} ${on ? '' : 'dim'}`}
              style={{ ['--tint' as string]: p.tint }}
              onClick={() => setSelected(p.id)}
            >
              <span className="card-top">
                <span className="card-name">{p.name}</span>
                <span className="card-status">{on ? 'Active' : 'Inactive'}</span>
              </span>
              <span className="card-chip" />
              <span className="card-bottom">
                <span>•••• {p.last4}</span>
                <strong>{fmt(state.cardBalance[p.id] ?? 0)} PXC</strong>
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid-2">
        <div className="panel">
          <p className="label">{plan.name} card</p>
          <ul className="perks">
            {plan.perks.map((perk) => <li key={perk}>{perk}</li>)}
          </ul>
          {plan.monthly > 0 && !active && (
            <button className="btn" onClick={() => { const e = send({ type: 'activate', plan: plan.id }); notify(e ?? `${plan.name} paid for ${monthKey()}`); }}>
              Pay {plan.monthly} PXC to activate
            </button>
          )}
          {active && <p className="muted small">Active for {monthKey()}. Renews by payment next month.</p>}
        </div>
        <div className="panel">
          <p className="label">Top up {plan.name}</p>
          <div className="row">
            <input
              type="number" min="0" step="1" placeholder="PXC amount" value={amount}
              onChange={(e) => setAmount(e.target.value)} aria-label="Top up amount"
            />
            <button className="btn" onClick={topUp} disabled={!amount}>Top up</button>
          </div>
          <p className="muted small">Moves Pixel Coin from the vault onto this card.</p>
        </div>
      </div>

      <p className="label section-title">Recent</p>
      <ul className="activity">
        {state.log.slice(0, 6).map((l, i) => <li key={i}>{l}</li>)}
      </ul>
    </section>
  );
}

/* ---------------- Vault ---------------- */

function VaultScreen({ state, send, notify }: { state: State; send: Send; notify: Notify }) {
  const [from, setFrom] = useState('pxc');
  const [to, setTo] = useState('gold-mint');
  const [qty, setQty] = useState('');
  const held = ASSETS.filter((a) => (state.vault[a.id] ?? 0) > 0);
  const out = swapOut(from, to, Number(qty) || 0);

  const doSwap = () => {
    const err = send({ type: 'swap', from, to, qty: Number(qty) });
    if (err) notify(err);
    else { setQty(''); notify(`Converted ${qty} ${ASSET_BY_ID[from].name}`); }
  };

  return (
    <section className="screen">
      <div className="panel stage-panel">
        <Stage3D mode="vault" holdings={state.vault} />
        <p className="muted small center">Drag to orbit · each pile is your holding (up to 10 shown)</p>
      </div>

      <div className="grid-2">
        <div className="panel">
          <p className="label">Holdings</p>
          {(['coin', 'bar', 'token', 'gem'] as Kind[]).map((k) => {
            const items = held.filter((a) => a.kind === k);
            if (!items.length) return null;
            return (
              <div key={k} className="holding-group">
                <p className="small muted">{KIND_LABEL[k]}</p>
                {items.map((a) => (
                  <div key={a.id} className="holding-row">
                    <Chip id={a.id} />
                    <span className="grow">{a.name}</span>
                    <span className="muted small">{a.pxc} PXC each</span>
                    <strong>{fmt(state.vault[a.id] ?? 0)}</strong>
                  </div>
                ))}
              </div>
            );
          })}
          {held.length === 0 && <p className="muted">Vault is empty.</p>}
        </div>

        <div className="panel">
          <p className="label">Convert</p>
          <div className="row">
            <select value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From">
              {ASSETS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <select value={to} onChange={(e) => setTo(e.target.value)} aria-label="To">
              {ASSETS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div className="row">
            <input type="number" min="0" placeholder={`Amount of ${ASSET_BY_ID[from].symbol}`} value={qty} onChange={(e) => setQty(e.target.value)} aria-label="Quantity" />
            <button className="btn" onClick={doSwap} disabled={!qty}>Convert</button>
          </div>
          <p className="muted small">
            You receive ≈ <strong>{fmt(out)} {ASSET_BY_ID[to].symbol}</strong> · {SWAP_NOTE}. Fixed rates: 1 {ASSET_BY_ID[from].symbol} = {ASSET_BY_ID[from].pxc} PXC.
          </p>
          <p className="label section-title">Fixed rates (PXC)</p>
          <div className="rates">
            {ASSETS.filter((a) => a.id !== 'pxc').map((a) => (
              <span key={a.id}>{a.symbol} <strong>{a.pxc}</strong></span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Garage ---------------- */

function GarageScreen({ state, send, notify }: { state: State; send: Send; notify: Notify }) {
  const [carId, setCarId] = useState(CARS[0].id);
  const car = carById(carId);
  const [source, setSource] = useState('vault');
  const payOptions = ['vault', ...PLANS.filter((p) => p.monthly === 0 || isActive(state, p.id)).map((p) => p.id)];

  const buy = () => {
    const err = send({ type: 'buyCar', car: car.id, source });
    notify(err ?? `Bought ${car.name}`);
  };

  return (
    <section className="screen">
      <div className="panel stage-panel">
        <Stage3D mode="car" carId={car.id} />
        <p className="muted small center">{car.name} · drag to orbit</p>
      </div>

      <div className="car-picker">
        {CARS.map((c) => (
          <button key={c.id} className={c.id === car.id ? 'car-btn on' : 'car-btn'} onClick={() => setCarId(c.id)}>
            <span className="swatch" style={{ background: c.color }} />
            {c.name}
          </button>
        ))}
      </div>

      <div className="grid-2">
        <div className="panel">
          <p className="label">Price</p>
          <p className="big small-big">{fmt(car.pxc)} <span>PXC</span></p>
          {Object.entries(car.extra).map(([id, q]) => (
            <p key={id} className="muted">+ {q} × {ASSET_BY_ID[id].name} from the vault</p>
          ))}
          <p className="label section-title">Pay with</p>
          <select value={source} onChange={(e) => setSource(e.target.value)} aria-label="Payment source">
            {payOptions.map((id) => (
              <option key={id} value={id}>{id === 'vault' ? 'Vault (Pixel Coin)' : `${planById(id).name} card · ${fmt(state.cardBalance[id] ?? 0)} PXC`}</option>
            ))}
          </select>
          <button className="btn wide" onClick={buy}>Buy {car.name}</button>
        </div>
        <div className="panel">
          <p className="label">Your garage ({state.garage.length})</p>
          {state.garage.length === 0 && <p className="muted">No cars yet.</p>}
          <ul className="activity">
            {state.garage.map((id, i) => <li key={i}>{carById(id).name}</li>)}
          </ul>
          <p className="muted small section-title">Card car limits reset each month.</p>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Matches ---------------- */

function MatchesScreen({ state, send, notify }: { state: State; send: Send; notify: Notify }) {
  const best = bestPlan(state);
  const play = (id: string) => {
    const win = Math.random() < 0.5;
    const err = send({ type: 'play', arena: id, win });
    notify(err ?? (win ? 'You won the match' : 'Match lost'));
  };

  return (
    <section className="screen">
      <div className="hero panel">
        <div>
          <p className="label">Free matches</p>
          <h1 className="big">{state.freeMatches} <span>of {FREE_MATCHES}</span></h1>
          <p className="muted small">Your first three matches are free. After that, every match has an entry fee.</p>
        </div>
        <div>
          <p className="label">Your discount</p>
          <h1 className="big small-big">{Math.round(best.matchDiscount * 100)}%</h1>
          <p className="muted small">From {best.name}</p>
        </div>
      </div>

      <div className="match-list">
        {ARENAS.map((a) => {
          const fee = state.freeMatches > 0 ? 0 : entryCost(state, a);
          return (
            <div key={a.id} className="panel match">
              <div>
                <p className="label">Arena</p>
                <h2>{a.name}</h2>
                <p className="muted small">Win pays {a.multiplier}× the entry</p>
              </div>
              <div className="match-right">
                <p className="muted small">{state.freeMatches > 0 ? 'Entry: free' : `Entry: ${fmt(fee)} PXC`}</p>
                <button className="btn" onClick={() => play(a.id)}>Play</button>
              </div>
            </div>
          );
        })}
      </div>

      <p className="label section-title">Last match</p>
      <p>{state.log.find((l) => l.startsWith('Match')) ?? 'No matches yet.'}</p>
    </section>
  );
}

/* ---------------- Plans ---------------- */

function PlansScreen({ state, send, notify }: { state: State; send: Send; notify: Notify }) {
  return (
    <section className="screen">
      <p className="muted">Subscription cards pay monthly and unlock perks. Some cards limit how many cars you can buy.</p>
      <div className="plan-list">
        {PLANS.map((p) => {
          const on = isActive(state, p.id);
          const carRule = p.carLimit === 0 ? 'No car purchases' : p.carLimit === null ? 'Unlimited car purchases' : `${p.carLimit} car${p.carLimit > 1 ? 's' : ''} per month`;
          return (
            <div key={p.id} className="panel plan" style={{ ['--tint' as string]: p.tint }}>
              <div className="plan-head">
                <h2>{p.name}</h2>
                <strong>{p.monthly === 0 ? 'Free' : `${p.monthly} PXC / mo`}</strong>
              </div>
              <ul className="perks">
                {p.perks.map((perk) => <li key={perk}>{perk}</li>)}
                <li>{carRule}</li>
                <li>{p.gemsAllowed ? 'Can pay for gem-priced cars' : 'Cannot pay for gem-priced cars'}</li>
              </ul>
              {p.monthly === 0 ? (
                <button className="btn ghost wide" disabled>Always on</button>
              ) : on ? (
                <button className="btn ghost wide" disabled>Active for {monthKey()}</button>
              ) : (
                <button
                  className="btn wide"
                  onClick={() => notify(send({ type: 'activate', plan: p.id }) ?? `${p.name} activated`)}
                >
                  Activate · {p.monthly} PXC
                </button>
              )}
            </div>
          );
        })}
      </div>
      <p className="muted small">Cars also list: {CARS.map((c) => c.name).join(', ')}.</p>
    </section>
  );
}
