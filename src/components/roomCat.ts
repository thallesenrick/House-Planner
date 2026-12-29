import * as THREE from 'three';
import {
  createCatIrisTexture,
  createContactShadowTexture,
  createHeartSpriteTexture,
  createTabbyFurPbr,
  roomPbrTextures,
} from './roomTextures';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (t: number) => {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
};
const smoother = (t: number) => {
  const v = clamp01(t);
  return v * v * v * (v * (v * 6 - 15) + 10);
};

// Chair-local coordinates: rug top = 0, plush seat cushion top = 0.56
export const CAT_TIMING = {
  walkStart: 0.35,
  walkEnd: 2.55,
  lookEnd: 3.15,
  crouchEnd: 3.6,
  jumpEnd: 4.45,
  landRecoverEnd: 4.95,
  curlEnd: 6.55,
  seatY: 0.56,
  sleepX: -0.05,
  sleepZ: 0.12,
  wakeDuration: 5.4,
} as const;

export interface CatPose {
  x: number;
  y: number;
  z: number;
  rotation: number;
  pitch: number;
  crouch: number;
  stride: number;
  walkPhase: number;
  walkBlend: number;
  lookUp: number;
  crouchAmt: number;
  jump: number;
  curl: number;
  sleeping: boolean;
  breath: number;
  seatSquish: number;
  blink: number;
  earTwitch: number;
  tailCurl: number;
  stretchBow: number;
  stretchArch: number;
}

/** Smooth quadratic Bezier helper for natural curved arrival path. */
function walkPath(u: number): { x: number; z: number; yaw: number } {
  const p0x = -1.22;
  const p0z = 1.24;
  const p1x = -0.42;
  const p1z = 1.28;
  const p2x = -0.08;
  const p2z = 0.96;

  const inv = 1 - u;
  const x = inv * inv * p0x + 2 * inv * u * p1x + u * u * p2x;
  const z = inv * inv * p0z + 2 * inv * u * p1z + u * u * p2z;
  const dx = 2 * inv * (p1x - p0x) + 2 * u * (p2x - p1x);
  const dz = 2 * inv * (p1z - p0z) + 2 * u * (p2z - p1z);
  const yaw = Math.atan2(dx, dz);
  return { x, z, yaw };
}

/** Shortest-angle interpolation so yaw turns never spin the wrong way. */
function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

/**
 * Wake-up easter egg choreography (5.4s):
 * 0.00 -> 0.75s: Wake up & stand on cushion
 * 0.75 -> 2.35s: Classic cat bow stretch & gentle back arch
 * 2.35 -> 3.95s: Joyful full 360° cozy spin on the armchair
 * 3.95 -> 5.40s: Settle & curl back down to sleep
 */
export function catWakePose(wakeSeconds: number, reducedMotion = false): CatPose {
  const { seatY, sleepX, sleepZ, wakeDuration } = CAT_TIMING;
  const t = Math.max(0, wakeSeconds);

  if (reducedMotion || t >= wakeDuration) {
    return catPose(CAT_TIMING.curlEnd + 1, reducedMotion);
  }

  const sleepYaw = 0.42;
  const wakeUpU = smoother(t / 0.75);
  const bowIn = smoother((t - 0.75) / 0.55);
  const bowOut = smoother((t - 1.45) / 0.48);
  const stretchBow = bowIn * (1 - bowOut);

  const archIn = smoother((t - 1.72) / 0.28);
  const archOut = smoother((t - 2.04) / 0.3);
  const stretchArch = archIn * (1 - archOut);

  const spinU = smoother((t - 2.35) / 1.6);
  const spinActive = smooth((t - 2.32) / 0.16) * (1 - smooth((t - 3.82) / 0.18));

  const recurlU = smoother((t - 3.95) / (wakeDuration - 3.95));

  const curl = 1 - wakeUpU + recurlU;
  const rotation = sleepYaw + spinU * Math.PI * 2;
  const stride = spinActive * Math.sin((t - 2.35) * 14.5) * 0.44;
  const circleBob = spinActive * Math.abs(Math.sin((t - 2.35) * 14.5)) * 0.014;

  // Expressive blink right after waking
  const blinkDist = Math.abs(t - 0.58);
  const blink = blinkDist < 0.09 ? Math.cos((blinkDist / 0.09) * (Math.PI / 2)) : 0;

  return {
    x: sleepX + Math.sin(spinU * Math.PI * 2) * 0.03 * spinActive,
    y: seatY + circleBob,
    z: sleepZ + (1 - Math.cos(spinU * Math.PI * 2)) * 0.02 * spinActive,
    rotation,
    pitch: stretchBow * 0.28 - stretchArch * 0.1,
    crouch: 1 - curl * 0.22 - stretchBow * 0.12 + stretchArch * 0.1,
    stride,
    walkPhase: Math.max(0, t - 2.35) * 14.5,
    walkBlend: spinActive * 0.75,
    lookUp: (1 - Math.abs(wakeUpU - 0.5) * 2) * 0.35 * (t < 0.85 ? 1 : 0),
    crouchAmt: 0,
    jump: 1,
    curl: clamp01(curl),
    sleeping: false,
    breath: 0,
    seatSquish: 0.14 + clamp01(curl) * 0.08 + stretchBow * 0.06,
    blink,
    earTwitch: stretchBow * 0.45,
    tailCurl: clamp01(curl),
    stretchBow,
    stretchArch,
  };
}

