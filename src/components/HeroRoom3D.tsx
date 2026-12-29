import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  createAbstractArtTexture,
  createBokehGlowTexture,
  createBotanicalPrintTexture,
  createContactShadowTexture,
  createDiamondPillowTexture,
  createPothosLeafPbr,
  createTropicalStrelitziaPbr,
  disposeRoom,
  loadPolyHavenPbr,
} from './roomTextures';

interface HeroRoom3DProps {
  accentColor: string;
  gradientStart?: string;
  gradientEnd?: string;
  darkMode?: boolean;
  className?: string;
}

interface HoverReaction {
  id: string;
  onEnter: () => void;
  onLeave: () => void;
}

interface RoomAnimationHandle {
  hoverReactions: Map<string, HoverReaction>;
  hoverMeshes: THREE.Object3D[];
  update: (time: number, reduced: boolean) => void;
  disposeTweens: () => void;
}

interface LoadedDecorAssets {
  pillow1: THREE.Object3D | null;
  pillow2: THREE.Object3D | null;
  pictureFrame: THREE.Object3D | null;
}

let decorAssetsPromise: Promise<LoadedDecorAssets> | null = null;

function markSharedAsset(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry) obj.geometry.userData.shared = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m) return;
        m.userData.shared = true;
        Object.values(m).forEach((val) => {
          if (val instanceof THREE.Texture) val.userData.shared = true;
        });
      });
    }
  });
}

/** Loads & caches only the sleek studio-matched Poly Haven decor GLTFs (wrinkled pillows & mitered picture frames). */
function loadDecorAssets(): Promise<LoadedDecorAssets> {
  if (decorAssetsPromise) return decorAssetsPromise;
  const loader = new GLTFLoader();

  decorAssetsPromise = Promise.all([
    loader.loadAsync('/models/throw_pillows_01/throw_pillows_01.gltf'),
    loader.loadAsync('/models/standing_picture_frame_01/standing_picture_frame_01.gltf'),
  ]).then(([pillowsGltf, frameGltf]) => {
    markSharedAsset(pillowsGltf.scene);
    markSharedAsset(frameGltf.scene);
    return {
      pillow1: pillowsGltf.scene.getObjectByName('throw_pillows_01_pillow01') ?? null,
      pillow2: pillowsGltf.scene.getObjectByName('throw_pillows_01_pillow02') ?? null,
      pictureFrame: frameGltf.scene.getObjectByName('standing_picture_frame_01') ?? frameGltf.scene,
    };
  });

  return decorAssetsPromise;
}

/**
 * Builds a custom warm architectural studio softbox environment for PMREM IBL
 * (replaces sterile white RoomEnvironment panels with soft cinema lighting harmonized to the theme).
 */
function createCozyStudioEnvironment(
  pmrem: THREE.PMREMGenerator,
  themeHex: string,
  darkMode: boolean
): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(darkMode ? 0x0b1218 : 0xdbe2ea);

  // Soft warm diffused overhead skylight dome panel
  const overhead = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshBasicMaterial({ color: darkMode ? 0xfff5e6 : 0xffffff, side: THREE.DoubleSide })
  );
  overhead.position.set(-0.5, 6.2, 1.5);
  overhead.rotation.x = Math.PI / 2;
  envScene.add(overhead);

  // Warm golden-cream left fill softbox (echoes the mushroom lamp warmth)
  const warmBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 5),
    new THREE.MeshBasicMaterial({ color: darkMode ? 0xffcb80 : 0xfff0d8, side: THREE.DoubleSide })
  );
  warmBounce.position.set(-6.5, 2.4, 2.5);
  warmBounce.lookAt(0, 1, 0);
  envScene.add(warmBounce);

  // Soft theme-tinted rim light card from back-right (echoes the aurora waves!)
  const themeTint = new THREE.Color(themeHex).lerp(new THREE.Color(darkMode ? 0xffffff : 0xf4f8fc), darkMode ? 0.25 : 0.55);
  const themeSoftbox = new THREE.Mesh(
    new THREE.PlaneGeometry(7.5, 5.5),
    new THREE.MeshBasicMaterial({ color: themeTint, side: THREE.DoubleSide })
  );
  themeSoftbox.position.set(6.2, 3.0, -4.5);
  themeSoftbox.lookAt(0, 1, 0);
  envScene.add(themeSoftbox);

  // Gentle cool front-right fill card so shadow sides keep velvety readable texture
  const coolFill = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 4.5),
    new THREE.MeshBasicMaterial({ color: darkMode ? 0x3b4d5c : 0xeef3f8, side: THREE.DoubleSide })
  );
  coolFill.position.set(5.5, 2.0, 5.5);
  coolFill.lookAt(0, 0.8, 0);
  envScene.add(coolFill);

  // Ground bounce plane
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshBasicMaterial({ color: darkMode ? 0x0d1216 : 0xc8c0b6, side: THREE.DoubleSide })
  );
  ground.position.y = -2.2;
  ground.rotation.x = -Math.PI / 2;
  envScene.add(ground);

  const rt = pmrem.fromScene(envScene, 0.08);
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    }
  });
  return rt;
}

/** Applies uniform real-world tri-planar box UVs so wood grain & linen weave never stretch. */
function applyWorldBoxUVs(geo: THREE.BufferGeometry, uvScale = 1.0): THREE.BufferGeometry {
  geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  if (!pos || !norm || !uv) return geo;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));

    if (ny >= nx && ny >= nz) {
      uv.setXY(i, x * uvScale, z * uvScale);
    } else if (nz >= nx && nz >= ny) {
      uv.setXY(i, x * uvScale, y * uvScale);
    } else {
      uv.setXY(i, z * uvScale, y * uvScale);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

function cloneScannedPillow(source: THREE.Object3D, fabricMat: THREE.Material): THREE.Group {
  const wrapper = new THREE.Group();
  const clone = source.clone(true);
  clone.position.set(0, 0, 0);
  clone.scale.set(1, 1, 1);

  clone.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.material = fabricMat;
    obj.castShadow = true;
    obj.receiveShadow = true;
  });

  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const center = new THREE.Vector3();
  box.getCenter(center);
  clone.position.set(-center.x, -box.min.y, -center.z);

  wrapper.add(clone);
  return wrapper;
}

function cloneScannedPictureFrame(
  source: THREE.Object3D,
  artworkTex: THREE.Texture | null,
  frameMat: THREE.Material
): THREE.Group {
  const wrapper = new THREE.Group();
  const clone = source.clone(true);
  clone.position.set(0, 0, 0);
  clone.rotation.set(0, -Math.PI / 2, 0);
  clone.scale.set(1, 1, 1);

  clone.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    const matName = Array.isArray(obj.material)
      ? obj.material[0]?.name || ''
      : obj.material?.name || '';

    if (matName.includes('artwork')) {
      obj.material = new THREE.MeshPhysicalMaterial({
        color: artworkTex ? 0xffffff : 0xefe9dd,
        ...(artworkTex ? { map: artworkTex } : {}),
        roughness: 0.45,
        metalness: 0.0,
      });
    } else if (matName.includes('glass')) {
      obj.material = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.12,
        roughness: 0.08,
        metalness: 0.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      });
    } else {
      obj.material = frameMat;
    }
  });

  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const center = new THREE.Vector3();
  box.getCenter(center);
  clone.position.set(-center.x, -box.min.y, -center.z);

  wrapper.add(clone);
  return wrapper;
}

function makeRichFabricTone(accentHex: string, darkenFactor = 0.42, desat = 0.22): THREE.Color {
  const c = new THREE.Color(accentHex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  const out = new THREE.Color();
  out.setHSL(
    hsl.h,
    Math.max(0.28, Math.min(0.8, hsl.s * (1 - desat))),
    Math.max(0.16, Math.min(0.42, hsl.l * (1 - darkenFactor) + 0.08))
  );
  return out;
}

function makeSheenTint(accentHex: string): THREE.Color {
  return new THREE.Color(accentHex).lerp(new THREE.Color(0xffffff), 0.45);
}

/**
 * High-subdivision sculpted broad Strelitzia / Banana-palm leaf matching the smooth,
 * studio-cohesive tropical foliage aesthetic of the reference image.
 */
function createStudioTropicalLeafGeometry(width: number, length: number, droop = 0.26): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, length, 16, 26);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const rawX = pos.getX(i);
    const rawY = pos.getY(i);
    const v = (rawY + length / 2) / length; // 0 = stem petiole, 1 = pointed tip
    const u = rawX / (width / 2); // -1 .. +1 across width

    // Authentic oblong-lanceolate Bird-of-Paradise / Banana silhouette (broad lush mid-blade, soft rounded base, graceful tapered tip)
    const baseRound = Math.pow(Math.sin(Math.pow(v, 0.68) * Math.PI), 0.78);
    const tipTaper = 1 - 0.14 * Math.pow(v, 2.6);
    const silhouette = baseRound * tipTaper;

    const x = u * (width * 0.5) * silhouette;
    const y = v * length;

    // Graceful outward arch along length + organic downward tip droop + natural V-fold along midrib + gentle edge ripple
    const archZ = Math.sin(v * Math.PI * 0.85) * length * 0.12 - Math.pow(v, 2.15) * length * droop;
    const midribV = Math.abs(u) * silhouette * width * 0.17;
    const marginWave = Math.sin(v * Math.PI * 3.5) * Math.pow(Math.abs(u), 1.4) * silhouette * 0.011;

    pos.setXYZ(i, x, y, archZ + midribV + marginWave);
  }

  geo.computeVertexNormals();
  return geo;
}

/** Sculpted organic curved cordate (heart-shaped) pothos leaf plane for table plant & trailing shelf vines. */
function createCuppedHeartLeafGeometry(width: number, length: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, length, 8, 10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = x / (width * 0.5);
    const v = (y + length * 0.5) / length;
    const arch = Math.sin(v * Math.PI) * length * 0.2;
    const cup = (1 - u * u) * width * 0.14;
    pos.setZ(i, arch - cup);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Tailored puffed sofa cushion with smooth rounded waterfall front & world-scale linen UVs. */
function createTailoredCushionGeometry(
  width: number,
  height: number,
  depth: number,
  crown = 0.12
): THREE.BufferGeometry {
  const geo = new RoundedBoxGeometry(width, height, depth, 8, Math.min(height, depth) * 0.26);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = x / (width * 0.5);
    const ny = y / (height * 0.5);
    const nz = z / (depth * 0.5);

    const radial = Math.max(0, 1 - nx * nx * 0.85) * Math.max(0, 1 - nz * nz * 0.85);
    const topPuff = ny > 0 ? Math.pow(radial, 0.72) * height * crown : 0;
    const frontBulge =
      nz > 0 ? Math.max(0, 1 - nx * nx * 0.8) * Math.max(0, 1 - ny * ny) * depth * 0.022 : 0;
    const sideSoft = 1 - 0.018 * (1 - ny * ny);
    pos.setXYZ(i, x * sideSoft, y + topPuff, z + frontBulge);
  }
  return applyWorldBoxUVs(geo, 1.35);
}

function createFallbackPillowGeometry(width: number, height: number, thickness: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(width, height, thickness, 20, 20, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = x / (width * 0.5);
    const ny = y / (height * 0.5);
    const nz = z / (thickness * 0.5);
    const edgeFalloff = Math.max(0, 1 - nx * nx) * Math.max(0, 1 - ny * ny);
    const puff = Math.pow(edgeFalloff, 0.48);
    const cornerPinch = 1 - 0.08 * (1 - Math.abs(nx * ny));
    pos.setXYZ(
      i,
      x * (1 - 0.04 * (1 - ny * ny)) * cornerPinch,
      y * (1 - 0.04 * (1 - nx * nx)) * cornerPinch,
      nz * (thickness * 0.5) * (0.14 + 0.96 * puff)
    );
  }
  geo.computeVertexNormals();
  return geo;
}

