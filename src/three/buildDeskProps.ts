import * as THREE from 'three';
import { FOLDER_POS, PAGER_POS } from './constants';
import { createRoundedSlab } from './shapes';
import { createFolderLabelTexture, createPagerTexture } from './textures';

export interface DeskPropsRig {
  group: THREE.Group;
  pagerLedMat: THREE.MeshBasicMaterial;
  stampAccentMat: THREE.MeshStandardMaterial;
  disposeTextures: () => void;
}

export function buildDeskProps(): DeskPropsRig {
  const group = new THREE.Group();
  const folderTex = createFolderLabelTexture();
  const pagerTex = createPagerTexture();

  // Beveled on-call pager with recessed bezel, mini buttons, and status LED
  const pagerGroup = new THREE.Group();
  pagerGroup.position.set(PAGER_POS[0], 0, PAGER_POS[2]);
  pagerGroup.rotation.y = 0.32;
  group.add(pagerGroup);

  const pagerMat = new THREE.MeshStandardMaterial({ color: '#272a2f', roughness: 0.52, metalness: 0.15 });
  const pagerBody = new THREE.Mesh(createRoundedSlab(0.36, 0.072, 0.22, 0.032, 0.008), pagerMat);
  pagerBody.position.y = 0.036;
  pagerBody.castShadow = true;
  pagerBody.receiveShadow = true;
  pagerGroup.add(pagerBody);

  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.275, 0.008, 0.142),
    new THREE.MeshStandardMaterial({ color: '#141619', roughness: 0.4 }),
  );
  bezel.position.set(-0.02, 0.073, 0);
  pagerGroup.add(bezel);

  const pagerScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.255, 0.122),
    new THREE.MeshBasicMaterial({ map: pagerTex }),
  );
  pagerScreen.rotation.x = -Math.PI / 2;
  pagerScreen.position.set(-0.02, 0.078, 0);
  pagerGroup.add(pagerScreen);

  for (let b = 0; b < 2; b++) {
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.012, 12),
      new THREE.MeshStandardMaterial({ color: '#454952', roughness: 0.45 }),
    );
    btn.position.set(0.14, 0.075, 0.015 + b * 0.042);
    pagerGroup.add(btn);
  }

  const pagerLedMat = new THREE.MeshBasicMaterial({ color: '#56b870' });
  const pagerLed = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 10), pagerLedMat);
  pagerLed.position.set(0.14, 0.076, -0.055);
  pagerGroup.add(pagerLed);

  // Manila PR folders stack with peeking paper sheets & index tabs
  const folderGroup = new THREE.Group();
  folderGroup.position.set(FOLDER_POS[0], 0, FOLDER_POS[2]);
  folderGroup.rotation.y = 0.18;
  group.add(folderGroup);

  const manilaMat = new THREE.MeshStandardMaterial({ color: '#c8ae82', roughness: 0.86 });
  const paperMat = new THREE.MeshStandardMaterial({ color: '#e8e2d6', roughness: 0.92 });
  for (let i = 0; i < 3; i++) {
    const y = 0.011 + i * 0.028;
    const ry = (i - 1) * 0.07;
    const folder = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.02, 0.88), manilaMat);
    folder.position.set(i * 0.02, y, i * -0.015);
    folder.rotation.y = ry;
    folder.castShadow = true;
    folder.receiveShadow = true;
    folderGroup.add(folder);

    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.008, 0.82), paperMat);
    sheet.position.set(i * 0.02 + 0.02, y + 0.012, i * -0.015 + 0.015);
    sheet.rotation.y = ry + 0.03;
    folderGroup.add(sheet);

    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.012, 0.18), manilaMat);
    tab.position.set(i * 0.02 + 0.34, y, i * -0.015 - 0.24 + i * 0.21);
    tab.rotation.y = ry;
    folderGroup.add(tab);
  }
  const topLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.64, 0.44),
    new THREE.MeshStandardMaterial({ map: folderTex, roughness: 0.82 }),
  );
  topLabel.rotation.x = -Math.PI / 2;
  topLabel.rotation.z = 0.07;
  topLabel.position.set(0.04, 0.084, -0.03);
  folderGroup.add(topLabel);

  // Turned wood LGTM rubber stamp + crimson ink pad beside folder stack on bare wood
  const stampGroup = new THREE.Group();
  stampGroup.position.set(FOLDER_POS[0] + 0.58, 0, FOLDER_POS[2] + 0.24);
  group.add(stampGroup);

  const stampBlock = new THREE.Mesh(
    createRoundedSlab(0.24, 0.036, 0.12, 0.015, 0.004),
    new THREE.MeshStandardMaterial({ color: '#6b472f', roughness: 0.6 }),
  );
  stampBlock.position.y = 0.022;
  stampBlock.rotation.y = -0.25;
  stampBlock.castShadow = true;
  stampGroup.add(stampBlock);

  const stampAccentMat = new THREE.MeshStandardMaterial({ color: '#a83428', roughness: 0.72 });
  const rubberPad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.1), stampAccentMat);
  rubberPad.position.y = 0.006;
  rubberPad.rotation.y = -0.25;
  stampGroup.add(rubberPad);

  const handleProfile = [
    new THREE.Vector2(0, 0.038),
    new THREE.Vector2(0.032, 0.038),
    new THREE.Vector2(0.022, 0.08),
    new THREE.Vector2(0.04, 0.145),
    new THREE.Vector2(0.036, 0.18),
    new THREE.Vector2(0, 0.19),
  ];
  const handle = new THREE.Mesh(
    new THREE.LatheGeometry(handleProfile, 20),
    new THREE.MeshStandardMaterial({ color: '#8a5d3e', roughness: 0.52 }),
  );
  handle.castShadow = true;
  stampGroup.add(handle);

  const inkCase = new THREE.Mesh(
    createRoundedSlab(0.24, 0.026, 0.15, 0.02, 0.004),
    new THREE.MeshStandardMaterial({ color: '#222429', roughness: 0.5 }),
  );
  inkCase.position.set(0.04, 0.013, 0.18);
  inkCase.rotation.y = 0.14;
  inkCase.castShadow = true;
  stampGroup.add(inkCase);

  const inkCushion = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.008, 0.11), stampAccentMat);
  inkCushion.position.set(0.04, 0.027, 0.18);
  inkCushion.rotation.y = 0.14;
  stampGroup.add(inkCushion);

  return {
    group,
    pagerLedMat,
    stampAccentMat,
    disposeTextures: () => {
      folderTex.dispose();
      pagerTex.dispose();
    },
  };
}
