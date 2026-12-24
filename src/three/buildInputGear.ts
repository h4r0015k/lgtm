import * as THREE from 'three';
import { DESK_MAT_H, KEYBOARD_POS, MOUSE_POS } from './constants';
import { buildMouse } from './buildMouse';
import { createRoundedSlab, createSculptedKeycap } from './shapes';
import { createMatTexture } from './textures';

export interface AnimatedKey {
  mesh: THREE.Mesh;
  restY: number;
  press: number;
}

export interface InputGearRig {
  group: THREE.Group;
  matMaterial: THREE.MeshStandardMaterial;
  caseMaterial: THREE.MeshStandardMaterial;
  metalAccentMat: THREE.MeshStandardMaterial;
  keyBaseMaterial: THREE.MeshStandardMaterial;
  keyModMaterial: THREE.MeshStandardMaterial;
  keyAccentMaterial: THREE.MeshStandardMaterial;
  glowMaterial: THREE.MeshStandardMaterial;
  keys: AnimatedKey[];
  disposeTextures: () => void;
}

const ROW_LAYOUTS: number[][] = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
  [1.4, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.1],
  [1.65, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.85],
  [2.1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.4, 1],
  [1.25, 1.25, 1.25, 5.6, 1.15, 1.15, 1, 1, 1],
];

function buildCoiledCable(cableMat: THREE.Material, connectorMat: THREE.Material): THREE.Group {
  const cableGroup = new THREE.Group();
  const baseX = KEYBOARD_POS[0];
  const baseZ = KEYBOARD_POS[2];
  const portZ = baseZ - 0.295;

  // USB-C plug boot emerging directly from keyboard rear-left port
  const usbBoot = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.055), connectorMat);
  usbBoot.position.set(baseX - 0.56, DESK_MAT_H + 0.044, portZ);
  usbBoot.castShadow = true;
  cableGroup.add(usbBoot);

  const points: THREE.Vector3[] = [
    new THREE.Vector3(baseX - 0.56, DESK_MAT_H + 0.044, portZ - 0.015),
    new THREE.Vector3(baseX - 0.56, DESK_MAT_H + 0.022, -0.02),
    new THREE.Vector3(baseX - 0.5, DESK_MAT_H + 0.018, -0.07),
  ];

  // Tight 10-turn coil visible clearly behind keyboard on the desk mat
  const turns = 10;
  const steps = turns * 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    const x = baseX - 0.46 + t * 0.42;
    const y = DESK_MAT_H + 0.02 + Math.sin(angle) * 0.016;
    const z = -0.07 + Math.cos(angle) * 0.016;
    points.push(new THREE.Vector3(x, y, z));
  }

  // Sweep flat around right side of Mac stand foot, then up behind stand neck into rear of display
  points.push(
    new THREE.Vector3(baseX + 0.14, DESK_MAT_H + 0.012, -0.07),
    new THREE.Vector3(0.46, DESK_MAT_H + 0.01, -0.24),
    new THREE.Vector3(0.5, 0.009, -0.56),
    new THREE.Vector3(0.36, 0.009, -0.84),
    new THREE.Vector3(0.08, 0.009, -0.86),
    new THREE.Vector3(0.02, 0.22, -0.78),
    new THREE.Vector3(0.0, 0.62, -0.74),
  );
  const curve = new THREE.CatmullRomCurve3(points);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 200, 0.009, 8, false), cableMat);
  tube.castShadow = true;
  cableGroup.add(tube);

  const aviator = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.085, 14), connectorMat);
  aviator.rotation.z = Math.PI / 2;
  aviator.position.set(baseX + 0.03, DESK_MAT_H + 0.018, -0.07);
  aviator.castShadow = true;
  cableGroup.add(aviator);

  return cableGroup;
}

