import * as THREE from 'three';

export type RoomTextureKind = 'linen' | 'wood' | 'floor' | 'rug' | 'plaster' | 'fur' | 'boucle';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/** Deterministic PRNG for zero-flicker procedural surface synthesis. */
function nextRand(seedRef: { s: number }): number {
  seedRef.s = (seedRef.s * 1664525 + 1013904223) >>> 0;
  return seedRef.s / 4294967296;
}

/** Converts a grayscale height buffer into a smooth tangent-space Normal Map. */
function heightToNormalCanvas(
  height: Float32Array,
  size: number,
  strength: number
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const out = img.data;
  const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // 3x3 Sobel filter for smooth, artifact-free surface normals
      const tl = at(x - 1, y - 1);
      const t = at(x, y - 1);
      const tr = at(x + 1, y - 1);
      const l = at(x - 1, y);
      const r = at(x + 1, y);
      const bl = at(x - 1, y + 1);
      const b = at(x, y + 1);
      const br = at(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dZ = 1.0;
      const invLen = 1 / Math.sqrt(dX * dX + dY * dY + dZ * dZ);

      const idx = (y * size + x) * 4;
      out[idx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((dZ * invLen * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Synthesizes high-resolution PBR Albedo + Normal + Roughness texture maps. */
export function roomPbrTextures(kind: RoomTextureKind): PbrTextureSet | null {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = colorCanvas.height = size;
  const colorCtx = colorCanvas.getContext('2d');
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext('2d');
  if (!colorCtx || !roughCtx) return null;

  const colorImg = colorCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const cData = colorImg.data;
  const rData = roughImg.data;
  const height = new Float32Array(size * size);

  const seed = {
    s:
      kind === 'wood'
        ? 719
        : kind === 'floor'
          ? 1291
          : kind === 'plaster'
            ? 911
            : kind === 'boucle'
              ? 3571
              : 481,
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const rand = nextRand(seed) - 0.5;
      const i = y * size + x;
      const idx = i * 4;

      let h = 0.5;
      let r = 232;
      let g = 230;
      let b = 226;
      let rough = 210;

      if (kind === 'boucle') {
        // Plush looped wool bouclé nubs with organic weave pockets
        const cellX = Math.sin(x * 0.34 + Math.cos(y * 0.21) * 1.4);
        const cellY = Math.cos(y * 0.36 + Math.sin(x * 0.19) * 1.4);
        const nub = Math.max(0, cellX * cellY);
        const micro = Math.sin(x * 0.85) * Math.sin(y * 0.85) * 0.18;
        h = 0.35 + nub * 0.55 + micro + rand * 0.24;
        const val = Math.max(204, Math.min(255, 232 + (h - 0.5) * 34));
        r = val;
        g = val - 1;
        b = val - 4;
        rough = Math.max(180, Math.min(252, 238 - nub * 28 + rand * 16));
      } else if (kind === 'rug') {
        // Chunky hand-tufted braided wool rug texture
        const braid = Math.sin(x * 0.55 + Math.sin(y * 0.22) * 2.2) * 0.32;
        const weft = Math.cos(y * 0.72) * 0.22;
        const tuft = Math.sin((x + y) * 0.42) * 0.16;
        h = 0.5 + braid + weft + tuft + rand * 0.28;
        const val = Math.max(198, Math.min(252, 228 + (h - 0.5) * 38));
        r = val;
        g = val - 2;
        b = val - 5;
        rough = Math.max(195, Math.min(255, 240 - braid * 24));
      } else if (kind === 'plaster') {
        // Warm travertine / Venetian lime-wash plaster with trowel clouds
        const cloud1 = Math.sin(x * 0.045) * Math.cos(y * 0.045) * 0.25;
        const cloud2 = Math.sin((x + y) * 0.095 + Math.cos(x * 0.03) * 1.5) * 0.14;
        const grain = rand * 0.16;
        h = 0.5 + cloud1 + cloud2 + grain;
        const val = Math.max(216, Math.min(252, 238 + (h - 0.5) * 24));
        r = val;
        g = val - 2;
        b = val - 6;
        rough = Math.max(155, Math.min(235, 198 + cloud1 * 32 + rand * 18));
      } else if (kind === 'fur') {
        // Fine directional combed velvet fur strands
        const strand = Math.sin(x * 0.78 + Math.sin(y * 0.09) * 2.2) * 0.32;
        const wave = Math.sin(y * 0.22 + x * 0.08) * 0.14;
        h = 0.5 + strand + wave + rand * 0.24;
        const val = Math.max(206, Math.min(255, 236 + (h - 0.5) * 32));
        r = val;
        g = val;
        b = val;
        rough = Math.max(165, Math.min(242, 212 - strand * 26));
      } else if (kind === 'floor') {
        const plankW = 64;
        const plankCol = Math.floor(x / plankW);
        const yOff = (plankCol % 2) * 128;
        const py = (y + yOff) % size;
        const px = x % plankW;
        const seam = px === 0 || px === plankW - 1 || py === 0 ? -0.45 : 0;
        const plankTint = ((plankCol * 37 + Math.floor((y + yOff) / size) * 19) % 13) - 6;
        const woodWave = Math.sin(x * 0.24 + Math.sin(y * 0.03) * 2.8) * 0.22;
        h = 0.5 + woodWave + seam + rand * 0.12;
        const base = 226 + plankTint * 1.4 + woodWave * 36 + rand * 9 + seam * 90;
        r = Math.max(0, Math.min(255, base + 4));
        g = Math.max(0, Math.min(255, base));
        b = Math.max(0, Math.min(255, base - 7));
        rough = seam < 0 ? 245 : Math.max(115, Math.min(200, 155 + woodWave * 28));
      } else if (kind === 'wood') {
        const grain = Math.sin(x * 0.2 + Math.sin(y * 0.025) * 3) * 0.32 + Math.sin(x * 0.8) * 0.08;
        h = 0.5 + grain + rand * 0.12;
        const val = Math.max(190, Math.min(250, 228 + grain * 42 + rand * 10));
        r = val;
        g = val - 3;
        b = val - 7;
        rough = Math.max(110, Math.min(195, 148 + grain * 26));
      } else {
        // Fine Belgian linen cross-weave
        const warp = Math.sin(x * 1.15) * 0.24;
        const weft = Math.cos(y * 1.15) * 0.24;
        const slub = Math.sin(x * 0.14 + y * 0.07) * 0.12;
        h = 0.5 + warp + weft + slub + rand * 0.18;
        const val = Math.max(206, Math.min(252, 232 + (h - 0.5) * 30));
        r = val;
        g = val - 1;
        b = val - 3;
        rough = Math.max(175, Math.min(245, 222 - (warp + weft) * 18));
      }

      height[i] = Math.max(0, Math.min(1, h));
      cData[idx] = Math.round(r);
      cData[idx + 1] = Math.round(g);
      cData[idx + 2] = Math.round(b);
      cData[idx + 3] = 255;

      const rv = Math.round(rough);
      rData[idx] = rv;
      rData[idx + 1] = rv;
      rData[idx + 2] = rv;
      rData[idx + 3] = 255;
    }
  }

  colorCtx.putImageData(colorImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  const normalStrength =
    kind === 'boucle' ? 2.4 : kind === 'rug' ? 2.8 : kind === 'fur' ? 1.8 : kind === 'plaster' ? 1.1 : 1.5;
  const normalCanvas = heightToNormalCanvas(height, size, normalStrength);
  if (!normalCanvas) return null;

  const repeat: [number, number] =
    kind === 'wood'
      ? [2, 1]
      : kind === 'floor'
        ? [2.5, 2.5]
        : kind === 'plaster'
          ? [2, 2]
          : kind === 'fur'
            ? [3.5, 3.5]
            : kind === 'boucle'
              ? [5, 5]
              : [4, 4];

  const configure = (canvas: HTMLCanvasElement, srgb: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
    tex.anisotropy = 4;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return {
    map: configure(colorCanvas, true),
    normalMap: configure(normalCanvas, false),
    roughnessMap: configure(roughCanvas, false),
  };
}

/** Backwards-compatible single diffuse texture helper. */
export function roomTexture(kind: RoomTextureKind): THREE.CanvasTexture | null {
  return roomPbrTextures(kind)?.map ?? null;
}

/** Painted ginger tabby fur albedo + micro-hair normal map (eliminates glued-on torus stripes). */
export function createTabbyFurPbr(): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } | null {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const height = new Float32Array(size * size);
  const seed = { s: 90217 };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const rand = nextRand(seed) - 0.5;
      const idx = (y * size + x) * 4;

      // Soft feathered mackerel tabby bands along body U/V with warm apricot variation
      const wave = Math.sin(u * Math.PI * 10 + Math.sin(v * Math.PI * 4) * 0.85);
      const stripeMask = Math.pow(Math.max(0, wave), 2.8) * 0.42;
      const hair = Math.sin(x * 0.92 + Math.sin(y * 0.14) * 2.4) * 0.5 + 0.5;
      const fine = rand * 0.16;

      // Rich ginger apricot (#e59a5c) blended with caramel tabby bands (#b5622e)
      const baseR = 234 - stripeMask * 56 + (hair - 0.5) * 16 + fine * 18;
      const baseG = 160 - stripeMask * 62 + (hair - 0.5) * 14 + fine * 14;
      const baseB = 104 - stripeMask * 48 + (hair - 0.5) * 10 + fine * 12;

      data[idx] = Math.max(0, Math.min(255, Math.round(baseR)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(baseG)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(baseB)));
      data[idx + 3] = 255;

      height[y * size + x] = Math.max(0, Math.min(1, 0.45 + hair * 0.35 + fine));
    }
  }

  ctx.putImageData(img, 0, 0);
  const normalCanvas = heightToNormalCanvas(height, size, 1.9);
  if (!normalCanvas) return null;

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(2, 2);
  normalMap.anisotropy = 4;

  return { map, normalMap };
}

/** Detailed warm emerald-amber cat iris with radial fibers, limbal ring, and vertical pupil. */
export function createCatIrisTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;

  // Deep sclera / limbal edge
  ctx.fillStyle = '#1b241d';
  ctx.fillRect(0, 0, size, size);

  // Rich amber-emerald iris radial gradient
  const irisGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 118);
  irisGrad.addColorStop(0.0, '#f0c456');
  irisGrad.addColorStop(0.32, '#c89b32');
  irisGrad.addColorStop(0.68, '#5a8f49');
  irisGrad.addColorStop(0.88, '#294c2c');
  irisGrad.addColorStop(1.0, '#121c15');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.fill();

  // Subtle organic radial iris fibers
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 232, 165, 0.22)' : 'rgba(20, 42, 22, 0.26)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 34, Math.sin(a) * 34);
    ctx.lineTo(Math.cos(a) * 112, Math.sin(a) * 112);
    ctx.stroke();
  }
  ctx.restore();

  // Warm upper eyelid shadow cast onto top of iris
  const shadowGrad = ctx.createLinearGradient(0, 12, 0, 120);
  shadowGrad.addColorStop(0, 'rgba(10, 14, 16, 0.52)');
  shadowGrad.addColorStop(1, 'rgba(10, 14, 16, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(0, 0, size, 120);

  // Glossy dilated friendly vertical-oval pupil
  ctx.fillStyle = '#0d0e13';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 44, 62, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp studio window catchlights painted into cornea reflection
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.beginPath();
  ctx.ellipse(cx - 28, cy - 32, 18, 13, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 252, 240, 0.72)';
  ctx.beginPath();
  ctx.arc(cx + 26, cy + 28, 7, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Rich veined botanical Ficus/Monstera leaf color + vein bump texture. */
export function createBotanicalLeafTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} | null {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  if (!ctx || !bCtx) return null;

  // Deep botanical chlorophyll gradient from petiole to leaf tip
  const grad = ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0, '#1e5b40');
  grad.addColorStop(0.55, '#2d7f58');
  grad.addColorStop(1, '#4ca875');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  // Central midrib vein
  ctx.strokeStyle = 'rgba(155, 224, 174, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(size / 2, size);
  ctx.lineTo(size / 2, 12);
  ctx.stroke();

  bCtx.strokeStyle = '#ffffff';
  bCtx.lineWidth = 5;
  bCtx.beginPath();
  bCtx.moveTo(size / 2, size);
  bCtx.lineTo(size / 2, 12);
  bCtx.stroke();

  // Lateral curving botanical veins
  for (let i = 1; i <= 7; i++) {
    const y0 = size - i * 30;
    const y1 = Math.max(8, y0 - 44);
    for (const dir of [-1, 1]) {
      ctx.strokeStyle = 'rgba(148, 218, 168, 0.34)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(size / 2, y0);
      ctx.quadraticCurveTo(size / 2 + dir * 48, y0 - 12, size / 2 + dir * 116, y1);
      ctx.stroke();

      bCtx.strokeStyle = '#d4d4d4';
      bCtx.lineWidth = 2.5;
      bCtx.beginPath();
      bCtx.moveTo(size / 2, y0);
      bCtx.quadraticCurveTo(size / 2 + dir * 48, y0 - 12, size / 2 + dir * 116, y1);
      bCtx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  return { map, bumpMap };
}

/** Cozy espresso crema + steamed milk heart latte art texture. */
export function createLatteArtTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, '#8b5734');
  grad.addColorStop(0.75, '#653b22');
  grad.addColorStop(1, '#3f2213');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Cream heart rosetta
  ctx.fillStyle = '#f8efe2';
  ctx.beginPath();
  ctx.moveTo(64, 90);
  ctx.bezierCurveTo(32, 68, 30, 38, 49, 36);
  ctx.bezierCurveTo(58, 35, 64, 44, 64, 48);
  ctx.bezierCurveTo(64, 44, 70, 35, 79, 36);
  ctx.bezierCurveTo(98, 38, 96, 68, 64, 90);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft radial Contact Ambient Occlusion shadow texture for grounding furniture & cat. */
export function createContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
  grad.addColorStop(0.0, 'rgba(32, 24, 18, 0.46)');
  grad.addColorStop(0.45, 'rgba(38, 28, 20, 0.22)');
  grad.addColorStop(0.78, 'rgba(42, 32, 24, 0.06)');
  grad.addColorStop(1.0, 'rgba(42, 32, 24, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

/** Soft circular bokeh glow sprite texture for floating sunlit dust motes. */
export function createBokehGlowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  grad.addColorStop(0.0, 'rgba(255, 252, 244, 1.0)');
  grad.addColorStop(0.35, 'rgba(255, 244, 224, 0.65)');
  grad.addColorStop(0.7, 'rgba(255, 232, 200, 0.16)');
  grad.addColorStop(1.0, 'rgba(255, 232, 200, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft rounded heart sprite texture for happy pet reaction feedback. */
export function createHeartSpriteTexture(accentHex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);
  ctx.shadowColor = 'rgba(255, 255, 255, 0.8)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(64, 102);
  ctx.bezierCurveTo(22, 74, 16, 36, 40, 28);
  ctx.bezierCurveTo(54, 24, 62, 36, 64, 44);
  ctx.bezierCurveTo(66, 36, 74, 24, 88, 28);
  ctx.bezierCurveTo(112, 36, 106, 74, 64, 102);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface RealPbrSet {
  map?: THREE.Texture;
  normalMap?: THREE.Texture;
  roughnessMap?: THREE.Texture;
}

export type PolyHavenPbrKind =
  | 'walnut'
  | 'oak'
  | 'linen'
  | 'fine_linen'
  | 'rug'
  | 'knit'
  | 'velvet';

const sharedPbrCache = new Map<string, RealPbrSet>();
let sharedLoader: THREE.TextureLoader | null = null;

function loadSharedTexture(
  url: string,
  srgb: boolean,
  repeatX: number,
  repeatY: number
): THREE.Texture {
  if (!sharedLoader) sharedLoader = new THREE.TextureLoader();
  const tex = sharedLoader.load(url);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  return tex;
}

/**
 * Loads real CC0 scanned 1K PBR photographic textures from Poly Haven
 * stored locally in `/textures/pbr/`. Returns null safely in headless Node tests.
 */
export function loadPolyHavenPbr(
  kind: PolyHavenPbrKind,
  repeatX = 2,
  repeatY = 2
): RealPbrSet | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;

  const cacheKey = `${kind}:${repeatX}x${repeatY}`;
  const cached = sharedPbrCache.get(cacheKey);
  if (cached) return cached;

  const base = '/textures/pbr';
  let result: RealPbrSet;

  if (kind === 'walnut') {
    result = {
      map: loadSharedTexture(`${base}/walnut_diffuse.jpg`, true, repeatX, repeatY),
      normalMap: loadSharedTexture(`${base}/walnut_nor_gl.jpg`, false, repeatX, repeatY),
      roughnessMap: loadSharedTexture(`${base}/walnut_rough.jpg`, false, repeatX, repeatY),
    };
  } else if (kind === 'oak') {
    result = {
      map: loadSharedTexture(`${base}/oak_diffuse.jpg`, true, repeatX, repeatY),
      normalMap: loadSharedTexture(`${base}/oak_nor_gl.jpg`, false, repeatX, repeatY),
      roughnessMap: loadSharedTexture(`${base}/oak_rough.jpg`, false, repeatX, repeatY),
    };
  } else if (kind === 'linen') {
    result = {
      map: loadSharedTexture(`${base}/linen_diffuse.jpg`, true, repeatX, repeatY),
      normalMap: loadSharedTexture(`${base}/linen_nor_gl.jpg`, false, repeatX, repeatY),
      roughnessMap: loadSharedTexture(`${base}/linen_rough.jpg`, false, repeatX, repeatY),
    };
  } else if (kind === 'fine_linen') {
    result = {
      normalMap: loadSharedTexture(`${base}/fine_linen_nor_gl.jpg`, false, repeatX, repeatY),
      roughnessMap: loadSharedTexture(`${base}/fine_linen_rough.jpg`, false, repeatX, repeatY),
    };
  } else if (kind === 'rug') {
    result = {
      map: loadSharedTexture(`${base}/linen_diffuse.jpg`, true, repeatX, repeatY),
      normalMap: loadSharedTexture(`${base}/rug_nor_gl.jpg`, false, repeatX, repeatY),
      roughnessMap: loadSharedTexture(`${base}/rug_rough.jpg`, false, repeatX, repeatY),
    };
  } else if (kind === 'knit') {
    result = {
      normalMap: loadSharedTexture(`${base}/knit_nor_gl.jpg`, false, repeatX, repeatY),
      roughnessMap: loadSharedTexture(`${base}/knit_rough.jpg`, false, repeatX, repeatY),
    };
  } else {
    result = {
      normalMap: loadSharedTexture(`${base}/velvet_nor_gl.jpg`, false, repeatX, repeatY),
      roughnessMap: loadSharedTexture(`${base}/velvet_rough.jpg`, false, repeatX, repeatY),
    };
  }

  sharedPbrCache.set(cacheKey, result);
  return result;
}

/** Studio-cohesive broad tropical Bird-of-Paradise / Strelitzia leaf albedo + vein bump map. */
export function createTropicalStrelitziaPbr(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} | null {
  if (typeof document === 'undefined') return null;

  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  if (!ctx || !bCtx) return null;

  // Rich natural sunlit-emerald to deep-forest botanical gradient (matches reference plant tone)
  const grad = ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, '#1e4d23');
  grad.addColorStop(0.32, '#2d6b28');
  grad.addColorStop(0.68, '#468a2c');
  grad.addColorStop(1.0, '#6aa635');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle sun-dappled translucent sheen near outer margins
  const sheenGrad = ctx.createRadialGradient(size * 0.5, size * 0.34, 24, size * 0.5, size * 0.42, size * 0.52);
  sheenGrad.addColorStop(0, 'rgba(168, 214, 90, 0.24)');
  sheenGrad.addColorStop(1, 'rgba(20, 56, 24, 0.16)');
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);

  // Prominent soft pale-lime central midrib tapering toward tip
  const midGrad = ctx.createLinearGradient(0, size, 0, 16);
  midGrad.addColorStop(0, 'rgba(155, 206, 98, 0.85)');
  midGrad.addColorStop(1, 'rgba(176, 224, 118, 0.38)');
  ctx.strokeStyle = midGrad;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size / 2, size);
  ctx.lineTo(size / 2, 18);
  ctx.stroke();

  bCtx.strokeStyle = '#ffffff';
  bCtx.lineWidth = 10;
  bCtx.beginPath();
  bCtx.moveTo(size / 2, size);
  bCtx.lineTo(size / 2, 18);
  bCtx.stroke();

  // Fine parallel curving pinnate veins characteristic of Strelitzia / Banana leaves
  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    const y0 = size * (0.94 - t * 0.86);
    const rise = 28 + (1 - t) * 26;
    for (const dir of [-1, 1]) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(165, 216, 102, 0.26)' : 'rgba(24, 62, 26, 0.18)';
      ctx.lineWidth = i % 2 === 0 ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.moveTo(size / 2, y0);
      ctx.quadraticCurveTo(size / 2 + dir * 115, y0 - rise * 0.35, size / 2 + dir * 246, y0 - rise);
      ctx.stroke();

      bCtx.strokeStyle = i % 2 === 0 ? '#bcbcbc' : '#646464';
      bCtx.lineWidth = 2.6;
      bCtx.beginPath();
      bCtx.moveTo(size / 2, y0);
      bCtx.quadraticCurveTo(size / 2 + dir * 115, y0 - rise * 0.35, size / 2 + dir * 246, y0 - rise);
      bCtx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 8;

  return { map, bumpMap };
}

