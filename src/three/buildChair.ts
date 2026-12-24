import * as THREE from 'three';
import { CHAIR_POS } from './constants';
import { createRoundedPanel, createRoundedSlab } from './shapes';

export interface ChairRig {
  group: THREE.Group;
  frameMat: THREE.MeshStandardMaterial;
  meshMat: THREE.MeshStandardMaterial;
  cushionMat: THREE.MeshStandardMaterial;
  disposeTextures: () => void;
}

function createChairMeshTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#cfcfcf';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#8d8d8d';
    for (let y = 0; y < 64; y += 4) ctx.fillRect(0, y, 64, 2);
    for (let x = 0; x < 64; x += 4) ctx.fillRect(x, 0, 2, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 18);
  return tex;
}

function createBackrestLoop(): THREE.TubeGeometry {
  const pts = [
    new THREE.Vector3(-0.48, -0.66, 0),
    new THREE.Vector3(0, -0.67, 0),
    new THREE.Vector3(0.48, -0.66, 0),
    new THREE.Vector3(0.64, -0.57, 0),
    new THREE.Vector3(0.68, -0.43, 0),
    new THREE.Vector3(0.68, 0, 0),
    new THREE.Vector3(0.68, 0.43, 0),
    new THREE.Vector3(0.64, 0.57, 0),
    new THREE.Vector3(0.48, 0.66, 0),
    new THREE.Vector3(0, 0.67, 0),
    new THREE.Vector3(-0.48, 0.66, 0),
    new THREE.Vector3(-0.64, 0.57, 0),
    new THREE.Vector3(-0.68, 0.43, 0),
    new THREE.Vector3(-0.68, 0, 0),
    new THREE.Vector3(-0.68, -0.43, 0),
    new THREE.Vector3(-0.64, -0.57, 0),
  ];
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 72, 0.036, 12, true);
}

export function buildChair(): ChairRig {
  const group = new THREE.Group();
  group.position.set(CHAIR_POS[0], CHAIR_POS[1], CHAIR_POS[2]);
  group.rotation.y = -0.24;

  const meshTex = createChairMeshTexture();
  const frameMat = new THREE.MeshStandardMaterial({ color: '#8f9399', roughness: 0.3, metalness: 0.78 });
  const meshMat = new THREE.MeshStandardMaterial({ color: '#262320', map: meshTex, roughness: 0.88 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: '#262320', roughness: 0.82 });

  // Seat pan + waterfall front lip
  const seat = new THREE.Mesh(createRoundedSlab(1.62, 0.16, 1.34, 0.2, 0.03), cushionMat);
  seat.position.set(0, -1.08, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;
  group.add(seat);

  // Central gas-lift piston + smooth tubular aluminum rear Y-spine
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.72, 16), frameMat);
  piston.position.set(0, -1.48, 0.04);
  group.add(piston);

  for (const side of [-1, 1]) {
    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -1.12, 0.1),
      new THREE.Vector3(side * 0.06, -0.96, 0.64),
      new THREE.Vector3(side * 0.34, -0.18, 0.72),
    ]);
    const spineTube = new THREE.Mesh(new THREE.TubeGeometry(spineCurve, 24, 0.04, 12, false), frameMat);
    spineTube.castShadow = true;
    group.add(spineTube);
  }

  // Sleek mid-back tubular aluminum loop + recessed woven mesh
  const backGroup = new THREE.Group();
  backGroup.position.set(0, 0.06, 0.68);
  backGroup.rotation.x = 0.12;
  group.add(backGroup);

  const outerLoop = new THREE.Mesh(createBackrestLoop(), frameMat);
  outerLoop.castShadow = true;
  outerLoop.receiveShadow = true;
  backGroup.add(outerLoop);

  const meshPanel = new THREE.Mesh(createRoundedPanel(1.3, 1.28, 0.024, 0.15, 0.004), meshMat);
  meshPanel.position.z = -0.006;
  meshPanel.castShadow = true;
  meshPanel.receiveShadow = true;
  backGroup.add(meshPanel);

  const lumbar = new THREE.Mesh(createRoundedPanel(1.26, 0.12, 0.04, 0.04, 0.01), cushionMat);
  lumbar.position.set(0, -0.26, -0.022);
  backGroup.add(lumbar);

  // Beveled ergonomic T-armrests sitting cleanly just below desk top (y = 0)
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.054, 0.74, 14), frameMat);
    post.position.set(side * 0.86, -0.66, 0.04);
    post.castShadow = true;
    group.add(post);

    const pad = new THREE.Mesh(createRoundedSlab(0.2, 0.065, 0.72, 0.04, 0.012), cushionMat);
    pad.position.set(side * 0.86, -0.25, -0.06);
    pad.castShadow = true;
    pad.receiveShadow = true;
    group.add(pad);
  }

  return {
    group,
    frameMat,
    meshMat,
    cushionMat,
    disposeTextures: () => meshTex.dispose(),
  };
}
