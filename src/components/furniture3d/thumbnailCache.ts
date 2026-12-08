import * as THREE from 'three';
import { Model3DColors, Model3DId } from './catalog';
import { buildFurnitureModel } from './builders';

const cache = new Map<string, string>();
let sharedRenderer: THREE.WebGLRenderer | null = null;

interface QueuedJob {
  id: Model3DId;
  colors?: Model3DColors;
  cb: (url: string | null) => void;
}
const jobQueue: QueuedJob[] = [];
let queueScheduled = false;

function getRenderer(): THREE.WebGLRenderer | null {
  if (typeof window === 'undefined') return null;
  if (sharedRenderer) return sharedRenderer;
  try {
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(192, 192);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    sharedRenderer = renderer;
    return renderer;
  } catch {
    return null;
  }
}

function buildCacheKey(id: Model3DId, colors?: Model3DColors): string {
  if (!colors || Object.keys(colors).length === 0) return id;
  const normalized = Object.entries(colors)
    .filter(([, v]) => Boolean(v))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}:${v}`)
    .join('|');
  return normalized ? `${id}::${normalized}` : id;
}

export function peekFurniture3DThumbnail(
  id: Model3DId,
  colors?: Model3DColors
): string | null {
  const key = buildCacheKey(id, colors);
  return cache.get(key) ?? null;
}

export function getFurniture3DThumbnail(
  id: Model3DId,
  colors?: Model3DColors
): string | null {
  const key = buildCacheKey(id, colors);
  if (cache.has(key)) return cache.get(key)!;

  const renderer = getRenderer();
  if (!renderer) return null;

  const scene = new THREE.Scene();

  const hemi = new THREE.HemisphereLight(0xfffaf0, 0x5c4d3c, 1.22);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff6e5, 1.45);
  keyLight.position.set(2.4, 4.6, 5.0);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.6);
  rimLight.position.set(-3.2, 2.8, -2.5);
  scene.add(rimLight);

  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 28),
    new THREE.MeshBasicMaterial({
      color: 0x1b1916,
      transparent: true,
      opacity: 0.13,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.002;
  scene.add(shadowDisc);

  // Front-facing orientation
  const model = buildFurnitureModel(id, colors);
  model.rotation.y = 0;
  scene.add(model);

  const bbox = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  bbox.getCenter(center);
  bbox.getSize(size);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
  const maxDim = Math.max(size.x, size.y, size.z, 1);
  const dist = maxDim * 2.15;

  camera.position.set(dist * 0.14, center.y + dist * 0.32, dist * 1.12);
  camera.lookAt(center.x, center.y, center.z);

  renderer.render(scene, camera);
  const dataUrl = renderer.domElement.toDataURL('image/png');
  cache.set(key, dataUrl);

  if (cache.size > 240) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }

  model.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
  shadowDisc.geometry.dispose();
  (shadowDisc.material as THREE.Material).dispose();

  return dataUrl;
}

function flushThumbnailQueue() {
  queueScheduled = false;
  // Render at most 4 uncached models per frame so modals open with 0ms UI freeze
  let count = 0;
  while (jobQueue.length > 0 && count < 4) {
    const job = jobQueue.shift()!;
    const url = getFurniture3DThumbnail(job.id, job.colors);
    job.cb(url);
    count += 1;
  }
  if (jobQueue.length > 0) {
    queueScheduled = true;
    requestAnimationFrame(flushThumbnailQueue);
  }
}

export function requestFurniture3DThumbnail(
  id: Model3DId,
  colors: Model3DColors | undefined,
  cb: (url: string | null) => void
): () => void {
  const cached = peekFurniture3DThumbnail(id, colors);
  if (cached) {
    cb(cached);
    return () => {};
  }

  let cancelled = false;
  const wrappedJob: QueuedJob = {
    id,
    colors,
    cb: (url) => {
      if (!cancelled) cb(url);
    },
  };
  jobQueue.push(wrappedJob);
  if (!queueScheduled) {
    queueScheduled = true;
    requestAnimationFrame(flushThumbnailQueue);
  }

  return () => {
    cancelled = true;
  };
}