/** Cozy pleated knitted throw blanket cascading over the sofa's right armrest & front-right seat edge. */
function createReferenceThrowBlanket(): THREE.BufferGeometry {
  const segU = 56;
  const segV = 42;
  const thickness = 0.022;
  const geo = new THREE.BoxGeometry(1, thickness, 0.68, segU, 2, segV);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5;
    const yOff = pos.getY(i);
    const z = pos.getZ(i);
    const nz = z / 0.34;

    let px: number;
    let py: number;
    let pz = z + 0.14;
    let nx: number;
    let ny: number;

    if (u < 0.18) {
      const t = u / 0.18;
      px = 0.12 + t * 0.16;
      py = 0.16 + Math.pow(t, 0.85) * 0.27;
      pz += (1 - t) * 0.26;
      nx = -0.35;
      ny = 0.92;
    } else if (u < 0.38) {
      const t = (u - 0.18) / 0.2;
      px = 0.28 + t * 0.34;
      py = 0.43 + Math.pow(t, 1.5) * 0.19;
      nx = -0.4;
      ny = 0.92;
    } else if (u < 0.54) {
      const t = (u - 0.38) / 0.16;
      const ang = t * (Math.PI * 0.5);
      px = 0.62 + Math.sin(ang) * 0.165;
      py = 0.585 + Math.cos(ang) * 0.042;
      nx = Math.sin(ang);
      ny = Math.cos(ang);
    } else {
      const t = (u - 0.54) / 0.46;
      px = 0.785 + Math.sin(t * Math.PI * 0.78) * 0.032 + t * 0.025;
      py = 0.585 - t * 0.49;
      nx = 1;
      ny = 0;
    }

    const foldAmp = u < 0.18 ? 0.022 : u < 0.38 ? 0.015 : u < 0.54 ? 0.012 : 0.026 * (0.4 + (u - 0.54) * 1.4);
    const majorPleat = Math.sin(z * 26 + u * 2.4) * foldAmp;
    const minorPleat = Math.cos(z * 48 - u * 4.2) * (foldAmp * 0.34);
    const edgeSoft = Math.pow(Math.abs(nz), 2.2) * 0.012;

    const zSpread = pz * (1 + Math.max(0, u - 0.54) * 0.18);
    const organicHem = Math.sin(z * 19 + 0.6) * 0.024 * Math.pow(Math.max(0, (u - 0.54) / 0.46), 1.6);

    pos.setXYZ(
      i,
      px + nx * (yOff + majorPleat + minorPleat - edgeSoft),
      py + ny * (yOff + majorPleat + minorPleat) + organicHem,
      zSpread
    );
  }

  return applyWorldBoxUVs(geo, 1.8);
}

/** Frosted opal mushroom lamp shade matching the warm curved hemisphere in the reference photo. */
function createMushroomShadeGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.03, -0.008),
    new THREE.Vector2(0.165, -0.006),
    new THREE.Vector2(0.198, 0.008),
    new THREE.Vector2(0.204, 0.032),
    new THREE.Vector2(0.194, 0.078),
    new THREE.Vector2(0.16, 0.128),
    new THREE.Vector2(0.106, 0.164),
    new THREE.Vector2(0.048, 0.182),
    new THREE.Vector2(0.001, 0.186),
  ];
  const geo = new THREE.LatheGeometry(pts, 56);
  geo.computeVertexNormals();
  return geo;
}

function createRoundTabletopGeometry(radius: number, thickness: number): THREE.LatheGeometry {
  const h = thickness * 0.5;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -h),
    new THREE.Vector2(radius - 0.015, -h),
    new THREE.Vector2(radius - 0.004, -h * 0.65),
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius - 0.004, h * 0.68),
    new THREE.Vector2(radius - 0.014, h),
    new THREE.Vector2(0.001, h),
  ];
  const geo = new THREE.LatheGeometry(pts, 64);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / (radius * 1.4) + 0.5, pos.getZ(i) / (radius * 1.4) + 0.5);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createWovenRoundRugGeometry(radius: number, height: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(radius - 0.022, 0),
    new THREE.Vector2(radius, height * 0.35),
    new THREE.Vector2(radius - 0.008, height * 0.85),
    new THREE.Vector2(radius - 0.032, height),
    new THREE.Vector2(0.001, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 88);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / (radius * 2) + 0.5, pos.getZ(i) / (radius * 2) + 0.5);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createHardcoverBook(
  width: number,
  height: number,
  depth: number,
  coverMat: THREE.Material,
  pageMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const coverThick = Math.min(0.005, width * 0.15);

  const spine = new THREE.Mesh(
    new RoundedBoxGeometry(width, height, coverThick * 1.4, 2, 0.002),
    coverMat
  );
  spine.position.set(0, 0, depth * 0.5 - coverThick * 0.6);
  g.add(spine);

  [-1, 1].forEach((side) => {
    const board = new THREE.Mesh(
      new RoundedBoxGeometry(coverThick, height, depth, 2, 0.0015),
      coverMat
    );
    board.position.set(side * (width * 0.5 - coverThick * 0.5), 0, 0);
    g.add(board);
  });

  const pages = new THREE.Mesh(
    new THREE.BoxGeometry(width - coverThick * 2.1, height - 0.008, depth - 0.008),
    pageMat
  );
  pages.position.set(0, 0, -0.003);
  g.add(pages);

  return g;
}

/**
 * Silky-smooth, anatomically sculpted sitting black cat matching the sleek satin feline
 * on the top-right bookshelf in the reference photo (articulated head, ears & curled tail for lifelike hover!).
 */
function createSculptedStudioBlackCat(
  coatMat: THREE.Material,
  innerEarMat: THREE.Material,
  eyeMat: THREE.Material
): {
  group: THREE.Group;
  head: THREE.Group;
  ears: THREE.Group[];
  tail: THREE.Group;
} {
  const group = new THREE.Group();

  // Smooth S-curved seated feline torso (slender chest tapering softly into rounded seated haunches)
  const bodyCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.048, -0.02),
    new THREE.Vector3(0, 0.105, -0.024),
    new THREE.Vector3(0, 0.168, -0.004),
    new THREE.Vector3(0, 0.22, 0.012),
  ]);
  const torsoRadii = [0.052, 0.055, 0.043, 0.031];
  const torsoSegs = 26;
  const torsoRadial = 24;
  const torsoGeo = new THREE.TubeGeometry(bodyCurve, torsoSegs, 0.05, torsoRadial, false);
  const tPos = torsoGeo.attributes.position;
  for (let i = 0; i <= torsoSegs; i++) {
    const t = i / torsoSegs;
    const center = bodyCurve.getPointAt(t);
    const rTarget =
      t < 0.35
        ? THREE.MathUtils.lerp(torsoRadii[0], torsoRadii[1], t / 0.35)
        : t < 0.72
          ? THREE.MathUtils.lerp(torsoRadii[1], torsoRadii[2], (t - 0.35) / 0.37)
          : THREE.MathUtils.lerp(torsoRadii[2], torsoRadii[3], (t - 0.72) / 0.28);
    const scale = rTarget / 0.05;
    for (let j = 0; j <= torsoRadial; j++) {
      const idx = i * (torsoRadial + 1) + j;
      tPos.setXYZ(
        idx,
        center.x + (tPos.getX(idx) - center.x) * scale * 0.92,
        center.y + (tPos.getY(idx) - center.y) * scale,
        center.z + (tPos.getZ(idx) - center.z) * scale * 1.06
      );
    }
  }
  torsoGeo.computeVertexNormals();
  group.add(new THREE.Mesh(torsoGeo, coatMat));

  // Soft seated haunches tucked symmetrically on both sides
  [-1, 1].forEach((side) => {
    const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.05, 22, 18), coatMat);
    haunch.scale.set(0.76, 1.04, 1.14);
    haunch.position.set(side * 0.03, 0.054, -0.02);
    group.add(haunch);
  });

  const baseCap = new THREE.Mesh(new THREE.SphereGeometry(0.054, 20, 14), coatMat);
  baseCap.scale.set(1.04, 0.4, 1.1);
  baseCap.position.set(0, 0.02, -0.014);
  group.add(baseCap);

  // Slender seated forelegs & rounded paws
  [-1, 1].forEach((side) => {
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.023, 0.16, 0.022),
      new THREE.Vector3(side * 0.021, 0.09, 0.034),
      new THREE.Vector3(side * 0.02, 0.016, 0.042),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(legCurve, 16, 0.0135, 14, false), coatMat));

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.017, 16, 12), coatMat);
    paw.scale.set(0.92, 0.64, 1.3);
    paw.position.set(side * 0.02, 0.011, 0.054);
    group.add(paw);
  });

  // Articulated smooth feline head
  const head = new THREE.Group();
  head.position.set(0, 0.248, 0.018);
  group.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.051, 28, 22), coatMat);
  cranium.scale.set(1.05, 0.92, 0.98);
  head.add(cranium);

  [-1, 1].forEach((side) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.023, 16, 12), coatMat);
    cheek.scale.set(1.08, 0.84, 0.92);
    cheek.position.set(side * 0.024, -0.012, 0.026);
    head.add(cheek);
  });

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.021, 16, 14), coatMat);
  muzzle.scale.set(1.0, 0.72, 0.95);
  muzzle.position.set(0, -0.016, 0.043);
  head.add(muzzle);

  // Curved sculpted pointed ears with recessed inner ear shadow
  const earShape = new THREE.Shape();
  earShape.moveTo(-0.019, 0);
  earShape.bezierCurveTo(-0.022, 0.024, -0.009, 0.05, 0, 0.058);
  earShape.bezierCurveTo(0.009, 0.05, 0.022, 0.024, 0.019, 0);
  earShape.closePath();
  const earGeo = new THREE.ExtrudeGeometry(earShape, {
    depth: 0.0085,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.0032,
    bevelSegments: 4,
    curveSegments: 16,
  });
  earGeo.center();
  earGeo.translate(0, 0.023, 0);

  const innerEarShape = new THREE.Shape();
  innerEarShape.moveTo(-0.01, 0.006);
  innerEarShape.bezierCurveTo(-0.011, 0.02, -0.005, 0.036, 0, 0.042);
  innerEarShape.bezierCurveTo(0.005, 0.036, 0.011, 0.02, 0.01, 0.006);
  innerEarShape.closePath();
  const innerEarGeo = new THREE.ShapeGeometry(innerEarShape);
  innerEarGeo.translate(0, -0.002, 0.0082);

  const ears: THREE.Group[] = [];
  [-1, 1].forEach((side) => {
    const ep = new THREE.Group();
    ep.position.set(side * 0.033, 0.035, -0.002);
    ep.rotation.set(0.1, side * 0.2, -side * 0.23);
    ep.add(new THREE.Mesh(earGeo, coatMat));
    ep.add(new THREE.Mesh(innerEarGeo, innerEarMat));
    head.add(ep);
    ears.push(ep);
  });

  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0076, 16, 12), eyeMat);
    eye.scale.set(1.22, 0.86, 0.6);
    eye.position.set(side * 0.02, 0.003, 0.046);
    eye.rotation.z = -side * 0.14;
    head.add(eye);
  });

  // Smooth tapering curled tail wrapping around the cat's right side
  const tail = new THREE.Group();
  tail.position.set(0, 0.02, -0.054);
  group.add(tail);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.062, 0.002, -0.014),
    new THREE.Vector3(0.088, 0.008, 0.032),
    new THREE.Vector3(0.062, 0.014, 0.08),
    new THREE.Vector3(0.032, 0.018, 0.092),
  ]);
  const tailSegs = 28;
  const tailRadial = 12;
  const tailGeo = new THREE.TubeGeometry(tailCurve, tailSegs, 0.0115, tailRadial, false);
  const tlPos = tailGeo.attributes.position;
  for (let i = 0; i <= tailSegs; i++) {
    const t = i / tailSegs;
    const center = tailCurve.getPointAt(t);
    const taper = 1.08 - t * 0.48;
    for (let j = 0; j <= tailRadial; j++) {
      const idx = i * (tailRadial + 1) + j;
      tlPos.setXYZ(
        idx,
        center.x + (tlPos.getX(idx) - center.x) * taper,
        center.y + (tlPos.getY(idx) - center.y) * taper,
        center.z + (tlPos.getZ(idx) - center.z) * taper
      );
    }
  }
  tailGeo.computeVertexNormals();
  tail.add(new THREE.Mesh(tailGeo, coatMat));

  return { group, head, ears, tail };
}

