import * as THREE from 'three';
import { createRoundedSlab } from './shapes';

function mouseWaist(nz: number): number {
  return 1.0 - 0.07 * Math.exp(-Math.pow((nz + 0.22) / 0.45, 2)) + 0.04 * Math.max(0, nz);
}

function mouseHump(nz: number): number {
  return 0.72 + 0.28 * Math.exp(-Math.pow((nz - 0.16) / 0.55, 2)) - 0.24 * Math.max(0, -nz);
}

function surfaceY(x: number, z: number): number {
  const nz = z / 0.21;
  const nx = x / (0.12 * mouseWaist(nz));
  const r2 = nx * nx + nz * nz;
  const vy = Math.sqrt(Math.max(0, 1 - r2));
  return vy * 0.092 * mouseHump(nz) + 0.014;
}

export function buildMouse(
  shellMat: THREE.Material,
  baseMat: THREE.Material,
  accentMat: THREE.Material,
): THREE.Group {
  const mouseGroup = new THREE.Group();

  // Contoured dark bottom skate chassis
  const base = new THREE.Mesh(createRoundedSlab(0.224, 0.018, 0.398, 0.088, 0.005), baseMat);
  base.position.y = 0.009;
  base.castShadow = true;
  base.receiveShadow = true;
  mouseGroup.add(base);

  // Deformed upper ergonomic shell (smooth palm arch, low front paddles)
  const shellGeo = new THREE.SphereGeometry(1, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const pos = shellGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = Math.max(0, pos.getY(i));
    const uz = pos.getZ(i);
    const x = ux * 0.12 * mouseWaist(uz);
    const z = uz * 0.21;
    const y = uy * 0.092 * mouseHump(uz) + 0.014;
    pos.setXYZ(i, x, y, z);
  }
  shellGeo.computeVertexNormals();

  const shell = new THREE.Mesh(shellGeo, shellMat);
  shell.castShadow = true;
  shell.receiveShadow = true;
  mouseGroup.add(shell);

  // Hairline center click split seam
  const seamMat = new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.7 });
  const splitPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const z = -0.185 + (i / 10) * 0.14;
    splitPts.push(new THREE.Vector3(0, surfaceY(0, z) + 0.0003, z));
  }
  mouseGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(splitPts), 14, 0.0012, 6, false), seamMat));

  // Nested scroll wheel cleanly peeking out of upper shell curve
  const wheelZ = -0.082;
  const wheelSurfaceY = surfaceY(0, wheelZ);
  const wheelTire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.014, 20),
    new THREE.MeshStandardMaterial({ color: '#222429', roughness: 0.82 }),
  );
  wheelTire.rotation.z = Math.PI / 2;
  wheelTire.position.set(0, wheelSurfaceY - 0.008, wheelZ);
  mouseGroup.add(wheelTire);

  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.017, 16), accentMat);
  wheelHub.rotation.z = Math.PI / 2;
  wheelHub.position.copy(wheelTire.position);
  mouseGroup.add(wheelHub);

  // Subtle DPI dot + two left-flank thumb buttons
  const dpiDot = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.003, 10), accentMat);
  dpiDot.position.set(0, surfaceY(0, -0.036) + 0.0005, -0.036);
  mouseGroup.add(dpiDot);

  for (const bz of [-0.055, -0.005]) {
    const thumbBtn = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.011, 0.034), baseMat);
    thumbBtn.position.set(-0.114, 0.04, bz);
    thumbBtn.rotation.y = 0.08;
    mouseGroup.add(thumbBtn);
  }

  return mouseGroup;
}
