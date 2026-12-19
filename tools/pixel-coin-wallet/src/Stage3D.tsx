import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ASSETS, ASSET_BY_ID, carById, type CarShape } from './data';

export type StageProps =
  | { mode: 'vault'; holdings: Record<string, number> }
  | { mode: 'car'; carId: string };

const metal = (color: string, roughness = 0.28) =>
  new THREE.MeshStandardMaterial({ color, metalness: 1, roughness });

const gem = (color: string) =>
  new THREE.MeshPhysicalMaterial({
    color, metalness: 0, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02,
    emissive: color, emissiveIntensity: 0.15,
  });

/** One template mesh per asset; instances are created with clone() and share geometry. */
function assetTemplate(id: string): THREE.Mesh {
  const a = ASSET_BY_ID[id];
  switch (a.kind) {
    case 'coin':
      return new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.14, 56), metal(a.color));
    case 'bar':
      return new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, 0.5), metal(a.color, 0.22));
    case 'token':
      return new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.11, 20, 48), metal(a.color, 0.4));
    case 'gem':
      return new THREE.Mesh(new THREE.OctahedronGeometry(0.42), gem(a.color));
  }
}

const STACK_HEIGHT: Record<string, number> = { coin: 0.14, bar: 0.36, token: 0.22, gem: 0.84 };

function buildVault(root: THREE.Group, holdings: Record<string, number>) {
  const ids = ASSETS.map((a) => a.id).filter((id) => (holdings[id] ?? 0) > 0);
  ids.forEach((id, i) => {
    const kind = ASSET_BY_ID[id].kind;
    const template = assetTemplate(id);
    const count = Math.min(holdings[id], 10);
    const col = i % 4;
    const row = Math.floor(i / 4);
    const px = (col - 1.5) * 1.7;
    const pz = (row - 0.5) * 1.7;
    for (let k = 0; k < count; k++) {
      const m = template.clone();
      const h = STACK_HEIGHT[kind];
      m.position.set(px, h / 2 + k * h, pz);
      if (kind === 'token') m.rotation.x = Math.PI / 2;
      if (kind === 'gem') m.position.y += 0.2;
      m.rotation.y += k * 0.35;
      root.add(m);
    }
    // Plinth so each pile reads as a separate vault slot.
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 0.85, 0.12, 40),
      new THREE.MeshStandardMaterial({ color: '#1b2230', metalness: 0.5, roughness: 0.6 }),
    );
    base.position.set(px, -0.06, pz);
    root.add(base);
  });
}

function buildCar(root: THREE.Group, carId: string) {
  const car = carById(carId);
  const shape: CarShape = car.shape;
  // Body geometry varies by shape; wheels and lights are shared.
  const dims = {
    hatch: { len: 2.3, bodyH: 0.5, cabL: 1.3, cabH: 0.5, cabX: -0.15, cabY: 0.95 },
    coupe: { len: 2.5, bodyH: 0.42, cabL: 1.2, cabH: 0.4, cabX: -0.25, cabY: 0.85 },
    suv: { len: 2.4, bodyH: 0.6, cabL: 1.8, cabH: 0.6, cabX: -0.1, cabY: 1.05 },
    pickup: { len: 2.5, bodyH: 0.5, cabL: 0.9, cabH: 0.5, cabX: 0.6, cabY: 0.9 },
  }[shape];
  const wheelR = 0.3;
  const bodyY = wheelR + dims.bodyH / 2 + 0.05;

  const paint = new THREE.MeshPhysicalMaterial({ color: car.color, metalness: 0.6, roughness: 0.25, clearcoat: 1 });
  const glass = new THREE.MeshStandardMaterial({ color: '#0b1320', metalness: 0.9, roughness: 0.05 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#0d0d0f', roughness: 0.9 });
  const chrome = metal('#dfe6ee', 0.15);
  const light = new THREE.MeshStandardMaterial({ color: '#fff7d6', emissive: '#fff1b8', emissiveIntensity: 1.2 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(dims.len, dims.bodyH, 1.0), paint);
  body.position.y = bodyY;
  root.add(body);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(dims.cabL, dims.cabH, 0.9), glass);
  cabin.position.set(dims.cabX, dims.cabY, 0);
  root.add(cabin);

  if (shape === 'pickup') {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.25, 0.95), paint);
    bed.position.set(-0.75, bodyY + 0.2, 0);
    root.add(bed);
  }

  const wheelX = dims.len / 2 - 0.45;
  for (const x of [-wheelX, wheelX]) {
    for (const z of [-0.52, 0.52]) {
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, 0.28, 32), rubber);
      tyre.rotation.x = Math.PI / 2;
      tyre.position.set(x, wheelR, z);
      root.add(tyre);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 20), chrome);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(x, wheelR, z);
      root.add(hub);
    }
  }

  for (const z of [-0.32, 0.32]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.25), light);
    head.position.set(dims.len / 2 + 0.01, bodyY + 0.05, z);
    root.add(head);
  }
}

export function Stage3D(props: StageProps) {
  const ref = useRef<HTMLDivElement>(null);
  const key = JSON.stringify(props);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const key1 = new THREE.DirectionalLight('#ffffff', 1.1);
    key1.position.set(4, 7, 5);
    scene.add(key1);
    const rim = new THREE.PointLight('#7dd3fc', 6, 25);
    rim.position.set(-5, 3, -4);
    scene.add(rim);

    const content = new THREE.Group();
    scene.add(content);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);

    if (props.mode === 'vault') {
      buildVault(content, props.holdings);
      camera.position.set(0, 5.2, 8.5);
      camera.lookAt(0, 0.6, 0);
    } else {
      buildCar(content, props.carId);
      camera.position.set(4.6, 2.4, 5.2);
      camera.lookAt(0, 0.6, 0);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.6, 0);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.autoRotate = true;
    controls.autoRotateSpeed = props.mode === 'car' ? 1.6 : 0.8;
    controls.minDistance = 3;
    controls.maxDistance = 16;
    controls.maxPolarAngle = Math.PI * 0.49;

    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h || 1;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);

    let raf = 0;
    const loop = () => {
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => m.dispose());
        }
      });
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
    // `key` is a stable serialisation of props; rebuild the scene when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return <div ref={ref} className="stage" aria-label="Interactive 3D view. Drag to rotate." />;
}
