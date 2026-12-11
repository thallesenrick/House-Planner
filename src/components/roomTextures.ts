import * as THREE from 'three';

export type RoomTextureKind = 'linen' | 'wood' | 'floor' | 'rug' | 'plaster' | 'fur';

/** Deterministic procedural surface textures; zero network calls or runtime randomness. */
export function roomTexture(kind: RoomTextureKind): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const image = ctx.createImageData(size, size);
  const data = image.data;
  let seed = kind === 'wood' ? 719 : kind === 'floor' ? 1291 : kind === 'plaster' ? 911 : 481;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const rand = seed / 4294967296 - 0.5;
      const idx = (y * size + x) * 4;

      if (kind === 'floor') {
        // Warm oak wood planks with subtle seam lines and per-plank shade shifts
        const plankW = 64;
        const plankCol = Math.floor(x / plankW);
        const yOff = (plankCol % 2) * 128;
        const py = (y + yOff) % size;
        const px = x % plankW;
        const seam = px === 0 || px === plankW - 1 || py === 0 ? -42 : 0;
        const plankTint = ((plankCol * 37 + Math.floor((y + yOff) / size) * 19) % 13) - 6;
        const woodWave = Math.sin(x * 0.24 + Math.sin(y * 0.03) * 2.8) * 9 + Math.sin(y * 0.08) * 3;
        const base = 226 + plankTint * 1.4 + woodWave + rand * 9 + seam;
        data[idx] = Math.max(0, Math.min(255, base + 4));
        data[idx + 1] = Math.max(0, Math.min(255, base));
        data[idx + 2] = Math.max(0, Math.min(255, base - 7));
        data[idx + 3] = 255;
        continue;
      }

      if (kind === 'plaster') {
        // Tactile matte handmade cotton-paper / warm plaster wall texture
        const cloud =
          Math.sin(x * 0.045) * Math.cos(y * 0.045) * 5 +
          Math.sin((x + y) * 0.11) * 3;
        const fiber = (x % 7 === 0 && rand > 0.25 ? -7 : 0) + (y % 9 === 0 && rand < -0.25 ? -6 : 0);
        const value = Math.max(0, Math.min(255, 238 + cloud + rand * 12 + fiber));
        data[idx] = value;
        data[idx + 1] = Math.max(0, value - 2);
        data[idx + 2] = Math.max(0, value - 6);
        data[idx + 3] = 255;
        continue;
      }

      if (kind === 'fur') {
        // Soft directional brushed fur micro-streaks
        const stroke = Math.sin(x * 0.65 + Math.sin(y * 0.12) * 1.6) * 8 + Math.sin(y * 0.35) * 4;
        const value = Math.max(0, Math.min(255, 235 + stroke + rand * 16));
        data[idx] = data[idx + 1] = data[idx + 2] = value;
        data[idx + 3] = 255;
        continue;
      }

      const grain =
        kind === 'wood'
          ? Math.sin(x * 0.2 + Math.sin(y * 0.025) * 3) * 14 + Math.sin(x * 0.8) * 3
          : kind === 'rug'
            ? (Math.sin(x * 1.4) + Math.cos(y * 1.4)) * 11 + Math.sin((x + y) * 0.45) * 5
            : (x % 4 < 2 ? 7 : -4) + (y % 4 < 2 ? 5 : -5);

      const value = Math.max(0, Math.min(255, 230 + grain + rand * 12));
      data[idx] = data[idx + 1] = data[idx + 2] = value;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  if (kind === 'wood') texture.repeat.set(2, 1);
  else if (kind === 'floor') texture.repeat.set(2.5, 2.5);
  else if (kind === 'plaster') texture.repeat.set(2, 2);
  else if (kind === 'fur') texture.repeat.set(3, 3);
  else texture.repeat.set(4, 4);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function disposeRoom(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.Line)) return;
    if (object.geometry) geometries.add(object.geometry);
    const mats = Array.isArray(object.material) ? object.material : [object.material];
    mats.forEach((material) => {
      if (!material) return;
      materials.add(material);
      Object.values(material).forEach((value) => {
        if (value instanceof THREE.Texture) textures.add(value);
      });
    });
  });

  geometries.forEach((item) => item.dispose());
  materials.forEach((item) => item.dispose());
  textures.forEach((item) => item.dispose());
}