export function catPose(seconds: number, reducedMotion = false): CatPose {
  const {
    walkStart,
    walkEnd,
    lookEnd,
    crouchEnd,
    jumpEnd,
    landRecoverEnd,
    curlEnd,
    seatY,
    sleepX,
    sleepZ,
  } = CAT_TIMING;

  if (reducedMotion) {
    return {
      x: sleepX,
      y: seatY,
      z: sleepZ,
      rotation: 0.42,
      pitch: 0,
      crouch: 0.78,
      stride: 0,
      walkPhase: 0,
      walkBlend: 0,
      lookUp: 0,
      crouchAmt: 0,
      jump: 1,
      curl: 1,
      sleeping: true,
      breath: 0,
      seatSquish: 0.18,
      blink: 0,
      earTwitch: 0,
      tailCurl: 1,
      stretchBow: 0,
      stretchArch: 0,
    };
  }

  const t = Math.max(0, seconds);

  const walkU = smoother((t - walkStart) / (walkEnd - walkStart));
  const path = walkPath(walkU);
  const walkBlend =
    smooth((t - walkStart) / 0.25) * (1 - smooth((t - (walkEnd - 0.22)) / 0.24));
  const walkPhase = Math.max(0, t - walkStart) * 9.8;

  const faceChairT = smoother((t - (walkEnd - 0.35)) / 0.72);
  const crouchIn = smooth((t - lookEnd) / (crouchEnd - lookEnd));
  const lookUp =
    smooth((t - (walkEnd - 0.1)) / 0.35) * (1 - smooth((t - crouchEnd) / 0.28));

  const jump = clamp01((t - crouchEnd) / (jumpEnd - crouchEnd));
  const jumpSmooth = smoother(jump);
  const jumpArc = Math.sin(jump * Math.PI);
  const inAir = jump > 0 && jump < 1;

  const landElapsed = Math.max(0, t - jumpEnd);
  const landBounce =
    t >= jumpEnd && t < landRecoverEnd + 0.35
      ? Math.exp(-landElapsed * 6.5) * Math.sin(landElapsed * 15) * 0.08
      : 0;
  const landCompress =
    t >= jumpEnd && t < landRecoverEnd
      ? Math.sin(clamp01(landElapsed / (landRecoverEnd - jumpEnd)) * Math.PI)
      : 0;

  const turnU = smoother((t - landRecoverEnd) / (curlEnd - landRecoverEnd));
  const curl = smoother((t - (landRecoverEnd + 0.35)) / (curlEnd - (landRecoverEnd + 0.35)));
  const sleeping = t >= curlEnd;

  const takeoffX = -0.08;
  const takeoffZ = 0.96;
  let x = path.x;
  let z = path.z;
  let y = walkBlend * Math.abs(Math.sin(walkPhase)) * 0.022;

  if (t >= crouchEnd) {
    x = THREE.MathUtils.lerp(takeoffX, sleepX, jumpSmooth);
    z = THREE.MathUtils.lerp(takeoffZ, sleepZ, jumpSmooth);
    y = seatY * jumpSmooth + jumpArc * 0.5;
  }

  if (t > landRecoverEnd && !sleeping) {
    const circleArc = Math.sin(turnU * Math.PI);
    x += circleArc * 0.035;
    z += circleArc * 0.025;
  }

  if (sleeping) {
    x = sleepX;
    z = sleepZ;
    y = seatY;
  }

  const towardSeatYaw = Math.PI;
  const sleepYaw = 0.42;
  let rotation = lerpAngle(path.yaw, towardSeatYaw, faceChairT);
  if (t > landRecoverEnd) {
    rotation = THREE.MathUtils.lerp(towardSeatYaw, sleepYaw, turnU);
  }

  const crouchAmt = crouchIn * (1 - smooth((t - crouchEnd) / 0.14));
  let pitch = 0;
  if (inAir) {
    pitch = Math.cos(jump * Math.PI) * -0.44;
  } else if (crouchAmt > 0) {
    pitch = crouchAmt * 0.12;
  } else if (landCompress > 0) {
    pitch = landCompress * 0.1;
  }

  const crouch =
    1 -
    crouchAmt * 0.22 +
    jumpArc * 0.08 -
    landCompress * 0.14 -
    curl * 0.22 +
    landBounce;

  const stride =
    walkBlend > 0.01
      ? Math.sin(walkPhase) * 0.5 * walkBlend
      : t > landRecoverEnd && t < curlEnd - 0.45
        ? Math.sin((t - landRecoverEnd) * 11) * 0.2 * Math.sin(turnU * Math.PI)
        : 0;

  const sleepTime = Math.max(0, t - curlEnd);
  // Dual-harmonic breathing wave (soft inhale, slightly longer restful exhale)
  const breath = sleeping
    ? (Math.sin(sleepTime * 1.55) * 0.78 + Math.sin(sleepTime * 3.1 - 0.6) * 0.22) * 0.036
    : 0;

  const landingSquish =
    t >= jumpEnd
      ? Math.exp(-landElapsed * 4.8) * Math.sin(Math.min(landElapsed * 9, Math.PI)) * 0.85
      : 0;
  const restingSquish = t >= jumpEnd ? 0.18 * smooth(landElapsed / 0.4) : 0;
  const seatSquish = clamp01(landingSquish + restingSquish);

  const blinkAt = (center: number) => {
    const d = Math.abs(t - center);
    return d < 0.09 ? Math.cos((d / 0.09) * (Math.PI / 2)) : 0;
  };
  const blink = sleeping ? 0 : Math.max(blinkAt(1.55), blinkAt(2.95));

  const twitchCycle = sleepTime % 7.5;
  const earTwitch =
    sleeping && sleepTime > 2 && twitchCycle < 0.38
      ? Math.sin((twitchCycle / 0.38) * Math.PI * 2) * Math.sin((twitchCycle / 0.38) * Math.PI)
      : 0;

  return {
    x,
    y,
    z,
    rotation,
    pitch,
    crouch,
    stride,
    walkPhase,
    walkBlend,
    lookUp,
    crouchAmt,
    jump,
    curl,
    sleeping,
    breath,
    seatSquish,
    blink,
    earTwitch,
    tailCurl: curl,
    stretchBow: 0,
    stretchArch: 0,
  };
}

