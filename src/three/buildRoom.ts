import * as THREE from 'three';
import { DESK_DEPTH, DESK_THICKNESS, DESK_WIDTH, DESK_Z } from './constants';

export function buildRoom(
  deskMat: THREE.MeshStandardMaterial,
  wallMat: THREE.MeshStandardMaterial,
): THREE.Object3D[] {
  const objects: THREE.Object3D[] = [];

  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(DESK_WIDTH, DESK_THICKNESS, DESK_DEPTH),
    deskMat,
  );
  desk.position.set(0, -DESK_THICKNESS / 2, DESK_Z);
  desk.receiveShadow = true;
  objects.push(desk);

  const legMat = new THREE.MeshStandardMaterial({ color: '#1b1b1e', roughness: 0.7, metalness: 0.35 });
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.8, 0.14), legMat);
    leg.position.set(side * 3.2, -1.5, 0.85);
    objects.push(leg);
  }

  const wall = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), wallMat);
  wall.position.set(0, 2.2, -1.9);
  wall.receiveShadow = true;

  // Minimalist wall shelf + books clearly separated left of the monitor
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.055, 0.28), deskMat);
  shelf.position.set(-2.42, 1.98, -1.76);
  shelf.castShadow = true;
  shelf.receiveShadow = true;

  const bookMat = new THREE.MeshStandardMaterial({ color: '#33363d', roughness: 0.8 });
  const bookA = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.22), bookMat);
  bookA.position.set(-2.82, 2.18, -1.76);
  const bookB = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.2), bookMat);
  bookB.position.set(-2.66, 2.15, -1.76);
  bookB.rotation.z = -0.06;

  objects.push(wall, shelf, bookA, bookB);
  return objects;
}
