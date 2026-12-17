// ============================================================
// UI wiring — panel controls → app actions
// ============================================================
export function setupUI(app) {
  const $ = (id) => document.getElementById(id);

  // ----- mode tabs -----
  document.querySelectorAll('.modes button').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.modes button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      app.setMode(btn.dataset.mode);
    });
  });

  // ----- seed / size / generate -----
  $('roll').addEventListener('click', () => {
    $('seed').value = randomSeed();
    app.regenerate();
  });
  $('gen').addEventListener('click', () => app.regenerate());
  $('seed').addEventListener('keydown', (e) => { if (e.key === 'Enter') app.regenerate(); });

  document.querySelectorAll('#sizeSeg button').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#sizeSeg button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      app.setSize(btn.dataset.size);
    });
  });

  // ----- construction -----
  const progress = $('progress');
  progress.addEventListener('input', () => {
    app.stopPlay();
    app.setProgress(parseFloat(progress.value));
  });
  $('play').addEventListener('click', () => app.togglePlay());
  $('restart').addEventListener('click', () => {
    app.stopPlay();
    app.setProgress(0);
  });

  // ----- damage -----
  const damage = $('damage');
  let dmgTimer = null;
  damage.addEventListener('input', () => {
    $('damageVal').textContent = Math.round(parseFloat(damage.value) * 100) + '%';
    clearTimeout(dmgTimer);
    dmgTimer = setTimeout(() => app.setDamage(parseFloat(damage.value)), 320);
  });

  // ----- toggles -----
  $('xray').addEventListener('change', (e) => app.setXray(e.target.checked));
  $('autorotate').addEventListener('change', (e) => app.setAutoRotate(e.target.checked));
  $('shadows').addEventListener('change', (e) => app.setShadows(e.target.checked));

  $('export').addEventListener('click', () => app.exportGLB());
  $('infoClose').addEventListener('click', () => app.clearSelection());

  // ----- keyboard -----
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.code === 'Space') { e.preventDefault(); app.togglePlay(); }
    else if (e.key === 'r' || e.key === 'R') app.regenerate();
    else if (e.key === 'x' || e.key === 'X') {
      const cb = $('xray'); cb.checked = !cb.checked; app.setXray(cb.checked);
    } else if (e.key === '1') selectMode('finished');
    else if (e.key === '2') selectMode('construction');
    else if (e.key === '3') selectMode('apocalypse');
  });

  function selectMode(m) {
    const btn = document.querySelector(`.modes button[data-mode="${m}"]`);
    if (btn) btn.click();
  }

  // initial label sync
  $('damageVal').textContent = Math.round(parseFloat(damage.value) * 100) + '%';
}

export function randomSeed() {
  const words = ['NOVA', 'HELIX', 'ONYX', 'ZENITH', 'ATLAS', 'RAVEN', 'QUARTZ', 'ECHO', 'VANTA', 'ORBIT', 'CRUX', 'DELTA'];
  const w = words[Math.floor(Math.random() * words.length)];
  return `${w}-${Math.floor(Math.random() * 9000 + 1000)}`;
}

export function updateTimeline(progress, mode) {
  const tl = document.getElementById('timeline');
  const chips = tl.querySelectorAll('.chip');
  tl.classList.toggle('apo', mode === 'apocalypse');
  tl.classList.toggle('off', mode === 'finished');
  let activeIdx = 0;
  chips.forEach((c, i) => { if (progress >= parseFloat(c.dataset.at)) activeIdx = i; });
  if (mode !== 'construction') activeIdx = chips.length - 1;
  chips.forEach((c, i) => {
    c.classList.toggle('active', i === activeIdx);
    c.classList.toggle('done', i < activeIdx);
  });
  document.getElementById('progressVal').textContent =
    Math.round((Math.min(progress, 8.5) / 8.5) * 100) + '%';
}

export function updateInfoCard(spec, p, mode) {
  const card = document.getElementById('infoCard');
  if (!spec) { card.classList.add('hidden'); return; }
  card.classList.remove('hidden');
  document.getElementById('ibName').textContent = spec.name;
  document.getElementById('ibType').textContent = TYPE_LABEL(spec);
  document.getElementById('ibFloors').textContent = `${spec.floors} + roof`;
  document.getElementById('ibHeight').textContent = `${spec.heightM} m`;

  const stageEl = document.getElementById('ibStage');
  const dmgRow = document.getElementById('ibDamageRow');
  if (mode === 'apocalypse') {
    stageEl.textContent = spec.damage >= 0.3 && spec.sheared ? 'Structural failure' : spec.damage > 0.15 ? 'Damaged' : 'Standing';
    stageEl.className = spec.damage > 0.4 ? 'bad' : spec.damage > 0.15 ? 'wip' : 'ok';
    dmgRow.style.display = 'flex';
    document.getElementById('ibDamage').textContent = Math.round(spec.damage * 100) + '%';
    document.getElementById('ibDamage').className = spec.damage > 0.5 ? 'bad' : '';
  } else {
    stageEl.textContent = stageLabel(p);
    stageEl.className = p >= 6 ? 'ok' : 'wip';
    dmgRow.style.display = 'none';
  }

  document.getElementById('ibSystems').textContent =
    `${spec.xs.length}×${spec.zs.length} col grid · core · MEP risers`;
  document.getElementById('ibNote').textContent =
    mode === 'apocalypse'
      ? spec.damage > 0.3
        ? 'Blown envelope exposes rebar cages, deck mats and services.'
        : 'Scorched facade; internals intact.'
      : p >= 6
        ? 'Handover: lobby, curtain wall, rooftop plant all complete.'
        : 'Watch the sequence — rebar is laid before every pour.';
}

function stageLabel(p) {
  if (p >= 6) return 'Complete';
  if (p >= 4.95) return 'Services & fit-out';
  if (p >= 4.0) return 'Envelope';
  if (p >= 1.15) return 'Structure';
  if (p >= 0.5) return 'Foundations';
  return 'Excavation';
}

function TYPE_LABEL(spec) {
  return { low: 'Low-rise block', mid: 'Mid-rise offices', tower: 'High-rise tower' }[spec.type] || spec.type;
}
