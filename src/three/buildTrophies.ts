import * as THREE from 'three';
import type { DeskTrophies } from '../lib/careerProfile';
import { DESK_MAT_H } from './constants';

export interface TrophiesRig {
  deskGroup: THREE.Group;
  setUnlocked: (trophies: DeskTrophies) => void;
  disposeTextures: () => void;
}

function createStickyNoteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f2da63';
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, 0, 256, 26);

    ctx.fillStyle = '#2b2418';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('CHECKLIST:', 22, 74);

    ctx.font = '24px monospace';
    ctx.fillText('[x] diff line', 22, 124);
    ctx.fillText('[ ] bot fixes', 22, 166);

    ctx.fillStyle = '#b93829';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('TRUST NO BOT', 22, 218);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlaqueTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#181a1f';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#d4a63a';
    ctx.lineWidth = 5;
    ctx.strokeRect(10, 10, 236, 108);

    ctx.fillStyle = '#e8c468';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('0 ROLLBACKS', 128, 60);

    ctx.fillStyle = '#b4aea3';
    ctx.font = '18px monospace';
    ctx.fillText('LGTM · S-TIER', 128, 94);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildTrophies(): TrophiesRig {
  const deskGroup = new THREE.Group();
  const stickyTex = createStickyNoteTexture();
  const plaqueTex = createPlaqueTexture();

  // 1. Rubber Duck trophy (left side of desk mat, clear of keyboard and pager)
  const duckGroup = new THREE.Group();
  duckGroup.position.set(-1.02, DESK_MAT_H, -0.22);
  duckGroup.rotation.y = 0.56;
  deskGroup.add(duckGroup);

  const duckYellow = new THREE.MeshStandardMaterial({
    color: '#f2c12e',
    roughness: 0.36,
    metalness: 0.04,
  });
  const beakOrange = new THREE.MeshStandardMaterial({
    color: '#e66c2c',
    roughness: 0.42,
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.2 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 14), duckYellow);
  body.scale.set(1.0, 0.78, 1.24);
  body.position.y = 0.068;
  body.castShadow = true;
  duckGroup.add(body);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.075, 10), duckYellow);
  tail.position.set(0, 0.11, -0.095);
  tail.rotation.x = -0.82;
  tail.castShadow = true;
  duckGroup.add(tail);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 14), duckYellow);
  head.position.set(0, 0.155, 0.048);
  head.castShadow = true;
  duckGroup.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.055, 10), beakOrange);
  beak.scale.set(1.3, 1.0, 0.7);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.145, 0.118);
  beak.castShadow = true;
  duckGroup.add(beak);

  [-0.03, 0.03].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 8), eyeMat);
    eye.position.set(ex, 0.17, 0.098);
    duckGroup.add(eye);
  });

  // 2. Brushed Brass Zero-Rollback Desk Plaque (right of keyboard, clear of mug)
  const plaqueGroup = new THREE.Group();
  plaqueGroup.position.set(0.84, DESK_MAT_H, -0.22);
  plaqueGroup.rotation.y = -0.32;
  deskGroup.add(plaqueGroup);

  const walnutMat = new THREE.MeshStandardMaterial({
    color: '#3c281e',
    roughness: 0.72,
    metalness: 0.04,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#c9a145',
    roughness: 0.3,
    metalness: 0.78,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.032, 0.12), walnutMat);
  base.position.y = 0.016;
  base.castShadow = true;
  base.receiveShadow = true;
  plaqueGroup.add(base);

  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.145, 0.018), brassMat);
  plate.position.set(0, 0.094, -0.008);
  plate.rotation.x = -0.24;
  plate.castShadow = true;
  plaqueGroup.add(plate);

  const plateFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.265, 0.126),
    new THREE.MeshBasicMaterial({ map: plaqueTex }),
  );
  plateFace.position.set(0, 0.096, 0.002);
  plateFace.rotation.x = -0.24;
  plaqueGroup.add(plateFace);

  // 3. Matte Post-it note stuck upright onto monitor aluminum neck (above foot, hidden behind bezel in focus)
  const noteGroup = new THREE.Group();
  noteGroup.position.set(0.0, 0.25, -0.662);
  noteGroup.rotation.x = -0.1;
  noteGroup.rotation.z = -0.06;
  deskGroup.add(noteGroup);

  const noteMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.16),
    new THREE.MeshStandardMaterial({ map: stickyTex, roughness: 0.94, metalness: 0 }),
  );
  noteMesh.receiveShadow = true;
  noteGroup.add(noteMesh);

  const setUnlocked = (trophies: DeskTrophies) => {
    duckGroup.visible = trophies.duck;
    plaqueGroup.visible = trophies.stamp;
    noteGroup.visible = trophies.stickyNote;
  };

  setUnlocked({ duck: false, stamp: false, stickyNote: false });

  return {
    deskGroup,
    setUnlocked,
    disposeTextures: () => {
      stickyTex.dispose();
      plaqueTex.dispose();
    },
  };
}
