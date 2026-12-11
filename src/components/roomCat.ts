import * as THREE from 'three';
import { roomTexture } from './roomTextures';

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

  const curl = (1 - wakeUpU) + recurlU;
  const rotation = sleepYaw + spinU * Math.PI * 2;
  const stride = spinActive * Math.sin((t - 2.35) * 14.5) * 0.44;
  const circleBob = spinActive * Math.abs(Math.sin((t - 2.35) * 14.5)) * 0.014;

  // Cute blink right after waking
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
  const breath = sleeping ? Math.sin(sleepTime * 1.65) * 0.032 : 0;

  const landingSquish =
    t >= jumpEnd ? Math.exp(-landElapsed * 4.8) * Math.sin(Math.min(landElapsed * 9, Math.PI)) * 0.85 : 0;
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
  ctx.shadowColor = 'rgba(255, 255, 255, 0.85)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = accentHex;
  ctx.fillText('z', 64, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoomCat(accentColor = '#007AFF') {
  const cat = new THREE.Group();
  cat.name = 'room-cat';
  const bodyRig = new THREE.Group();
  cat.add(bodyRig);

  // Invisible generous hit proxy so clicking the cat feels effortless
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 12, 10),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitMesh.position.set(0, 0.22, 0.04);
  hitMesh.userData.isCatHit = true;
  cat.add(hitMesh);

  const furTex = roomTexture('fur');

  const furMain = new THREE.MeshStandardMaterial({
    color: 0xe39c67,
    roughness: 0.84,
    metalness: 0.03,
    ...(furTex ? { map: furTex, bumpMap: furTex, bumpScale: 0.005 } : {}),
  });
  const furCream = new THREE.MeshStandardMaterial({
    color: 0xfbf8f4,
    roughness: 0.88,
    metalness: 0.02,
    ...(furTex ? { map: furTex, bumpMap: furTex, bumpScale: 0.004 } : {}),
  });
  const furStripe = new THREE.MeshStandardMaterial({
    color: 0xb8703f,
    roughness: 0.86,
    metalness: 0.03,
  });
  const blushMat = new THREE.MeshStandardMaterial({
    color: 0xf0b8b5,
    roughness: 0.78,
    metalness: 0.02,
  });
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0xe89496,
    roughness: 0.5,
    metalness: 0.04,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x1c1d24,
    roughness: 0.12,
    metalness: 0.12,
  });
  const eyeShineMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.55,
    roughness: 0.08,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.42,
    metalness: 0.18,
  });
  const bellMat = new THREE.MeshStandardMaterial({
    color: 0xf0e4c8,
    roughness: 0.2,
    metalness: 0.82,
  });

  const unitSphere = new THREE.SphereGeometry(1, 20, 14);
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

  // --- TORSO ---
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.21, 0);
  bodyRig.add(torsoGroup);

  const torsoMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.112, 0.21, 10, 20), furMain);
  torsoMesh.rotation.x = Math.PI / 2;
  torsoMesh.scale.set(0.96, 1.0, 0.94);
  torsoGroup.add(torsoMesh);

  addEllipsoid(furCream, [0, -0.015, 0.125], [0.095, 0.096, 0.075], torsoGroup);
  addEllipsoid(furCream, [0, -0.055, 0.01], [0.085, 0.068, 0.145], torsoGroup);
  addEllipsoid(furMain, [0, -0.012, -0.105], [0.112, 0.102, 0.108], torsoGroup);

  [-0.08, 0.0, 0.075].forEach((zPos, i) => {
    const stripeArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.098 - i * 0.003, 0.012, 6, 16, Math.PI * 0.85),
      furStripe
    );
    stripeArc.position.set(0, 0.018, zPos);
    stripeArc.rotation.z = Math.PI * 0.075;
    torsoGroup.add(stripeArc);
  });

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.011, 8, 22), collarMat);
  collar.position.set(0, 0.05, 0.155);
  collar.rotation.x = Math.PI / 2 + 0.42;
  torsoGroup.add(collar);

  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), bellMat);
  bell.position.set(0, 0.012, 0.228);
  torsoGroup.add(bell);

  // --- NECK & HEAD ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.295, 0.185);
  bodyRig.add(headPivot);

  const neckBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.08, 0.085, 14), furMain);
  neckBridge.position.set(0, -0.04, -0.025);
  neckBridge.rotation.x = 0.38;
  headPivot.add(neckBridge);

  const head = new THREE.Group();
  head.position.set(0, 0.025, 0.018);
  headPivot.add(head);

  addEllipsoid(furMain, [0, 0, 0], [0.122, 0.108, 0.11], head);
  [-1, 1].forEach((side) => {
    addEllipsoid(furMain, [side * 0.072, -0.025, 0.048], [0.056, 0.044, 0.048], head);
    addEllipsoid(furCream, [side * 0.032, -0.03, 0.095], [0.036, 0.03, 0.03], head);
  });
  addEllipsoid(furCream, [0, -0.054, 0.084], [0.032, 0.022, 0.028], head);

  [-0.022, 0, 0.022].forEach((xOff, idx) => {
    const mark = addEllipsoid(
      furStripe,
      [xOff, 0.074 - Math.abs(idx - 1) * 0.006, 0.068],
      [0.008, 0.024, 0.014],
      head
    );
    mark.rotation.x = -0.55;
  });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.016, 3), noseMat);
  nose.position.set(0, -0.014, 0.118);
  nose.rotation.set(Math.PI * 0.52, Math.PI, 0);
  head.add(nose);

  const earPivots: THREE.Group[] = [];
  [-1, 1].forEach((side) => {
    const earPivot = new THREE.Group();
    earPivot.position.set(side * 0.074, 0.076, -0.004);
    earPivot.rotation.set(0.14, side * 0.18, -side * 0.28);
    head.add(earPivot);
    earPivots.push(earPivot);

    const outerEar = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.105, 4), furMain);
    outerEar.position.set(0, 0.044, 0);
    outerEar.scale.set(0.95, 1, 0.58);
    outerEar.rotation.y = Math.PI / 4;
    earPivot.add(outerEar);

    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.068, 4), blushMat);
    innerEar.position.set(0, 0.036, 0.018);
    innerEar.scale.set(0.9, 1, 0.35);
    innerEar.rotation.y = Math.PI / 4;
    earPivot.add(innerEar);
  });

  const awakeEyes = new THREE.Group();
  const sleepEyes = new THREE.Group();
  head.add(awakeEyes, sleepEyes);

  [-1, 1].forEach((side) => {
    const eye = addEllipsoid(eyeMat, [side * 0.046, 0.016, 0.097], [0.02, 0.023, 0.013], awakeEyes);
    eye.rotation.y = side * 0.22;

    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 10, 8), eyeShineMat);
    catchlight.position.set(side * 0.042 + 0.005, 0.024, 0.109);
    awakeEyes.add(catchlight);

    const catchlightSmall = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 8, 6), eyeShineMat);
    catchlightSmall.position.set(side * 0.048 - 0.005, 0.01, 0.108);
    awakeEyes.add(catchlightSmall);

    const lidCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(side * 0.026, 0.016, 0.105),
      new THREE.Vector3(side * 0.047, 0.004, 0.114),
      new THREE.Vector3(side * 0.068, 0.018, 0.098)
    );
    sleepEyes.add(new THREE.Mesh(new THREE.TubeGeometry(lidCurve, 10, 0.0042, 6, false), eyeMat));

    for (let j = 0; j < 3; j++) {
      const yBase = -0.024 - j * 0.009;
      const wCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(side * 0.048, yBase, 0.104),
        new THREE.Vector3(side * 0.11, yBase + (1 - j) * 0.008, 0.108),
        new THREE.Vector3(side * 0.165, yBase - 0.012 + (1 - j) * 0.01, 0.088)
      );
      head.add(new THREE.Mesh(new THREE.TubeGeometry(wCurve, 8, 0.0017, 4, false), furCream));
    }
  });

  // --- 4 ARTICULATED LEGS ---
  interface LegRig {
    hip: THREE.Group;
    isFront: boolean;
    side: number;
  }
  const legs: LegRig[] = [];
  const legSpecs: { x: number; z: number; isFront: boolean; side: number }[] = [
    { x: -0.066, z: 0.122, isFront: true, side: -1 },
    { x: 0.066, z: 0.122, isFront: true, side: 1 },
    { x: -0.072, z: -0.112, isFront: false, side: -1 },
    { x: 0.072, z: -0.112, isFront: false, side: 1 },
  ];

  legSpecs.forEach(({ x, z, isFront, side }) => {
    const hip = new THREE.Group();
    hip.position.set(x, 0.158, z);
    bodyRig.add(hip);

    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFront ? 0.03 : 0.034, 0.082, 8, 12),
      furMain
    );
    upper.position.set(0, -0.068, 0);
    hip.add(upper);

    addEllipsoid(furCream, [0, -0.135, 0.016], [0.033, 0.023, 0.044], hip);
    legs.push({ hip, isFront, side });
  });

  // --- 5-SEGMENT ARTICULATED CURVING TAIL ---
  const tailRoot = new THREE.Group();
  tailRoot.position.set(0, 0.22, -0.195);
  bodyRig.add(tailRoot);

  const tailSegs: THREE.Group[] = [];
  let parentTail: THREE.Object3D = tailRoot;
  const segCount = 5;
  for (let i = 0; i < segCount; i++) {
    const seg = new THREE.Group();
    if (i > 0) seg.position.set(0, 0, -0.072);
    parentTail.add(seg);
    tailSegs.push(seg);

    const radius = 0.028 - i * 0.0022;
    const mat = i === segCount - 1 ? furCream : i % 2 === 1 ? furStripe : furMain;
    const limb = new THREE.Mesh(new THREE.CapsuleGeometry(radius, 0.056, 6, 12), mat);
    limb.rotation.x = Math.PI / 2;
    limb.position.set(0, 0, -0.036);
    seg.add(limb);

    parentTail = seg;
  }

  // --- FLOATING SLEEPING "z z z" SPRITES (Looping gently while asleep!) ---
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

    // Body squash/crouch, bow stretch elongation, and leap pitch
    bodyRig.scale.set(
      1 + pose.curl * 0.07 + pose.crouchAmt * 0.04 - pose.stretchBow * 0.05,
      pose.crouch,
      1 - pose.curl * 0.07 + Math.sin(pose.jump * Math.PI) * 0.08 + pose.stretchBow * 0.22
    );
    bodyRig.position.y = -pose.curl * 0.045 - pose.stretchBow * 0.03 + pose.stretchArch * 0.03;
    bodyRig.rotation.x = pose.pitch;

    torsoGroup.rotation.y = pose.curl * 0.14;
    torsoMesh.scale.set(
      0.96 * (1 + pose.breath * 1.15),
      1.0 + pose.stretchBow * 0.16,
      0.94 * (1 + pose.breath * 1.4 + pose.stretchArch * 0.14)
    );

    // Expressive head motion: look up -> stretch bow low -> cozy nap tuck
    const headWalkBob = pose.walkBlend * Math.sin(pose.walkPhase * 2) * 0.008;
    headPivot.position.set(
      pose.curl * 0.035,
      0.295 - pose.curl * 0.105 - pose.crouchAmt * 0.035 - pose.stretchBow * 0.12 + headWalkBob,
      0.185 - pose.curl * 0.03 + pose.stretchBow * 0.07
    );
    headPivot.rotation.set(
      -pose.lookUp * 0.44 +
        pose.curl * 0.28 +
        Math.sin(pose.jump * Math.PI) * 0.14 -
        pose.stretchBow * 0.34,
      pose.curl * -0.42 + pose.walkBlend * Math.sin(pose.walkPhase * 0.5) * 0.08,
      pose.curl * 0.24
    );

    // Ears perk on wake/look, react gently to taps (petPulse), and twitch during sleep
    earPivots.forEach((ear, idx) => {
      const side = idx === 0 ? -1 : 1;
      const twitch = (idx === 1 ? pose.earTwitch * 0.28 : 0) + petPulse * 0.32 * side;
      ear.rotation.x = 0.14 + pose.lookUp * 0.22 - pose.curl * 0.14 + pose.stretchBow * 0.18 + Math.abs(twitch);
      ear.rotation.z = -side * (0.28 - pose.lookUp * 0.08 + pose.curl * 0.1) + twitch * 0.5;
    });

    awakeEyes.visible = !pose.sleeping;
    awakeEyes.scale.y = Math.max(0.08, 1 - pose.blink * 0.92);
    sleepEyes.visible = pose.sleeping;

    // 4-legged gait, bow stretch reach, leap, and tucked sleeping paws
    const airArc = Math.sin(pose.jump * Math.PI);
    legs.forEach(({ hip, isFront, side }) => {
      const phaseSign = (isFront ? 1 : -1) * side;
      const walkSwing = pose.stride * phaseSign;
      const jumpPose = isFront ? -airArc * 0.85 : airArc * 0.9;
      const crouchPose = isFront ? -pose.crouchAmt * 0.28 : pose.crouchAmt * 0.35;
      const stretchPose = isFront ? -pose.stretchBow * 1.05 : pose.stretchBow * 0.22;
      const tuckPose = isFront ? -pose.curl * 1.25 : -pose.curl * 1.1;

      hip.rotation.x = walkSwing + jumpPose + crouchPose + stretchPose + tuckPose;
      hip.rotation.z = pose.curl * side * 0.16;
      hip.position.y = 0.158 - pose.curl * 0.035;
    });

    // Articulated 5-segment tail
    const sway = Math.sin(time * 2.6) * (0.14 * pose.walkBlend + 0.06 * (1 - pose.curl));
    const crouchSwish = pose.crouchAmt * Math.sin(time * 7.5) * 0.22;
    const stretchQuiver = pose.stretchBow * Math.sin(time * 18) * 0.07;
    const sleepTipWave =
      pose.sleeping && !reduced ? Math.sin(Math.max(0, time - CAT_TIMING.curlEnd) * 0.9) * 0.06 : 0;

    tailRoot.position.y = 0.22 - pose.curl * 0.09 + pose.stretchBow * 0.07;
    tailSegs.forEach((seg, i) => {
      if (i === 0) {
        const walkLift =
          (0.72 + pose.stretchBow * 0.45) *
          (1 - pose.crouchAmt * 0.85) *
          (1 - airArc * 0.75) *
          (1 - pose.curl);
        seg.rotation.x = walkLift - pose.curl * 0.28;
        seg.rotation.y = sway + crouchSwish + stretchQuiver + pose.curl * 0.62;
      } else {
        const walkCurve = (i < 3 ? 0.16 : -0.18) * (1 - pose.curl) * (1 - airArc);
        const curlBend = pose.curl * (0.48 + i * 0.07);
        seg.rotation.x = walkCurve - pose.curl * 0.04;
        seg.rotation.y =
          sway * (0.65 + i * 0.15) +
          crouchSwish * (0.7 + i * 0.2) +
          stretchQuiver +
          curlBend +
          (i >= 3 ? sleepTipWave : 0);
      }
    });

    // Peaceful looping "z z z" sprites drifting upward when asleep!
    const showSleepZ = pose.sleeping && !reduced && !inWakeRoutine;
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

    return pose;
  };

  return { cat, hitMesh, update };
}
