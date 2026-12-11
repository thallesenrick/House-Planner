import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CAT_TIMING, createRoomCat } from './roomCat';
import { disposeRoom, roomTexture } from './roomTextures';

interface HeroRoom3DProps {
  accentColor: string;
  gradientStart?: string;
  gradientEnd?: string;
  className?: string;
}

interface RoomAnimationHandle {
  catHitTargets: THREE.Object3D[];
  update: (time: number, reduced: boolean, wakeElapsed: number | null, petPulse: number) => void;
}

function makeMat(
  color: string | number | THREE.Color,
  roughness = 0.74,
  metalness = 0.05,
  extra?: Partial<THREE.MeshStandardMaterialParameters>
) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extra,
  });
}

function mixColors(hexA: string | number, hexB: string | number, ratio: number): THREE.Color {
  return new THREE.Color(hexA).lerp(new THREE.Color(hexB), ratio);
}

/** Creates a sculpted botanical leaf blade geometry. */
function createLeafGeometry(width: number, length: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 0.65, length * 0.18, width * 0.72, length * 0.68, 0, length);
  shape.bezierCurveTo(-width * 0.72, length * 0.68, -width * 0.65, length * 0.18, 0, 0);

  const geo = new THREE.ShapeGeometry(shape, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = y / length;
    const arch = Math.sin(t * Math.PI) * length * 0.15 - t * t * length * 0.13;
    const cup = Math.abs(x) * 0.2;
    pos.setZ(i, arch + cup);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Cozy modern lounge vignette tinted harmoniously in the active accent gradient:
 * Soft fluted acoustic backdrop with indirect accent glow, warm pearl bouclé chair,
 * twin gradient pillows, glowing opal mushroom lamp, botanical plant, and interactive cat.
 */
function buildCozyAccentLounge(
  accentColor: string,
  gradientStart: string,
  gradientEnd: string
): { root: THREE.Group; anim: RoomAnimationHandle } {
  const root = new THREE.Group();

  const linenTex = roomTexture('linen');
  const rugTex = roomTexture('rug');
  const plasterTex = roomTexture('plaster');

  // Harmonized cozy palette blended softly with the user's chosen gradient
  const warmIvory = new THREE.Color(0xfcf8f2);
  const softAccentWash = mixColors(0xfbf8f4, gradientStart, 0.08);
  const softEndWash = mixColors(0xfaf6f0, gradientEnd, 0.14);
  const rugTone = mixColors(0xf5f0e8, gradientEnd, 0.1);
  const rugBandTone = mixColors(0xe8dfd4, gradientStart, 0.22);
  const screenTone = mixColors(0xf6f1ea, gradientStart, 0.06);
  const throwTone = mixColors(0xf0e9e0, gradientEnd, 0.22);

  const plinthMat = makeMat(softAccentWash, 0.48, 0.05, plasterTex ? { map: plasterTex, bumpMap: plasterTex, bumpScale: 0.006 } : undefined);
  const champagneMat = makeMat(0xd9c2a3, 0.3, 0.68);
  const brushedBronzeMat = makeMat(0xb89c7c, 0.34, 0.62);

  const screenMat = makeMat(screenTone, 0.86, 0.02, plasterTex ? { map: plasterTex, bumpMap: plasterTex, bumpScale: 0.008 } : undefined);
  const screenAccentMat = new THREE.MeshStandardMaterial({
    color: gradientStart,
    emissive: gradientEnd,
    emissiveIntensity: 0.36,
    roughness: 0.45,
    metalness: 0.05,
  });

  const boucleWarm = makeMat(
    warmIvory,
    0.9,
    0.01,
    linenTex ? { map: linenTex, bumpMap: linenTex, bumpScale: 0.012 } : undefined
  );
  const boucleCream = makeMat(
    softEndWash,
    0.92,
    0.01,
    linenTex ? { map: linenTex, bumpMap: linenTex, bumpScale: 0.012 } : undefined
  );
  const throwMat = makeMat(
    throwTone,
    0.94,
    0.01,
    linenTex ? { map: linenTex, bumpMap: linenTex, bumpScale: 0.016 } : undefined
  );
  const pillowStartMat = makeMat(
    gradientStart,
    0.72,
    0.05,
    linenTex ? { map: linenTex, bumpMap: linenTex, bumpScale: 0.01 } : undefined
  );
  const pillowEndMat = makeMat(
    gradientEnd,
    0.74,
    0.04,
    linenTex ? { map: linenTex, bumpMap: linenTex, bumpScale: 0.01 } : undefined
  );
  const stitchMat = makeMat(mixColors(0xd8cfc2, accentColor, 0.14), 0.92, 0.01);

  const rugMainMat = makeMat(
    rugTone,
    0.95,
    0.01,
    rugTex ? { map: rugTex, bumpMap: rugTex, bumpScale: 0.02 } : undefined
  );
  const rugBandMat = makeMat(rugBandTone, 0.92, 0.01);

  const smokedTableMat = new THREE.MeshPhysicalMaterial({
    color: mixColors(0xf9f5ef, gradientEnd, 0.12),
    roughness: 0.18,
    metalness: 0.04,
    transmission: 0.45,
    thickness: 0.12,
    transparent: true,
    opacity: 0.82,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  const ceramicPotMat = makeMat(mixColors(0xf9f6f0, gradientStart, 0.12), 0.42, 0.04);
  const soilMat = makeMat(0x45352a, 0.96, 0.01);
  const leafDark = makeMat(0x216e4e, 0.46, 0.04, { side: THREE.DoubleSide });
  const leafMid = makeMat(0x318c62, 0.44, 0.04, { side: THREE.DoubleSide });
  const leafBright = makeMat(0x49aa78, 0.42, 0.03, { side: THREE.DoubleSide });
  const porcelainMat = makeMat(0xfcf9f4, 0.24, 0.05);
  const coffeeMat = makeMat(0x4b2f21, 0.2, 0.02);

  const lampOrbMat = new THREE.MeshStandardMaterial({
    color: 0xfffaf0,
    emissive: mixColors(0xffd79b, gradientEnd, 0.22),
    emissiveIntensity: 0.96,
    roughness: 0.24,
    metalness: 0.02,
  });

  // =========================================================================
  // 1. SOFT WARM LOUNGE ISLAND & ACCENT-TINTED PLUSH RUG
  // =========================================================================
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.74, 1.68, 0.075, 64), plinthMat);
  plinth.position.set(0.02, -0.038, 0.06);
  root.add(plinth);

  const plinthTrim = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.015, 10, 72), champagneMat);
  plinthTrim.rotation.x = Math.PI / 2;
  plinthTrim.position.set(0.02, -0.004, 0.06);
  root.add(plinthTrim);

  const rugY = 0.036;
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.5, rugY, 64), rugMainMat);
  rug.position.set(0.04, rugY / 2, 0.12);
  root.add(rug);

  const rugBand = new THREE.Mesh(new THREE.RingGeometry(1.14, 1.28, 64), rugBandMat);
  rugBand.rotation.x = -Math.PI / 2;
  rugBand.position.set(0.04, rugY + 0.002, 0.12);
  root.add(rugBand);

  // =========================================================================
  // 2. COZY CURVED FLUTED ACOUSTIC SCREEN + INDIRECT ACCENT GLOW COVE
  // =========================================================================
  const backdropGroup = new THREE.Group();
  backdropGroup.position.set(0.02, rugY, -0.22);
  root.add(backdropGroup);

  // Graceful curved arc of warm vertical ribbed flutes behind the lounge
  const slatCount = 19;
  const arcRadius = 1.28;
  const slatGeo = new THREE.CapsuleGeometry(0.048, 1.28, 6, 12);
  for (let i = 0; i < slatCount; i++) {
    const u = i / (slatCount - 1); // 0..1
    const angle = -Math.PI * 0.78 + u * (Math.PI * 0.56); // gentle wide curve behind chair/plant
    const heightScale = 0.84 + Math.sin(u * Math.PI) * 0.24; // cozy organic arch silhouette
    const slat = new THREE.Mesh(slatGeo, screenMat);
    slat.position.set(Math.cos(angle) * arcRadius, 0.68 * heightScale, Math.sin(angle) * arcRadius);
    slat.scale.set(1, heightScale, 0.65);
    slat.rotation.y = -angle + Math.PI / 2;
    backdropGroup.add(slat);
  }

  // Soft glowing ambient cove light ribbon hugging the base of the fluted screen
  const covePoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    const angle = -Math.PI * 0.76 + u * (Math.PI * 0.52);
    covePoints.push(new THREE.Vector3(Math.cos(angle) * (arcRadius - 0.04), 0.04, Math.sin(angle) * (arcRadius - 0.04)));
  }
  const coveCurve = new THREE.CatmullRomCurve3(covePoints);
  const coveGlow = new THREE.Mesh(new THREE.TubeGeometry(coveCurve, 36, 0.015, 8, false), screenAccentMat);
  backdropGroup.add(coveGlow);

  // Warm localized accent bounce light from the cove
  const coveLight = new THREE.PointLight(gradientEnd, 0.95, 3.6);
  coveLight.position.set(0.05, 0.95, -0.82);
  root.add(coveLight);

  // =========================================================================
  // 3. COZY BOUCLÉ LOUNGE CHAIR + TWIN GRADIENT PILLOWS + INTERACTIVE CAT
  // =========================================================================
  const chair = new THREE.Group();
  chair.position.set(0.42, rugY, -0.1);
  chair.rotation.y = -0.32;
  root.add(chair);

  const legGeo = new THREE.CylinderGeometry(0.027, 0.019, 0.3, 16);
  const legCoords: [number, number][] = [
    [-0.43, -0.34],
    [0.43, -0.34],
    [-0.43, 0.34],
    [0.43, 0.34],
  ];
  legCoords.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, champagneMat);
    leg.position.set(lx, 0.15, lz);
    leg.rotation.z = lx > 0 ? 0.09 : -0.09;
    leg.rotation.x = lz > 0 ? -0.08 : 0.08;
    chair.add(leg);
  });

  const baseFrame = new THREE.Mesh(new RoundedBoxGeometry(1.02, 0.075, 0.86, 4, 0.025), champagneMat);
  baseFrame.position.set(0, 0.315, 0.02);
  chair.add(baseFrame);

  // Reactive plush cloud seat cushion (top surface = 0.56 = CAT_TIMING.seatY!)
  const seatBaseY = 0.45;
  const seatCushionGroup = new THREE.Group();
  seatCushionGroup.position.set(0, seatBaseY, 0.05);
  chair.add(seatCushionGroup);

  const seatMesh = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.22, 0.84, 6, 0.095), boucleWarm);
  seatCushionGroup.add(seatMesh);

  const stitchPath = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.38, 0.075, 0.37),
      new THREE.Vector3(0.38, 0.075, 0.37),
      new THREE.Vector3(0.43, 0.075, 0.31),
      new THREE.Vector3(0.43, 0.075, -0.31),
      new THREE.Vector3(0.38, 0.075, -0.37),
      new THREE.Vector3(-0.38, 0.075, -0.37),
      new THREE.Vector3(-0.43, 0.075, -0.31),
      new THREE.Vector3(-0.43, 0.075, 0.31),
    ],
    true,
    'centripetal'
  );
  seatCushionGroup.add(new THREE.Mesh(new THREE.TubeGeometry(stitchPath, 56, 0.005, 6, true), stitchMat));

  const backrest = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.72, 0.22, 6, 0.1), boucleWarm);
  backrest.position.set(0, 0.83, -0.34);
  backrest.rotation.x = -0.11;
  chair.add(backrest);

  [-0.51, 0.51].forEach((ax) => {
    const arm = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.4, 0.84, 6, 0.085), boucleCream);
    arm.position.set(ax, 0.58, 0);
    chair.add(arm);
  });

  // Twin accent gradient pillows (start + end gradient harmony!)
  const pillowMain = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.34, 0.13, 6, 0.06), pillowStartMat);
  pillowMain.position.set(0.25, 0.75, -0.17);
  pillowMain.rotation.set(-0.22, -0.35, -0.14);
  chair.add(pillowMain);

  const pillowBolster = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.18, 8, 16), pillowEndMat);
  pillowBolster.rotation.set(0.18, 0.22, Math.PI / 2 - 0.15);
  pillowBolster.position.set(-0.27, 0.65, -0.18);
  chair.add(pillowBolster);

  // Soft accent-tinted knitted throw draped over the right armrest
  const blanketTop = new THREE.Mesh(new RoundedBoxGeometry(0.23, 0.055, 0.5, 4, 0.025), throwMat);
  blanketTop.position.set(0.52, 0.8, 0.09);
  chair.add(blanketTop);

  const blanketDrop = new THREE.Mesh(new RoundedBoxGeometry(0.068, 0.45, 0.46, 4, 0.028), throwMat);
  blanketDrop.position.set(0.62, 0.55, 0.1);
  blanketDrop.rotation.z = 0.05;
  chair.add(blanketDrop);

  // Interactive articulated cat (with collar + floating zZz in accent color!)
  const { cat, hitMesh, update: updateCat } = createRoomCat(accentColor);
  cat.scale.setScalar(1.16);
  chair.add(cat);

  // =========================================================================
  // 4. COZY SIDE TABLE + GLOWING MUSHROOM LAMP + ACCENT BOOKS + COFFEE
  // =========================================================================
  const table = new THREE.Group();
  table.position.set(-0.96, rugY, -0.22);
  root.add(table);

  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.036, 42), smokedTableMat);
  tableTop.position.y = 0.52;
  table.add(tableTop);

  const tableRim = new THREE.Mesh(new THREE.TorusGeometry(0.398, 0.012, 8, 48), champagneMat);
  tableRim.rotation.x = Math.PI / 2;
  tableRim.position.y = 0.52;
  table.add(tableRim);

  [0.2, (Math.PI * 2) / 3 + 0.2, (Math.PI * 4) / 3 + 0.2].forEach((ang) => {
    const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.013, 0.51, 14), brushedBronzeMat);
    tLeg.position.set(Math.cos(ang) * 0.21, 0.255, Math.sin(ang) * 0.21);
    tLeg.rotation.z = -Math.cos(ang) * 0.13;
    tLeg.rotation.x = Math.sin(ang) * 0.13;
    table.add(tLeg);
  });

  // Warm designer mushroom/orb table lamp
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.098, 0.15, 24), champagneMat);
  lampBase.position.set(-0.08, 0.61, -0.05);
  table.add(lampBase);

  const lampShade = new THREE.Mesh(new THREE.SphereGeometry(0.165, 28, 22), lampOrbMat);
  lampShade.scale.set(1.06, 0.84, 1.06);
  lampShade.position.set(-0.08, 0.8, -0.05);
  table.add(lampShade);

  const lampLight = new THREE.PointLight(0xffe4b8, 1.5, 3.8);
  lampLight.position.set(-0.04, 0.85, 0.08);
  table.add(lampLight);

  // Stacked books matching the active gradient start & end
  const book1 = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.04, 0.16, 3, 0.008), pillowStartMat);
  book1.position.set(0.15, 0.558, 0.07);
  book1.rotation.y = 0.25;
  table.add(book1);

  const book2 = new THREE.Mesh(new RoundedBoxGeometry(0.19, 0.034, 0.14, 3, 0.008), pillowEndMat);
  book2.position.set(0.14, 0.594, 0.06);
  book2.rotation.y = -0.15;
  table.add(book2);

  // Porcelain coffee cup + rising steam
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.012, 24), porcelainMat);
  saucer.position.set(-0.08, 0.543, 0.19);
  table.add(saucer);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.04, 0.084, 24), porcelainMat);
  cup.position.set(-0.08, 0.588, 0.19);
  table.add(cup);
  const drink = new THREE.Mesh(new THREE.CircleGeometry(0.044, 20), coffeeMat);
  drink.rotation.x = -Math.PI / 2;
  drink.position.set(-0.08, 0.631, 0.19);
  table.add(drink);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.007, 8, 16), porcelainMat);
  handle.position.set(-0.016, 0.59, 0.19);
  table.add(handle);

  const steamWisps: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; offset: number }[] = [];
  for (let s = 0; s < 3; s++) {
    const sMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const wisp = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.005, 6, 14), sMat);
    wisp.rotation.x = Math.PI / 2;
    wisp.position.set(-0.08, 0.68 + s * 0.07, 0.19);
    table.add(wisp);
    steamWisps.push({ mesh: wisp, mat: sMat, offset: s * 0.33 });
  }

  // =========================================================================
  // 5. BOTANICAL PLANT IN RIBBED CERAMIC PLANTER
  // =========================================================================
  const plantGroup = new THREE.Group();
  plantGroup.position.set(-0.46, rugY, -0.74);
  root.add(plantGroup);

  const standRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.014, 10, 28), brushedBronzeMat);
  standRing.rotation.x = Math.PI / 2;
  standRing.position.y = 0.34;
  plantGroup.add(standRing);

  [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].forEach((ang) => {
    const sLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.012, 0.5, 10), brushedBronzeMat);
    sLeg.position.set(Math.cos(ang) * 0.18, 0.25, Math.sin(ang) * 0.18);
    plantGroup.add(sLeg);
  });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.165, 0.36, 32), ceramicPotMat);
  pot.position.y = 0.48;
  plantGroup.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.184, 0.022, 22), soilMat);
  soil.position.y = 0.65;
  plantGroup.add(soil);

  const foliagePivot = new THREE.Group();
  foliagePivot.position.y = 0.65;
  plantGroup.add(foliagePivot);

  const stemMat = makeMat(0x286b4c, 0.55, 0.04);
  const leafConfigs = [
    { yaw: 0.2, tilt: 0.54, stemH: 0.44, w: 0.19, l: 0.36, mat: leafMid },
    { yaw: 1.35, tilt: 0.46, stemH: 0.54, w: 0.21, l: 0.4, mat: leafDark },
    { yaw: 2.4, tilt: 0.6, stemH: 0.38, w: 0.18, l: 0.34, mat: leafBright },
    { yaw: 3.45, tilt: 0.42, stemH: 0.58, w: 0.22, l: 0.42, mat: leafMid },
    { yaw: 4.55, tilt: 0.54, stemH: 0.46, w: 0.19, l: 0.35, mat: leafDark },
    { yaw: 5.55, tilt: 0.62, stemH: 0.36, w: 0.17, l: 0.31, mat: leafBright },
    { yaw: 0.85, tilt: 0.22, stemH: 0.62, w: 0.18, l: 0.36, mat: leafBright },
  ];

  leafConfigs.forEach((cfg) => {
    const branch = new THREE.Group();
    branch.rotation.y = cfg.yaw;
    foliagePivot.add(branch);

    const stemCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, cfg.stemH * 0.58, cfg.stemH * 0.16),
      new THREE.Vector3(0, cfg.stemH, cfg.stemH * 0.42)
    );
    branch.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 10, 0.008, 6, false), stemMat));

    const leafMesh = new THREE.Mesh(createLeafGeometry(cfg.w, cfg.l), cfg.mat);
    leafMesh.position.set(0, cfg.stemH, cfg.stemH * 0.42);
    leafMesh.rotation.x = cfg.tilt;
    branch.add(leafMesh);
  });

  // =========================================================================
  // 6. COZY BOUCLÉ POUF WITH ACCENT TRIM
  // =========================================================================
  const pouf = new THREE.Group();
  pouf.position.set(1.06, rugY, 0.66);
  root.add(pouf);

  const poufMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.27, 0.2, 32), boucleCream);
  poufMesh.position.y = 0.1;
  pouf.add(poufMesh);
  const poufCap = new THREE.Mesh(new THREE.SphereGeometry(0.25, 24, 12), boucleWarm);
  poufCap.scale.set(1, 0.24, 1);
  poufCap.position.y = 0.195;
  pouf.add(poufCap);
  const poufRing = new THREE.Mesh(new THREE.TorusGeometry(0.262, 0.012, 10, 32), pillowStartMat);
  poufRing.rotation.x = Math.PI / 2;
  poufRing.position.y = 0.05;
  pouf.add(poufRing);

  // Soft warm ambient dust motes
  const moteCount = 14;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds: { x: number; y: number; z: number; phase: number; speed: number }[] = [];
  for (let i = 0; i < moteCount; i++) {
    const sx = -1.1 + ((i * 71) % 100) / 100 * 2.1;
    const sy = 0.45 + ((i * 43) % 100) / 100 * 1.15;
    const sz = -0.65 + ((i * 53) % 100) / 100 * 1.3;
    moteSeeds.push({ x: sx, y: sy, z: sz, phase: i * 1.4, speed: 0.5 + (i % 4) * 0.15 });
    motePositions[i * 3] = sx;
    motePositions[i * 3 + 1] = sy;
    motePositions[i * 3 + 2] = sz;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: mixColors(0xffffff, gradientEnd, 0.35),
    size: 0.032,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const studioMotes = new THREE.Points(moteGeo, moteMat);
  root.add(studioMotes);

  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  plinth.castShadow = false;
  rug.castShadow = false;
  rugBand.castShadow = false;
  coveGlow.castShadow = false;
  hitMesh.castShadow = false;
  hitMesh.receiveShadow = false;
  steamWisps.forEach(({ mesh }) => {
    mesh.castShadow = false;
    mesh.receiveShadow = false;
  });

  const anim: RoomAnimationHandle = {
    catHitTargets: [hitMesh, cat],
    update(time: number, reduced: boolean, wakeElapsed: number | null, petPulse: number) {
      const pose = updateCat(time, reduced, wakeElapsed, petPulse);

      const squish = pose.seatSquish;
      seatCushionGroup.scale.set(1 + squish * 0.025, 1 - squish * 0.13, 1 + squish * 0.025);
      seatCushionGroup.position.y = seatBaseY - squish * 0.015;
      if (pose.jump >= 1) {
        cat.position.y = pose.y - squish * 0.024;
      }

      if (reduced) {
        steamWisps.forEach(({ mesh, mat }) => {
          mesh.visible = false;
          mat.opacity = 0;
        });
        studioMotes.visible = false;
        return;
      }

      studioMotes.visible = true;
      foliagePivot.rotation.z = Math.sin(time * 0.72) * 0.018;
      foliagePivot.rotation.x = Math.cos(time * 0.56) * 0.012;

      lampLight.intensity = 1.46 + Math.sin(time * 1.45) * 0.09;
      lampOrbMat.emissiveIntensity = 0.92 + Math.sin(time * 1.45) * 0.06;
      coveLight.intensity = 0.9 + Math.sin(time * 1.1) * 0.1;

      steamWisps.forEach(({ mesh, mat, offset }) => {
        mesh.visible = true;
        const cycle = (time * 0.34 + offset) % 1;
        mesh.position.y = 0.66 + cycle * 0.28;
        mesh.position.x = -0.08 + Math.sin(cycle * Math.PI * 2 + offset * 6) * 0.02;
        const sc = 0.65 + cycle * 0.85;
        mesh.scale.set(sc, sc, sc);
        mat.opacity = Math.sin(cycle * Math.PI) * 0.24;
      });

      const attr = moteGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        const s = moteSeeds[i];
        attr.setXYZ(
          i,
          s.x + Math.sin(time * s.speed + s.phase) * 0.06,
          s.y + Math.cos(time * (s.speed * 0.8) + s.phase) * 0.05,
          s.z + Math.sin(time * (s.speed * 0.6) + s.phase * 1.2) * 0.05
        );
      }
      attr.needsUpdate = true;
    },
  };

  return { root, anim };
}

