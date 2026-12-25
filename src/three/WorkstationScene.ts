import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import type { DeskTrophies } from '../lib/careerProfile';
import type { CameraMode, SetupId } from '../types/setup';
import { applyDeskTheme } from './applyTheme';
import { buildChair } from './buildChair';
import { buildDeskProps } from './buildDeskProps';
import { buildDisplay } from './buildDisplay';
import { buildInputGear } from './buildInputGear';
import { buildLamp } from './buildLamp';
import { buildRoom } from './buildRoom';
import { buildSmallProps } from './buildSmallProps';
import { buildTrophies } from './buildTrophies';
import {
  CAMERA_FOV_DEG,
  CHAIR_POS,
  CSS3D_SCALE,
  MENU_CAMERA_POS,
  MENU_CAMERA_TARGET,
  SCREEN_H,
  SCREEN_W,
} from './constants';
import { DESK_THEMES } from './deskThemes';
import { createWoodTexture } from './textures';

const CHAIR_REST_ROT_Y = -0.24;
const SIT_INTRO_DURATION = 1.05;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export interface SceneOptions {
  container: HTMLElement;
  macScreenEl: HTMLElement;
  initialTheme: SetupId;
  initialTrophies?: DeskTrophies;
  onFirstFrame?: () => void;
}

export class WorkstationScene {
  private readonly container: HTMLElement;
  private readonly scene = new THREE.Scene();
  private readonly cssScene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly webglRenderer: THREE.WebGLRenderer;
  private readonly cssRenderer = new CSS3DRenderer();
  private readonly cssObject: CSS3DObject;
  private readonly display = buildDisplay();
  private readonly inputGear = buildInputGear();
  private readonly lamp = buildLamp();
  private readonly props = buildDeskProps();
  private readonly smallProps = buildSmallProps();
  private readonly trophies = buildTrophies();
  private readonly chair = buildChair();
  private readonly envRT: THREE.WebGLRenderTarget;
  private readonly deskMat: THREE.MeshStandardMaterial;
  private readonly wallMat: THREE.MeshStandardMaterial;
  private readonly woodTex = createWoodTexture();
  private readonly ambientLight = new THREE.HemisphereLight('#ffebd4', '#181410', 0.92);
  private readonly rimLight = new THREE.DirectionalLight('#b4c6d9', 1.05);
  private readonly wallGlowLight = new THREE.PointLight('#ffcf96', 3.8, 7, 1.6);

  private activeTheme: SetupId = 'loft';
  private bossTension = false;
  private mode: CameraMode = 'menu';
  private focusBlend = 0;
  private hasPlayedSitIntro = false;
  private sitIntroStartMs = -1;
  private pagerAlert = false;
  private pointerX = 0;
  private pointerY = 0;
  private rafId = 0;
  private disposed = false;
  private readonly onFirstFrame?: () => void;
  private hasNotifiedFirstFrame = false;
  private readonly clock = new THREE.Clock();
  private readonly currentCamPos = new THREE.Vector3(...MENU_CAMERA_POS);
  private readonly currentTarget = new THREE.Vector3(...MENU_CAMERA_TARGET);
  private readonly introStartPos = new THREE.Vector3();
  private readonly introStartTarget = new THREE.Vector3();
  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredTarget = new THREE.Vector3();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpNormal = new THREE.Vector3();
  private readonly activeLedColor = new THREE.Color('#56b870');
  private readonly alertLedColor = new THREE.Color('#e0483e');
  private readonly dimLedColor = new THREE.Color('#18211b');

