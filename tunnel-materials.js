import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
export function lighting(scene, renderer) {
  const room = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.43;
  room.dispose();
  pmrem.dispose();
  scene.fog = new T.FogExp2(0x434e5a, 0.004);
}
export function finish(color, roughness, metalness) {
  return new T.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    side: T.DoubleSide,
  });
}
export function controls(materials) {
  const names = [
    "Grey panels",
    "Light panels",
    "Supports",
    "Rails",
    "Recesses",
    "Yellow trim",
  ];
  const panel = document.createElement("details");
  panel.style.cssText =
    "position:fixed;right:14px;top:14px;padding:10px 14px;background:#151a20df;color:#eee;font:13px system-ui;border-radius:6px;accent-color:#eda82e";
  panel.innerHTML = `<summary style="cursor:pointer">PBR</summary><select aria-label="Material" style="width:100%;margin:12px 0">${names.map((name, i) => `<option value="${i}">${name}</option>`).join("")}</select>${["roughness", "metalness"].map((key) => `<label style="display:block;text-transform:capitalize">${key} <output style="float:right"></output><br><input type="range" min="0" max="1" step="0.01" name="${key}"></label>`).join("")}<button>Reset material</button>`;
  document.body.append(panel);
  const select = panel.querySelector("select"),
    sliders = panel.querySelectorAll("input");
  const defaults = materials.map(({ roughness, metalness }) => ({
    roughness,
    metalness,
  }));
  function sync() {
    for (const input of sliders) {
      const value = materials[select.value][input.name];
      input.value = value;
      input.parentNode.querySelector("output").value = value.toFixed(2);
    }
  }
  select.onchange = sync;
  panel.onkeydown = (e) => e.stopPropagation();
  panel.oninput = (e) => {
    if (e.target.type === "range") {
      materials[select.value][e.target.name] = e.target.valueAsNumber;
      sync();
    }
  };
  panel.querySelector("button").onclick = () => {
    Object.assign(materials[select.value], defaults[select.value]);
    sync();
  };
  sync();
}