/** Realistic cordate (heart-shaped) pothos leaf color + alpha cutout + vein bump map for trailing vines. */
export function createPothosLeafPbr(): {
  map: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} | null {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = alphaCanvas.height = size;
  const aCtx = alphaCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  if (!ctx || !aCtx || !bCtx) return null;

  // Helper: authentic cordate (heart-shaped) Epipremnum aureum / pothos silhouette
  const traceHeartLeaf = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(128, 242); // pointed tip at bottom (for hanging) or top
    c.bezierCurveTo(64, 206, 18, 144, 24, 86);
    c.bezierCurveTo(28, 36, 76, 14, 114, 44);
    c.quadraticCurveTo(128, 56, 128, 66);
    c.quadraticCurveTo(128, 56, 142, 44);
    c.bezierCurveTo(180, 14, 228, 36, 232, 86);
    c.bezierCurveTo(238, 144, 192, 206, 128, 242);
    c.closePath();
  };

  // Alpha mask (white leaf silhouette on pure black)
  aCtx.fillStyle = '#000000';
  aCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#ffffff';
  traceHeartLeaf(aCtx);
  aCtx.fill();

  // Fill entire background with rich botanical green so mipmap borders never bleed dark/white fringes
  const baseGrad = ctx.createLinearGradient(0, 24, 0, 244);
  baseGrad.addColorStop(0, '#2c6e2f');
  baseGrad.addColorStop(0.5, '#428e34');
  baseGrad.addColorStop(1, '#68ad3d');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle sunlit golden-lime variegation mottling (like real Golden Pothos!)
  ctx.save();
  traceHeartLeaf(ctx);
  ctx.clip();
  const varSpots = [
    [92, 108, 28, 14, -0.5],
    [164, 126, 24, 12, 0.55],
    [114, 168, 22, 11, -0.4],
    [146, 84, 20, 10, 0.45],
  ];
  varSpots.forEach(([x, y, rx, ry, rot]) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    g.addColorStop(0, 'rgba(176, 218, 92, 0.42)');
    g.addColorStop(1, 'rgba(176, 218, 92, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Central midrib & curving lateral veins
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(168, 222, 118, 0.6)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(128, 60);
  ctx.lineTo(128, 232);
  ctx.stroke();

  bCtx.strokeStyle = '#ececec';
  bCtx.lineWidth = 4.5;
  bCtx.beginPath();
  bCtx.moveTo(128, 60);
  bCtx.lineTo(128, 232);
  bCtx.stroke();

  const veinPairs = [
    [82, 46, 62],
    [112, 40, 112],
    [144, 52, 162],
    [176, 72, 198],
    [204, 96, 222],
  ];
  veinPairs.forEach(([y0, xEnd, yEnd]) => {
    for (const dir of [-1, 1]) {
      const targetX = 128 + dir * (128 - xEnd);
      const ctrlX = 128 + dir * ((128 - xEnd) * 0.55);
      ctx.strokeStyle = 'rgba(156, 212, 108, 0.36)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(128, y0);
      ctx.quadraticCurveTo(ctrlX, y0 + 10, targetX, yEnd);
      ctx.stroke();

      bCtx.strokeStyle = '#cccccc';
      bCtx.lineWidth = 2.2;
      bCtx.beginPath();
      bCtx.moveTo(128, y0);
      bCtx.quadraticCurveTo(ctrlX, y0 + 10, targetX, yEnd);
      bCtx.stroke();
    }
  });
  ctx.restore();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const alphaMap = new THREE.CanvasTexture(alphaCanvas);
  alphaMap.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;

  return { map, alphaMap, bumpMap };
}

/** Warm cream woven pillow with charcoal diamond lattice pattern (matches reference sofa pillow). */
export function createDiamondPillowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ece3d5';
  ctx.fillRect(0, 0, size, size);

  // Authentic slubbed cotton-linen weave texture
  const seed = { s: 8821 };
  for (let i = 0; i < size; i += 3) {
    const a = 0.06 + nextRand(seed) * 0.07;
    ctx.strokeStyle = `rgba(126, 112, 96, ${a.toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Hand-woven Moroccan Beni Ourain charcoal diamond trellis
  const step = 84;
  ctx.strokeStyle = '#282624';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.setLineDash([12, 7]);
  for (let offset = -size; offset < size * 2; offset += step) {
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(offset, size);
    ctx.lineTo(offset + size, 0);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Subtle woven diamond knots & accent dots
  ctx.fillStyle = '#33302c';
  for (let y = step / 2; y < size; y += step) {
    for (let x = step / 2; x < size; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Framed botanical leaf illustration print (for the credenza frame). */
export function createBotanicalPrintTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Warm museum cotton rag paper background
  ctx.fillStyle = '#efe9de';
  ctx.fillRect(0, 0, 512, 640);

  // Subtle archival mat border recess
  ctx.strokeStyle = 'rgba(130, 120, 105, 0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, 440, 568);

  const vig = ctx.createRadialGradient(256, 320, 80, 256, 320, 380);
  vig.addColorStop(0, 'rgba(255,255,255,0.22)');
  vig.addColorStop(1, 'rgba(65,58,48,0.14)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 512, 640);

  // Fine botanical eucalyptus/olive sprig illustration
  ctx.strokeStyle = '#1b352c';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 540);
  ctx.quadraticCurveTo(246, 345, 260, 138);
  ctx.stroke();

  const drawBotanicalLeaf = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    angle: number,
    color: string
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -ry);
    ctx.bezierCurveTo(rx * 1.15, -ry * 0.45, rx * 1.05, ry * 0.55, 0, ry);
    ctx.bezierCurveTo(-rx * 1.05, ry * 0.55, -rx * 1.15, -ry * 0.45, 0, -ry);
    ctx.closePath();
    ctx.fill();
    // Delicate central highlight vein
    ctx.strokeStyle = 'rgba(235, 232, 220, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, ry * 0.85);
    ctx.lineTo(0, -ry * 0.72);
    ctx.stroke();
    ctx.restore();
  };

  drawBotanicalLeaf(260, 126, 26, 50, 0.06, '#234237');
  drawBotanicalLeaf(196, 210, 30, 58, -0.72, '#1c372d');
  drawBotanicalLeaf(316, 218, 29, 55, 0.68, '#2b4d40');
  drawBotanicalLeaf(184, 308, 33, 62, -0.82, '#213f34');
  drawBotanicalLeaf(326, 316, 31, 60, 0.76, '#183028');
  drawBotanicalLeaf(202, 408, 29, 54, -0.74, '#294b3e');
  drawBotanicalLeaf(310, 416, 28, 52, 0.74, '#1f3930');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Framed mid-century geometric abstract art print dynamically tinted with active theme colors. */
export function createAbstractArtTexture(
  primaryHex = '#0091DC',
  secondaryHex = '#00C7BE'
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 600;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#efe8db';
  ctx.fillRect(0, 0, 512, 600);

  // Subtle cotton mat frame
  ctx.strokeStyle = 'rgba(130, 120, 105, 0.2)';
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, 448, 536);

  // Primary theme arch on top-left
  ctx.fillStyle = primaryHex;
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  ctx.arc(212, 236, 134, Math.PI, 0);
  ctx.lineTo(346, 430);
  ctx.lineTo(78, 430);
  ctx.closePath();
  ctx.fill();

  // Secondary theme sun circle on right
  ctx.fillStyle = secondaryHex;
  ctx.globalAlpha = 0.94;
  ctx.beginPath();
  ctx.arc(356, 208, 66, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Deep charcoal geometric block bottom-right
  ctx.fillStyle = '#1b2228';
  ctx.beginPath();
  ctx.roundRect(252, 336, 184, 184, 18);
  ctx.fill();

  // Cream quarter arc cutout accent
  ctx.fillStyle = '#f2ece1';
  ctx.beginPath();
  ctx.arc(252, 430, 82, -Math.PI / 2, Math.PI / 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Concentric braided natural jute / sisal round rug texture. */
export function createJuteRugPbr(): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const height = new Float32Array(size * size);
  const seed = { s: 44123 };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - size / 2) / (size / 2);
      const dy = (y - size / 2) / (size / 2);
      const r = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const rand = nextRand(seed) - 0.5;

      const rings = Math.sin(r * 92) * 0.34;
      const braid = Math.sin(ang * 48 + r * 28) * 0.22;
      const h = Math.max(0, Math.min(1, 0.5 + rings + braid + rand * 0.25));
      height[y * size + x] = h;

      // Warm taupe-sand jute tone (#9b8c7d)
      const shade = (h - 0.5) * 44;
      const idx = (y * size + x) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(166 + shade)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(152 + shade * 0.94)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(138 + shade * 0.88)));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const normalCanvas = heightToNormalCanvas(height, size, 2.4);
  if (!normalCanvas) return null;

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.anisotropy = 4;

  return { map, normalMap };
}

export function disposeRoom(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((object) => {
    if (
      !(
        object instanceof THREE.Mesh ||
        object instanceof THREE.Points ||
        object instanceof THREE.Line ||
        object instanceof THREE.Sprite
      )
    ) {
      return;
    }
    if ('geometry' in object && object.geometry) geometries.add(object.geometry);
    const mats = Array.isArray(object.material) ? object.material : [object.material];
    mats.forEach((material) => {
      if (!material) return;
      materials.add(material);
      Object.values(material).forEach((value) => {
        if (value instanceof THREE.Texture) textures.add(value);
      });
    });
  });

  geometries.forEach((item) => {
    if (!item.userData?.shared) item.dispose();
  });
  materials.forEach((item) => {
    if (!item.userData?.shared) item.dispose();
  });
  textures.forEach((item) => {
    if (!item.userData?.shared) item.dispose();
  });
}