/**
 * Builds the unified studio-cohesive living room scene:
 * - Harmonious soft architectural studio aesthetic across ALL furniture, plants, textiles, and cat
 * - Real Poly Haven 1K PBR micro-textures calibrated to warm editorial tones
 * - Physically grounded, natural tactile hover reactions (drawer glide, breeze ripple, lamp dimmer,
 *   curious cat head turn, plush pillow settle, book slide — ZERO floating heavy furniture!)
 */
function buildCohesiveLivingRoom(
  accentColor: string,
  gradientStart: string,
  gradientEnd: string,
  darkMode: boolean,
  decor: LoadedDecorAssets | null
): { root: THREE.Group; anim: RoomAnimationHandle } {
  const root = new THREE.Group();

  // --- CALIBRATED REAL POLY HAVEN 1K PBR MAPS (SMOOTH HARMONIOUS WOOD & SOFT TEXTILES) ---
  const oakPbr = loadPolyHavenPbr('oak', 1.4, 1.4);
  const oakShelfPbr = loadPolyHavenPbr('oak', 1.8, 1.2);
  const linenPbr = loadPolyHavenPbr('linen', 2.8, 2.8);
  const fineLinenPbr = loadPolyHavenPbr('fine_linen', 3.4, 3.4);
  const rugPbr = loadPolyHavenPbr('rug', 6.8, 6.8);
  const knitPbr = loadPolyHavenPbr('knit', 3.8, 3.8);
  const velvetPbr = loadPolyHavenPbr('velvet', 3.2, 3.2);

  const diamondTex = createDiamondPillowTexture();
  const botanicalPrintTex = createBotanicalPrintTexture();
  const abstractArtTex = createAbstractArtTexture(gradientStart, gradientEnd);
  const strelitziaPbr = createTropicalStrelitziaPbr();
  const pothosLeafPbr = createPothosLeafPbr();
  const contactTex = createContactShadowTexture();
  const bokehTex = createBokehGlowTexture();

  // Dynamic theme-harmonized accent tones
  const pillowAccentColor = makeRichFabricTone(gradientStart, darkMode ? 0.36 : 0.18, 0.14);
  const throwAccentColor = makeRichFabricTone(gradientEnd, darkMode ? 0.4 : 0.22, 0.16);
  const bookAccentColor = makeRichFabricTone(accentColor, 0.26, 0.2);
  const accentSheenStart = makeSheenTint(gradientStart);
  const accentSheenEnd = makeSheenTint(gradientEnd);

  // --- COHESIVE STUDIO PBR MATERIALS ---
  // Smooth warm mid-century walnut using clean oak parallel grain tinted warm chestnut-walnut!
  const walnutMat = new THREE.MeshPhysicalMaterial({
    color: oakPbr ? 0xb4723f : 0x995c32,
    roughness: 0.56,
    metalness: 0.01,
    clearcoat: 0.14,
    clearcoatRoughness: 0.48,
    ...(oakPbr?.map ? { map: oakPbr.map } : {}),
    ...(oakPbr?.normalMap
      ? { normalMap: oakPbr.normalMap, normalScale: new THREE.Vector2(0.36, 0.36) }
      : {}),
    ...(oakPbr?.roughnessMap ? { roughnessMap: oakPbr.roughnessMap } : {}),
  });

  const oakMat = new THREE.MeshPhysicalMaterial({
    color: oakPbr ? 0xd4a474 : 0xc08a58,
    roughness: 0.58,
    metalness: 0.01,
    clearcoat: 0.1,
    clearcoatRoughness: 0.5,
    ...(oakPbr?.map ? { map: oakPbr.map } : {}),
    ...(oakPbr?.normalMap
      ? { normalMap: oakPbr.normalMap, normalScale: new THREE.Vector2(0.34, 0.34) }
      : {}),
    ...(oakPbr?.roughnessMap ? { roughnessMap: oakPbr.roughnessMap } : {}),
  });

  const oakShelfMat = new THREE.MeshPhysicalMaterial({
    color: oakShelfPbr ? 0xc89564 : 0xb58050,
    roughness: 0.6,
    metalness: 0.01,
    clearcoat: 0.08,
    clearcoatRoughness: 0.52,
    ...(oakShelfPbr?.map ? { map: oakShelfPbr.map } : {}),
    ...(oakShelfPbr?.normalMap
      ? { normalMap: oakShelfPbr.normalMap, normalScale: new THREE.Vector2(0.32, 0.32) }
      : {}),
    ...(oakShelfPbr?.roughnessMap ? { roughnessMap: oakShelfPbr.roughnessMap } : {}),
  });

  const darkGrooveMat = new THREE.MeshStandardMaterial({
    color: 0x24150c,
    roughness: 0.88,
    metalness: 0.02,
  });

  const matteFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e21,
    roughness: 0.58,
    metalness: 0.06,
  });

  const blackSteelMat = new THREE.MeshPhysicalMaterial({
    color: 0x181d22,
    roughness: 0.42,
    metalness: 0.72,
    clearcoat: 0.16,
  });

  const brassAccentMat = new THREE.MeshPhysicalMaterial({
    color: 0xd4b276,
    roughness: 0.28,
    metalness: 0.84,
  });

  // Soft matte woven beige linen (velvety studio look, zero harsh sheen)
  const sofaLinenMat = new THREE.MeshPhysicalMaterial({
    color: linenPbr ? 0xd9cfc0 : 0xd2c6b6,
    roughness: 0.95,
    metalness: 0.0,
    sheen: 0.62,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(0xf6efe4),
    ...(linenPbr?.map ? { map: linenPbr.map } : {}),
    ...(linenPbr?.normalMap
      ? { normalMap: linenPbr.normalMap, normalScale: new THREE.Vector2(0.52, 0.52) }
      : {}),
    ...(linenPbr?.roughnessMap ? { roughnessMap: linenPbr.roughnessMap } : {}),
  });

  const sofaPipingMat = new THREE.MeshStandardMaterial({
    color: 0xbeb1a0,
    roughness: 0.94,
  });

  const accentVelvetMat = new THREE.MeshPhysicalMaterial({
    color: pillowAccentColor,
    roughness: 0.86,
    metalness: 0.0,
    sheen: 0.92,
    sheenRoughness: 0.46,
    sheenColor: accentSheenStart,
    ...(velvetPbr?.normalMap
      ? { normalMap: velvetPbr.normalMap, normalScale: new THREE.Vector2(0.62, 0.62) }
      : {}),
    ...(velvetPbr?.roughnessMap ? { roughnessMap: velvetPbr.roughnessMap } : {}),
  });

  const accentThrowMat = new THREE.MeshPhysicalMaterial({
    color: throwAccentColor,
    roughness: 0.96,
    metalness: 0.0,
    sheen: 0.82,
    sheenRoughness: 0.64,
    sheenColor: accentSheenEnd,
    ...(knitPbr?.normalMap
      ? { normalMap: knitPbr.normalMap, normalScale: new THREE.Vector2(0.95, 0.95) }
      : {}),
    ...(knitPbr?.roughnessMap ? { roughnessMap: knitPbr.roughnessMap } : {}),
  });

  const diamondPillowMat = new THREE.MeshPhysicalMaterial({
    color: diamondTex ? 0xf2ece2 : 0xebe3d6,
    ...(diamondTex ? { map: diamondTex } : {}),
    roughness: 0.92,
    metalness: 0.0,
    sheen: 0.55,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xfffaf2),
    ...(fineLinenPbr?.normalMap
      ? { normalMap: fineLinenPbr.normalMap, normalScale: new THREE.Vector2(0.45, 0.45) }
      : {}),
    ...(fineLinenPbr?.roughnessMap ? { roughnessMap: fineLinenPbr.roughnessMap } : {}),
  });

  const rugMat = new THREE.MeshPhysicalMaterial({
    color: rugPbr ? 0xb7aba0 : 0xa5998c,
    roughness: 0.98,
    metalness: 0.0,
    sheen: 0.28,
    sheenRoughness: 0.92,
    sheenColor: new THREE.Color(0xdcd0c2),
    ...(rugPbr?.map ? { map: rugPbr.map } : {}),
    ...(rugPbr?.normalMap
      ? { normalMap: rugPbr.normalMap, normalScale: new THREE.Vector2(0.85, 0.85) }
      : {}),
    ...(rugPbr?.roughnessMap ? { roughnessMap: rugPbr.roughnessMap } : {}),
  });

  // Soft warm frosted opal mushroom shade (calibrated emissive so it glows creamy without blowing out!)
  const lampShadeMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff6e6,
    emissive: 0xffcd78,
    emissiveIntensity: darkMode ? 1.05 : 0.68,
    roughness: 0.28,
    metalness: 0.0,
    clearcoat: 0.48,
    clearcoatRoughness: 0.26,
  });

  const lampBaseMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2d4be,
    roughness: 0.46,
    metalness: 0.01,
    clearcoat: 0.2,
    clearcoatRoughness: 0.4,
  });

  const ceramicCharcoalMat = new THREE.MeshPhysicalMaterial({
    color: 0x24292d,
    roughness: 0.52,
    metalness: 0.04,
    clearcoat: 0.26,
  });

  const ceramicCreamMat = new THREE.MeshPhysicalMaterial({
    color: 0xede6da,
    roughness: 0.4,
    metalness: 0.01,
    clearcoat: 0.36,
    clearcoatRoughness: 0.32,
  });

  const ceramicStoneMat = new THREE.MeshPhysicalMaterial({
    color: 0x8f887f,
    roughness: 0.64,
    metalness: 0.01,
    clearcoat: 0.1,
  });

  const blackCatCoatMat = new THREE.MeshPhysicalMaterial({
    color: 0x16191e,
    roughness: 0.38,
    metalness: 0.04,
    clearcoat: 0.44,
    clearcoatRoughness: 0.32,
    sheen: 0.78,
    sheenColor: accentSheenEnd,
  });

  const blackCatInnerEarMat = new THREE.MeshStandardMaterial({
    color: 0x26282e,
    roughness: 0.88,
  });

  const blackCatEyeMat = new THREE.MeshStandardMaterial({
    color: gradientEnd,
    emissive: accentColor,
    emissiveIntensity: 1.15,
    roughness: 0.1,
  });

  // Harmonious studio botanical foliage materials (soft satin cuticle, matching the exact lighting & mood of the room!)
  const makeTropicalLeafMat = (tintHex: number) =>
    new THREE.MeshPhysicalMaterial({
      color: tintHex,
      roughness: 0.38,
      metalness: 0.0,
      clearcoat: 0.32,
      clearcoatRoughness: 0.3,
      sheen: 0.25,
      sheenColor: new THREE.Color(0xbce898),
      side: THREE.DoubleSide,
      ...(strelitziaPbr
        ? {
            map: strelitziaPbr.map,
            bumpMap: strelitziaPbr.bumpMap,
            bumpScale: 0.008,
          }
        : {}),
    });

  const tropicalLeafRich = makeTropicalLeafMat(0xeef7dc);
  const tropicalLeafDeep = makeTropicalLeafMat(0xcde2be);
  const tropicalLeafSunlit = makeTropicalLeafMat(0xf8fce8);

  const makePothosMat = (tintHex: number) =>
    new THREE.MeshPhysicalMaterial({
      color: tintHex,
      roughness: 0.4,
      metalness: 0.0,
      clearcoat: 0.28,
      clearcoatRoughness: 0.32,
      side: THREE.DoubleSide,
      alphaTest: 0.46,
      ...(pothosLeafPbr
        ? {
            map: pothosLeafPbr.map,
            alphaMap: pothosLeafPbr.alphaMap,
            bumpMap: pothosLeafPbr.bumpMap,
            bumpScale: 0.007,
          }
        : {}),
    });

  const pothosBrightMat = makePothosMat(0xf2fae0);
  const pothosRichMat = makePothosMat(0xdcf0c8);
  const pothosDeepMat = makePothosMat(0xbcd8a8);

  const stemMat = new THREE.MeshPhysicalMaterial({
    color: 0x34642e,
    roughness: 0.56,
    clearcoat: 0.12,
  });

  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x261b12,
    roughness: 0.96,
  });

  const bookDarkMat = new THREE.MeshStandardMaterial({ color: 0x22272d, roughness: 0.68 });
  const bookLightMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.78 });
  const bookAccentMat = new THREE.MeshStandardMaterial({ color: bookAccentColor, roughness: 0.68 });
  const bookSandMat = new THREE.MeshStandardMaterial({ color: 0xc6b7a1, roughness: 0.78 });
  const bookPageMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.9 });

  // --- GROUNDED NATURAL HOVER REGISTRY ---
  const hoverReactions = new Map<string, HoverReaction>();
  const hoverMeshes: THREE.Object3D[] = [];
  const activeTweensTargetList: object[] = [];

  const registerHover = (
    id: string,
    hitRoot: THREE.Object3D,
    onEnter: () => void,
    onLeave: () => void
  ) => {
    hitRoot.traverse((obj) => {
      obj.userData.hoverId = id;
    });
    hitRoot.userData.hoverId = id;
    hoverMeshes.push(hitRoot);
    hoverReactions.set(id, { id, onEnter, onLeave });
  };

  const addContactAO = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    opacity = darkMode ? 0.62 : 0.34
  ) => {
    if (!contactTex) return;
    const mat = new THREE.MeshBasicMaterial({
      map: contactTex,
      color: darkMode ? 0x040709 : 0x241f19,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(x, y, z);
    parent.add(plane);
  };

  // =========================================================================
  // 0. GROUNDED SHADOW CATCHER FLOOR
  // =========================================================================
  const shadowFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 6.5),
    new THREE.ShadowMaterial({ opacity: darkMode ? 0.42 : 0.18 })
  );
  shadowFloor.rotation.x = -Math.PI / 2;
  shadowFloor.position.set(0.1, 0.001, 0.1);
  shadowFloor.receiveShadow = true;
  root.add(shadowFloor);

  // =========================================================================
  // 1. WIDE ROUND WOVEN RUG
  // =========================================================================
  const rugY = 0.025;
  addContactAO(root, 0.12, 0.002, 0.16, 4.45, 3.2, darkMode ? 0.7 : 0.28);

  const rug = new THREE.Mesh(createWovenRoundRugGeometry(1.94, rugY), rugMat);
  rug.position.set(0.12, 0, 0.16);
  rug.scale.set(1.08, 1, 0.84);
  root.add(rug);

  // =========================================================================
  // 2. MID-CENTURY WALNUT CREDENZA (NATURAL SOFT-CLOSE DRAWER GLIDE ON HOVER!)
  // =========================================================================
  const credenza = new THREE.Group();
  credenza.position.set(-0.94, rugY, -0.18);
  credenza.rotation.y = 0.28;
  root.add(credenza);
  addContactAO(credenza, 0, 0.002, 0, 1.32, 0.68);

  const credW = 1.06;
  const credH = 0.47;
  const credD = 0.44;
  const panelT = 0.024;
  const credBaseY = 0.1;

  const credTop = new THREE.Mesh(
    applyWorldBoxUVs(new RoundedBoxGeometry(credW, panelT, credD, 3, 0.004), 1.2),
    walnutMat
  );
  credTop.position.set(0, credBaseY + credH - panelT / 2, 0);
  credenza.add(credTop);

  const credBottom = new THREE.Mesh(
    applyWorldBoxUVs(new RoundedBoxGeometry(credW, panelT, credD, 3, 0.004), 1.2),
    walnutMat
  );
  credBottom.position.set(0, credBaseY + panelT / 2, 0);
  credenza.add(credBottom);

  [-1, 1].forEach((side) => {
    const sidePanel = new THREE.Mesh(
      applyWorldBoxUVs(new RoundedBoxGeometry(panelT, credH, credD, 3, 0.004), 1.2),
      walnutMat
    );
    sidePanel.position.set(side * (credW / 2 - panelT / 2), credBaseY + credH / 2, 0);
    credenza.add(sidePanel);
  });

  const credCore = new THREE.Mesh(
    new THREE.BoxGeometry(credW - panelT * 1.9, credH - panelT * 1.9, credD - 0.03),
    darkGrooveMat
  );
  credCore.position.set(0, credBaseY + credH / 2, -0.006);
  credenza.add(credCore);

  // Top-left drawer built as an articulated sliding drawer box for realistic soft-close hover!
  const interactiveDrawer = new THREE.Group();
  interactiveDrawer.position.set(-0.23, credBaseY + 0.34, credD / 2 - 0.012);
  credenza.add(interactiveDrawer);

  const topLeftFace = new THREE.Mesh(
    applyWorldBoxUVs(new RoundedBoxGeometry(0.525, 0.2, 0.02, 3, 0.003), 1.25),
    walnutMat
  );
  interactiveDrawer.add(topLeftFace);
  const drawerSideBox = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.16, 0.14), oakShelfMat);
  drawerSideBox.position.set(0, -0.01, -0.08);
  interactiveDrawer.add(drawerSideBox);
  activeTweensTargetList.push(interactiveDrawer.position);

  const staticDrawers = [
    { x: -0.23, y: credBaseY + 0.132, w: 0.525, h: 0.2 },
    { x: 0.268, y: credBaseY + 0.34, w: 0.452, h: 0.2 },
    { x: 0.155, y: credBaseY + 0.132, w: 0.222, h: 0.2 },
    { x: 0.383, y: credBaseY + 0.132, w: 0.22, h: 0.2 },
  ];
  staticDrawers.forEach((dr) => {
    const face = new THREE.Mesh(
      applyWorldBoxUVs(new RoundedBoxGeometry(dr.w, dr.h, 0.02, 3, 0.003), 1.25),
      walnutMat
    );
    face.position.set(dr.x, dr.y, credD / 2 - 0.012);
    credenza.add(face);
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(credW - 0.1, 0.024, credD - 0.08), darkGrooveMat);
  plinth.position.y = credBaseY - 0.012;
  credenza.add(plinth);
  [
    [-0.45, -0.15],
    [0.45, -0.15],
    [-0.45, 0.15],
    [0.45, 0.15],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.01, 0.1, 16), darkGrooveMat);
    leg.position.set(lx, 0.05, lz);
    credenza.add(leg);
  });

  const drawerBaseZ = credD / 2 - 0.012;
  registerHover(
    'credenza',
    credenza,
    () => {
      gsap.to(interactiveDrawer.position, {
        z: drawerBaseZ + 0.065,
        duration: 0.55,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    },
    () => {
      gsap.to(interactiveDrawer.position, {
        z: drawerBaseZ,
        duration: 0.5,
        ease: 'power2.inOut',
        overwrite: 'auto',
      });
    }
  );

  // Glowing Frosted Opal Mushroom Lamp (Natural Warm Touch-Dimmer Hover — Stays Planted!)
  const credTopY = credBaseY + credH;
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-0.27, credTopY, 0.01);
  credenza.add(lampGroup);

  const lampStemPts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.068, 0),
    new THREE.Vector2(0.064, 0.014),
    new THREE.Vector2(0.028, 0.04),
    new THREE.Vector2(0.024, 0.215),
  ];
  lampGroup.add(new THREE.Mesh(new THREE.LatheGeometry(lampStemPts, 36), lampBaseMat));

  const lampCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.01, 24), brassAccentMat);
  lampCollar.position.y = 0.21;
  lampGroup.add(lampCollar);

  const lampShade = new THREE.Mesh(createMushroomShadeGeometry(), lampShadeMat);
  lampShade.position.y = 0.214;
  lampGroup.add(lampShade);

  // Soft warm tungsten light positioned just under the mushroom shade rim -> casts natural warm golden pool onto the walnut top!
  const lampBaseIntensity = darkMode ? 2.25 : 1.35;
  const lampLight = new THREE.PointLight(0xffc36e, lampBaseIntensity, 2.8, 2.0);
  lampLight.position.set(-0.27, credTopY + 0.19, 0.04);
  credenza.add(lampLight);

  const lampState = { boost: 0 };
  activeTweensTargetList.push(lampShadeMat, lampState);

  registerHover(
    'lamp',
    lampGroup,
    () => {
      gsap.to(lampShadeMat, {
        emissiveIntensity: darkMode ? 1.52 : 1.02,
        duration: 0.45,
        ease: 'power2.out',
        overwrite: 'auto',
      });
      gsap.to(lampState, { boost: 1.15, duration: 0.45, ease: 'power2.out', overwrite: 'auto' });
    },
    () => {
      gsap.to(lampShadeMat, {
        emissiveIntensity: darkMode ? 1.05 : 0.68,
        duration: 0.6,
        ease: 'power2.out',
        overwrite: 'auto',
      });
      gsap.to(lampState, { boost: 0, duration: 0.6, ease: 'power2.out', overwrite: 'auto' });
    }
  );

  // Apothecary Reed Diffuser (Delicate Rattan Reeds Gently Sway on Hover!)
  const diffuserGroup = new THREE.Group();
  diffuserGroup.position.set(0.01, credTopY, 0.04);
  credenza.add(diffuserGroup);

  const bottlePts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.034, 0),
    new THREE.Vector2(0.036, 0.07),
    new THREE.Vector2(0.02, 0.09),
    new THREE.Vector2(0.016, 0.104),
  ];
  diffuserGroup.add(new THREE.Mesh(new THREE.LatheGeometry(bottlePts, 24), ceramicCharcoalMat));
  const diffCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.011, 20), brassAccentMat);
  diffCollar.position.y = 0.104;
  diffuserGroup.add(diffCollar);

  const reedPivots: { group: THREE.Group; baseZ: number }[] = [];
  [-0.24, -0.1, 0.04, 0.16, 0.26].forEach((ang, idx) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.09, (idx % 2 === 0 ? 1 : -1) * 0.004);
    const baseZ = -ang * 0.66;
    pivot.rotation.z = baseZ;
    const reed = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.18, 6), blackSteelMat);
    reed.position.y = 0.09;
    pivot.add(reed);
    diffuserGroup.add(pivot);
    reedPivots.push({ group: pivot, baseZ });
    activeTweensTargetList.push(pivot.rotation);
  });

  registerHover(
    'diffuser',
    diffuserGroup,
    () => {
      reedPivots.forEach((r, idx) => {
        gsap.to(r.group.rotation, {
          z: r.baseZ + (idx % 2 === 0 ? 0.09 : -0.07),
          duration: 0.55,
          delay: idx * 0.03,
          ease: 'elastic.out(1, 0.45)',
          overwrite: 'auto',
        });
      });
    },
    () => {
      reedPivots.forEach((r) => {
        gsap.to(r.group.rotation, {
          z: r.baseZ,
          duration: 0.6,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      });
    }
  );

  // Standing Botanical Print Frame on Credenza (Subtle Grounded Glance Tilt on Hover)
  const credArtGroup = new THREE.Group();
  credArtGroup.position.set(0.28, credTopY, -0.02);
  credArtGroup.rotation.y = -0.14;
  credenza.add(credArtGroup);
  activeTweensTargetList.push(credArtGroup.rotation);

  if (decor?.pictureFrame) {
    const frameMesh = cloneScannedPictureFrame(decor.pictureFrame, botanicalPrintTex, matteFrameMat);
    frameMesh.scale.setScalar(1.52);
    credArtGroup.add(frameMesh);
  } else {
    const fallbackFrame = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.37, 0.022, 3, 0.004), matteFrameMat);
    fallbackFrame.position.y = 0.185;
    credArtGroup.add(fallbackFrame);
  }

  registerHover(
    'framedArt',
    credArtGroup,
    () => {
      gsap.to(credArtGroup.rotation, { y: -0.04, x: -0.03, duration: 0.45, ease: 'power2.out', overwrite: 'auto' });
    },
    () => {
      gsap.to(credArtGroup.rotation, { y: -0.14, x: 0, duration: 0.5, ease: 'power2.out', overwrite: 'auto' });
    }
  );

  // =========================================================================
  // 3. COHESIVE SCULPTED TALL TROPICAL BIRD-OF-PARADISE PLANT (11 ARCHED LEAVES!)
  // =========================================================================
  const tallPlantGroup = new THREE.Group();
  tallPlantGroup.position.set(-0.14, rugY, -0.5);
  root.add(tallPlantGroup);
  addContactAO(tallPlantGroup, 0, 0.002, 0, 0.62, 0.62);

  const tallPotPts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.142, 0),
    new THREE.Vector2(0.168, 0.16),
    new THREE.Vector2(0.182, 0.35),
    new THREE.Vector2(0.176, 0.38),
    new THREE.Vector2(0.162, 0.378),
    new THREE.Vector2(0.154, 0.33),
  ];
  tallPlantGroup.add(new THREE.Mesh(new THREE.LatheGeometry(tallPotPts, 40), ceramicStoneMat));

  const tallSoil = new THREE.Mesh(new THREE.CylinderGeometry(0.156, 0.156, 0.02, 24), soilMat);
  tallSoil.position.y = 0.345;
  tallPlantGroup.add(tallSoil);

  const tallFoliage = new THREE.Group();
  tallFoliage.position.y = 0.335;
  tallPlantGroup.add(tallFoliage);

  const tallLeafBranches: { group: THREE.Group; phase: number; baseTilt: number }[] = [];
  const tallSpecs = [
    // Tall iconic center-back hero leaves framing the roofline & sofa gap!
    { yaw: -0.22, tilt: 0.34, stemH: 0.86, w: 0.28, l: 0.56, droop: 0.22, mat: tropicalLeafSunlit },
    { yaw: 0.42, tilt: 0.38, stemH: 0.78, w: 0.27, l: 0.54, droop: 0.25, mat: tropicalLeafRich },
    { yaw: -0.88, tilt: 0.48, stemH: 0.7, w: 0.26, l: 0.52, droop: 0.28, mat: tropicalLeafRich },
    { yaw: 1.08, tilt: 0.46, stemH: 0.66, w: 0.25, l: 0.48, droop: 0.28, mat: tropicalLeafDeep },
    { yaw: -1.55, tilt: 0.54, stemH: 0.58, w: 0.24, l: 0.46, droop: 0.3, mat: tropicalLeafDeep },
    { yaw: 1.82, tilt: 0.52, stemH: 0.56, w: 0.24, l: 0.45, droop: 0.28, mat: tropicalLeafRich },
    { yaw: 2.55, tilt: 0.44, stemH: 0.72, w: 0.26, l: 0.5, droop: 0.24, mat: tropicalLeafDeep },
    { yaw: -2.42, tilt: 0.42, stemH: 0.74, w: 0.25, l: 0.5, droop: 0.24, mat: tropicalLeafSunlit },
    { yaw: 3.35, tilt: 0.48, stemH: 0.62, w: 0.24, l: 0.46, droop: 0.26, mat: tropicalLeafRich },
    // Lower lush foreground leaves filling out the rosette cleanly!
    { yaw: -0.45, tilt: 0.64, stemH: 0.42, w: 0.22, l: 0.4, droop: 0.3, mat: tropicalLeafSunlit },
    { yaw: 0.68, tilt: 0.66, stemH: 0.4, w: 0.21, l: 0.38, droop: 0.32, mat: tropicalLeafRich },
  ];

  tallSpecs.forEach((cfg, idx) => {
    const br = new THREE.Group();
    br.rotation.y = cfg.yaw;
    tallFoliage.add(br);
    tallLeafBranches.push({ group: br, phase: idx * 0.62, baseTilt: 0 });

    // Organic tapering curved petiole stem
    const st = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, cfg.stemH * 0.56, cfg.stemH * 0.1),
      new THREE.Vector3(0, cfg.stemH, cfg.stemH * 0.28)
    );
    br.add(new THREE.Mesh(new THREE.TubeGeometry(st, 16, 0.0082, 8, false), stemMat));

    const lf = new THREE.Mesh(createStudioTropicalLeafGeometry(cfg.w, cfg.l, cfg.droop), cfg.mat);
    lf.position.set(0, cfg.stemH, cfg.stemH * 0.28);
    lf.rotation.x = cfg.tilt;
    br.add(lf);
  });

  const tallBreeze = { intensity: 0 };
  activeTweensTargetList.push(tallBreeze);
  registerHover(
    'tallPlant',
    tallPlantGroup,
    () => {
      gsap.to(tallBreeze, { intensity: 1, duration: 0.5, ease: 'power2.out', overwrite: 'auto' });
    },
    () => {
      gsap.to(tallBreeze, { intensity: 0, duration: 1.1, ease: 'power2.out', overwrite: 'auto' });
    }
  );

  // =========================================================================
  // 4. INDUSTRIAL BOOKSHELF + COHESIVE POTHOS + SCULPTED BLACK CAT
  // =========================================================================
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(1.18, rugY, -0.74);
  shelfGroup.rotation.y = -0.32;
  root.add(shelfGroup);
  addContactAO(shelfGroup, 0, 0.002, 0, 1.56, 0.56);

  const shelfW = 1.44;
  const shelfD = 0.35;
  const shelfH = 1.68;
  const postGeo = new THREE.BoxGeometry(0.022, shelfH, 0.022);
  [
    [-shelfW / 2, -shelfD / 2],
    [shelfW / 2, -shelfD / 2],
    [-shelfW / 2, shelfD / 2],
    [shelfW / 2, shelfD / 2],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(postGeo, blackSteelMat);
    post.position.set(px, shelfH / 2, pz);
    shelfGroup.add(post);
  });

  const sideRailGeo = new THREE.BoxGeometry(0.018, 0.018, shelfD);
  const backRailGeo = new THREE.BoxGeometry(shelfW, 0.016, 0.016);
  [-shelfW / 2, shelfW / 2].forEach((sx) => {
    const topLip = new THREE.Mesh(sideRailGeo, blackSteelMat);
    topLip.position.set(sx, shelfH - 0.01, 0);
    shelfGroup.add(topLip);
  });

  const shelfHeights = [0.68, 1.12, 1.54];
  const boardGeo = applyWorldBoxUVs(
    new RoundedBoxGeometry(shelfW - 0.02, 0.036, shelfD - 0.012, 3, 0.004),
    1.25
  );
  shelfHeights.forEach((sy) => {
    const board = new THREE.Mesh(boardGeo, oakShelfMat);
    board.position.y = sy;
    shelfGroup.add(board);
    [-shelfW / 2, shelfW / 2].forEach((sx) => {
      const rail = new THREE.Mesh(sideRailGeo, blackSteelMat);
      rail.position.set(sx, sy - 0.02, 0);
      shelfGroup.add(rail);
    });
    const backBar = new THREE.Mesh(backRailGeo, blackSteelMat);
    backBar.position.set(0, sy - 0.02, -shelfD / 2);
    shelfGroup.add(backBar);
  });

  // Middle Shelf Left: Hardcover Art Books (Theme Accent Book Gently Slides Forward on Hover!)
  const shelfBooks = new THREE.Group();
  shelfBooks.position.set(-0.37, 1.138, 0.02);
  shelfGroup.add(shelfBooks);

  let accentShelfBook: THREE.Group | null = null;
  [
    { x: -0.155, h: 0.245, w: 0.042, mat: bookLightMat, isAccent: false },
    { x: -0.106, h: 0.265, w: 0.045, mat: bookSandMat, isAccent: false },
    { x: -0.056, h: 0.222, w: 0.038, mat: bookDarkMat, isAccent: false },
    { x: -0.008, h: 0.252, w: 0.044, mat: bookLightMat, isAccent: false },
    { x: 0.042, h: 0.232, w: 0.04, mat: bookAccentMat, isAccent: true },
  ].forEach((b) => {
    const book = createHardcoverBook(b.w, b.h, 0.175, b.mat, bookPageMat);
    book.position.set(b.x, b.h / 2, 0);
    shelfBooks.add(book);
    if (b.isAccent) accentShelfBook = book;
  });

  const flatB1 = createHardcoverBook(0.036, 0.19, 0.155, bookLightMat, bookPageMat);
  flatB1.rotation.z = Math.PI / 2;
  flatB1.position.set(0.2, 0.018, 0.02);
  shelfBooks.add(flatB1);

  const flatB2 = createHardcoverBook(0.028, 0.165, 0.135, bookSandMat, bookPageMat);
  flatB2.rotation.z = Math.PI / 2;
  flatB2.position.set(0.195, 0.05, 0.016);
  flatB2.rotation.y = 0.08;
  shelfBooks.add(flatB2);

  if (accentShelfBook) {
    const ab = accentShelfBook as THREE.Group;
    activeTweensTargetList.push(ab.position, ab.rotation);
    registerHover(
      'shelfBooks',
      shelfBooks,
      () => {
        gsap.to(ab.position, { z: 0.048, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
        gsap.to(ab.rotation, { x: 0.06, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
      },
      () => {
        gsap.to(ab.position, { z: 0, duration: 0.45, ease: 'power2.inOut', overwrite: 'auto' });
        gsap.to(ab.rotation, { x: 0, duration: 0.45, ease: 'power2.inOut', overwrite: 'auto' });
      }
    );
  }

  // Middle Shelf Right: Theme Abstract Art Print Frame (Subtle Glance Tilt)
  const shelfArt = new THREE.Group();
  shelfArt.position.set(0.36, 1.138, -0.02);
  shelfArt.rotation.y = -0.06;
  shelfGroup.add(shelfArt);
  activeTweensTargetList.push(shelfArt.rotation);

  if (decor?.pictureFrame) {
    const sFrameMesh = cloneScannedPictureFrame(decor.pictureFrame, abstractArtTex, matteFrameMat);
    sFrameMesh.scale.setScalar(1.36);
    shelfArt.add(sFrameMesh);
  } else {
    const fallbackShelfFrame = new THREE.Mesh(
      new RoundedBoxGeometry(0.28, 0.34, 0.022, 3, 0.004),
      matteFrameMat
    );
    fallbackShelfFrame.position.y = 0.17;
    shelfArt.add(fallbackShelfFrame);
  }
  registerHover(
    'shelfArt',
    shelfArt,
    () => {
      gsap.to(shelfArt.rotation, { y: 0.04, x: -0.03, duration: 0.45, ease: 'power2.out', overwrite: 'auto' });
    },
    () => {
      gsap.to(shelfArt.rotation, { y: -0.06, x: 0, duration: 0.5, ease: 'power2.out', overwrite: 'auto' });
    }
  );

  // Top Shelf: Lush Studio-Cohesive Cascading Pothos (Soft Breeze Pendulum on Hover!)
  const shelfPlant = new THREE.Group();
  shelfPlant.position.set(-0.04, 1.558, 0.03);
  shelfGroup.add(shelfPlant);

  const spPotPts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.092, 0),
    new THREE.Vector2(0.114, 0.088),
    new THREE.Vector2(0.118, 0.16),
    new THREE.Vector2(0.108, 0.164),
  ];
  shelfPlant.add(new THREE.Mesh(new THREE.LatheGeometry(spPotPts, 32), ceramicCharcoalMat));

  const spSoil = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.106, 0.014, 20), soilMat);
  spSoil.position.y = 0.152;
  shelfPlant.add(spSoil);

  const pothosCrown = new THREE.Group();
  pothosCrown.position.y = 0.15;
  shelfPlant.add(pothosCrown);

  const heartLeafGeo = createCuppedHeartLeafGeometry(0.095, 0.112);

  // Dense organic dome crown of 30 curved heart-shaped pothos leaves on fine arching petioles!
  for (let i = 0; i < 30; i++) {
    const goldenAng = i * 2.39996; // phyllotaxis golden angle for 100% natural botanical distribution!
    const ring = Math.sqrt((i + 0.5) / 30);
    const r = ring * 0.135;
    const h = 0.02 + (1 - ring * 0.65) * 0.135 + Math.sin(i * 1.9) * 0.018;

    const stemEnd = new THREE.Vector3(Math.cos(goldenAng) * r, h, Math.sin(goldenAng) * r);
    const stemCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(Math.cos(goldenAng) * r * 0.25, 0, Math.sin(goldenAng) * r * 0.25),
      new THREE.Vector3(stemEnd.x * 0.6, h * 0.72, stemEnd.z * 0.6),
      stemEnd
    );
    pothosCrown.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 6, 0.0024, 5, false), stemMat));

    const mat = i % 3 === 0 ? pothosBrightMat : i % 3 === 1 ? pothosRichMat : pothosDeepMat;
    const lf = new THREE.Mesh(heartLeafGeo, mat);
    lf.position.copy(stemEnd);
    lf.scale.setScalar(0.84 + (1 - ring * 0.35) * 0.36);
    lf.rotation.set(0.35 + ring * 0.75, goldenAng + Math.PI * 0.5, Math.sin(i * 2.1) * 0.22);
    pothosCrown.add(lf);
  }

  // 7 lush cascading hanging vines trailing gracefully down past the middle shelf
  const hangingVines: THREE.Group[] = [];
  const vineConfigs = [
    { x: -0.1, z: 0.095, len: 0.44, sway: -0.028 },
    { x: -0.052, z: 0.114, len: 0.58, sway: 0.024 },
    { x: -0.006, z: 0.122, len: 0.66, sway: -0.02 },
    { x: 0.042, z: 0.114, len: 0.52, sway: 0.028 },
    { x: 0.086, z: 0.098, len: 0.4, sway: -0.022 },
    { x: -0.026, z: 0.105, len: 0.48, sway: 0.018 },
    { x: 0.062, z: 0.108, len: 0.46, sway: -0.018 },
  ];

  vineConfigs.forEach((vc, vi) => {
    const vine = new THREE.Group();
    vine.position.set(vc.x, 0.035, vc.z);
    pothosCrown.add(vine);
    hangingVines.push(vine);

    const vCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, -0.02),
      new THREE.Vector3(vc.sway, -vc.len * 0.28, 0.052),
      new THREE.Vector3(-vc.sway * 0.8, -vc.len * 0.65, 0.036),
      new THREE.Vector3(vc.sway * 0.4, -vc.len, 0.048),
    ]);
    vine.add(new THREE.Mesh(new THREE.TubeGeometry(vCurve, 16, 0.003, 6, false), stemMat));

    const leafCount = Math.max(6, Math.round(vc.len * 15));
    for (let k = 1; k <= leafCount; k++) {
      const t = k / leafCount;
      const pt = vCurve.getPoint(t);
      const mat = (k + vi) % 3 === 0 ? pothosBrightMat : (k + vi) % 2 === 0 ? pothosRichMat : pothosDeepMat;
      const lf = new THREE.Mesh(heartLeafGeo, mat);
      const sizeScale = (0.98 - t * 0.34) * (0.85 + ((vi + k) % 3) * 0.1);
      lf.scale.setScalar(sizeScale);
      const side = k % 2 === 0 ? 1 : -1;
      lf.position.set(pt.x + side * 0.024, pt.y, pt.z + 0.008);
      lf.rotation.set(0.32 + (k % 3) * 0.16, side * 0.56 + (vi % 2) * 0.18, side * 0.26);
      vine.add(lf);
    }
  });

  const shelfBreeze = { intensity: 0 };
  activeTweensTargetList.push(shelfBreeze);
  registerHover(
    'shelfPlant',
    shelfPlant,
    () => {
      gsap.to(shelfBreeze, { intensity: 1, duration: 0.45, ease: 'power2.out', overwrite: 'auto' });
    },
    () => {
      gsap.to(shelfBreeze, { intensity: 0, duration: 1.0, ease: 'power2.out', overwrite: 'auto' });
    }
  );

  // Top Shelf Right: Sleek Studio Sitting Black Cat (Curious Natural Head-Tilt, Ear Perk & Tail Swish!)
  const blackCatRig = createSculptedStudioBlackCat(blackCatCoatMat, blackCatInnerEarMat, blackCatEyeMat);
  blackCatRig.group.position.set(0.41, 1.558, 0.04);
  blackCatRig.group.rotation.y = -0.22;
  shelfGroup.add(blackCatRig.group);
  activeTweensTargetList.push(blackCatRig.head.rotation, blackCatRig.tail.rotation);
  blackCatRig.ears.forEach((e) => activeTweensTargetList.push(e.rotation));

  registerHover(
    'blackCat',
    blackCatRig.group,
    () => {
      gsap.to(blackCatRig.head.rotation, {
        y: 0.22,
        z: 0.18,
        x: -0.09,
        duration: 0.45,
        ease: 'power3.out',
        overwrite: 'auto',
      });
      blackCatRig.ears.forEach((e, idx) => {
        gsap.to(e.rotation, {
          x: 0.28,
          duration: 0.24,
          delay: idx * 0.06,
          yoyo: true,
          repeat: 1,
          ease: 'sine.inOut',
        });
      });
      gsap.to(blackCatRig.tail.rotation, {
        y: 0.28,
        duration: 0.55,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    },
    () => {
      gsap.to(blackCatRig.head.rotation, {
        y: 0,
        z: 0,
        x: 0,
        duration: 0.55,
        ease: 'power2.out',
        overwrite: 'auto',
      });
      gsap.to(blackCatRig.tail.rotation, {
        y: 0,
        duration: 0.65,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    }
  );

  // =========================================================================
  // 5. TAILORED BEIGE LINEN SOFA + PLUSH WRINKLED PILLOWS + COZY KNIT THROW
  // =========================================================================
  const sofa = new THREE.Group();
  sofa.position.set(0.88, rugY, -0.02);
  sofa.rotation.y = -0.34;
  root.add(sofa);
  addContactAO(sofa, 0, 0.002, 0.02, 1.84, 1.12);

  [
    [-0.66, -0.33],
    [0.66, -0.33],
    [-0.66, 0.33],
    [0.66, 0.33],
  ].forEach(([lx, lz]) => {
    const sLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.013, 0.165, 18), walnutMat);
    sLeg.position.set(lx, 0.082, lz);
    sLeg.rotation.z = lx > 0 ? 0.09 : -0.09;
    sLeg.rotation.x = lz > 0 ? 0.04 : -0.04;
    sofa.add(sLeg);
  });

  const sofaDeck = new THREE.Mesh(
    applyWorldBoxUVs(new RoundedBoxGeometry(1.52, 0.13, 0.84, 6, 0.026), 1.35),
    sofaLinenMat
  );
  sofaDeck.position.set(0, 0.215, 0);
  sofa.add(sofaDeck);

  [-0.312, 0.312].forEach((cx) => {
    const c = new THREE.Mesh(createTailoredCushionGeometry(0.618, 0.168, 0.79, 0.13), sofaLinenMat);
    c.position.set(cx, 0.358, 0.035);
    sofa.add(c);

    const piping = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.56, 4, 8), sofaPipingMat);
    piping.rotation.z = Math.PI / 2;
    piping.position.set(cx, 0.434, 0.415);
    sofa.add(piping);
  });

  const sofaBackPanel = new THREE.Mesh(
    applyWorldBoxUVs(new RoundedBoxGeometry(1.52, 0.56, 0.1, 5, 0.028), 1.35),
    sofaLinenMat
  );
  sofaBackPanel.position.set(0, 0.54, -0.37);
  sofa.add(sofaBackPanel);

  [-0.315, 0.315].forEach((cx) => {
    const bc = new THREE.Mesh(createTailoredCushionGeometry(0.625, 0.48, 0.19, 0.11), sofaLinenMat);
    bc.position.set(cx, 0.65, -0.25);
    bc.rotation.x = -0.1;
    sofa.add(bc);
  });

  [-0.692, 0.692].forEach((ax) => {
    const arm = new THREE.Mesh(createTailoredCushionGeometry(0.155, 0.45, 0.84, 0.06), sofaLinenMat);
    arm.position.set(ax, 0.42, 0);
    sofa.add(arm);
  });

  // Cream linen bolster tucked behind left arm
  const bolsterPillow = new THREE.Mesh(createFallbackPillowGeometry(0.32, 0.33, 0.11), sofaLinenMat);
  bolsterPillow.position.set(-0.52, 0.58, -0.12);
  bolsterPillow.rotation.set(-0.16, 0.55, 0.12);
  sofa.add(bolsterPillow);

  // Real Wrinkled Theme Velvet Pillow (Soft Down-Feather Squish & Cozy Settle — Stays Nested!)
  const accentPillowGroup = new THREE.Group();
  accentPillowGroup.position.set(-0.42, 0.435, -0.05);
  accentPillowGroup.rotation.set(-0.1, 0.34, 0.05);
  sofa.add(accentPillowGroup);
  activeTweensTargetList.push(accentPillowGroup.scale, accentPillowGroup.rotation);

  if (decor?.pillow1) {
    const p1 = cloneScannedPillow(decor.pillow1, accentVelvetMat);
    p1.scale.setScalar(0.86);
    accentPillowGroup.add(p1);
  } else {
    const p1fb = new THREE.Mesh(createFallbackPillowGeometry(0.38, 0.37, 0.145), accentVelvetMat);
    p1fb.position.y = 0.18;
    accentPillowGroup.add(p1fb);
  }
  registerHover(
    'accentPillow',
    accentPillowGroup,
    () => {
      gsap.to(accentPillowGroup.scale, { x: 1.03, y: 0.96, z: 1.03, duration: 0.38, ease: 'power2.out', overwrite: 'auto' });
      gsap.to(accentPillowGroup.rotation, { z: 0.11, duration: 0.42, ease: 'power2.out', overwrite: 'auto' });
    },
    () => {
      gsap.to(accentPillowGroup.scale, { x: 1, y: 1, z: 1, duration: 0.55, ease: 'elastic.out(1, 0.6)', overwrite: 'auto' });
      gsap.to(accentPillowGroup.rotation, { z: 0.05, duration: 0.5, ease: 'power2.out', overwrite: 'auto' });
    }
  );

  // Real Wrinkled Moroccan Diamond Linen Pillow (Soft Tactile Cushion Settle!)
  const geoPillowGroup = new THREE.Group();
  geoPillowGroup.position.set(-0.14, 0.435, 0.01);
  geoPillowGroup.rotation.set(-0.08, -0.18, -0.04);
  sofa.add(geoPillowGroup);
  activeTweensTargetList.push(geoPillowGroup.scale, geoPillowGroup.rotation);

  if (decor?.pillow2) {
    const p2 = cloneScannedPillow(decor.pillow2, diamondPillowMat);
    p2.scale.setScalar(0.84);
    geoPillowGroup.add(p2);
  } else {
    const p2fb = new THREE.Mesh(createFallbackPillowGeometry(0.37, 0.36, 0.14), diamondPillowMat);
    p2fb.position.y = 0.175;
    geoPillowGroup.add(p2fb);
  }
  registerHover(
    'geoPillow',
    geoPillowGroup,
    () => {
      gsap.to(geoPillowGroup.scale, { x: 1.03, y: 0.96, z: 1.03, duration: 0.38, ease: 'power2.out', overwrite: 'auto' });
      gsap.to(geoPillowGroup.rotation, { z: -0.1, duration: 0.42, ease: 'power2.out', overwrite: 'auto' });
    },
    () => {
      gsap.to(geoPillowGroup.scale, { x: 1, y: 1, z: 1, duration: 0.55, ease: 'elastic.out(1, 0.6)', overwrite: 'auto' });
      gsap.to(geoPillowGroup.rotation, { z: -0.04, duration: 0.5, ease: 'power2.out', overwrite: 'auto' });
    }
  );

  // Deeply Pleated Knitted Throw Blanket (Delicate Fringe Breeze Sway — Never Floats!)
  const throwGroup = new THREE.Group();
  sofa.add(throwGroup);
  throwGroup.add(new THREE.Mesh(createReferenceThrowBlanket(), accentThrowMat));

  const throwTassels: { mesh: THREE.Mesh; baseZ: number }[] = [];
  const tasselGeo = new THREE.CapsuleGeometry(0.0046, 0.042, 6, 10);
  for (let f = 0; f < 11; f++) {
    const fz = -0.24 + (f / 10) * 0.56;
    const baseZ = (f % 2 === 0 ? 1 : -1) * 0.07;
    const tassel = new THREE.Mesh(tasselGeo, accentThrowMat);
    tassel.position.set(0.815 + Math.sin(f * 1.3) * 0.012, 0.085, fz + 0.14);
    tassel.rotation.z = baseZ;
    throwGroup.add(tassel);
    throwTassels.push({ mesh: tassel, baseZ });
    activeTweensTargetList.push(tassel.rotation);
  }

  registerHover(
    'throwBlanket',
    throwGroup,
    () => {
      throwTassels.forEach((t, idx) => {
        gsap.to(t.mesh.rotation, {
          z: t.baseZ + 0.16,
          duration: 0.5,
          delay: idx * 0.02,
          ease: 'sine.inOut',
          yoyo: true,
          repeat: 1,
        });
      });
    },
    () => {
      throwTassels.forEach((t) => {
        gsap.to(t.mesh.rotation, { z: t.baseZ, duration: 0.4, ease: 'power2.out', overwrite: 'auto' });
      });
    }
  );

  // =========================================================================
  // 6. SLEEK ROUND HONEY-OAK COFFEE TABLE + COHESIVE PLANT + HARDCOVER BOOKS
  // =========================================================================
  const coffeeTable = new THREE.Group();
  coffeeTable.position.set(0.04, rugY, 0.56);
  root.add(coffeeTable);
  addContactAO(coffeeTable, 0, 0.002, 0, 1.24, 1.12);

  const ctTop = new THREE.Mesh(createRoundTabletopGeometry(0.56, 0.036), oakMat);
  ctTop.position.y = 0.252;
  coffeeTable.add(ctTop);

  [0.52, Math.PI / 2 + 0.52, Math.PI + 0.52, (Math.PI * 3) / 2 + 0.52].forEach((ang) => {
    const ctLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.013, 0.248, 18), oakMat);
    ctLeg.position.set(Math.cos(ang) * 0.34, 0.124, Math.sin(ang) * 0.34);
    ctLeg.rotation.z = -Math.cos(ang) * 0.13;
    ctLeg.rotation.x = Math.sin(ang) * 0.13;
    coffeeTable.add(ctLeg);
  });

  // Compact Bushy Green Plant in White Ceramic Pot (Cohesive Glossy Heart Leaves — Gentle Rustle!)
  const ctSurfaceY = 0.27;
  const tablePlant = new THREE.Group();
  tablePlant.position.set(-0.22, ctSurfaceY, 0.03);
  coffeeTable.add(tablePlant);

  const tpPotPts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.068, 0),
    new THREE.Vector2(0.09, 0.065),
    new THREE.Vector2(0.09, 0.128),
    new THREE.Vector2(0.082, 0.132),
  ];
  tablePlant.add(new THREE.Mesh(new THREE.LatheGeometry(tpPotPts, 32), ceramicCreamMat));

  const tpSoil = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.012, 20), soilMat);
  tpSoil.position.y = 0.122;
  tablePlant.add(tpSoil);

  const tpCrown = new THREE.Group();
  tpCrown.position.y = 0.12;
  tablePlant.add(tpCrown);

  // Dense natural rounded phyllotaxis dome of 26 fresh green heart leaves
  for (let i = 0; i < 26; i++) {
    const ang = i * 2.39996;
    const ring = Math.sqrt((i + 0.5) / 26);
    const r = ring * 0.11;
    const h = 0.015 + (1 - ring * 0.6) * 0.092 + Math.sin(i * 1.7) * 0.012;
    const mat = i % 3 === 0 ? pothosBrightMat : i % 3 === 1 ? pothosRichMat : pothosDeepMat;
    const lf = new THREE.Mesh(heartLeafGeo, mat);
    lf.position.set(Math.cos(ang) * r, h, Math.sin(ang) * r);
    lf.scale.setScalar(0.62 + (1 - ring * 0.3) * 0.24);
    lf.rotation.set(0.45 + ring * 0.72, ang + Math.PI * 0.5, Math.sin(i * 2.3) * 0.18);
    tpCrown.add(lf);
  }

  // 4 delicate leafy tips spilling gently over the front-left rim of the white ceramic pot
  [
    { a: 1.75, len: 0.13 },
    { a: 2.25, len: 0.16 },
    { a: 2.75, len: 0.14 },
    { a: 3.25, len: 0.11 },
  ].forEach((tr, ti) => {
    const tCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(tr.a) * 0.055, 0.018, Math.sin(tr.a) * 0.055),
      new THREE.Vector3(Math.cos(tr.a) * 0.11, -tr.len * 0.36, Math.sin(tr.a) * 0.11),
      new THREE.Vector3(Math.cos(tr.a) * 0.125, -tr.len, Math.sin(tr.a) * 0.125),
    ]);
    tpCrown.add(new THREE.Mesh(new THREE.TubeGeometry(tCurve, 10, 0.0022, 6, false), stemMat));
    for (let k = 1; k <= 3; k++) {
      const pt = tCurve.getPoint(k / 3);
      const lf = new THREE.Mesh(heartLeafGeo, (k + ti) % 2 === 0 ? pothosBrightMat : pothosRichMat);
      lf.scale.setScalar(0.56 - k * 0.06);
      lf.position.copy(pt);
      lf.rotation.set(0.52, tr.a + (k % 2 === 0 ? 0.5 : -0.5), 0.24);
      tpCrown.add(lf);
    }
  });

  const tableBreeze = { intensity: 0 };
  activeTweensTargetList.push(tableBreeze);
  registerHover(
    'tablePlant',
    tablePlant,
    () => {
      gsap.to(tableBreeze, { intensity: 1, duration: 0.4, ease: 'power2.out', overwrite: 'auto' });
    },
    () => {
      gsap.to(tableBreeze, { intensity: 0, duration: 0.9, ease: 'power2.out', overwrite: 'auto' });
    }
  );

  // Stacked Hardcover Coffee Table Books (Natural Horizontal Slide & Slight Fan — Stays Grounded!)
  const tableBooks = new THREE.Group();
  tableBooks.position.set(0.2, ctSurfaceY, 0.05);
  coffeeTable.add(tableBooks);

  const tbBottom = createHardcoverBook(0.036, 0.29, 0.21, bookLightMat, bookPageMat);
  tbBottom.rotation.set(0, 0.16, Math.PI / 2);
  tbBottom.position.set(0, 0.018, 0);
  tableBooks.add(tbBottom);

  const tbTop = createHardcoverBook(0.032, 0.265, 0.19, bookDarkMat, bookPageMat);
  tbTop.rotation.set(0, 0.08, Math.PI / 2);
  tbTop.position.set(0.01, 0.052, -0.008);
  tableBooks.add(tbTop);
  activeTweensTargetList.push(tbTop.position, tbTop.rotation);

  registerHover(
    'tableBooks',
    tableBooks,
    () => {
      gsap.to(tbTop.position, { x: 0.032, z: 0.01, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
      gsap.to(tbTop.rotation, { y: 0.18, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
    },
    () => {
      gsap.to(tbTop.position, { x: 0.01, z: -0.008, duration: 0.48, ease: 'power2.inOut', overwrite: 'auto' });
      gsap.to(tbTop.rotation, { y: 0.08, duration: 0.48, ease: 'power2.inOut', overwrite: 'auto' });
    }
  );

  // =========================================================================
  // 7. SUBTLE THEME-TINTED AMBIENT DUST MOTES
  // =========================================================================
  const moteCount = 12;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds: { x: number; y: number; z: number; phase: number; speed: number }[] = [];
  for (let i = 0; i < moteCount; i++) {
    const sx = -1.25 + (((i * 73) % 100) / 100) * 2.8;
    const sy = 0.35 + (((i * 41) % 100) / 100) * 1.45;
    const sz = -0.7 + (((i * 59) % 100) / 100) * 1.3;
    moteSeeds.push({ x: sx, y: sy, z: sz, phase: i * 1.3, speed: 0.36 + (i % 4) * 0.11 });
    motePositions[i * 3] = sx;
    motePositions[i * 3 + 1] = sy;
    motePositions[i * 3 + 2] = sz;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: makeSheenTint(gradientEnd),
    ...(bokehTex ? { map: bokehTex } : {}),
    size: 0.056,
    transparent: true,
    opacity: darkMode ? 0.34 : 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const studioMotes = new THREE.Points(moteGeo, moteMat);
  root.add(studioMotes);

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj !== shadowFloor) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  rug.castShadow = false;
  shadowFloor.castShadow = false;

  const anim: RoomAnimationHandle = {
    hoverReactions,
    hoverMeshes,
    update(time: number, reduced: boolean) {
      if (reduced) {
        studioMotes.visible = false;
        return;
      }
      studioMotes.visible = true;

      // Natural staggered breeze through tropical stems & leaves (smooth ambient + responsive hover rustle!)
      const tallAmp = 0.009 + tallBreeze.intensity * 0.036;
      const tallFreq = 0.78 + tallBreeze.intensity * 2.1;
      tallLeafBranches.forEach(({ group, phase }) => {
        group.rotation.z = Math.sin(time * tallFreq + phase) * tallAmp;
        group.rotation.x = Math.cos(time * (tallFreq * 0.76) + phase) * (tallAmp * 0.65);
      });

      // Gentle pendulum breeze on hanging shelf pothos vines
      const shelfAmp = 0.014 + shelfBreeze.intensity * 0.058;
      const shelfFreq = 0.95 + shelfBreeze.intensity * 2.2;
      hangingVines.forEach((v, idx) => {
        v.rotation.z = Math.sin(time * shelfFreq + idx * 0.75) * shelfAmp;
      });

      // Delicate leaf rustle on coffee table plant
      const tableAmp = 0.008 + tableBreeze.intensity * 0.04;
      const tableFreq = 1.0 + tableBreeze.intensity * 2.6;
      tpCrown.rotation.z = Math.sin(time * tableFreq) * tableAmp;
      tpCrown.rotation.x = Math.cos(time * tableFreq * 0.85) * (tableAmp * 0.65);

      // Subtle living warm filament pulse on the mushroom lamp
      lampLight.intensity = lampBaseIntensity + lampState.boost + Math.sin(time * 1.25) * 0.06;

      // Calm floating dust motes
      const attr = moteGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        const s = moteSeeds[i];
        attr.setXYZ(
          i,
          s.x + Math.sin(time * s.speed + s.phase) * 0.048,
          s.y + Math.cos(time * (s.speed * 0.8) + s.phase) * 0.042,
          s.z + Math.sin(time * (s.speed * 0.6) + s.phase * 1.2) * 0.036
        );
      }
      attr.needsUpdate = true;
    },
    disposeTweens() {
      activeTweensTargetList.forEach((t) => gsap.killTweensOf(t));
    },
  };

  return { root, anim };
}

export const HeroRoom3D: React.FC<HeroRoom3DProps> = React.memo(
  ({
    accentColor,
    gradientStart = '#00C7BE',
    gradientEnd = '#007AFF',
    darkMode = true,
    className = '',
  }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const pivotRef = useRef<THREE.Group | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const animRef = useRef<RoomAnimationHandle | null>(null);
    const envRef = useRef<{
      pmrem: THREE.PMREMGenerator;
      envRT: THREE.WebGLRenderTarget | null;
      hemi: THREE.HemisphereLight;
      key: THREE.DirectionalLight;
      rim: THREE.DirectionalLight;
      fill: THREE.DirectionalLight;
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
    } | null>(null);

    const startTimeRef = useRef<number>(performance.now());
    const hoveredIdRef = useRef<string | null>(null);
    const [hoveringObject, setHoveringObject] = useState(false);
    const [decorAssets, setDecorAssets] = useState<LoadedDecorAssets | null>(null);
    const parallaxRef = useRef({ rotY: -0.03, rotX: 0.01 });

    useEffect(() => {
      let active = true;
      loadDecorAssets()
        .then((assets) => {
          if (active) setDecorAssets(assets);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, []);

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        });
      } catch {
        return;
      }

      const w = container.clientWidth || 720;
      const h = container.clientHeight || 360;
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);

      // Balanced cozy architectural studio lighting (warm soft key + gentle hemisphere + subtle theme rim!)
      const hemi = new THREE.HemisphereLight(0xf6efe4, 0x1a1c20, 0.72);
      scene.add(hemi);

      const key = new THREE.DirectionalLight(0xfff1dc, 1.95);
      key.position.set(-2.3, 4.4, 4.0);
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.camera.left = -2.8;
      key.shadow.camera.right = 2.8;
      key.shadow.camera.top = 2.6;
      key.shadow.camera.bottom = -1.6;
      key.shadow.normalBias = 0.024;
      key.shadow.bias = -0.00018;
      key.shadow.radius = 4.2;
      scene.add(key);

      const rim = new THREE.DirectionalLight(0x00c7be, 1.38);
      rim.position.set(3.2, 3.0, -3.5);
      scene.add(rim);

      const fill = new THREE.DirectionalLight(0xeef5ff, 0.48);
      fill.position.set(3.8, 2.2, 3.8);
      scene.add(fill);

      envRef.current = { pmrem, envRT: null, hemi, key, rim, fill, renderer, scene };

      const pivot = new THREE.Group();
      pivot.position.set(0.08, -0.82, 0);
      pivot.rotation.set(0.01, -0.03, 0);
      pivotRef.current = pivot;
      scene.add(pivot);

      const camera = new THREE.PerspectiveCamera(28, w / h, 0.1, 40);
      cameraRef.current = camera;
      const fitCamera = () => {
        const aspect = Math.max(1.25, camera.aspect);
        const distance = Math.max(4.2, 6.25 / (2 * Math.tan(THREE.MathUtils.degToRad(14)) * aspect));
        camera.position.set(-0.06, 0.15 + distance * 0.062, distance);
        camera.lookAt(0.14, -0.06, -0.14);
        camera.updateProjectionMatrix();
      };
      fitCamera();

      const quickRotY = gsap.quickTo(parallaxRef.current, 'rotY', {
        duration: 0.9,
        ease: 'power3.out',
      });
      const quickRotX = gsap.quickTo(parallaxRef.current, 'rotX', {
        duration: 0.9,
        ease: 'power3.out',
      });

      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();

      const resolveHoverId = (hits: THREE.Intersection[]): string | null => {
        const priority = [
          'blackCat',
          'lamp',
          'diffuser',
          'framedArt',
          'shelfArt',
          'shelfBooks',
          'shelfPlant',
          'tablePlant',
          'tableBooks',
          'accentPillow',
          'geoPillow',
          'throwBlanket',
          'tallPlant',
          'credenza',
        ];
        const found = new Set<string>();
        for (const hit of hits) {
          let cur: THREE.Object3D | null = hit.object;
          while (cur) {
            if (typeof cur.userData?.hoverId === 'string') {
              found.add(cur.userData.hoverId);
              break;
            }
            cur = cur.parent;
          }
        }
        for (const id of priority) {
          if (found.has(id)) return id;
        }
        return null;
      };

      const setHoveredObject = (nextId: string | null) => {
        const prevId = hoveredIdRef.current;
        if (prevId === nextId) return;
        hoveredIdRef.current = nextId;
        setHoveringObject(nextId !== null);

        const currentAnim = animRef.current;
        if (!currentAnim) return;

        if (prevId) currentAnim.hoverReactions.get(prevId)?.onLeave();
        if (nextId) currentAnim.hoverReactions.get(nextId)?.onEnter();
      };

      let rafId: number | null = null;
      let visible = true;
      const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
      startTimeRef.current = performance.now();

      const animate = () => {
        rafId = null;
        if (!visible || document.hidden) return;

        const time = (performance.now() - startTimeRef.current) / 1000;
        const reduced = motionPreference.matches;
        const idle = !reduced;

        pivot.rotation.y = parallaxRef.current.rotY + (idle ? Math.sin(time * 0.28) * 0.01 : 0);
        pivot.rotation.x = parallaxRef.current.rotX;

        animRef.current?.update(time, reduced);
        renderer.render(scene, camera);

        if (idle) {
          rafId = requestAnimationFrame(animate);
        }
      };

      const scheduleRender = () => {
        if (rafId === null) {
          rafId = requestAnimationFrame(animate);
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (motionPreference.matches) return;
        const rect = container.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        // Subtle, calm architectural parallax (feels grounded & cinematic)
        quickRotY(-0.03 + nx * 0.055);
        quickRotX(0.01 + ny * 0.018);

        if (animRef.current && cameraRef.current) {
          pointerNdc.x = nx;
          pointerNdc.y = -ny;
          raycaster.setFromCamera(pointerNdc, cameraRef.current);
          const hits = raycaster.intersectObjects(animRef.current.hoverMeshes, true);
          setHoveredObject(resolveHoverId(hits));
        }
        scheduleRender();
      };

      const onPointerLeave = () => {
        quickRotY(-0.03);
        quickRotX(0.01);
        setHoveredObject(null);
        scheduleRender();
      };

      container.addEventListener('pointermove', onPointerMove, { passive: true });
      container.addEventListener('pointerleave', onPointerLeave);

      const resizeObserver = new ResizeObserver(() => {
        const rw = container.clientWidth || 720;
        const rh = container.clientHeight || 360;
        camera.aspect = rw / rh;
        fitCamera();
        renderer.setSize(rw, rh);
        scheduleRender();
      });
      resizeObserver.observe(container);

      const visibilityObserver = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) scheduleRender();
      });
      visibilityObserver.observe(container);

      const resume = () => {
        if (!document.hidden) scheduleRender();
      };
      document.addEventListener('visibilitychange', resume);
      motionPreference.addEventListener('change', scheduleRender);

      scheduleRender();

      return () => {
        if (rafId !== null) cancelAnimationFrame(rafId);
        animRef.current?.disposeTweens();
        gsap.killTweensOf(parallaxRef.current);
        resizeObserver.disconnect();
        visibilityObserver.disconnect();
        document.removeEventListener('visibilitychange', resume);
        motionPreference.removeEventListener('change', scheduleRender);
        container.removeEventListener('pointermove', onPointerMove);
        container.removeEventListener('pointerleave', onPointerLeave);
        disposeRoom(pivot);
        envRef.current?.envRT?.dispose();
        pmrem.dispose();
        key.shadow.map?.dispose();
        renderer.dispose();
        pivotRef.current = null;
        cameraRef.current = null;
        animRef.current = null;
        envRef.current = null;
        container.innerHTML = '';
      };
    }, []);

    // Rebuild room & custom cozy studio softbox IBL smoothly whenever theme or decor changes
    useEffect(() => {
      const pivot = pivotRef.current;
      const env = envRef.current;
      if (!pivot || !env) return;

      hoveredIdRef.current = null;
      setHoveringObject(false);
      animRef.current?.disposeTweens();

      while (pivot.children.length > 0) {
        const old = pivot.children[0];
        disposeRoom(old);
        pivot.remove(old);
      }

      // Regenerate custom warm studio softbox IBL matched to Dark/Light mode & active theme gradient
      env.envRT?.dispose();
      const nextEnv = createCozyStudioEnvironment(env.pmrem, gradientStart, darkMode);
      env.envRT = nextEnv;
      env.scene.environment = nextEnv.texture;
      env.scene.environmentIntensity = darkMode ? 0.72 : 0.88;

      env.rim.color.set(gradientStart);
      env.rim.intensity = darkMode ? 1.38 : 0.72;
      env.hemi.color.set(darkMode ? 0xf6efe4 : 0xffffff);
      env.hemi.groundColor.set(darkMode ? 0x161a1f : 0xcfc7bc);
      env.hemi.intensity = darkMode ? 0.74 : 1.28;
      env.key.intensity = darkMode ? 1.98 : 1.82;
      env.fill.intensity = darkMode ? 0.48 : 0.82;
      env.renderer.toneMappingExposure = darkMode ? 1.06 : 1.05;

      const { root, anim } = buildCohesiveLivingRoom(
        accentColor,
        gradientStart,
        gradientEnd,
        darkMode,
        decorAssets
      );
      animRef.current = anim;
      pivot.add(root);

      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        gsap.fromTo(
          root.scale,
          { x: 0.985, y: 0.985, z: 0.985 },
          { x: 1, y: 1, z: 1, duration: 0.4, ease: 'power2.out' }
        );
      }
    }, [accentColor, gradientStart, gradientEnd, darkMode, decorAssets]);

    return (
      <div className={`relative flex items-center justify-center ${className}`}>
        <div
          ref={containerRef}
          className={`relative z-10 h-full w-full select-none ${hoveringObject ? 'cursor-pointer' : 'cursor-default'}`}
        />
      </div>
    );
  }
);
