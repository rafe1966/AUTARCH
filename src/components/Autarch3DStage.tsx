import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AUTARCH_3D_PRESETS,
  computeAutarch3DEmissiveParams,
  type Autarch3DPresetId,
  type EmotionState,
} from '../utils/autarchEngine';
import { createAutarchMaterials } from './autarch3d/materials';
import { createAutarchModel } from './autarch3d/autarchModel';

export interface Autarch3DStageProps {
  chassisTier: 1 | 2 | 3 | 4;
  emotion: EmotionState;
  isStreaming: boolean;
  isSpeaking: boolean;
  audioLevel: number;
  internetEnabled: boolean;
  cameraPreset?: Autarch3DPresetId;
  presetVersion?: number;
  explodeAmount?: number;
  autoRotate?: boolean;
  compact?: boolean;
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return true;
  }
}

export function Autarch3DStage({
  chassisTier,
  emotion,
  isStreaming,
  isSpeaking,
  audioLevel,
  internetEnabled,
  cameraPreset = 'full',
  presetVersion = 0,
  explodeAmount = 0,
  autoRotate = false,
  compact = false,
}: Autarch3DStageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const stateRef = useRef({
    chassisTier,
    emotion,
    isStreaming,
    isSpeaking,
    audioLevel,
    internetEnabled,
    cameraPreset,
    presetVersion,
    explodeAmount,
    autoRotate,
  });
  stateRef.current = {
    chassisTier,
    emotion,
    isStreaming,
    isSpeaking,
    audioLevel,
    internetEnabled,
    cameraPreset,
    presetVersion,
    explodeAmount,
    autoRotate,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError('WebGL 3D rendering is unavailable in this browser context.');
      return;
    }

    const width = Math.max(200, container.clientWidth || 320);
    const height = Math.max(180, container.clientHeight || 240);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('data-testid', 'autarch-3d-canvas');
    renderer.domElement.setAttribute('aria-label', 'Interactive 3D AUTARCH Adamantium Vessel');

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x06080b);

    // Studio IBL reflections via PMREMGenerator + RoomEnvironment (critical for adamantium PBR)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const initialPreset = AUTARCH_3D_PRESETS[stateRef.current.cameraPreset];
    const camera = new THREE.PerspectiveCamera(compact ? 38 : 40, width / height, 0.1, 40);
    camera.position.set(
      initialPreset.position[0],
      initialPreset.position[1],
      initialPreset.position[2],
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.enablePan = false;
    controls.minDistance = 0.85;
    controls.maxDistance = 5.4;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.54;
    controls.target.set(
      initialPreset.target[0],
      initialPreset.target[1],
      initialPreset.target[2],
    );
    controls.update();

    // 3-Point Studio Lighting + Reactive Sternum Light
    const hemiLight = new THREE.HemisphereLight(0xaac4e8, 0x14101a, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1de, 1.72);
    keyLight.position.set(4.1, 5.2, 2.8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 14;
      keyLight.shadow.camera.left = -2.0;
      keyLight.shadow.camera.right = 2.0;
      keyLight.shadow.camera.top = 2.4;
      keyLight.shadow.camera.bottom = -0.6;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.72);
    fillLight.position.set(-2.4, 1.8, 3.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x7cc4ff, 1.4);
    rimLight.position.set(-3.4, 2.9, -2.8);
    scene.add(rimLight);

    const sternumLight = new THREE.PointLight(0xf43f5e, 1.15, 2.4, 2);
    scene.add(sternumLight);

    // Build PBR materials & multi-part sculpted humanoid model
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const materials = createAutarchMaterials(maxAnisotropy);
    const rig = createAutarchModel(materials, !isSoftwareGl);
    scene.add(rig.root);

    // Scratch math objects (zero allocations inside animation loop)
    const targetColor = new THREE.Color(0xf43f5e);
    const currentAccentColor = new THREE.Color(0xf43f5e);
    const uplinkOnColor = new THREE.Color(0x10b981);
    const uplinkOffColor = new THREE.Color(0x334155);
    const presetPosVec = new THREE.Vector3();
    const presetTargetVec = new THREE.Vector3();
    const sternumWorldPos = new THREE.Vector3();

    let lastTier = -1;
    let lastExplode = -1;
    let lastPresetKey = `${stateRef.current.cameraPreset}:${stateRef.current.presetVersion}`;
    let cameraTransitionActive = false;

    const cancelTransition = () => {
      cameraTransitionActive = false;
    };
    controls.addEventListener('start', cancelTransition);

    // ResizeObserver for crisp layout sync
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nextW = Math.max(180, Math.round(entry.contentRect.width));
        const nextH = Math.max(160, Math.round(entry.contentRect.height));
        camera.aspect = nextW / nextH;
        camera.updateProjectionMatrix();
        renderer.setSize(nextW, nextH, false);
      }
    });
    resizeObserver.observe(container);

    // Paced WebGL fence-sync helper for software-rendered environments
    const gl = renderer.getContext();
    let disposed = false;
    let rafId = 0;
    let timerId = 0;

    const afterDraw = (callback: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) {
        rafId = window.requestAnimationFrame(callback);
        return;
      }

      if (gl instanceof WebGL2RenderingContext) {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl.flush();
          const poll = () => {
            if (disposed) {
              gl.deleteSync(sync);
              return;
            }
            const status = gl.clientWaitSync(sync, 0, 0);
            if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED || status === gl.WAIT_FAILED) {
              gl.deleteSync(sync);
              timerId = window.setTimeout(callback, 65);
            } else {
              timerId = window.setTimeout(poll, 30);
            }
          };
          timerId = window.setTimeout(poll, 55);
          return;
        }
      }

      timerId = window.setTimeout(callback, 80);
    };

    const startTimeMs = performance.now();
    let lastTimeMs = startTimeMs;
    let smoothAudio = 0;
    let smoothExplode = 0;

    const renderTick = () => {
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min(0.1, Math.max(0.001, (nowMs - lastTimeMs) / 1000));
      lastTimeMs = nowMs;
      const elapsed = prefersReducedMotion ? 0 : (nowMs - startTimeMs) / 1000;
      const s = stateRef.current;

      // Sync Tier armor extensions
      if (s.chassisTier !== lastTier) {
        lastTier = s.chassisTier;
        rig.setTierVisibility(s.chassisTier);
      }

      // Sync Exploded armor slider
      smoothExplode = THREE.MathUtils.damp(smoothExplode, s.explodeAmount, 7, dt);
      if (Math.abs(smoothExplode - lastExplode) > 0.0005) {
        lastExplode = smoothExplode;
        rig.setExplodeAmount(smoothExplode);
      }

      // Check camera preset transition request
      const nextPresetKey = `${s.cameraPreset}:${s.presetVersion}`;
      if (nextPresetKey !== lastPresetKey) {
        lastPresetKey = nextPresetKey;
        cameraTransitionActive = true;
      }

      if (cameraTransitionActive) {
        const p = AUTARCH_3D_PRESETS[s.cameraPreset];
        presetPosVec.set(p.position[0], p.position[1], p.position[2]);
        presetTargetVec.set(p.target[0], p.target[1], p.target[2]);

        const dampFactor = 1 - Math.exp(-7 * Math.max(dt, 0.016));
        camera.position.lerp(presetPosVec, dampFactor);
        controls.target.lerp(presetTargetVec, dampFactor);

        if (
          camera.position.distanceTo(presetPosVec) < 0.01 &&
          controls.target.distanceTo(presetTargetVec) < 0.01
        ) {
          camera.position.copy(presetPosVec);
          controls.target.copy(presetTargetVec);
          cameraTransitionActive = false;
        }
      }

      // Emissive & vocalizer reactivity
      const emissive = computeAutarch3DEmissiveParams({
        emotion: s.emotion,
        isStreaming: s.isStreaming,
        isSpeaking: s.isSpeaking,
        audioLevel: s.audioLevel,
        chassisTier: s.chassisTier,
      });

      targetColor.set(emissive.accentHex);
      currentAccentColor.lerp(targetColor, 1 - Math.exp(-8 * Math.max(dt, 0.016)));

      materials.reactorCore.color.copy(currentAccentColor);
      materials.reactorCore.emissive.copy(currentAccentColor);
      materials.eyeEmitter.color.copy(currentAccentColor);
      materials.eyeEmitter.emissive.copy(currentAccentColor);
      materials.mouthEmitter.color.copy(currentAccentColor);
      materials.mouthEmitter.emissive.copy(currentAccentColor);
      materials.conduitEmitter.color.copy(currentAccentColor);
      materials.conduitEmitter.emissive.copy(currentAccentColor);
      sternumLight.color.copy(currentAccentColor);

      const pulse = prefersReducedMotion ? 0 : Math.sin(elapsed * (s.isStreaming ? 6.5 : 2.1)) * 0.16;
      materials.reactorCore.emissiveIntensity = emissive.reactorIntensity + pulse;
      materials.eyeEmitter.emissiveIntensity = emissive.eyeIntensity + pulse * 0.6;
      materials.conduitEmitter.emissiveIntensity = 0.85 + emissive.reactorIntensity * 0.35 + pulse * 0.4;
      sternumLight.intensity = 0.75 + emissive.reactorIntensity * 0.55;

      // Internet temporal sensor color
      materials.internetUplink.color.copy(s.internetEnabled ? uplinkOnColor : uplinkOffColor);
      materials.internetUplink.emissive.copy(s.internetEnabled ? uplinkOnColor : uplinkOffColor);
      materials.internetUplink.emissiveIntensity = s.internetEnabled ? 1.35 + pulse * 0.4 : 0.2;

      // Organic synthetic breathing, vocalization & subtle gaze kinematics
      smoothAudio = THREE.MathUtils.damp(smoothAudio, emissive.jawOpenAmount, 16, dt);
      materials.mouthEmitter.emissiveIntensity = 0.75 + smoothAudio * 2.2;
      rig.jawPivot.rotation.x = smoothAudio * 0.24;
      rig.jawPivot.position.y = 0.072 - smoothAudio * 0.012;

      if (!prefersReducedMotion) {
        const breath = Math.sin(elapsed * 1.65);
        rig.torsoGroup.position.y = 1.03 + breath * 0.008;
        rig.headPivot.rotation.y = Math.sin(elapsed * 0.55) * 0.085;
        rig.headPivot.rotation.x =
          (s.isStreaming ? -0.05 : 0.02) + Math.sin(elapsed * 0.9) * 0.025;
        rig.leftArmPivot.rotation.z = -0.11 - breath * 0.012;
        rig.rightArmPivot.rotation.z = 0.11 + breath * 0.012;
        rig.leftForearmPivot.rotation.x = -0.28 - smoothAudio * 0.08;
        rig.rightForearmPivot.rotation.x = -0.28 - smoothAudio * 0.08;
      }

      rig.sternumLightAnchor.getWorldPosition(sternumWorldPos);
      sternumLight.position.copy(sternumWorldPos);

      controls.autoRotate = s.autoRotate && !cameraTransitionActive;
      controls.autoRotateSpeed = compact ? 1.1 : 1.4;
      controls.update();

      renderer.render(scene, camera);
      afterDraw(renderTick);
    };

    renderTick();

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timerId) window.clearTimeout(timerId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelTransition);
      controls.dispose();
      rig.dispose();
      materials.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [compact]);

  if (webglError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#06080B] p-4 text-center font-mono text-xs text-slate-400">
        {webglError}
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="autarch-3d-canvas-host"
      className="h-full w-full touch-none select-none bg-[#06080B]"
    />
  );
}
