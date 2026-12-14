import * as THREE from 'three';

export interface AutarchMaterialSet {
  adamantiumArmor: THREE.MeshPhysicalMaterial;
  adamantiumPlates: THREE.MeshPhysicalMaterial;
  obsidianFrame: THREE.MeshStandardMaterial;
  titaniumTrim: THREE.MeshStandardMaterial;
  reactorCore: THREE.MeshStandardMaterial;
  eyeEmitter: THREE.MeshStandardMaterial;
  mouthEmitter: THREE.MeshStandardMaterial;
  conduitEmitter: THREE.MeshStandardMaterial;
  internetUplink: THREE.MeshStandardMaterial;
  pedestalSurface: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
}

function createBrushedMetalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#a8a8a8';
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y++) {
      const lum = 138 + Math.round(Math.sin(y * 0.45) * 18 + (Math.random() - 0.5) * 32);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.fillRect(0, y, 256, 1);
    }

    // Subtle machined seam lines
    ctx.strokeStyle = 'rgba(70,70,70,0.45)';
    ctx.lineWidth = 1;
    for (let p = 32; p < 256; p += 64) {
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(256, p);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createCarbonWeaveTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#383838';
    ctx.fillRect(0, 0, 128, 128);
    // Striated synthetic muscle-fiber weave lines
    for (let y = 0; y < 128; y += 4) {
      const shade = 48 + Math.round(Math.sin(y * 0.65) * 18);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, 128, 2);
    }
    ctx.strokeStyle = 'rgba(22, 22, 22, 0.55)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 128; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 12, 128);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 5);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
    grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.42)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createPedestalRingTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c1018';
    ctx.fillRect(0, 0, 512, 512);

    const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 250);
    grad.addColorStop(0, '#18202c');
    grad.addColorStop(0.6, '#0e131c');
    grad.addColorStop(1, '#080a0e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 2;
    for (const r of [76, 136, 198, 240]) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(244, 63, 94, 0.22)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a) * 185, 256 + Math.sin(a) * 185);
      ctx.lineTo(256 + Math.cos(a) * 210, 256 + Math.sin(a) * 210);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createAutarchMaterials(maxAnisotropy: number): AutarchMaterialSet {
  const brushedTex = createBrushedMetalTexture(maxAnisotropy);
  const weaveTex = createCarbonWeaveTexture(maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  const pedestalTex = createPedestalRingTexture(maxAnisotropy);

  const adamantiumArmor = new THREE.MeshPhysicalMaterial({
    color: 0xa0aec0,
    metalness: 0.91,
    roughness: 0.28,
    roughnessMap: brushedTex,
    bumpMap: brushedTex,
    bumpScale: 0.0035,
    clearcoat: 0.45,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.15,
  });

  const adamantiumPlates = new THREE.MeshPhysicalMaterial({
    color: 0x3f4a5c,
    metalness: 0.86,
    roughness: 0.35,
    roughnessMap: brushedTex,
    bumpMap: brushedTex,
    bumpScale: 0.003,
    clearcoat: 0.35,
    clearcoatRoughness: 0.24,
    envMapIntensity: 1.0,
  });

  const obsidianFrame = new THREE.MeshStandardMaterial({
    color: 0x181e28,
    metalness: 0.42,
    roughness: 0.58,
    roughnessMap: weaveTex,
    bumpMap: weaveTex,
    bumpScale: 0.006,
    envMapIntensity: 0.75,
  });

  const titaniumTrim = new THREE.MeshStandardMaterial({
    color: 0x8f9bad,
    metalness: 0.9,
    roughness: 0.24,
    envMapIntensity: 1.2,
  });

  const reactorCore = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xf43f5e,
    emissiveIntensity: 1.6,
    roughness: 0.2,
    metalness: 0.1,
  });

  const eyeEmitter = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xf43f5e,
    emissiveIntensity: 1.9,
    roughness: 0.15,
    metalness: 0.1,
  });

  const mouthEmitter = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xf43f5e,
    emissiveIntensity: 1.1,
    roughness: 0.2,
    metalness: 0.1,
  });

  const conduitEmitter = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xf43f5e,
    emissiveIntensity: 1.15,
    roughness: 0.25,
    metalness: 0.2,
  });

  const internetUplink = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.1,
    roughness: 0.25,
    metalness: 0.2,
  });

  const pedestalSurface = new THREE.MeshStandardMaterial({
    map: pedestalTex,
    roughness: 0.62,
    metalness: 0.35,
    envMapIntensity: 0.65,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });

  const textures = [brushedTex, weaveTex, shadowTex, pedestalTex];
  const materials = [
    adamantiumArmor,
    adamantiumPlates,
    obsidianFrame,
    titaniumTrim,
    reactorCore,
    eyeEmitter,
    mouthEmitter,
    conduitEmitter,
    internetUplink,
    pedestalSurface,
    contactShadow,
  ];

  return {
    adamantiumArmor,
    adamantiumPlates,
    obsidianFrame,
    titaniumTrim,
    reactorCore,
    eyeEmitter,
    mouthEmitter,
    conduitEmitter,
    internetUplink,
    pedestalSurface,
    contactShadow,
    textures,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