  constructor(opts: SceneOptions) {
    this.container = opts.container;
    this.onFirstFrame = opts.onFirstFrame;
    const width = opts.container.clientWidth || window.innerWidth;
    const height = opts.container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, width / height, 0.1, 30);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentTarget);

    this.webglRenderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.webglRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.webglRenderer.setSize(width, height);
    this.webglRenderer.shadowMap.enabled = true;
    this.webglRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.webglRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.webglRenderer.toneMappingExposure = 1.12;
    this.webglRenderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';

    const pmrem = new THREE.PMREMGenerator(this.webglRenderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    this.cssRenderer.setSize(width, height);
    this.cssRenderer.domElement.className = 'css3d-layer';
    this.cssRenderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
    opts.container.append(this.webglRenderer.domElement, this.cssRenderer.domElement);

    this.deskMat = new THREE.MeshStandardMaterial({ map: this.woodTex, color: '#75533b', roughness: 0.7 });
    this.wallMat = new THREE.MeshStandardMaterial({ color: '#2a221d', roughness: 0.92 });
    this.scene.add(...buildRoom(this.deskMat, this.wallMat));

    this.rimLight.position.set(-3.2, 3.6, 1.8);
    this.wallGlowLight.position.set(0, 1.48, -1.25);
    this.scene.add(this.ambientLight, this.rimLight, this.wallGlowLight);
    this.scene.add(
      this.display.group,
      this.inputGear.group,
      this.lamp.group,
      this.props.group,
      this.smallProps.group,
      this.trophies.deskGroup,
      this.chair.group,
    );

    this.cssObject = new CSS3DObject(opts.macScreenEl);
    this.cssObject.scale.setScalar(CSS3D_SCALE);
    this.cssScene.add(this.cssObject);

    this.applyTheme(opts.initialTheme);
    if (opts.initialTrophies) {
      this.trophies.setUnlocked(opts.initialTrophies);
    }
    this.syncCssScreenTransform();

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('pointermove', this.handlePointerMove);
    this.animate();
  }

  applyTheme(themeId: SetupId): void {
    this.activeTheme = themeId;
    applyDeskTheme(
      {
        scene: this.scene,
        wallMat: this.wallMat,
        deskMat: this.deskMat,
        display: this.display,
        inputGear: this.inputGear,
        lamp: this.lamp,
        props: this.props,
        smallProps: this.smallProps,
        chair: this.chair,
        wallGlowLight: this.wallGlowLight,
        ambientLight: this.ambientLight,
        rimLight: this.rimLight,
        activeLedColor: this.activeLedColor,
      },
      DESK_THEMES[themeId],
    );
    if (this.bossTension) {
      this.wallGlowLight.color.set('#e05b46');
      this.wallGlowLight.intensity = DESK_THEMES[themeId].wallGlowIntensity * 1.18;
    }
  }

  setTrophies(trophies: DeskTrophies): void {
    this.trophies.setUnlocked(trophies);
  }

  setBossTension(active: boolean): void {
    if (this.bossTension === active) return;
    this.bossTension = active;
    if (active) {
      this.wallGlowLight.color.set('#e05b46');
      this.wallGlowLight.intensity = DESK_THEMES[this.activeTheme].wallGlowIntensity * 1.18;
    } else {
      this.wallGlowLight.color.set(DESK_THEMES[this.activeTheme].wallGlowColor);
      this.wallGlowLight.intensity = DESK_THEMES[this.activeTheme].wallGlowIntensity;
    }
  }

  setMode(mode: CameraMode, skipIntro = false): void {
    if (mode === 'focus' && this.mode === 'menu' && !skipIntro && !this.hasPlayedSitIntro) {
      this.hasPlayedSitIntro = true;
      this.sitIntroStartMs = performance.now();
      this.introStartPos.copy(this.currentCamPos);
      this.introStartTarget.copy(this.currentTarget);
    } else if (mode === 'menu') {
      this.sitIntroStartMs = -1;
    }
    this.mode = mode;
  }

  setPagerAlert(alert: boolean): void {
    this.pagerAlert = alert;
  }

  pulseKeys(count = 2): void {
    const { keys } = this.inputGear;
    for (let i = 0; i < count; i++) {
      keys[Math.floor(Math.random() * keys.length)].press = 1;
    }
  }

  private syncCssScreenTransform(): void {
    this.display.group.updateMatrixWorld(true);
    this.display.screenAnchor.getWorldPosition(this.tmpPos);
    this.display.screenAnchor.getWorldQuaternion(this.tmpQuat);
    this.cssObject.position.copy(this.tmpPos);
    this.cssObject.quaternion.copy(this.tmpQuat);
  }

  private computeFocusPose(outPos: THREE.Vector3, outTarget: THREE.Vector3): void {
    this.display.screenAnchor.getWorldPosition(outTarget);
    this.display.screenAnchor.getWorldQuaternion(this.tmpQuat);
    this.tmpNormal.set(0, 0, 1).applyQuaternion(this.tmpQuat).normalize();
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const distV = SCREEN_H / 2 / 0.85 / Math.tan(vFovRad / 2);
    const distH = SCREEN_W / 2 / 0.85 / (Math.tan(vFovRad / 2) * this.camera.aspect);
    outPos.copy(outTarget).addScaledVector(this.tmpNormal, Math.max(distV, distH));
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.webglRenderer.setSize(w, h);
    this.cssRenderer.setSize(w, h);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    this.pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
    this.pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
  };

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;
    const damp = 1 - Math.exp(-5.4 * dt);

    if (this.mode === 'focus' && this.sitIntroStartMs >= 0) {
      const introSec = (performance.now() - this.sitIntroStartMs) / 1000;
      this.computeFocusPose(this.desiredPos, this.desiredTarget);

      const pullRatio = Math.min(1, introSec / 0.45);
      const pull = easeOutCubic(pullRatio);
      const lean = Math.sin(pullRatio * Math.PI);
      const sit = easeInOutCubic(
        Math.min(1, Math.max(0, (introSec - 0.4) / (SIT_INTRO_DURATION - 0.4))),
      );

      this.currentCamPos.lerpVectors(this.introStartPos, this.desiredPos, sit);
      this.currentCamPos.y -= Math.sin(sit * Math.PI) * 0.22;
      this.currentCamPos.x -= lean * 0.08;
      this.currentCamPos.z -= lean * 0.08;
      this.currentTarget.lerpVectors(this.introStartTarget, this.desiredTarget, sit);

      this.focusBlend = sit;
      this.chair.group.position.set(
        CHAIR_POS[0] + pull * 0.45 - sit * 3.1,
        CHAIR_POS[1] - sit * 0.35,
        CHAIR_POS[2] + pull * 0.25 + sit * 1.3,
      );
      this.chair.group.rotation.y = CHAIR_REST_ROT_Y + pull * 0.44;
      this.chair.group.visible = sit < 0.78;

      if (introSec >= SIT_INTRO_DURATION) {
        this.sitIntroStartMs = -1;
        this.focusBlend = 1;
      }
    } else {
      if (this.mode === 'menu') {
        this.desiredPos.set(
          MENU_CAMERA_POS[0] + this.pointerX * 0.08,
          MENU_CAMERA_POS[1] - this.pointerY * 0.04,
          MENU_CAMERA_POS[2],
        );
        this.desiredTarget.set(
          MENU_CAMERA_TARGET[0] + this.pointerX * 0.025,
          MENU_CAMERA_TARGET[1] - this.pointerY * 0.02,
          MENU_CAMERA_TARGET[2],
        );
      } else {
        this.computeFocusPose(this.desiredPos, this.desiredTarget);
      }

      this.currentCamPos.lerp(this.desiredPos, damp);
      this.currentTarget.lerp(this.desiredTarget, damp);

      this.focusBlend += ((this.mode === 'focus' ? 1 : 0) - this.focusBlend) * Math.min(1, dt * 6.8);
      this.chair.group.position.set(
        CHAIR_POS[0] - this.focusBlend * 3.0,
        CHAIR_POS[1] - this.focusBlend * 0.4,
        CHAIR_POS[2] + this.focusBlend * 1.4,
      );
      this.chair.group.rotation.y += (CHAIR_REST_ROT_Y - this.chair.group.rotation.y) * Math.min(1, dt * 6);
      this.chair.group.visible = this.focusBlend < 0.85;
    }

    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentTarget);

    for (const k of this.inputGear.keys) {
      if (k.press > 0.001) {
        k.press = Math.max(0, k.press - dt * 6.5);
        k.mesh.position.y = k.restY - k.press * 0.014;
      }
    }

    this.smallProps.steamWisps.forEach((wisp, i) => {
      const phase = (elapsed * 0.42 + i * 0.33) % 1;
      wisp.position.y = 0.31 + phase * 0.26;
      wisp.position.x = Math.sin(elapsed * 1.3 + i) * 0.02;
      wisp.material.opacity = Math.sin(phase * Math.PI) * 0.24;
    });

    const ledTarget = this.pagerAlert ? this.alertLedColor : this.activeLedColor;
    const ledRate = this.pagerAlert ? 6.4 : 3.2;
    this.props.pagerLedMat.color.copy(Math.sin(elapsed * ledRate) > 0.2 ? ledTarget : this.dimLedColor);
    this.webglRenderer.render(this.scene, this.camera);
    this.cssRenderer.render(this.cssScene, this.camera);
    if (!this.hasNotifiedFirstFrame) {
      this.hasNotifiedFirstFrame = true;
      const cb = this.onFirstFrame;
      if (cb) {
        requestAnimationFrame(() => {
          if (!this.disposed) cb();
        });
      }
    }
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });
    this.woodTex.dispose();
    this.inputGear.disposeTextures();
    this.props.disposeTextures();
    this.smallProps.disposeTextures();
    this.trophies.disposeTextures();
    this.chair.disposeTextures();
    this.envRT.dispose();
    this.webglRenderer.dispose();
    this.webglRenderer.domElement.remove();
    this.cssRenderer.domElement.remove();
  }
}