export const HeroRoom3D: React.FC<HeroRoom3DProps> = React.memo(
  ({ accentColor, gradientStart = '#00C7BE', gradientEnd = '#007AFF', className = '' }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const pivotRef = useRef<THREE.Group | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const animRef = useRef<RoomAnimationHandle | null>(null);
    const startTimeRef = useRef<number>(performance.now());
    const renderRef = useRef<() => void>(() => {});
    const targetRotRef = useRef({ y: -0.14, x: 0.04 });

    // Cat 3-click easter egg state (strictly locked during arrival & wake animation!)
    const wakeStartRef = useRef<number | null>(null);
    const clickStreakRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });
    const petPulseStartRef = useRef<number | null>(null);
    const [hoveringCat, setHoveringCat] = useState(false);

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

      const w = container.clientWidth || 460;
      const h = container.clientHeight || 300;
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();

      // Warm cozy boutique lighting
      const hemi = new THREE.HemisphereLight(0xfffaf2, 0xc9b9a6, 1.32);
      scene.add(hemi);

      const key = new THREE.DirectionalLight(0xfff7ec, 1.4);
      key.position.set(3.4, 5.8, 4.8);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = -2.6;
      key.shadow.camera.right = 2.6;
      key.shadow.camera.top = 2.6;
      key.shadow.camera.bottom = -2.2;
      key.shadow.normalBias = 0.025;
      key.shadow.bias = -0.0002;
      scene.add(key);

      const softFill = new THREE.DirectionalLight(0xfff1e0, 0.62);
      softFill.position.set(-4.2, 3.2, 3.0);
      scene.add(softFill);

      const accentRim = new THREE.DirectionalLight(0xffffff, 0.45);
      accentRim.position.set(-2.5, 3.4, -4.0);
      scene.add(accentRim);

      const pivot = new THREE.Group();
      pivot.position.set(0.04, -0.82, 0);
      pivot.rotation.set(0.04, -0.14, 0);
      pivotRef.current = pivot;
      scene.add(pivot);

      const camera = new THREE.PerspectiveCamera(27, w / h, 0.1, 40);
      cameraRef.current = camera;
      const fitCamera = () => {
        const aspect = Math.max(0.85, camera.aspect);
        const distance = Math.max(5.55, 5.05 / (2 * Math.tan(THREE.MathUtils.degToRad(13.5)) * aspect));
        camera.position.set(0.08, distance * 0.28, distance);
        camera.lookAt(0.02, 0.1, 0.04);
        camera.updateProjectionMatrix();
      };
      fitCamera();

      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();

      const isPointerOnCat = (e: PointerEvent | MouseEvent) => {
        const anim = animRef.current;
        if (!anim || !cameraRef.current) return false;
        const rect = container.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, cameraRef.current);
        const hits = raycaster.intersectObjects(anim.catHitTargets, true);
        return hits.length > 0;
      };

      let rafId: number | null = null;
      let dirty = true;
      let visible = true;
      const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
      startTimeRef.current = performance.now();

      const animate = () => {
        rafId = null;
        if (!visible || document.hidden) return;

        const now = performance.now();
        const time = (now - startTimeRef.current) / 1000;
        const reduced = motionPreference.matches;
        const idle = !reduced;

        // Compute wake easter-egg elapsed time & auto-unlock when cat returns to sleep
        let wakeElapsed: number | null = null;
        if (wakeStartRef.current !== null) {
          wakeElapsed = (now - wakeStartRef.current) / 1000;
          if (wakeElapsed >= CAT_TIMING.wakeDuration) {
            wakeStartRef.current = null;
            wakeElapsed = null;
          }
        }

        // Brief ear-twitch pulse on taps 1 & 2 before 3rd click triggers wake routine
        let petPulse = 0;
        if (petPulseStartRef.current !== null) {
          const pElapsed = (now - petPulseStartRef.current) / 1000;
          if (pElapsed < 0.28) {
            petPulse = Math.sin((pElapsed / 0.28) * Math.PI);
          } else {
            petPulseStartRef.current = null;
          }
        }

        const targetY = targetRotRef.current.y + (idle ? Math.sin(time * 0.4) * 0.038 : 0);
        const targetX = targetRotRef.current.x;
        const dy = targetY - pivot.rotation.y;
        const dx = targetX - pivot.rotation.x;
        const easing = Math.abs(dy) > 0.0005 || Math.abs(dx) > 0.0005;

        if (easing) {
          pivot.rotation.y += dy * 0.1;
          pivot.rotation.x += dx * 0.1;
          dirty = true;
        } else {
          pivot.rotation.y = targetY;
          pivot.rotation.x = targetX;
        }

        animRef.current?.update(time, reduced, wakeElapsed, petPulse);

        if (dirty || idle) {
          renderer.render(scene, camera);
          dirty = false;
        }
        if (easing || idle) {
          rafId = requestAnimationFrame(animate);
        }
      };

      const scheduleRender = () => {
        dirty = true;
        if (rafId === null) {
          rafId = requestAnimationFrame(animate);
        }
      };
      renderRef.current = scheduleRender;

      const onPointerMove = (e: PointerEvent) => {
        if (motionPreference.matches) return;
        const rect = container.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        targetRotRef.current.y = -0.14 + nx * 0.17;
        targetRotRef.current.x = 0.04 + ny * 0.05;
        setHoveringCat(isPointerOnCat(e));
        scheduleRender();
      };

      const onPointerLeave = () => {
        targetRotRef.current.y = -0.14;
        targetRotRef.current.x = 0.04;
        setHoveringCat(false);
        scheduleRender();
      };

      const onClick = (e: MouseEvent) => {
        if (motionPreference.matches) return;
        if (!isPointerOnCat(e)) return;

        const now = performance.now();
        const time = (now - startTimeRef.current) / 1000;

        // Locked during initial arrival/jump AND locked while wake-stretch-spin-sleep plays!
        if (time < CAT_TIMING.curlEnd) return;
        if (wakeStartRef.current !== null) return;

        // Track consecutive rapid taps on the sleeping cat
        const streak = clickStreakRef.current;
        if (now - streak.lastAt > 2400) {
          streak.count = 0;
        }
        streak.count += 1;
        streak.lastAt = now;

        if (streak.count >= 3) {
          streak.count = 0;
          wakeStartRef.current = now;
        } else {
          petPulseStartRef.current = now;
        }
        scheduleRender();
      };

      container.addEventListener('pointermove', onPointerMove, { passive: true });
      container.addEventListener('pointerleave', onPointerLeave);
      container.addEventListener('click', onClick);

      const resizeObserver = new ResizeObserver(() => {
        const rw = container.clientWidth || 460;
        const rh = container.clientHeight || 300;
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
        renderRef.current = () => {};
        resizeObserver.disconnect();
        visibilityObserver.disconnect();
        document.removeEventListener('visibilitychange', resume);
        motionPreference.removeEventListener('change', scheduleRender);
        container.removeEventListener('pointermove', onPointerMove);
        container.removeEventListener('pointerleave', onPointerLeave);
        container.removeEventListener('click', onClick);
        disposeRoom(pivot);
        key.shadow.map?.dispose();
        renderer.dispose();
        pivotRef.current = null;
        cameraRef.current = null;
        animRef.current = null;
        container.innerHTML = '';
      };
    }, []);

    // Rebuild cozy lounge smoothly whenever the user changes the accent gradient!
    useEffect(() => {
      const pivot = pivotRef.current;
      if (!pivot) return;

      while (pivot.children.length > 0) {
        const old = pivot.children[0];
        disposeRoom(old);
        pivot.remove(old);
      }

      const { root, anim } = buildCozyAccentLounge(accentColor, gradientStart, gradientEnd);
      animRef.current = anim;
      pivot.add(root);
      renderRef.current();
    }, [accentColor, gradientStart, gradientEnd]);

    return (
      <div className={`relative flex items-center justify-center ${className}`}>
        {/* Cozy accent-gradient luminous aura behind the 3D lounge */}
        <div
          className="pointer-events-none absolute inset-x-3 bottom-1 h-[90%] rounded-[36px]"
          style={{
            background:
              'radial-gradient(ellipse 68% 68% at 38% 58%, color-mix(in srgb, var(--accent-gradient-start) 16%, transparent) 0%, transparent 72%), radial-gradient(ellipse 65% 65% at 68% 42%, color-mix(in srgb, var(--accent-gradient-end) 18%, transparent) 0%, transparent 74%)',
          }}
        />
        <div
          ref={containerRef}
          className={`relative z-10 h-full w-full select-none ${hoveringCat ? 'cursor-pointer' : 'cursor-default'}`}
        />
      </div>
    );
  }
);
