// ============ hud.js — DOM heads-up display + minimap ============
import { SHIP } from './ship.js';
import { PHASES } from './sim.js';
import { clamp, qEuler, DEG } from './math.js';

const L = SHIP.L, N = SHIP.N, S = SHIP.S;

export class HUD {
  constructor() {
    const $ = (id) => document.getElementById(id);
    this.el = {
      hud: $('hud'), phaseChip: $('phaseChip'), clock: $('clock'),
      hullBar: $('hullBar'), hullTxt: $('hullTxt'),
      gravBar: $('gravBar'), gravTxt: $('gravTxt'),
      pressBar: $('pressBar'), pressTxt: $('pressTxt'),
      gTxt: $('gTxt'), gBar: $('gBar'),
      pitchTxt: $('pitchTxt'), rollTxt: $('rollTxt'),
      altTxt: $('altTxt'), velTxt: $('velTxt'), fpsTxt: $('fpsTxt'),
      racers: $('racers'), raceState: $('raceState'),
      banner: $('banner'), vignette: $('vignette'), dmgflash: $('dmgflash'),
      camtag: $('camtag'), help: $('help'), map: $('map'),
    };
    this.mapCtx = this.el.map.getContext('2d');
    // white grav-sling flash overlay
    this.whiteflash = document.createElement('div');
    this.whiteflash.id = 'whiteflash';
    this.whiteflash.style.cssText = 'position:fixed;inset:0;z-index:7;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center, rgba(220,245,255,.95), rgba(160,220,255,.55));transition:opacity .18s linear;';
    document.body.appendChild(this.whiteflash);

    // racer rows
    this.rows = [];
    for (let i = 0; i < 4; i++) {
      const row = document.createElement('div');
      row.className = 'racer-row';
      row.innerHTML = `<span class="rdot"></span><span class="rname"></span><span class="rbar"><span class="rfill"></span></span><span class="rstat mono"></span>`;
      this.el.racers.appendChild(row);
      this.rows.push({
        row,
        dot: row.querySelector('.rdot'),
        name: row.querySelector('.rname'),
        fill: row.querySelector('.rfill'),
        stat: row.querySelector('.rstat'),
      });
    }
    this._txtAcc = 0; this._mapAcc = 0;
    this._dmg = 0;
    this._euler = [0, 0, 0];
  }

  show() { this.el.hud.classList.remove('hidden'); }
  toggleHelp() { this.el.help.classList.toggle('hidden'); }

  banner(text, cls = 'info', dur = 2.5) {
    const el = document.createElement('div');
    el.className = `bmsg ${cls}`;
    el.textContent = text;
    this.el.banner.appendChild(el);
    const hold = Math.max(400, dur * 1000 - 450);
    setTimeout(() => { el.style.transition = 'opacity .45s ease-in, transform .45s ease-in'; el.style.opacity = '0'; el.style.transform = 'translateY(-8px)'; }, hold);
    setTimeout(() => el.remove(), dur * 1000 + 120);
    // cap visible banners
    while (this.el.banner.children.length > 4) this.el.banner.firstChild.remove();
  }

  damageFlash(s) { this._dmg = Math.min(1, this._dmg + s); }
  whiteFlash(v) { this.whiteflash.style.opacity = String(clamp(v, 0, 1)); }

