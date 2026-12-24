import * as THREE from 'three';
import { LAMP_POS } from './constants';

export interface LampRig {
  group: THREE.Group;
  lampLight: THREE.SpotLight;
  metalMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  bulbMat: THREE.MeshBasicMaterial;
  innerShadeMat: THREE.MeshStandardMaterial;
}

function addTubeRod(
  parent: THREE.Object3D,
  from: [number, number, number],
  to: [number, number, number],
  radius: number,
  mat: THREE.Material,
): void {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const dir = new THREE.Vector3().subVectors(end, start);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, dir.length(), 12), mat);
  rod.position.addVectors(start, end).multiplyScalar(0.5);
  rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  rod.castShadow = true;
  parent.add(rod);
}

export function buildLamp(): LampRig {
  const group = new THREE.Group();
  const lampGroup = new THREE.Group();
  lampGroup.position.set(LAMP_POS[0], 0, LAMP_POS[2]);
  group.add(lampGroup);

  const metalMat = new THREE.MeshStandardMaterial({ color: '#383431', roughness: 0.36, metalness: 0.65 });
  const accentMat = new THREE.MeshStandardMaterial({ color: '#c9a26b', roughness: 0.28, metalness: 0.85 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffd59e' });
  const innerShadeMat = new THREE.MeshStandardMaterial({
    color: '#fff4e0',
    emissive: '#ffcf96',
    emissiveIntensity: 0.55,
    roughness: 0.55,
    side: THREE.BackSide,
  });

  // Stepped weighted base behind the desk mat
  const baseProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.21, 0),
    new THREE.Vector2(0.205, 0.018),
    new THREE.Vector2(0.175, 0.038),
    new THREE.Vector2(0.065, 0.056),
    new THREE.Vector2(0.038, 0.074),
    new THREE.Vector2(0, 0.074),
  ];
  const base = new THREE.Mesh(new THREE.LatheGeometry(baseProfile, 32), metalMat);
  base.castShadow = true;
  base.receiveShadow = true;
  lampGroup.add(base);

  const powerBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 14), accentMat);
  powerBtn.position.set(-0.1, 0.05, 0.08);
  lampGroup.add(powerBtn);

  // Connected twin lower struts -> elbow -> upper boom -> dome collar
  const elbowPos: [number, number, number] = [0.1, 0.76, -0.18];
  const headJointPos: [number, number, number] = [-0.12, 1.24, 0.14];

  addTubeRod(lampGroup, [0, 0.065, -0.02], [elbowPos[0], elbowPos[1], elbowPos[2] - 0.02], 0.011, metalMat);
  addTubeRod(lampGroup, [0, 0.065, 0.02], [elbowPos[0], elbowPos[1], elbowPos[2] + 0.02], 0.011, metalMat);

  const elbow = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.078, 18), metalMat);
  elbow.rotation.x = Math.PI / 2;
  elbow.position.set(...elbowPos);
  elbow.castShadow = true;
  lampGroup.add(elbow);

  const elbowCap = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.086, 16), accentMat);
  elbowCap.rotation.x = Math.PI / 2;
  elbowCap.position.set(...elbowPos);
  lampGroup.add(elbowCap);

  addTubeRod(lampGroup, elbowPos, headJointPos, 0.013, metalMat);

  // Domed spun-metal architect shade cleanly seated onto boom collar
  const shadeGroup = new THREE.Group();
  shadeGroup.position.set(...headJointPos);
  shadeGroup.rotation.z = 0.48;
  shadeGroup.rotation.x = 0.22;
  lampGroup.add(shadeGroup);

  const shadeProfile = [
    new THREE.Vector2(0.21, -0.24),
    new THREE.Vector2(0.202, -0.226),
    new THREE.Vector2(0.175, -0.105),
    new THREE.Vector2(0.1, -0.025),
    new THREE.Vector2(0.044, 0.012),
    new THREE.Vector2(0.034, 0.045),
    new THREE.Vector2(0, 0.045),
  ];
  const shade = new THREE.Mesh(new THREE.LatheGeometry(shadeProfile, 30), metalMat);
  shade.castShadow = true;
  shadeGroup.add(shade);

  const innerShade = new THREE.Mesh(new THREE.LatheGeometry(shadeProfile.slice(0, -1), 24), innerShadeMat);
  innerShade.scale.setScalar(0.97);
  shadeGroup.add(innerShade);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.042, 16), accentMat);
  collar.position.y = 0.022;
  shadeGroup.add(collar);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.046, 16, 16), bulbMat);
  bulb.position.y = -0.115;
  shadeGroup.add(bulb);

  const shadeGlow = new THREE.PointLight('#ffd59e', 1.25, 1.05, 2);
  shadeGlow.position.set(0, -0.15, 0);
  shadeGroup.add(shadeGlow);

  const lampLight = new THREE.SpotLight('#ffd59e', 20, 9.5, Math.PI / 3.2, 0.55, 1.3);
  lampLight.position.set(
    LAMP_POS[0] + headJointPos[0] - 0.05,
    headJointPos[1] - 0.14,
    LAMP_POS[2] + headJointPos[2] + 0.04,
  );
  lampLight.target.position.set(0.18, 0.04, 0.36);
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(2048, 2048);
  lampLight.shadow.camera.near = 0.4;
  lampLight.shadow.camera.far = 7.5;
  lampLight.shadow.bias = -0.0005;
  group.add(lampLight, lampLight.target);

  return { group, lampLight, metalMat, accentMat, bulbMat, innerShadeMat };
}