/** Creates a crisp rounded "z" canvas sprite texture for peaceful sleeping zZz particles. */
function createSleepZTexture(accentHex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, 128, 128);
  ctx.font = '700 84px -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255, 255, 255, 0.9)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = accentHex;
  ctx.fillText('z', 64, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Sculpted organic cat torso lathe profile (broad chest, gentle waist, plump haunches). */
function createSculptedTorsoGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.205),
    new THREE.Vector2(0.056, -0.192),
    new THREE.Vector2(0.096, -0.155),
    new THREE.Vector2(0.116, -0.098),
    new THREE.Vector2(0.114, -0.032),
    new THREE.Vector2(0.107, 0.038),
    new THREE.Vector2(0.114, 0.102),
    new THREE.Vector2(0.104, 0.155),
    new THREE.Vector2(0.068, 0.194),
    new THREE.Vector2(0.001, 0.208),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted curved feline ear shell with beveled rounded tip (replaces 4-sided pyramid). */
function createSculptedEarGeometry(scale = 1, depth = 0.022): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.044 * scale, 0);
  s.bezierCurveTo(
    -0.052 * scale,
    0.042 * scale,
    -0.026 * scale,
    0.095 * scale,
    0,
    0.106 * scale
  );
  s.bezierCurveTo(
    0.026 * scale,
    0.095 * scale,
    0.052 * scale,
    0.042 * scale,
    0.044 * scale,
    0
  );
  s.quadraticCurveTo(0, -0.012 * scale, -0.044 * scale, 0);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: depth * scale,
    bevelEnabled: true,
    bevelThickness: 0.011 * scale,
    bevelSize: 0.009 * scale,
    bevelSegments: 5,
    curveSegments: 18,
  });
  geo.center();
  geo.translate(0, 0.038 * scale, 0);
  geo.computeVertexNormals();
  return geo;
}

/** Smooth rounded triangular feline nose cushion. */
function createSculptedNoseGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.012);
  s.bezierCurveTo(0.016, -0.004, 0.018, 0.011, 0.006, 0.013);
  s.quadraticCurveTo(0, 0.015, -0.006, 0.013);
  s.bezierCurveTo(-0.018, 0.011, -0.016, -0.004, 0, -0.012);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.007,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