export function buildInputGear(): InputGearRig {
  const group = new THREE.Group();
  const matTex = createMatTexture();

  const matMaterial = new THREE.MeshStandardMaterial({
    color: '#35312c',
    map: matTex,
    roughness: 0.92,
    metalness: 0.02,
  });

  const deskMat = new THREE.Mesh(createRoundedSlab(2.76, DESK_MAT_H, 1.28, 0.07, 0.004), matMaterial);
  deskMat.position.set(0.32, DESK_MAT_H / 2, 0.36);
  deskMat.receiveShadow = true;
  group.add(deskMat);

  // Mechanical 75% keyboard group
  const kbGroup = new THREE.Group();
  kbGroup.position.set(KEYBOARD_POS[0], DESK_MAT_H, KEYBOARD_POS[2]);
  kbGroup.rotation.x = 0.07;
  group.add(kbGroup);

  const caseMaterial = new THREE.MeshStandardMaterial({ color: '#4c5058', roughness: 0.36, metalness: 0.55 });
  const metalAccentMat = new THREE.MeshStandardMaterial({ color: '#c9a26b', roughness: 0.28, metalness: 0.85 });
  const keyBaseMaterial = new THREE.MeshStandardMaterial({ color: '#e6ded0', roughness: 0.6 });
  const keyModMaterial = new THREE.MeshStandardMaterial({ color: '#cfc5b4', roughness: 0.64 });
  const keyAccentMaterial = new THREE.MeshStandardMaterial({ color: '#c44536', roughness: 0.55 });
  const glowMaterial = new THREE.MeshStandardMaterial({
    color: '#1b1d22',
    emissive: '#ffb770',
    emissiveIntensity: 0.18,
    roughness: 0.5,
  });

  const kbCase = new THREE.Mesh(createRoundedSlab(1.52, 0.072, 0.58, 0.04, 0.012), caseMaterial);
  kbCase.position.set(0, 0.036, 0);
  kbCase.castShadow = true;
  kbCase.receiveShadow = true;
  kbGroup.add(kbCase);

  const rearTrim = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.012, 0.016), metalAccentMat);
  rearTrim.position.set(0, 0.056, -0.285);
  kbGroup.add(rearTrim);

  const plate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.01, 0.48), glowMaterial);
  plate.position.set(0, 0.07, 0);
  kbGroup.add(plate);

  const keys: AnimatedKey[] = [];
  const unit = 0.088;
  const gap = 0.008;
  const startZ = -0.195;

  ROW_LAYOUTS.forEach((row, rIdx) => {
    const totalUnits = row.reduce((acc, w) => acc + w, 0);
    let cursorX = -(totalUnits * unit) / 2;
    const z = startZ + rIdx * (unit + 0.006);

    row.forEach((units, cIdx) => {
      const cx = cursorX + (units * unit) / 2;
      if (rIdx === 0 && cIdx === row.length - 1) {
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.044, 22), metalAccentMat);
        knob.position.set(cx + 0.01, 0.092, z);
        knob.castShadow = true;
        kbGroup.add(knob);
      } else {
        const kw = units * unit - gap;
        const kd = unit - gap;
        const isEsc = rIdx === 0 && cIdx === 0;
        const isEnter = rIdx === 2 && cIdx === row.length - 1;
        const isMod = units > 1.05 || rIdx === 4;
        const mat = isEsc || isEnter ? keyAccentMaterial : isMod ? keyModMaterial : keyBaseMaterial;
        const keyMesh = new THREE.Mesh(createSculptedKeycap(kw, 0.036, kd), mat);
        const restY = 0.088;
        keyMesh.position.set(cx, restY, z);
        keyMesh.castShadow = true;
        keyMesh.receiveShadow = true;
        kbGroup.add(keyMesh);
        keys.push({ mesh: keyMesh, restY, press: 0 });
      }
      cursorX += units * unit;
    });
  });

  const cableMat = new THREE.MeshStandardMaterial({ color: '#2b2d33', roughness: 0.72 });
  group.add(buildCoiledCable(cableMat, metalAccentMat));

  // Sculpted ergonomic studio mouse
  const mouse = buildMouse(keyModMaterial, caseMaterial, metalAccentMat);
  mouse.position.set(MOUSE_POS[0], DESK_MAT_H, MOUSE_POS[2]);
  mouse.rotation.y = -0.12;
  group.add(mouse);

  return {
    group,
    matMaterial,
    caseMaterial,
    metalAccentMat,
    keyBaseMaterial,
    keyModMaterial,
    keyAccentMaterial,
    glowMaterial,
    keys,
    disposeTextures: () => matTex.dispose(),
  };
}
