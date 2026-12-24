import * as THREE from 'three';
import { DESK_MAT_H, MUG_POS, PLANT_POS } from './constants';

export interface SmallPropsRig {
  group: THREE.Group;
  mugMat: THREE.MeshStandardMaterial;
  coffeeMat: THREE.MeshStandardMaterial;
  potMat: THREE.MeshStandardMaterial;
  plantMat: THREE.MeshStandardMaterial;
  steamWisps: THREE.Sprite[];
  disposeTextures: () => void;
}

function createSteamTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(244, 240, 232, 0.42)');
    grad.addColorStop(1, 'rgba(244, 240, 232, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(canvas);
}

export function buildSmallProps(): SmallPropsRig {
  const group = new THREE.Group();
  const steamTex = createSteamTexture();

  // Hollow glazed ceramic mug on cork coaster seated cleanly on desk mat
  const mugGroup = new THREE.Group();
  mugGroup.position.set(MUG_POS[0], DESK_MAT_H, MUG_POS[2]);
  group.add(mugGroup);

  const coaster = new THREE.Mesh(
    new THREE.CylinderGeometry(0.175, 0.18, 0.014, 28),
    new THREE.MeshStandardMaterial({ color: '#42352a', roughness: 0.92 }),
  );
  coaster.position.y = 0.007;
  coaster.castShadow = true;
  coaster.receiveShadow = true;
  mugGroup.add(coaster);

  const mugMat = new THREE.MeshStandardMaterial({ color: '#dfd6c7', roughness: 0.24, metalness: 0.04 });
  const coffeeMat = new THREE.MeshStandardMaterial({ color: '#24140a', roughness: 0.08, metalness: 0.1 });

  const mugProfile = [
    new THREE.Vector2(0, 0.014),
    new THREE.Vector2(0.125, 0.014),
    new THREE.Vector2(0.132, 0.03),
    new THREE.Vector2(0.136, 0.15),
    new THREE.Vector2(0.144, 0.275),
    new THREE.Vector2(0.138, 0.29),
    new THREE.Vector2(0.122, 0.29),
    new THREE.Vector2(0.116, 0.272),
    new THREE.Vector2(0.114, 0.055),
    new THREE.Vector2(0, 0.045),
  ];
  const mugWall = new THREE.Mesh(new THREE.LatheGeometry(mugProfile, 30), mugMat);
  mugWall.castShadow = true;
  mugWall.receiveShadow = true;
  mugGroup.add(mugWall);

  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.132, 0.228, 0),
    new THREE.Vector3(0.214, 0.218, 0),
    new THREE.Vector3(0.228, 0.15, 0),
    new THREE.Vector3(0.208, 0.082, 0),
    new THREE.Vector3(0.128, 0.074, 0),
  ]);
  const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 22, 0.017, 10, false), mugMat);
  handle.castShadow = true;
  mugGroup.add(handle);

  const coffeeDisk = new THREE.Mesh(new THREE.CircleGeometry(0.114, 24), coffeeMat);
  coffeeDisk.rotation.x = -Math.PI / 2;
  coffeeDisk.position.y = 0.242;
  mugGroup.add(coffeeDisk);

  const steamWisps: THREE.Sprite[] = [];
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0.12, depthWrite: false });
    const wisp = new THREE.Sprite(mat);
    wisp.position.set((i - 1) * 0.024, 0.34 + i * 0.08, 0);
    wisp.scale.set(0.15, 0.2, 1);
    mugGroup.add(wisp);
    steamWisps.push(wisp);
  }

  // Sculpted chamfered pot + 2-tier plump succulent rosette
  const plantGroup = new THREE.Group();
  plantGroup.position.set(PLANT_POS[0], 0, PLANT_POS[2]);
  group.add(plantGroup);

  const potMat = new THREE.MeshStandardMaterial({ color: '#b56e52', roughness: 0.72 });
  const plantMat = new THREE.MeshStandardMaterial({ color: '#4f7a57', roughness: 0.52 });

  const potProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.135, 0),
    new THREE.Vector2(0.145, 0.015),
    new THREE.Vector2(0.188, 0.21),
    new THREE.Vector2(0.194, 0.245),
    new THREE.Vector2(0.172, 0.25),
    new THREE.Vector2(0.162, 0.21),
    new THREE.Vector2(0, 0.2),
  ];
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potProfile, 26), potMat);
  pot.castShadow = true;
  pot.receiveShadow = true;
  plantGroup.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CircleGeometry(0.164, 20),
    new THREE.MeshStandardMaterial({ color: '#2b221b', roughness: 0.96 }),
  );
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.215;
  plantGroup.add(soil);

  const addLeafRing = (count: number, radius: number, y: number, tilt: number, sx: number, sy: number) => {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (radius < 0.06 ? 0.35 : 0);
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), plantMat);
      leaf.scale.set(sx, sy, sx * 0.72);
      leaf.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      leaf.rotation.y = -angle;
      leaf.rotation.z = -tilt;
      leaf.castShadow = true;
      plantGroup.add(leaf);
    }
  };
  addLeafRing(8, 0.095, 0.255, 0.92, 0.95, 1.85);
  addLeafRing(6, 0.05, 0.295, 0.52, 0.72, 1.5);
  addLeafRing(1, 0.0, 0.32, 0.0, 0.55, 1.2);

  return {
    group,
    mugMat,
    coffeeMat,
    potMat,
    plantMat,
    steamWisps,
    disposeTextures: () => steamTex.dispose(),
  };
}
