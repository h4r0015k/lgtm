import * as THREE from 'three';
import type { ChairRig } from './buildChair';
import type { DeskPropsRig } from './buildDeskProps';
import type { DisplayRig } from './buildDisplay';
import type { InputGearRig } from './buildInputGear';
import type { LampRig } from './buildLamp';
import type { SmallPropsRig } from './buildSmallProps';
import type { DeskTheme } from './deskThemes';

export interface SceneThemeTargets {
  scene: THREE.Scene;
  wallMat: THREE.MeshStandardMaterial;
  deskMat: THREE.MeshStandardMaterial;
  display: DisplayRig;
  inputGear: InputGearRig;
  lamp: LampRig;
  props: DeskPropsRig;
  smallProps: SmallPropsRig;
  chair: ChairRig;
  wallGlowLight: THREE.PointLight;
  ambientLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  activeLedColor: THREE.Color;
}

export function applyDeskTheme(target: SceneThemeTargets, t: DeskTheme): void {
  target.scene.background = new THREE.Color(t.roomBg);
  target.scene.fog = new THREE.FogExp2(t.fogColor, 0.032);
  target.scene.environmentIntensity = t.envIntensity;
  target.wallMat.color.set(t.wallColor);
  target.deskMat.color.set(t.deskColor);
  target.deskMat.roughness = t.deskRoughness;

  target.display.chassisMat.color.set(t.macChassis);
  target.display.bezelMat.color.set(t.macBezel);
  target.display.screenBounceLight.color.set(t.ambientColor);

  target.inputGear.matMaterial.color.set(t.matColor);
  target.inputGear.caseMaterial.color.set(t.macChassis).multiplyScalar(0.45);
  target.inputGear.metalAccentMat.color.set(t.lampAccent);
  target.inputGear.keyBaseMaterial.color.set(t.keycapBase);
  target.inputGear.keyModMaterial.color.set(t.keycapMod);
  target.inputGear.keyAccentMaterial.color.set(t.keycapAccent);
  target.inputGear.glowMaterial.emissive.set(t.keyGlowColor);
  target.inputGear.glowMaterial.emissiveIntensity = t.keyGlowIntensity;

  target.lamp.metalMat.color.set(t.lampMetal);
  target.lamp.accentMat.color.set(t.lampAccent);
  target.lamp.bulbMat.color.set(t.lampBulbColor);
  target.lamp.innerShadeMat.emissive.set(t.lampBulbColor);
  target.lamp.lampLight.color.set(t.lampBulbColor);
  target.lamp.lampLight.intensity = t.lampIntensity;

  target.smallProps.mugMat.color.set(t.mugColor);
  target.smallProps.coffeeMat.color.set(t.coffeeColor);
  target.smallProps.potMat.color.set(t.potColor);
  target.smallProps.plantMat.color.set(t.plantColor);
  target.activeLedColor.set(t.pagerLedColor);
  target.props.pagerLedMat.color.copy(target.activeLedColor);

  target.chair.frameMat.color.set(t.chairFrameColor);
  target.chair.meshMat.color.set(t.chairColor);
  target.chair.cushionMat.color.set(t.chairColor);

  target.wallGlowLight.color.set(t.wallGlowColor);
  target.wallGlowLight.intensity = t.wallGlowIntensity;
  target.ambientLight.color.set(t.ambientColor);
  target.ambientLight.intensity = t.ambientIntensity;
  target.rimLight.color.set(t.rimColor);
  target.rimLight.intensity = t.rimIntensity;
}
