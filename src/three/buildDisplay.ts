import * as THREE from 'three';
import { MONITOR_POS, SCREEN_H, SCREEN_W } from './constants';
import { createBezelFrame, createRoundedPanel, createRoundedSlab } from './shapes';

export interface DisplayRig {
  group: THREE.Group;
  screenAnchor: THREE.Object3D;
  screenBounceLight: THREE.PointLight;
  chassisMat: THREE.MeshStandardMaterial;
  bezelMat: THREE.MeshStandardMaterial;
  backingMat: THREE.MeshBasicMaterial;
}

export function buildDisplay(): DisplayRig {
  const group = new THREE.Group();

  const chassisMat = new THREE.MeshStandardMaterial({
    color: '#cfd3d8',
    roughness: 0.28,
    metalness: 0.78,
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: '#141518',
    roughness: 0.26,
    metalness: 0.15,
  });
  const backingMat = new THREE.MeshBasicMaterial({ color: '#0c0d10' });

  // Chamfered aluminum stand foot flush on desk (y = 0)
  const foot = new THREE.Mesh(createRoundedSlab(0.76, 0.022, 0.44, 0.04, 0.006), chassisMat);
  foot.position.set(0, 0.011, -0.64);
  foot.castShadow = true;
  foot.receiveShadow = true;
  group.add(foot);

  // Sleek precision Studio Display neck column
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.62, 0.02), chassisMat);
  neck.position.set(0, 0.31, -0.68);
  neck.rotation.x = -0.1;
  neck.castShadow = true;
  neck.receiveShadow = true;
  group.add(neck);

  const cablePort = new THREE.Mesh(
    new THREE.CircleGeometry(0.032, 16),
    new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.8 }),
  );
  cablePort.scale.set(1, 1.4, 1);
  cablePort.position.set(0, 0.16, -0.654);
  cablePort.rotation.x = -0.1;
  group.add(cablePort);

  // Tilted 27" monitor head group
  const head = new THREE.Group();
  head.position.set(MONITOR_POS[0], MONITOR_POS[1], MONITOR_POS[2]);
  head.rotation.x = -0.04;
  group.add(head);

  const outerW = SCREEN_W + 0.11;
  const outerH = SCREEN_H + 0.14;
  const innerOffsetY = 0.014;

  // Rounded anodized aluminum rear shell
  const shell = new THREE.Mesh(createRoundedPanel(outerW, outerH, 0.048, 0.05, 0.01), chassisMat);
  shell.position.z = -0.03;
  shell.castShadow = true;
  shell.receiveShadow = true;
  head.add(shell);

  // Dark backing behind CSS3D aperture
  const backing = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W + 0.01, SCREEN_H + 0.01), backingMat);
  backing.position.set(0, innerOffsetY, -0.002);
  head.add(backing);

  // Single rounded-corner bezel with exact cutout hole
  const bezel = new THREE.Mesh(
    createBezelFrame(outerW - 0.014, outerH - 0.014, SCREEN_W - 0.004, SCREEN_H - 0.004, innerOffsetY, 0.01, 0.044),
    bezelMat,
  );
  bezel.position.z = 0.002;
  head.add(bezel);

  const camDot = new THREE.Mesh(
    new THREE.CircleGeometry(0.009, 16),
    new THREE.MeshBasicMaterial({ color: '#2b3038' }),
  );
  camDot.position.set(0, SCREEN_H / 2 + innerOffsetY + 0.026, 0.009);
  head.add(camDot);

  const screenAnchor = new THREE.Object3D();
  screenAnchor.position.set(0, innerOffsetY, 0.006);
  head.add(screenAnchor);

  const screenBounceLight = new THREE.PointLight('#dce6f5', 1.35, 3.4, 2);
  screenBounceLight.position.set(0, 0, 0.6);
  head.add(screenBounceLight);

  return { group, screenAnchor, screenBounceLight, chassisMat, bezelMat, backingMat };
}