  update(sim, racers, player, dt, fps) {
    // ---- damage vignette + flash decay
    this._dmg = Math.max(0, this._dmg - dt * 1.6);
    const alarmPulse = sim.alarm > 0.5 ? (0.16 + 0.12 * Math.sin(sim.time * 6)) : 0;
    this.el.vignette.style.opacity = String(clamp(this._dmg * 0.9 + alarmPulse + (sim.integrity < 30 ? 0.1 : 0), 0, 0.95));
    this.el.dmgflash.style.opacity = String(clamp(this._dmg * 0.7, 0, 0.8));

    // ---- text throttle
    this._txtAcc += dt;
    const textNow = this._txtAcc > 0.1;
    if (textNow) this._txtAcc = 0;

    if (textNow) {
      const ph = PHASES[sim.phase];
      this.el.phaseChip.textContent = ph.name;
      this.el.phaseChip.className = `chip ${ph.chip}`;
      const mm = Math.floor(sim.time / 60), ss = Math.floor(sim.time % 60);
      this.el.clock.textContent = `T+${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
      const hull = Math.round(sim.integrity);
      this.el.hullBar.style.width = `${hull}%`;
      this.el.hullBar.className = `fill hull${hull < 30 ? ' crit' : hull < 60 ? ' warn' : ''}`;
      this.el.hullTxt.textContent = `${hull}%`;
      const g = sim.gravity * sim.gravMul;
      this.el.gravBar.style.width = `${clamp(g / 1.5, 0, 1) * 100}%`;
      this.el.gravTxt.textContent = `${g.toFixed(2)}g`;
      this.el.pressBar.style.width = `${clamp((sim.pressure - 30) / 75, 0, 1) * 100}%`;
      this.el.pressTxt.textContent = `${Math.round(sim.pressure)} kPa`;
      this.el.gTxt.textContent = sim.gDisplay.toFixed(1);
      this.el.gTxt.style.color = sim.gDisplay > 6 ? '#ff7d8d' : sim.gDisplay > 3 ? '#ffcf7f' : '#eaf7ff';
      this.el.gBar.style.width = `${clamp(sim.gDisplay / 12, 0, 1) * 100}%`;
      qEuler(this._euler, sim.shipQ);
      this.el.pitchTxt.textContent = `${Math.round(this._euler[1] / DEG)}°`;
      this.el.rollTxt.textContent = `${Math.round(this._euler[2] / DEG)}°`;
      this.el.altTxt.textContent = sim.altKm >= 1 ? `${Math.round(sim.altKm)} km` : `${Math.round(sim.altKm * 1000)} m`;
      this.el.velTxt.textContent = `${Math.round(sim.velMs)} m/s`;
      this.el.fpsTxt.textContent = String(Math.round(fps));
      this.el.raceState.textContent = sim.raceState === 'live' ? `LIVE · RACE T+${sim.raceTime.toFixed(1)}s` : 'GRID';
    }

    // ---- racer rows
    if (racers) {
      for (let i = 0; i < racers.pods.length; i++) {
        const pod = racers.pods[i];
        const r = this.rows[i];
        r.dot.style.color = `rgb(${pod.color.map(c => Math.round(c * 255)).join(',')})`;
        r.name.textContent = pod.name;
        const prog = clamp(pod.x / L, 0, 1);
        r.fill.style.width = `${prog * 100}%`;
        r.fill.parentElement.style.color = `rgb(${pod.color.map(c => Math.round(c * 255)).join(',')})`;
        let stat = 'ON GRID';
        if (pod.state === 'race') stat = `${Math.round(prog * 100)}% · ${Math.round(pod.vx)}m/s`;
        else if (pod.state === 'finished') {
          const mm = Math.floor(pod.finishT / 60), ss = (pod.finishT % 60).toFixed(1).padStart(4, '0');
          stat = `FIN ${mm}:${ss}`;
        }
        r.stat.textContent = stat;
        r.row.classList.toggle('you', player.mode === 'spectate' && player.specIdx === i);
      }
    }

    // ---- camera tag
    if (player.mode === 'fly') {
      this.el.camtag.textContent = player.locked ? 'FREE-CAM' : 'FREE-CAM · CLICK TO LOCK MOUSE (OR DRAG)';
    } else {
      const pod = racers?.pods[player.specIdx];
      this.el.camtag.textContent = pod ? `SPECTATE · ${pod.name}` : 'SPECTATE';
    }

    // ---- minimap (throttled)
    this._mapAcc += dt;
    if (this._mapAcc > 1 / 30) {
      this._mapAcc = 0;
      this._drawMap(sim, racers, player);
    }
  }

  _drawMap(sim, racers, player) {
    const ctx = this.mapCtx;
    const W = this.el.map.width, H = this.el.map.height;
    ctx.clearRect(0, 0, W, H);
    const x0 = 10, x1 = W - 10;
    const X = (sx) => x0 + (sx / L) * (x1 - x0);
    const cy = H / 2 - 3, sh = 20;

    // sections
    for (let i = 0; i < N; i++) {
      const sec = sim.sections[i];
      const a = X(i * S), b = X((i + 1) * S);
      let col = '#22303a';
      if (sec.fire > 0) col = `rgba(255,${60 + Math.random() * 60 | 0},30,0.9)`;
      else if (sec.state > 0) col = (Math.sin(sim.time * 8) > 0) ? '#5a3a18' : '#33241a';
      else if (sec.hang) col = '#3a3524';
      const dmg = sec.damage;
      if (sec.state === 0 && sec.fire === 0) {
        const rr = Math.round(34 + dmg * 180), gg = Math.round(48 - dmg * 20), bb = Math.round(58 - dmg * 30);
        col = `rgb(${rr},${Math.max(gg, 10)},${Math.max(bb, 10)})`;
      }
      ctx.fillStyle = col;
      const yOff = sec.state === 2 ? Math.sin(sim.time * 5 + i) * 2.5 : 0;
      ctx.fillRect(a + 1, cy - sh / 2 + yOff, b - a - 2, sh);
      if (sec.hang && sec.state === 0) {
        ctx.strokeStyle = 'rgba(255,210,90,.65)';
        ctx.lineWidth = 1;
        ctx.strokeRect(a + 1.5, cy - sh / 2 + 0.5 + sec.hangA * 6, b - a - 3, sh - 1);
      }
    }
    // doors
    for (const d of sim.doors) {
      const x = X(d.x);
      ctx.fillStyle = d.locked ? '#ff3d55' : d.open > 0.6 ? '#3dff8d' : d.open < 0.2 ? '#e8f4ff' : '#ffc14d';
      ctx.fillRect(x - 1, cy - sh / 2 - 3, 2, sh + 6);
    }
    // breaches
    for (const b of sim.breaches) {
      const x = X(b.p[0]);
      const pulse = 0.5 + 0.5 * Math.sin(sim.time * 9);
      ctx.fillStyle = `rgba(255,60,80,${0.55 + pulse * 0.45})`;
      ctx.beginPath();
      ctx.arc(x, cy + (b.n[2] > 0 ? sh / 2 + 5 : -sh / 2 - 5), 3 + pulse * 1.5, 0, 6.283);
      ctx.fill();
    }
    // asteroids inbound (as ticks outside the hull)
    for (const a of sim.asteroids) {
      const x = X(a.p[0]);
      ctx.fillStyle = 'rgba(160,190,255,.8)';
      ctx.fillRect(x - 1, cy - sh / 2 - 8, 2, 3);
    }
    // racers
    if (racers) {
      for (const pod of racers.pods) {
        const x = X(pod.x);
        ctx.fillStyle = `rgb(${pod.color.map(c => Math.round(c * 255)).join(',')})`;
        ctx.beginPath();
        ctx.moveTo(x + 5, cy);
        ctx.lineTo(x - 4, cy - 4.5);
        ctx.lineTo(x - 4, cy + 4.5);
        ctx.closePath();
        ctx.fill();
      }
    }
    // player
    {
      const px = clamp(sim.playerLocal[0], 0, L);
      const x = X(px);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, cy - 7); ctx.lineTo(x + 5, cy); ctx.lineTo(x, cy + 7); ctx.lineTo(x - 5, cy);
      ctx.closePath();
      ctx.stroke();
    }
    // bow/stern markers
    ctx.fillStyle = 'rgba(140,220,255,.75)';
    ctx.font = '8px monospace';
    ctx.fillText('◀ BOW', x0, H - 2);
    const st = 'STERN ▶';
    ctx.fillText(st, x1 - ctx.measureText(st).width, H - 2);
  }
}