// Shadow DOM keeps the picker independent of each level's HUD and canvas CSS.
const worlds = [
  ["01", "index", "The Hollow Mire"],
  ["02", "mech", "Exclusion Zone"],
  ["03", "sea", "The Blue Vault"],
  ["04", "reef", "Prism Reef"],
  ["05", "desert", "The Shifting Sea"],
  ["06", "narrows", "Rock Formation Editor"],
  ["07", "magnetar", "Rustwater"],
  ["08", "tunnel", "Tunnel"],
  ["09", "root-collapse", "Root Collapse"],
  ["10", "ashfall", "Ashfall"],
  ["11", "ruins", "Ruins"],
  ["12", "steel", "High Steel"],
  ["13", "whiteout", "Whiteout"],
  ["14", "roll", "Breakbulk"],
  ["16", "gate", "Golden Gate"],
  ["17", "mine", "Abandoned Mine"],
  ["18", "candy", "Candy Village"],
  ["19", "research", "Space Shuttle"],
  ["20", "moon", "Selene"],
  ["+", "carrier", "Meridian · Carrier"],
  ["+", "lair", "Spider’s Lair"],
  ["+", "specimens-view", "Wildlife Studio"],
];
const shuttle = document.body.hasAttribute("data-shuttle");
const page = shuttle
  ? "research"
  : location.pathname.split("/").pop().replace(".html", "") || "index";
const host = document.createElement("div");
host.id = "frontier-navigation";
document.body.append(host);
const root = host.attachShadow({ mode: "open" });
const views = {
  D: "Small dish",
  M: "Dish mount",
  X: "Space shuttle",
  W: "Launch pad",
  G: "Gantry",
  C: "Cockpit",
  E: "Engines",
  F: "Radio towers",
  S: "Silos",
  A: "Approach",
  B: "Workshops",
  R: "Runway",
  P: "Solar array",
};
root.innerHTML = `<style>
:host{all:initial;position:fixed;z-index:2147483646;inset:0;pointer-events:none;font:500 14px system-ui;color:#f3f6fa;--mint:#9df4d6}*{box-sizing:border-box}button,select,a,dialog{pointer-events:auto;color:inherit;font:inherit}button,select{cursor:pointer;border:none}button,select,.help{background:#111c25eb;box-shadow:0 3px 14px #0002;border:1px solid #ffffff32;border-radius:10px;padding:11px 15px}button:hover,a:hover,select:hover{background:#2d424b}button:focus-visible,select:focus-visible,a:focus-visible{outline:2px solid var(--mint)}.launch,select{position:absolute;top:16px}.launch{display:flex;align-items:center;gap:10px;left:${shuttle ? "16px" : "50%"};transform:${shuttle ? "none" : "translateX(-50%)"}}svg{fill:var(--mint)}select{right:16px;max-width:48vw;color-scheme:dark}.help{position:absolute;bottom:14px;left:50%;transform:translateX(-50%);font-size:12px;white-space:nowrap;padding:9px 14px}b{color:var(--mint);font-weight:600}dialog{padding:22px;width:min(580px,95vw);max-height:88dvh;background:#101b24;border:1px solid #ffffff30;border-radius:16px;overscroll-behavior:contain}dialog::backdrop{background:#06111bb0;backdrop-filter:blur(5px)}header{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px}small{font:600 10px monospace;letter-spacing:3px;color:var(--mint)}h2{margin:4px 0 0;font-size:22px}nav{display:grid;grid-template-columns:1fr 1fr;gap:5px}a{display:flex;align-items:center;gap:12px;text-decoration:none;background:#ffffff08;border-radius:7px;padding:11px}a span{font:12px monospace;color:#93aab7}a[aria-current]{background:#254341;color:var(--mint)}@media(max-width:520px){nav{grid-template-columns:1fr}.help{font-size:10px;max-width:94vw;white-space:normal;text-align:center}.launch,select{top:8px;padding:8px 10px}}
</style><button class="launch" aria-haspopup="dialog"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M0 0h7v7H0zM9 0h7v7H9zM0 9h7v7H0zM9 9h7v7H9z"/></svg>Levels</button>
${
  shuttle
    ? `<select aria-label="Camera view">${Object.entries(views)
        .map(([k, name]) => `<option value="${k}">${name} · ${k}</option>`)
        .join(
          "",
        )}</select><div class="help"><b>Drag</b> orbit　 <b>Wheel</b> zoom　 <b>Hold right mouse + WASD</b> fly</div>`
    : ""
}
<dialog aria-label="All levels"><header><div><small>FRONTIER</small><h2>Choose a level</h2></div><button aria-label="Close">✕</button></header><nav>${worlds.map(([n, path, label]) => `<a href="./${path}.html" ${page === path ? 'aria-current="page"' : ""}><span>${n}</span>${label}</a>`).join("")}</nav></dialog>`;
const dialog = root.querySelector("dialog");
root.querySelector(".launch").onclick = () => dialog.showModal();
root.querySelector("header button").onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close();
};
for (const type of [
  "click",
  "pointerdown",
  "mousedown",
  "keydown",
  "keyup",
  "wheel",
])
  root.addEventListener(type, (e) => e.stopPropagation());
if (shuttle) {
  const select = root.querySelector("select");
  select.onchange = () => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { code: "Key" + select.value }),
    );
    select.blur();
  };
  window.addEventListener("keydown", (e) => {
    if (views[e.code.slice(3)]) select.value = e.code.slice(3);
  });
  window.addEventListener(
    "flight",
    (e) =>
      (root.querySelector(".help").innerHTML = e.detail
        ? "<b>WASD</b> fly　<b>Q / E</b> down / up　<b>Shift</b> boost　<b>Wheel</b> speed"
        : "<b>Drag</b> orbit　 <b>Wheel</b> zoom　 <b>Hold right mouse + WASD</b> fly"),
  );
}