export function createRoomCat(accentColor = '#007AFF') {
  const cat = new THREE.Group();
  cat.name = 'room-cat';
  const bodyRig = new THREE.Group();
  cat.add(bodyRig);

  // Invisible generous hit proxy so clicking the cat feels effortless
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 12, 10),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitMesh.position.set(0, 0.22, 0.04);
  hitMesh.userData.isCatHit = true;
  cat.add(hitMesh);

  // Soft dynamic contact AO shadow that grounds the cat on the rug & armchair cushion
  const contactTex = createContactShadowTexture();
  const contactShadowMat = new THREE.MeshBasicMaterial({
    ...(contactTex ? { map: contactTex } : {}),
    color: 0x261a12,
    transparent: true,
    opacity: contactTex ? 0.52 : 0,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.62), contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.004, 0.01);
  cat.add(contactShadow);

  const tabbyPbr = createTabbyFurPbr();
  const furPbr = roomPbrTextures('fur');
  const irisTex = createCatIrisTexture();

  // Velvet-sheen physical fur materials (eliminates flat PS2 plastic shading!)
  const furMain = new THREE.MeshPhysicalMaterial({
    color: tabbyPbr ? 0xffffff : 0xe59c62,
    roughness: 0.86,
    metalness: 0.0,
    sheen: 0.82,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(0xffe1c2),
    ...(tabbyPbr
      ? {
          map: tabbyPbr.map,
          normalMap: tabbyPbr.normalMap,
          normalScale: new THREE.Vector2(0.42, 0.42),
        }
      : {}),
  });

  const furCream = new THREE.MeshPhysicalMaterial({
    color: 0xfdf8f1,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.75,
    sheenRoughness: 0.62,
    sheenColor: new THREE.Color(0xffffff),
    ...(furPbr
      ? {
          map: furPbr.map,
          normalMap: furPbr.normalMap,
          normalScale: new THREE.Vector2(0.32, 0.32),
        }
      : {}),
  });

  const furStripe = new THREE.MeshPhysicalMaterial({
    color: 0xb66936,
    roughness: 0.84,
    metalness: 0.0,
    sheen: 0.68,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xf5bf94),
    ...(furPbr ? { normalMap: furPbr.normalMap, normalScale: new THREE.Vector2(0.35, 0.35) } : {}),
  });

  const blushMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4bdb9,
    roughness: 0.72,
    metalness: 0.0,
    sheen: 0.45,
    sheenColor: new THREE.Color(0xffdedc),
  });

  const noseMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6888d,
    roughness: 0.28,
    metalness: 0.02,
    clearcoat: 0.78,
    clearcoatRoughness: 0.18,
  });

  const eyeIrisMat = new THREE.MeshPhysicalMaterial({
    color: irisTex ? 0xffffff : 0x264830,
    ...(irisTex ? { map: irisTex } : {}),
    roughness: 0.08,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.95,
  });

  const eyeLinerMat = new THREE.MeshStandardMaterial({
    color: 0x241a18,
    roughness: 0.48,
    metalness: 0.02,
  });

  const whiskerMat = new THREE.MeshStandardMaterial({
    color: 0xfffaf3,
    roughness: 0.42,
    metalness: 0.05,
  });

  const collarMat = new THREE.MeshPhysicalMaterial({
    color: accentColor,
    roughness: 0.34,
    metalness: 0.12,
    clearcoat: 0.45,
    clearcoatRoughness: 0.28,
  });

  const bellMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2d99b,
    roughness: 0.16,
    metalness: 0.92,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
  });

  // High-subdivision unit sphere for buttery smooth organic volumes
  const unitSphere = new THREE.SphereGeometry(1, 32, 24);
  const addEllipsoid = (
    mat: THREE.Material,
    pos: [number, number, number],
    scale: [number, number, number],
    parent: THREE.Object3D = bodyRig
  ) => {
    const mesh = new THREE.Mesh(unitSphere, mat);
    mesh.position.set(...pos);
    mesh.scale.set(...scale);
    parent.add(mesh);
    return mesh;
  };

  // --- SCULPTED TORSO & FLUFFY CHEST ---
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.21, 0);
  bodyRig.add(torsoGroup);

  const torsoMesh = new THREE.Mesh(createSculptedTorsoGeometry(), furMain);
  torsoMesh.scale.set(1.0, 0.96, 1.04);
  torsoGroup.add(torsoMesh);

  // Plush cream chest bib + soft belly + rounded shoulder/haunch sculpting
  addEllipsoid(furCream, [0, -0.012, 0.135], [0.098, 0.098, 0.078], torsoGroup);
  addEllipsoid(furCream, [0, -0.058, 0.012], [0.088, 0.068, 0.148], torsoGroup);
  addEllipsoid(furMain, [0, -0.008, -0.105], [0.116, 0.106, 0.114], torsoGroup);
  // Subtle fluffy neck ruff tuft
  addEllipsoid(furCream, [0, 0.02, 0.166], [0.068, 0.056, 0.05], torsoGroup);

  // Designer accent collar + metallic buckle ring + polished gold jingle bell
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.012, 16, 36), collarMat);
  collar.position.set(0, 0.048, 0.158);
  collar.rotation.x = Math.PI / 2 + 0.42;
  torsoGroup.add(collar);

  const bellLoop = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0025, 10, 18), bellMat);
  bellLoop.position.set(0, 0.024, 0.228);
  torsoGroup.add(bellLoop);

  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.019, 20, 16), bellMat);
  bell.position.set(0, 0.009, 0.232);
  torsoGroup.add(bell);

  // --- NECK & SCULPTED FELINE HEAD ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.295, 0.185);
  bodyRig.add(headPivot);

  const neckBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.084, 0.095, 24), furMain);
  neckBridge.position.set(0, -0.042, -0.025);
  neckBridge.rotation.x = 0.38;
  headPivot.add(neckBridge);

  const head = new THREE.Group();
  head.position.set(0, 0.026, 0.018);
  headPivot.add(head);

  // Anatomically contoured cranium + soft feline cheeks + muzzle cushions + chin
  addEllipsoid(furMain, [0, 0.002, 0], [0.125, 0.11, 0.112], head);
  addEllipsoid(furMain, [0, 0.046, 0.022], [0.096, 0.064, 0.082], head); // brow ridge fullness
  [-1, 1].forEach((side) => {
    addEllipsoid(furMain, [side * 0.076, -0.024, 0.046], [0.06, 0.046, 0.052], head); // fluffy cheeks
    addEllipsoid(furCream, [side * 0.031, -0.03, 0.098], [0.037, 0.03, 0.032], head); // whisker pads
  });
  addEllipsoid(furCream, [0, -0.054, 0.086], [0.034, 0.024, 0.028], head); // soft chin

  // Subtle forehead tabby "M" stripes
  [-0.023, 0, 0.023].forEach((xOff, idx) => {
    const mark = addEllipsoid(
      furStripe,
      [xOff, 0.076 - Math.abs(idx - 1) * 0.005, 0.07],
      [0.0075, 0.024, 0.011],
      head
    );
    mark.rotation.x = -0.58;
    mark.rotation.z = xOff * -3.5;
  });

  // Sculpted wet glossy nose + delicate ":3" smile line
  const nose = new THREE.Mesh(createSculptedNoseGeometry(), noseMat);
  nose.position.set(0, -0.014, 0.12);
  nose.rotation.x = 0.18;
  head.add(nose);

  [-1, 1].forEach((side) => {
    const mouthCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, -0.025, 0.122),
      new THREE.Vector3(side * 0.014, -0.04, 0.12),
      new THREE.Vector3(side * 0.028, -0.032, 0.113)
    );
    head.add(new THREE.Mesh(new THREE.TubeGeometry(mouthCurve, 12, 0.0022, 8, false), eyeLinerMat));
  });

  // Sculpted curved beveled ears with inner blush concha & soft fur tufts
  const outerEarGeo = createSculptedEarGeometry(1.0, 0.02);
  const innerEarGeo = createSculptedEarGeometry(0.66, 0.01);
  const earPivots: THREE.Group[] = [];
  [-1, 1].forEach((side) => {
    const earPivot = new THREE.Group();
    earPivot.position.set(side * 0.074, 0.076, -0.004);
    earPivot.rotation.set(0.14, side * 0.24, -side * 0.28);
    head.add(earPivot);
    earPivots.push(earPivot);

    const outerEar = new THREE.Mesh(outerEarGeo, furMain);
    earPivot.add(outerEar);

    const innerEar = new THREE.Mesh(innerEarGeo, blushMat);
    innerEar.position.set(0, -0.004, 0.014);
    earPivot.add(innerEar);

    // Delicate cream ear-base fur tuft
    const tuft = addEllipsoid(furCream, [side * -0.01, 0.012, 0.019], [0.018, 0.013, 0.01], earPivot);
    tuft.rotation.z = side * 0.35;
  });

  // --- LAYERED GLOSSY FELINE EYES + SLEEPING EYELIDS ---
  const awakeEyes = new THREE.Group();
  const sleepEyes = new THREE.Group();
  head.add(awakeEyes, sleepEyes);

  const eyeGlobeGeo = new THREE.SphereGeometry(0.022, 24, 18);
  const eyeSocketGeo = new THREE.TorusGeometry(0.0215, 0.0036, 10, 24);

  [-1, 1].forEach((side) => {
    const eyeCluster = new THREE.Group();
    eyeCluster.position.set(side * 0.047, 0.016, 0.095);
    eyeCluster.rotation.y = side * 0.24;
    awakeEyes.add(eyeCluster);

    // Subtle dark feline eyeliner rim
    const rim = new THREE.Mesh(eyeSocketGeo, eyeLinerMat);
    rim.scale.set(0.96, 1.06, 0.7);
    rim.position.z = 0.004;
    eyeCluster.add(rim);

    // Glossy textured iris + clearcoat corneal dome facing forward (+Z)
    const eyeball = new THREE.Mesh(eyeGlobeGeo, eyeIrisMat);
    eyeball.scale.set(0.95, 1.06, 0.72);
    eyeball.rotation.y = -Math.PI / 2; // align UV center with +Z front of eye
    eyeCluster.add(eyeball);

    // Curved peaceful closed eyelids (visible when sleeping or happy-blinking)
    const lidCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(side * 0.025, 0.017, 0.106),
      new THREE.Vector3(side * 0.047, 0.005, 0.117),
      new THREE.Vector3(side * 0.07, 0.02, 0.099)
    );
    sleepEyes.add(new THREE.Mesh(new THREE.TubeGeometry(lidCurve, 16, 0.004, 10, false), eyeLinerMat));

    // Delicate curving tapered whiskers (3 per cheek)
    for (let j = 0; j < 3; j++) {
      const yBase = -0.024 - j * 0.0085;
      const wCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(side * 0.048, yBase, 0.105),
        new THREE.Vector3(side * 0.112, yBase + (1 - j) * 0.008, 0.108),
        new THREE.Vector3(side * 0.168, yBase - 0.014 + (1 - j) * 0.01, 0.086)
      );
      head.add(new THREE.Mesh(new THREE.TubeGeometry(wCurve, 12, 0.0014, 6, false), whiskerMat));
    }
  });

  // --- 4 TWO-JOINT ARTICULATED LEGS (HIP -> KNEE/ELBOW -> SCULPTED PAW + TOES) ---
  interface LegRig {
    hip: THREE.Group;
    knee: THREE.Group;
    paw: THREE.Group;
    isFront: boolean;
    side: number;
  }
  const legs: LegRig[] = [];
  const legSpecs: { x: number; z: number; isFront: boolean; side: number }[] = [
    { x: -0.066, z: 0.122, isFront: true, side: -1 },
    { x: 0.066, z: 0.122, isFront: true, side: 1 },
    { x: -0.074, z: -0.112, isFront: false, side: -1 },
    { x: 0.074, z: -0.112, isFront: false, side: 1 },
  ];

  const upperFrontGeo = new THREE.CapsuleGeometry(0.031, 0.046, 10, 18);
  const upperHindGeo = new THREE.CapsuleGeometry(0.037, 0.048, 10, 18);
  const lowerLegGeo = new THREE.CapsuleGeometry(0.024, 0.046, 10, 18);

  legSpecs.forEach(({ x, z, isFront, side }) => {
    const hip = new THREE.Group();
    hip.position.set(x, 0.158, z);
    bodyRig.add(hip);

    const upper = new THREE.Mesh(isFront ? upperFrontGeo : upperHindGeo, furMain);
    upper.position.set(0, -0.036, isFront ? 0 : -0.004);
    hip.add(upper);

    // Knee / Elbow secondary joint
    const knee = new THREE.Group();
    knee.position.set(0, -0.072, isFront ? 0.002 : -0.008);
    hip.add(knee);

    const lower = new THREE.Mesh(lowerLegGeo, furMain);
    lower.position.set(0, -0.032, 0.004);
    knee.add(lower);

    // Cream sock ankle + sculpted paw with 3 plush toes
    const paw = new THREE.Group();
    paw.position.set(0, -0.064, 0.015);
    knee.add(paw);

    addEllipsoid(furCream, [0, 0.002, 0], [0.031, 0.021, 0.038], paw);
    [-0.015, 0, 0.015].forEach((tx, ti) => {
      addEllipsoid(
        furCream,
        [tx, -0.004, 0.026 + (ti === 1 ? 0.004 : 0)],
        [0.011, 0.01, 0.014],
        paw
      );
    });

    legs.push({ hip, knee, paw, isFront, side });
  });

  // --- 7-SEGMENT SMOOTH TAPERED PLUSH TAIL ---
  const tailRoot = new THREE.Group();
  tailRoot.position.set(0, 0.22, -0.195);
  bodyRig.add(tailRoot);

  const tailSegs: THREE.Group[] = [];
  let parentTail: THREE.Object3D = tailRoot;
  const segCount = 7;
  const segLen = 0.056;
  for (let i = 0; i < segCount; i++) {
    const seg = new THREE.Group();
    if (i > 0) seg.position.set(0, 0, -segLen);
    parentTail.add(seg);
    tailSegs.push(seg);

    const tNorm = i / (segCount - 1);
    const radius = 0.03 - tNorm * 0.009 + Math.sin(tNorm * Math.PI) * 0.004;
    const mat = i === segCount - 1 ? furCream : i % 2 === 1 ? furStripe : furMain;
    const limb = new THREE.Mesh(new THREE.CapsuleGeometry(radius, segLen * 0.82, 10, 18), mat);
    limb.rotation.x = Math.PI / 2;
    limb.position.set(0, 0, -segLen * 0.5);
    seg.add(limb);

    parentTail = seg;
  }

  // --- FLOATING SLEEPING "z z z" SPRITES & HAPPY PET HEARTS ---
  const zGroup = new THREE.Group();
  cat.add(zGroup);
  const zTex = createSleepZTexture(accentColor);
  const zSprites: { sprite: THREE.Sprite; mat: THREE.SpriteMaterial; offset: number }[] = [];
  if (zTex) {
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.SpriteMaterial({
        map: zTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(0.11, 0.11, 1);
      zGroup.add(sprite);
      zSprites.push({ sprite, mat, offset: i / 3 });
    }
  }

  const heartTex = createHeartSpriteTexture(accentColor);
  const heartMat = new THREE.SpriteMaterial({
    ...(heartTex ? { map: heartTex } : {}),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const heartSprite = new THREE.Sprite(heartMat);
  heartSprite.scale.set(0.12, 0.12, 1);
  heartSprite.visible = false;
  cat.add(heartSprite);

  const update = (
    time: number,
    reduced: boolean,
    wakeElapsed: number | null = null,
    petPulse = 0
  ): CatPose => {
    const inWakeRoutine = wakeElapsed !== null && wakeElapsed < CAT_TIMING.wakeDuration;
    const pose = inWakeRoutine
      ? catWakePose(wakeElapsed, reduced)
      : catPose(time, reduced);

    cat.position.set(pose.x, pose.y, pose.z);
    cat.rotation.y = pose.rotation;

    // Grounded contact shadow dynamically softens during the leap
    const airArc = Math.sin(pose.jump * Math.PI);
    contactShadow.position.y = pose.jump > 0 && pose.jump < 1 ? -airArc * 0.32 : 0.004;
    const shadowScale = 1 + pose.curl * 0.14 - airArc * 0.25;
    contactShadow.scale.set(shadowScale, shadowScale, 1);
    contactShadowMat.opacity = contactTex ? (0.48 - airArc * 0.34) : 0;

    // Subtle purr micro-shimmer & happy stretch when user pets the cat
    const purr = petPulse * Math.sin(time * 38) * 0.008;

    // Body squash/crouch, bow stretch elongation, spine sway, and leap pitch
    bodyRig.scale.set(
      1 + pose.curl * 0.07 + pose.crouchAmt * 0.04 - pose.stretchBow * 0.05 + purr,
      pose.crouch + petPulse * 0.025,
      1 - pose.curl * 0.07 + airArc * 0.09 + pose.stretchBow * 0.22
    );
    bodyRig.position.y = -pose.curl * 0.045 - pose.stretchBow * 0.03 + pose.stretchArch * 0.03;
    bodyRig.rotation.x = pose.pitch;
    bodyRig.rotation.z = pose.walkBlend * Math.sin(pose.walkPhase) * 0.032; // organic shoulder hip roll

    torsoGroup.rotation.y = pose.curl * 0.15 + pose.walkBlend * Math.cos(pose.walkPhase) * 0.05;
    torsoMesh.scale.set(
      1.0 * (1 + pose.breath * 1.15),
      0.96 * (1 + pose.breath * 1.35 + pose.stretchArch * 0.14),
      1.04 + pose.stretchBow * 0.16
    );

    // Expressive head motion: look up -> stretch bow low -> cozy nap tuck -> nuzzle on pet
    const headWalkBob = pose.walkBlend * Math.sin(pose.walkPhase * 2) * 0.009;
    const sleepBreathHead = pose.sleeping ? pose.breath * 0.32 : 0;
    headPivot.position.set(
      pose.curl * 0.035,
      0.295 -
        pose.curl * 0.105 -
        pose.crouchAmt * 0.035 -
        pose.stretchBow * 0.12 +
        headWalkBob +
        sleepBreathHead +
        petPulse * 0.022,
      0.185 - pose.curl * 0.03 + pose.stretchBow * 0.07
    );
    headPivot.rotation.set(
      -pose.lookUp * 0.44 +
        pose.curl * 0.28 +
        airArc * 0.14 -
        pose.stretchBow * 0.34 -
        petPulse * 0.24,
      pose.curl * -0.42 +
        pose.walkBlend * Math.sin(pose.walkPhase * 0.5) * 0.09 +
        Math.sin(petPulse * Math.PI) * 0.18,
      pose.curl * 0.24 + petPulse * 0.12
    );

    // Independent ear perk, gentle double-flick on pet, and dream twitches
    earPivots.forEach((ear, idx) => {
      const side = idx === 0 ? -1 : 1;
      const twitch = (idx === 1 ? pose.earTwitch * 0.3 : 0) + petPulse * 0.34 * side;
      ear.rotation.x =
        0.14 + pose.lookUp * 0.22 - pose.curl * 0.14 + pose.stretchBow * 0.18 + Math.abs(twitch);
      ear.rotation.z = -side * (0.28 - pose.lookUp * 0.08 + pose.curl * 0.1) + twitch * 0.52;
    });

    const eyesClosed = pose.sleeping || petPulse > 0.35;
    awakeEyes.visible = !eyesClosed;
    awakeEyes.scale.y = Math.max(0.08, 1 - pose.blink * 0.92);
    sleepEyes.visible = eyesClosed;

    // 2-joint articulated gait: hip swing + natural knee bend on lift + paw flex
    legs.forEach(({ hip, knee, paw, isFront, side }) => {
      const phaseOffset = (isFront ? 0 : Math.PI) + (side > 0 ? 0 : Math.PI);
      const legCycle = pose.walkPhase + phaseOffset;
      const lift = pose.walkBlend * Math.max(0, Math.sin(legCycle));

      const phaseSign = (isFront ? 1 : -1) * side;
      const walkSwing = pose.stride * phaseSign;
      const jumpPose = isFront ? -airArc * 0.85 : airArc * 0.9;
      const crouchPose = isFront ? -pose.crouchAmt * 0.28 : pose.crouchAmt * 0.35;
      const stretchPose = isFront ? -pose.stretchBow * 1.05 : pose.stretchBow * 0.22;
      const tuckPose = isFront ? -pose.curl * 1.25 : -pose.curl * 1.1;

      hip.rotation.x = walkSwing + jumpPose + crouchPose + stretchPose + tuckPose;
      hip.rotation.z = pose.curl * side * 0.16;
      hip.position.y = 0.158 - pose.curl * 0.035;

      // Secondary knee/elbow flexion: bends smoothly when paw lifts or curls to sleep
      const kneeBend = isFront
        ? lift * 0.62 + pose.curl * 0.45 + airArc * 0.45
        : -lift * 0.58 - pose.crouchAmt * 0.42 - pose.curl * 0.35;
      knee.rotation.x = kneeBend;

      // Paw counter-rotation so feet meet the floor softly
      paw.rotation.x = -kneeBend * 0.45 + lift * 0.25;
    });

    // Smooth 7-segment phase-lagged traveling tail wave
    const crouchSwish = pose.crouchAmt * Math.sin(time * 7.8) * 0.22;
    const stretchQuiver = pose.stretchBow * Math.sin(time * 18) * 0.05;
    const sleepElapsed = Math.max(0, time - CAT_TIMING.curlEnd);

    tailRoot.position.y = 0.22 - pose.curl * 0.09 + pose.stretchBow * 0.07;
    tailSegs.forEach((seg, i) => {
      const lag = i * 0.42;
      const waveY =
        Math.sin(time * 2.7 - lag) * (0.11 * pose.walkBlend + 0.055 * (1 - pose.curl));
      const sleepTipWave =
        pose.sleeping && !reduced
          ? Math.sin(sleepElapsed * 0.95 - lag * 0.6) * (0.025 + i * 0.011)
          : 0;
      const petWag = petPulse * Math.sin(time * 14 - lag) * 0.14;

      if (i === 0) {
        const walkLift =
          (0.68 + pose.stretchBow * 0.45) *
          (1 - pose.crouchAmt * 0.85) *
          (1 - airArc * 0.75) *
          (1 - pose.curl);
        seg.rotation.x = walkLift - pose.curl * 0.24;
        seg.rotation.y = waveY + crouchSwish + stretchQuiver + pose.curl * 0.5 + petWag;
      } else {
        const walkCurve = (i < 4 ? 0.11 : -0.14) * (1 - pose.curl) * (1 - airArc);
        const curlBend = pose.curl * (0.34 + i * 0.045);
        seg.rotation.x = walkCurve - pose.curl * 0.03;
        seg.rotation.y =
          waveY * (0.7 + i * 0.12) +
          crouchSwish * (0.55 + i * 0.12) +
          stretchQuiver +
          curlBend +
          sleepTipWave +
          petWag;
      }
    });

    // Peaceful looping "z z z" sprites drifting upward when asleep
    const showSleepZ = pose.sleeping && !reduced && !inWakeRoutine && petPulse < 0.05;
    zSprites.forEach(({ sprite, mat, offset }) => {
      if (!showSleepZ) {
        sprite.visible = false;
        mat.opacity = 0;
        return;
      }
      sprite.visible = true;
      const cycle = (time * 0.36 + offset) % 1;
      sprite.position.set(
        0.04 + Math.sin(cycle * Math.PI * 2 + offset * 4) * 0.065 + cycle * 0.12,
        0.34 + cycle * 0.44,
        0.18
      );
      const size = 0.085 + cycle * 0.095;
      sprite.scale.set(size, size, 1);
      mat.opacity = Math.sin(cycle * Math.PI) * 0.85;
    });

    // Floating heart sprite when the user pets the cat (taps 1 & 2)
    if (heartTex && petPulse > 0.02 && !reduced) {
      heartSprite.visible = true;
      heartSprite.position.set(0.06, 0.42 + (1 - petPulse) * 0.16, 0.24);
      const hs = 0.08 + petPulse * 0.09;
      heartSprite.scale.set(hs, hs, 1);
      heartMat.opacity = Math.min(1, petPulse * 1.25);
    } else {
      heartSprite.visible = false;
      heartMat.opacity = 0;
    }

    return pose;
  };

  return { cat, hitMesh, update };
}
