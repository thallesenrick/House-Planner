import * as THREE from 'three';
import { Model3DColors, Model3DId, Model3DPartKey } from './catalog';

function mat(
  color: string | number,
  roughness = 0.55,
  metalness = 0.1,
  extra?: Partial<THREE.MeshStandardMaterialParameters>
) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness,
    metalness,
    ...extra,
  });
}

function box(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  return mesh;
}

function cyl(
  rt: number,
  rb: number,
  h: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  seg = 24
) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
  mesh.position.set(x, y, z);
  return mesh;
}

function sphere(
  r: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  seg = 20
) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg), material);
  mesh.position.set(x, y, z);
  return mesh;
}

function normalizeAndCenter(group: THREE.Group, targetSize = 1.65): THREE.Group {
  const bbox = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  bbox.getSize(size);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = targetSize / maxDim;
  group.scale.setScalar(scale);

  const scaledBox = new THREE.Box3().setFromObject(group);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  group.position.x -= scaledCenter.x;
  group.position.z -= scaledCenter.z;
  group.position.y -= scaledBox.min.y;

  const wrapper = new THREE.Group();
  wrapper.add(group);
  return wrapper;
}

export function buildFurnitureModel(
  id: Model3DId,
  customColors?: Model3DColors
): THREE.Group {
  const g = new THREE.Group();
  const c = (key: Model3DPartKey, fallback: string) =>
    customColors?.[key] || fallback;

  const woodRustic = mat('#9e6b43', 0.68, 0.04);
  const woodLight = mat('#c79968', 0.62, 0.04);
  const woodDark = mat('#5c3c24', 0.65, 0.05);
  const whiteMatte = mat('#f6f2ea', 0.45, 0.04);
  const creamSoft = mat('#ebe3d3', 0.55, 0.02);
  const inox = mat('#c6cdd4', 0.28, 0.72);
  const chrome = mat('#e2e8f0', 0.16, 0.9);
  const brass = mat('#d49b35', 0.26, 0.8);
  const darkMetal = mat('#27272a', 0.4, 0.55);
  const glassDark = mat('#181c22', 0.12, 0.35);
  const mirrorMat = mat('#c8dce8', 0.08, 0.92);
  const oliveGreen = mat('#2b6e52', 0.62, 0.04);
  const cobalt = mat('#2c5aa0', 0.58, 0.05);
  const mustard = mat('#d4941e', 0.58, 0.05);
  const berry = mat('#b83b5e', 0.6, 0.05);

  switch (id) {
    case 'geladeira': {
      const doorMat = mat(c('primary', '#d7dde3'), 0.25, 0.65);
      const bodyMat = mat(c('secondary', '#b8c0c8'), 0.32, 0.55);
      const handleMat = mat(c('detail', '#27272a'), 0.4, 0.55);
      g.add(box(0.86, 1.72, 0.76, bodyMat, 0, 0.9, 0));
      g.add(box(0.84, 0.52, 0.06, doorMat, 0, 1.48, 0.39));
      g.add(box(0.84, 1.12, 0.06, doorMat, 0, 0.62, 0.39));
      g.add(box(0.85, 0.025, 0.05, handleMat, 0, 1.2, 0.38));
      g.add(box(0.038, 0.36, 0.04, handleMat, -0.34, 1.47, 0.43));
      g.add(box(0.038, 0.56, 0.04, handleMat, -0.34, 0.86, 0.43));
      g.add(box(0.18, 0.1, 0.02, glassDark, 0.15, 1.46, 0.425));
      g.add(
        box(
          0.11,
          0.03,
          0.01,
          mat('#38bdf8', 0.2, 0.1, { emissive: 0x0ea5e9, emissiveIntensity: 0.75 }),
          0.15,
          1.47,
          0.436
        )
      );
      [-0.34, 0.34].forEach((x) =>
        [-0.28, 0.28].forEach((z) => g.add(cyl(0.04, 0.04, 0.06, darkMetal, x, 0.03, z, 12)))
      );
      break;
    }

    case 'balcao_cozinha': {
      const doorMat = mat(c('primary', '#f6f2ea'), 0.45, 0.04);
      const bodyMat = mat(c('secondary', '#9e6b43'), 0.68, 0.04);
      const topMat = mat(c('accent', '#5c3c24'), 0.62, 0.05);
      g.add(box(1.9, 0.82, 0.58, bodyMat, 0, 0.49, 0));
      [-0.84, -0.28, 0.28, 0.84].forEach((x) =>
        [-0.22, 0.22].forEach((z) => g.add(cyl(0.028, 0.024, 0.1, darkMetal, x, 0.05, z, 10)))
      );
      g.add(box(0.42, 0.74, 0.04, doorMat, -0.7, 0.49, 0.3));
      g.add(box(0.42, 0.74, 0.04, doorMat, -0.25, 0.49, 0.3));
      g.add(box(0.42, 0.74, 0.04, doorMat, 0.7, 0.49, 0.3));
      [0.73, 0.49, 0.25].forEach((y) => {
        g.add(box(0.42, 0.21, 0.04, doorMat, 0.22, y, 0.3));
        g.add(box(0.16, 0.022, 0.03, inox, 0.22, y + 0.04, 0.33));
      });
      [-0.54, -0.41, 0.54].forEach((x) => {
        g.add(box(0.022, 0.18, 0.03, inox, x, 0.66, 0.33));
      });
      g.add(box(1.94, 0.06, 0.62, topMat, 0, 0.91, 0.01));
      break;
    }

    case 'tampo_pia': {
      const topMat = mat(c('primary', '#9e6b43'), 0.64, 0.04);
      const edgeMat = mat(c('secondary', '#5c3c24'), 0.65, 0.05);
      g.add(box(1.8, 0.12, 0.86, topMat, 0, 0.22, 0));
      [-0.26, 0, 0.26].forEach((z) => {
        g.add(box(1.78, 0.01, 0.12, edgeMat, 0, 0.285, z));
      });
      g.add(box(1.82, 0.13, 0.04, edgeMat, 0, 0.22, 0.43));
      g.add(box(1.8, 0.14, 0.05, edgeMat, 0, 0.34, -0.4));
      g.add(box(0.12, 0.16, 0.6, darkMetal, -0.68, 0.08, 0));
      g.add(box(0.12, 0.16, 0.6, darkMetal, 0.68, 0.08, 0));
      break;
    }

    case 'armario_aereo': {
      const doorMat = mat(c('primary', '#f6f2ea'), 0.44, 0.04);
      const bodyMat = mat(c('secondary', '#ebe3d3'), 0.6, 0.04);
      const detailMat = mat(c('detail', '#c79968'), 0.45, 0.35);
      g.add(box(1.36, 0.72, 0.42, bodyMat, 0, 0.42, 0));
      g.add(box(0.64, 0.68, 0.045, doorMat, -0.33, 0.42, 0.22));
      g.add(box(0.64, 0.68, 0.045, doorMat, 0.33, 0.42, 0.22));
      g.add(box(0.025, 0.22, 0.03, detailMat, -0.07, 0.34, 0.25));
      g.add(box(0.025, 0.22, 0.03, detailMat, 0.07, 0.34, 0.25));
      g.add(box(1.36, 0.04, 0.44, detailMat, 0, 0.05, 0.01));
      break;
    }

    case 'cooktop': {
      const glassMat = mat(c('primary', '#181c22'), 0.14, 0.35);
      const ringColor = c('accent', '#e05a2b');
      const glowRingMat = mat(ringColor, 0.25, 0.1, {
        emissive: new THREE.Color(ringColor),
        emissiveIntensity: 0.72,
      });
      g.add(box(1.5, 0.1, 1.15, glassMat, 0, 0.12, 0));
      g.add(box(1.56, 0.05, 1.2, darkMetal, 0, 0.06, 0));
      const burners: [number, number, number][] = [
        [-0.38, -0.24, 0.22],
        [0.36, -0.24, 0.18],
        [-0.38, 0.24, 0.18],
        [0.36, 0.24, 0.24],
      ];
      burners.forEach(([x, z, r]) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 10, 32), glowRingMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(x, 0.175, z);
        g.add(ring);
        const inner = new THREE.Mesh(
          new THREE.TorusGeometry(r * 0.55, 0.012, 8, 24),
          glowRingMat
        );
        inner.rotation.x = Math.PI / 2;
        inner.position.set(x, 0.175, z);
        g.add(inner);
      });
      g.add(box(0.65, 0.015, 0.1, darkMetal, 0, 0.175, 0.46));
      [-0.2, -0.07, 0.07, 0.2].forEach((x) => {
        g.add(box(0.05, 0.018, 0.03, glowRingMat, x, 0.178, 0.46));
      });
      break;
    }

    case 'microondas': {
      const bodyMat = mat(c('primary', '#f6f2ea'), 0.42, 0.08);
      const panelMat = mat(c('secondary', '#ebe3d3'), 0.5, 0.05);
      const btnMat = mat(c('accent', '#e05a2b'), 0.45, 0.1);
      g.add(box(1.3, 0.78, 0.86, bodyMat, 0, 0.42, 0));
      g.add(box(0.86, 0.62, 0.05, glassDark, -0.15, 0.42, 0.42));
      g.add(box(0.76, 0.5, 0.02, mat('#28303b', 0.2, 0.4), -0.15, 0.42, 0.44));
      g.add(box(0.04, 0.44, 0.05, inox, 0.22, 0.42, 0.46));
      g.add(box(0.3, 0.64, 0.03, panelMat, 0.46, 0.42, 0.43));
      g.add(
        box(
          0.22,
          0.11,
          0.02,
          mat('#10b981', 0.2, 0.1, { emissive: 0x059669, emissiveIntensity: 0.65 }),
          0.46,
          0.61,
          0.445
        )
      );
      for (let r = 0; r < 3; r++) {
        for (let col = 0; col < 3; col++) {
          g.add(box(0.05, 0.045, 0.02, darkMetal, 0.39 + col * 0.07, 0.44 - r * 0.07, 0.445));
        }
      }
      g.add(box(0.18, 0.07, 0.025, btnMat, 0.46, 0.19, 0.445));
      [-0.52, 0.52].forEach((x) =>
        [-0.32, 0.32].forEach((z) => g.add(cyl(0.04, 0.04, 0.04, darkMetal, x, 0.02, z, 12)))
      );
      break;
    }

    case 'mesa_jantar': {
      const topMat = mat(c('primary', '#9e6b43'), 0.64, 0.04);
      const legMat = mat(c('secondary', '#5c3c24'), 0.64, 0.05);
      const cushionMat = mat(c('accent', '#f2eadc'), 0.82, 0.02);
      g.add(box(1.45, 0.08, 0.96, topMat, 0, 0.74, 0));
      g.add(box(1.3, 0.08, 0.82, legMat, 0, 0.67, 0));
      [-0.6, 0.6].forEach((x) =>
        [-0.38, 0.38].forEach((z) => g.add(box(0.07, 0.7, 0.07, legMat, x, 0.35, z)))
      );
      const chairConfigs: [number, number, number][] = [
        [-0.35, 0.62, Math.PI],
        [0.35, 0.62, Math.PI],
        [-0.35, -0.62, 0],
        [0.35, -0.62, 0],
      ];
      chairConfigs.forEach(([cx, cz, rotY]) => {
        const chair = new THREE.Group();
        chair.add(box(0.4, 0.06, 0.38, cushionMat, 0, 0.44, 0));
        chair.add(box(0.42, 0.04, 0.4, topMat, 0, 0.4, 0));
        [-0.17, 0.17].forEach((lx) =>
          [-0.16, 0.16].forEach((lz) => chair.add(box(0.04, 0.4, 0.04, legMat, lx, 0.2, lz)))
        );
        chair.add(box(0.04, 0.46, 0.04, legMat, -0.17, 0.65, -0.16));
        chair.add(box(0.04, 0.46, 0.04, legMat, 0.17, 0.65, -0.16));
        chair.add(box(0.36, 0.22, 0.04, cushionMat, 0, 0.73, -0.16));
        chair.position.set(cx, 0, cz);
        chair.rotation.y = rotY;
        g.add(chair);
      });
      break;
    }

    case 'faqueiro': {
      const cutleryMat = mat(c('primary', '#e2e8f0'), 0.18, 0.88);
      const trayMat = mat(c('secondary', '#c79968'), 0.65, 0.04);
      g.add(box(1.42, 0.12, 1.0, trayMat, 0, 0.06, 0));
      g.add(box(1.3, 0.06, 0.88, woodDark, 0, 0.11, 0));
      [-0.32, 0.32].forEach((x) => g.add(box(0.04, 0.1, 0.88, trayMat, x, 0.13, 0)));
      [-0.48, -0.4, -0.12, -0.04, 0.04, 0.12, 0.44, 0.52].forEach((x, idx) => {
        g.add(box(0.04, 0.03, 0.66, cutleryMat, x, 0.17, 0));
        if (idx >= 6) {
          const head = cyl(0.045, 0.045, 0.025, cutleryMat, x, 0.18, -0.3, 14);
          head.scale.set(0.85, 1, 1.4);
          g.add(head);
        } else if (idx <= 1) {
          g.add(box(0.06, 0.02, 0.3, cutleryMat, x, 0.175, -0.18));
        }
      });
      break;
    }

    case 'tanque': {
      const basinMat = mat(c('primary', '#f6f2ea'), 0.44, 0.05);
      const faucetMat = mat(c('detail', '#e2e8f0'), 0.18, 0.88);
      g.add(box(1.18, 0.1, 0.96, basinMat, 0, 0.16, 0));
      g.add(box(1.18, 0.68, 0.1, basinMat, 0, 0.46, -0.44));
      g.add(box(1.18, 0.48, 0.09, basinMat, 0, 0.36, 0.44));
      g.add(box(0.09, 0.48, 0.96, basinMat, -0.55, 0.36, 0));
      g.add(box(0.09, 0.48, 0.96, basinMat, 0.55, 0.36, 0));
      for (let i = 0; i < 6; i++) {
        g.add(box(0.92, 0.035, 0.04, creamSoft, 0, 0.26 + i * 0.045, 0.32 - i * 0.055));
      }
      g.add(cyl(0.035, 0.035, 0.22, faucetMat, 0, 0.84, -0.42, 16));
      g.add(box(0.06, 0.06, 0.28, faucetMat, 0, 0.92, -0.28));
      g.add(cyl(0.06, 0.06, 0.02, darkMetal, 0, 0.215, -0.15, 16));
      break;
    }

    case 'panelas': {
      const potMat = mat(c('primary', '#36393f'), 0.38, 0.35);
      const handleMat = mat(c('accent', '#c87446'), 0.34, 0.68);
      const glassLid = mat('#dbeafe', 0.15, 0.2, { transparent: true, opacity: 0.55 });
      g.add(cyl(0.36, 0.34, 0.44, potMat, -0.34, 0.24, -0.22, 28));
      g.add(cyl(0.35, 0.35, 0.04, glassLid, -0.34, 0.47, -0.22, 28));
      g.add(cyl(0.06, 0.05, 0.06, handleMat, -0.34, 0.51, -0.22, 16));
      g.add(box(0.92, 0.04, 0.06, handleMat, -0.34, 0.38, -0.22));
      g.add(cyl(0.28, 0.26, 0.32, potMat, 0.38, 0.18, -0.18, 28));
      g.add(cyl(0.27, 0.27, 0.035, glassLid, 0.38, 0.35, -0.18, 28));
      g.add(cyl(0.05, 0.04, 0.05, handleMat, 0.38, 0.39, -0.18, 16));
      g.add(cyl(0.34, 0.28, 0.1, potMat, -0.05, 0.08, 0.36, 28));
      g.add(cyl(0.31, 0.26, 0.04, mat('#4b5563', 0.5, 0.2), -0.05, 0.12, 0.36, 28));
      const handle = box(0.46, 0.045, 0.07, handleMat, 0.44, 0.14, 0.36);
      handle.rotation.z = 0.15;
      g.add(handle);
      break;
    }

    case 'tapete_cozinha': {
      const rugBase = mat(c('primary', '#d5c7b2'), 0.92, 0.0);
      const rugAccent = mat(c('accent', '#e05a2b'), 0.88, 0.0);
      const rugStripe = mat('#3f3c37', 0.9, 0.0);
      g.add(box(1.56, 0.035, 0.62, rugBase, 0, 0.02, -0.22));
      [-0.55, -0.18, 0.18, 0.55].forEach((x) => {
        g.add(box(0.09, 0.04, 0.6, rugAccent, x, 0.022, -0.22));
      });
      g.add(box(1.48, 0.04, 0.05, rugStripe, 0, 0.022, -0.45));
      g.add(box(1.48, 0.04, 0.05, rugStripe, 0, 0.022, 0.01));
      [-0.42, 0.42].forEach((x) => {
        g.add(box(0.68, 0.035, 0.44, rugBase, x, 0.02, 0.38));
        g.add(box(0.56, 0.04, 0.07, rugAccent, x, 0.023, 0.38));
        g.add(box(0.08, 0.04, 0.38, rugStripe, x, 0.023, 0.38));
      });
      break;
    }

    case 'cafeteira': {
      const bodyMat = mat(c('primary', '#e05a2b'), 0.4, 0.12);
      const metalMat = mat(c('secondary', '#e2e8f0'), 0.2, 0.85);
      g.add(box(0.84, 0.12, 0.78, darkMetal, 0, 0.06, 0));
      g.add(box(0.78, 0.98, 0.42, bodyMat, 0, 0.6, -0.16));
      g.add(box(0.76, 0.28, 0.36, metalMat, 0, 0.96, 0.14));
      g.add(cyl(0.09, 0.09, 0.03, whiteMatte, 0, 0.96, 0.32, 20).rotateX(Math.PI / 2));
      g.add(cyl(0.11, 0.09, 0.14, metalMat, 0, 0.76, 0.18, 20));
      g.add(box(0.05, 0.05, 0.34, woodDark, 0, 0.72, 0.36));
      g.add(cyl(0.11, 0.08, 0.18, whiteMatte, 0, 0.21, 0.18, 20));
      g.add(box(0.68, 0.03, 0.3, metalMat, 0, 0.125, 0.2));
      break;
    }

    case 'airfryer': {
      const bodyMat = mat(c('primary', '#27272a'), 0.4, 0.35);
      const trimMat = mat(c('accent', '#c6cdd4'), 0.25, 0.75);
      g.add(cyl(0.46, 0.42, 0.92, bodyMat, 0, 0.48, 0, 28));
      g.add(cyl(0.45, 0.45, 0.1, trimMat, 0, 0.95, 0, 28));
      g.add(
        box(
          0.34,
          0.12,
          0.03,
          mat('#111827', 0.15, 0.3, { emissive: 0xe05a2b, emissiveIntensity: 0.4 }),
          0,
          0.74,
          0.43
        )
      );
      g.add(box(0.56, 0.02, 0.04, trimMat, 0, 0.42, 0.44));
      g.add(box(0.1, 0.24, 0.14, trimMat, 0, 0.24, 0.5));
      break;
    }

    case 'sofa': {
      const fabricMat = mat(c('primary', '#8e735b'), 0.85, 0.02);
      const pillowMat = mat(c('accent', '#e05a2b'), 0.78, 0.02);
      const baseMat = mat(c('secondary', '#5c3c24'), 0.65, 0.05);
      g.add(box(1.88, 0.12, 0.88, baseMat, 0, 0.16, 0));
      [-0.84, 0.84].forEach((x) =>
        [-0.36, 0.36].forEach((z) => g.add(cyl(0.035, 0.022, 0.14, baseMat, x, 0.07, z, 10)))
      );
      [-0.54, 0, 0.54].forEach((x) => {
        g.add(box(0.52, 0.22, 0.78, fabricMat, x, 0.33, 0.05));
      });
      g.add(box(0.18, 0.42, 0.88, fabricMat, -0.88, 0.41, 0));
      g.add(box(0.18, 0.42, 0.88, fabricMat, 0.88, 0.41, 0));
      g.add(box(1.9, 0.56, 0.2, fabricMat, 0, 0.64, -0.34));
      [-0.52, 0, 0.52].forEach((x) => {
        const backCushion = box(0.5, 0.38, 0.16, fabricMat, x, 0.64, -0.2);
        backCushion.rotation.x = -0.12;
        g.add(backCushion);
      });
      const p1 = box(0.24, 0.24, 0.09, pillowMat, -0.66, 0.54, -0.05);
      p1.rotation.y = 0.35;
      p1.rotation.z = -0.1;
      g.add(p1);
      const p2 = box(0.24, 0.24, 0.09, pillowMat, 0.66, 0.54, -0.05);
      p2.rotation.y = -0.35;
      p2.rotation.z = 0.1;
      g.add(p2);
      break;
    }

    case 'poltrona': {
      const fabricMat = mat(c('primary', '#2b6e52'), 0.8, 0.03);
      const frameMat = mat(c('secondary', '#9e6b43'), 0.65, 0.04);
      const pillowMat = mat(c('accent', '#f2eadc'), 0.8, 0.02);
      g.add(box(0.92, 0.18, 0.82, fabricMat, 0, 0.44, 0.04));
      const back = box(0.92, 0.62, 0.16, fabricMat, 0, 0.8, -0.34);
      back.rotation.x = -0.18;
      g.add(back);
      [-0.5, 0.5].forEach((x) => {
        g.add(box(0.08, 0.07, 0.88, frameMat, x, 0.64, 0));
        g.add(box(0.07, 0.62, 0.07, frameMat, x, 0.31, 0.38));
        g.add(box(0.07, 0.62, 0.07, frameMat, x, 0.31, -0.38));
      });
      g.add(box(0.32, 0.26, 0.1, pillowMat, 0, 0.64, -0.16));
      break;
    }

    case 'rack_tv': {
      const bodyMat = mat(c('primary', '#9e6b43'), 0.65, 0.04);
      const doorMat = mat(c('secondary', '#f6f2ea'), 0.45, 0.04);
      const detailMat = mat(c('detail', '#d49b35'), 0.3, 0.75);
      g.add(box(1.9, 0.52, 0.54, bodyMat, 0, 0.48, 0));
      g.add(box(0.56, 0.44, 0.04, doorMat, -0.62, 0.48, 0.28));
      g.add(box(0.56, 0.44, 0.04, doorMat, 0.62, 0.48, 0.28));
      g.add(box(0.56, 0.42, 0.48, woodDark, 0, 0.48, 0.02));
      g.add(box(0.54, 0.04, 0.48, bodyMat, 0, 0.48, 0.02));
      g.add(cyl(0.028, 0.028, 0.04, detailMat, -0.4, 0.48, 0.31, 12).rotateX(Math.PI / 2));
      g.add(cyl(0.028, 0.028, 0.04, detailMat, 0.4, 0.48, 0.31, 12).rotateX(Math.PI / 2));
      [-0.82, 0.82].forEach((x) =>
        [-0.2, 0.2].forEach((z) => g.add(cyl(0.032, 0.02, 0.24, detailMat, x, 0.12, z, 10)))
      );
      break;
    }

    case 'mesa_centro': {
      const topMat = mat(c('primary', '#9e6b43'), 0.62, 0.04);
      const legMat = mat(c('secondary', '#5c3c24'), 0.64, 0.05);
      const top = cyl(0.78, 0.78, 0.07, topMat, 0, 0.46, 0, 32);
      top.scale.set(1.25, 1, 0.82);
      g.add(top);
      const shelf = cyl(0.58, 0.58, 0.04, legMat, 0, 0.2, 0, 28);
      shelf.scale.set(1.2, 1, 0.78);
      g.add(shelf);
      [-0.55, 0.55].forEach((x) =>
        [-0.3, 0.3].forEach((z) => g.add(cyl(0.032, 0.022, 0.44, legMat, x, 0.22, z, 12)))
      );
      g.add(box(0.32, 0.04, 0.24, mat('#e05a2b', 0.6, 0.05), -0.25, 0.515, 0.04));
      g.add(cyl(0.06, 0.05, 0.09, whiteMatte, 0.28, 0.54, -0.05, 16));
      break;
    }

    case 'estante': {
      const shelfMat = mat(c('primary', '#9e6b43'), 0.65, 0.04);
      const frameMat = mat(c('secondary', '#27272a'), 0.42, 0.55);
      [-0.64, 0.64].forEach((x) =>
        [-0.22, 0.22].forEach((z) => g.add(box(0.04, 1.72, 0.04, frameMat, x, 0.86, z)))
      );
      [0.24, 0.68, 1.12, 1.56].forEach((y, idx) => {
        g.add(box(1.32, 0.05, 0.46, shelfMat, 0, y, 0));
        if (idx === 1) {
          g.add(box(0.08, 0.26, 0.22, cobalt, -0.42, y + 0.15, 0));
          g.add(box(0.07, 0.23, 0.22, mat('#e05a2b'), -0.33, y + 0.14, 0));
          g.add(box(0.09, 0.28, 0.22, mustard, -0.24, y + 0.16, 0));
        }
        if (idx === 2) {
          g.add(cyl(0.11, 0.08, 0.18, oliveGreen, 0.34, y + 0.11, 0, 16));
          g.add(box(0.28, 0.2, 0.22, creamSoft, -0.22, y + 0.12, 0));
        }
      });
      break;
    }

    case 'eletronico': {
      const bezelMat = mat(c('primary', '#27272a'), 0.4, 0.55);
      const standMat = mat(c('secondary', '#c6cdd4'), 0.28, 0.72);
      g.add(box(1.56, 0.88, 0.08, bezelMat, 0, 0.76, 0));
      g.add(
        box(
          1.46,
          0.78,
          0.02,
          mat('#1e293b', 0.18, 0.3, { emissive: 0x2c5aa0, emissiveIntensity: 0.35 }),
          0,
          0.76,
          0.042
        )
      );
      g.add(box(0.16, 0.34, 0.08, standMat, 0, 0.2, -0.04));
      g.add(box(0.68, 0.04, 0.38, standMat, 0, 0.03, 0.02));
      break;
    }

    case 'cama_box': {
      const mattressMat = mat(c('primary', '#f6f2ea'), 0.55, 0.02);
      const boxMat = mat(c('secondary', '#ebe3d3'), 0.65, 0.02);
      const blanketMat = mat(c('accent', '#e05a2b'), 0.75, 0.02);
      const pillowMat = mat(c('detail', '#f2eadc'), 0.82, 0.02);
      g.add(box(1.36, 0.32, 1.72, boxMat, 0, 0.22, 0));
      [-0.6, 0.6].forEach((x) =>
        [-0.78, 0.78].forEach((z) => g.add(cyl(0.035, 0.03, 0.08, darkMetal, x, 0.04, z, 10)))
      );
      g.add(box(1.38, 0.24, 1.74, mattressMat, 0, 0.5, 0));
      g.add(box(1.4, 0.025, 1.76, mat('#d6d0c4', 0.7, 0.02), 0, 0.4, 0));
      g.add(box(1.42, 0.09, 0.58, blanketMat, 0, 0.61, 0.52));
      [-0.34, 0.34].forEach((x) => {
        const pillow = box(0.52, 0.14, 0.34, pillowMat, x, 0.68, -0.6);
        pillow.rotation.x = 0.12;
        g.add(pillow);
      });
      break;
    }

    case 'guarda_roupa': {
      const doorMat = mat(c('primary', '#c79968'), 0.62, 0.04);
      const bodyMat = mat(c('secondary', '#9e6b43'), 0.68, 0.04);
      const trimMat = mat(c('detail', '#c6cdd4'), 0.25, 0.75);
      g.add(box(1.66, 1.88, 0.58, bodyMat, 0, 0.96, 0));
      g.add(box(1.64, 0.08, 0.54, woodDark, 0, 0.04, 0));
      g.add(box(0.52, 1.74, 0.04, doorMat, -0.54, 0.96, 0.29));
      g.add(box(0.52, 1.74, 0.04, doorMat, 0.54, 0.96, 0.29));
      g.add(box(0.54, 1.74, 0.045, woodDark, 0, 0.96, 0.31));
      g.add(box(0.46, 1.62, 0.02, mirrorMat, 0, 0.96, 0.33));
      [-0.29, 0.29].forEach((x) => g.add(box(0.028, 1.68, 0.03, trimMat, x, 0.96, 0.335)));
      g.add(box(1.7, 0.05, 0.62, woodDark, 0, 1.91, 0.01));
      break;
    }

    case 'comoda': {
      const drawerMat = mat(c('primary', '#ebe3d3'), 0.52, 0.04);
      const bodyMat = mat(c('secondary', '#9e6b43'), 0.65, 0.04);
      const pullMat = mat(c('detail', '#d49b35'), 0.26, 0.8);
      g.add(box(1.06, 0.92, 0.54, bodyMat, 0, 0.6, 0));
      g.add(box(1.1, 0.05, 0.58, bodyMat, 0, 1.08, 0));
      [0.28, 0.5, 0.72, 0.94].forEach((y) => {
        g.add(box(0.96, 0.18, 0.04, drawerMat, 0, y, 0.28));
        g.add(box(0.22, 0.025, 0.035, pullMat, 0, y, 0.31));
      });
      [-0.44, 0.44].forEach((x) =>
        [-0.2, 0.2].forEach((z) => g.add(cyl(0.03, 0.02, 0.14, bodyMat, x, 0.07, z, 10)))
      );
      break;
    }

    case 'espelho': {
      const frameMat = mat(c('primary', '#d49b35'), 0.3, 0.75);
      const legMat = mat(c('secondary', '#27272a'), 0.45, 0.5);
      const frame = new THREE.Group();
      frame.add(box(0.72, 1.54, 0.06, frameMat, 0, 0.82, 0));
      frame.add(cyl(0.36, 0.36, 0.06, frameMat, 0, 1.58, 0, 28).rotateX(Math.PI / 2));
      frame.add(box(0.64, 1.46, 0.03, mirrorMat, 0, 0.82, 0.025));
      frame.add(cyl(0.32, 0.32, 0.03, mirrorMat, 0, 1.58, 0.025, 28).rotateX(Math.PI / 2));
      frame.rotation.x = -0.1;
      g.add(frame);
      const leg = box(0.05, 1.25, 0.05, legMat, 0, 0.6, -0.3);
      leg.rotation.x = 0.34;
      g.add(leg);
      break;
    }

    case 'cesto_roupa': {
      const bodyMat = mat(c('primary', '#c49c6e'), 0.78, 0.02);
      const lidMat = mat(c('secondary', '#ebe3d3'), 0.7, 0.02);
      g.add(cyl(0.42, 0.34, 0.95, bodyMat, 0, 0.48, 0, 24));
      [0.2, 0.45, 0.7, 0.9].forEach((y) => {
        const t = y / 0.95;
        const r = 0.34 + t * 0.08 + 0.012;
        const band = new THREE.Mesh(new THREE.TorusGeometry(r, 0.016, 8, 28), woodDark);
        band.rotation.x = Math.PI / 2;
        band.position.y = y;
        g.add(band);
      });
      g.add(cyl(0.44, 0.44, 0.06, lidMat, 0, 0.98, 0, 24));
      g.add(box(0.16, 0.035, 0.04, woodDark, 0, 1.02, 0));
      break;
    }

    case 'escrivaninha': {
      const topMat = mat(c('primary', '#9e6b43'), 0.64, 0.04);
      const drawerMat = mat(c('secondary', '#f6f2ea'), 0.48, 0.04);
      const legMat = mat(c('detail', '#27272a'), 0.42, 0.55);
      g.add(box(1.62, 0.07, 0.78, topMat, 0, 0.76, 0));
      g.add(box(0.06, 0.74, 0.68, legMat, -0.7, 0.37, 0));
      g.add(box(0.46, 0.72, 0.66, drawerMat, 0.54, 0.36, 0));
      [0.24, 0.54].forEach((y) => {
        g.add(box(0.42, 0.24, 0.03, drawerMat, 0.54, y, 0.34));
        g.add(box(0.14, 0.025, 0.03, legMat, 0.54, y, 0.36));
      });
      g.add(box(0.42, 0.025, 0.3, inox, -0.15, 0.81, 0.05));
      const lid = box(0.42, 0.28, 0.02, inox, -0.15, 0.95, -0.12);
      lid.rotation.x = -0.22;
      g.add(lid);
      break;
    }

    case 'cadeira_office': {
      const meshMat = mat(c('primary', '#3f434a'), 0.72, 0.12);
      const baseMat = mat(c('secondary', '#27272a'), 0.42, 0.5);
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        const arm = box(0.38, 0.04, 0.05, baseMat, Math.cos(a) * 0.19, 0.07, Math.sin(a) * 0.19);
        arm.rotation.y = -a;
        g.add(arm);
        g.add(cyl(0.035, 0.035, 0.04, baseMat, Math.cos(a) * 0.35, 0.03, Math.sin(a) * 0.35, 10));
      }
      g.add(cyl(0.04, 0.045, 0.42, chrome, 0, 0.28, 0, 14));
      g.add(box(0.56, 0.09, 0.54, meshMat, 0, 0.5, 0));
      const back = box(0.5, 0.64, 0.06, meshMat, 0, 0.88, -0.25);
      back.rotation.x = -0.1;
      g.add(back);
      g.add(box(0.32, 0.14, 0.06, meshMat, 0, 1.28, -0.27));
      [-0.31, 0.31].forEach((x) => {
        g.add(box(0.05, 0.24, 0.05, baseMat, x, 0.62, -0.02));
        g.add(box(0.08, 0.04, 0.32, baseMat, x, 0.74, 0.02));
      });
      break;
    }

    case 'toca_discos': {
      const plinthMat = mat(c('primary', '#9e6b43'), 0.64, 0.05);
      const labelMat = mat(c('accent', '#e05a2b'), 0.5, 0.08);
      g.add(box(1.24, 0.24, 0.96, plinthMat, 0, 0.16, 0));
      [-0.52, 0.52].forEach((x) =>
        [-0.38, 0.38].forEach((z) => g.add(cyl(0.05, 0.04, 0.06, darkMetal, x, 0.03, z, 12)))
      );
      g.add(cyl(0.4, 0.41, 0.05, inox, -0.12, 0.3, 0, 32));
      g.add(cyl(0.38, 0.38, 0.02, glassDark, -0.12, 0.33, 0, 32));
      g.add(cyl(0.13, 0.13, 0.024, labelMat, -0.12, 0.335, 0, 24));
      g.add(cyl(0.015, 0.015, 0.06, chrome, -0.12, 0.35, 0, 12));
      g.add(cyl(0.08, 0.09, 0.09, chrome, 0.42, 0.32, -0.26, 20));
      const arm = box(0.03, 0.03, 0.62, chrome, 0.36, 0.36, 0.04);
      arm.rotation.y = 0.22;
      g.add(arm);
      g.add(cyl(0.045, 0.045, 0.04, brass, 0.44, 0.3, 0.32, 16));
      break;
    }

    case 'abajur': {
      const shadeColor = c('primary', '#fbf3e0');
      const legMat = mat(c('secondary', '#9e6b43'), 0.64, 0.05);
      const hubMat = mat(c('detail', '#d49b35'), 0.26, 0.8);
      for (let i = 0; i < 3; i++) {
        const angle = (i * Math.PI * 2) / 3 + 0.3;
        const leg = cyl(0.022, 0.026, 1.38, legMat, 0, 0, 0, 12);
        leg.position.set(Math.cos(angle) * 0.18, 0.64, Math.sin(angle) * 0.18);
        leg.rotation.z = Math.cos(angle) * 0.17;
        leg.rotation.x = -Math.sin(angle) * 0.17;
        g.add(leg);
      }
      g.add(cyl(0.07, 0.07, 0.08, hubMat, 0, 1.24, 0, 20));
      const shadeMat = mat(shadeColor, 0.7, 0.0, {
        emissive: new THREE.Color(shadeColor),
        emissiveIntensity: 0.25,
      });
      g.add(cyl(0.32, 0.38, 0.42, shadeMat, 0, 1.48, 0, 32));
      g.add(
        cyl(
          0.06,
          0.06,
          0.12,
          mat('#fffbeb', 0.1, 0, { emissive: 0xfde68a, emissiveIntensity: 1.0 }),
          0,
          1.42,
          0,
          16
        )
      );
      break;
    }

    case 'luminaria_mesa': {
      const domeColor = c('primary', '#f59e42');
      const stemMat = mat(c('secondary', '#f6f2ea'), 0.45, 0.08);
      const baseMat = mat(c('detail', '#d49b35'), 0.26, 0.8);
      g.add(cyl(0.24, 0.28, 0.12, baseMat, 0, 0.06, 0, 28));
      g.add(cyl(0.11, 0.18, 0.56, stemMat, 0, 0.4, 0, 28));
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.54),
        mat(domeColor, 0.35, 0.08, {
          emissive: new THREE.Color(domeColor),
          emissiveIntensity: 0.28,
        })
      );
      dome.position.y = 0.68;
      g.add(dome);
      g.add(
        cyl(
          0.34,
          0.34,
          0.03,
          mat('#fff7dc', 0.2, 0, { emissive: 0xfcd34d, emissiveIntensity: 0.85 }),
          0,
          0.69,
          0,
          24
        )
      );
      break;
    }

    case 'pendente': {
      const shadeMat = mat(c('primary', '#27272a'), 0.35, 0.45, { side: THREE.DoubleSide });
      const socketMat = mat(c('detail', '#d49b35'), 0.26, 0.8);
      g.add(cyl(0.14, 0.14, 0.06, darkMetal, 0, 1.68, 0, 20));
      g.add(cyl(0.018, 0.018, 0.78, darkMetal, 0, 1.28, 0, 10));
      g.add(cyl(0.08, 0.08, 0.14, socketMat, 0, 0.88, 0, 18));
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.42, 32, 1, true), shadeMat);
      cone.position.y = 0.66;
      g.add(cone);
      g.add(
        sphere(
          0.16,
          mat('#fffbeb', 0.15, 0, { emissive: 0xfbbf24, emissiveIntensity: 0.9 }),
          0,
          0.48,
          0,
          20
        )
      );
      break;
    }

    case 'quadro': {
      const frameMat = mat(c('primary', '#9e6b43'), 0.65, 0.05);
      const bgMat = mat(c('secondary', '#ebe3d3'), 0.7, 0.02);
      const artMat = mat(c('accent', '#e05a2b'), 0.55, 0.05);
      const frame = new THREE.Group();
      frame.add(box(1.18, 1.46, 0.08, frameMat, 0, 0.78, 0));
      frame.add(box(1.04, 1.32, 0.03, bgMat, 0, 0.78, 0.035));
      frame.add(
        cyl(0.28, 0.28, 0.02, artMat, -0.14, 0.96, 0.055, 28).rotateX(Math.PI / 2)
      );
      frame.add(box(0.42, 0.56, 0.02, cobalt, 0.18, 0.64, 0.055));
      frame.add(box(0.58, 0.18, 0.025, mustard, -0.06, 0.44, 0.06));
      frame.add(box(0.04, 0.92, 0.025, darkMetal, -0.26, 0.74, 0.062));
      frame.rotation.x = -0.06;
      g.add(frame);
      break;
    }

    case 'livros': {
      const mainBookMat = mat(c('primary', '#2c5aa0'), 0.6, 0.05);
      const accentBookMat = mat(c('accent', '#e05a2b'), 0.58, 0.05);
      const bookendMat = mat(c('detail', '#d49b35'), 0.26, 0.8);
      g.add(box(0.68, 0.12, 0.5, mainBookMat, -0.28, 0.06, 0.04));
      g.add(box(0.64, 0.09, 0.46, whiteMatte, -0.28, 0.06, 0.05));
      const b2 = box(0.62, 0.1, 0.46, accentBookMat, -0.26, 0.17, 0.02);
      b2.rotation.y = 0.12;
      g.add(b2);
      const b3 = box(0.54, 0.09, 0.42, mustard, -0.28, 0.265, 0.01);
      b3.rotation.y = -0.08;
      g.add(b3);
      g.add(box(0.11, 0.58, 0.44, mainBookMat, 0.22, 0.29, 0));
      g.add(box(0.09, 0.52, 0.42, berry, 0.33, 0.26, 0));
      const lean = box(0.09, 0.5, 0.42, accentBookMat, 0.46, 0.24, 0);
      lean.rotation.z = -0.16;
      g.add(lean);
      g.add(box(0.04, 0.34, 0.28, bookendMat, 0.6, 0.17, 0));
      g.add(box(0.18, 0.03, 0.28, bookendMat, 0.52, 0.015, 0));
      break;
    }

    case 'estatua': {
      const sculptMat = mat(c('primary', '#ebe3d3'), 0.45, 0.05);
      const pedMat = mat(c('secondary', '#e8e2d7'), 0.38, 0.06);
      const orbMat = mat(c('detail', '#d49b35'), 0.24, 0.85);
      g.add(box(0.62, 0.14, 0.62, woodDark, 0, 0.07, 0));
      g.add(box(0.52, 0.56, 0.52, pedMat, 0, 0.42, 0));
      g.add(cyl(0.14, 0.2, 0.28, sculptMat, 0, 0.84, 0, 24));
      const torso = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.085, 16, 32), sculptMat);
      torso.position.set(0, 1.14, 0);
      torso.scale.set(0.95, 1.15, 0.85);
      g.add(torso);
      g.add(sphere(0.14, orbMat, 0, 1.16, 0, 22));
      g.add(sphere(0.16, sculptMat, 0, 1.5, 0, 24));
      break;
    }

    case 'planta_grande': {
      const potMat = mat(c('primary', '#ebe3d3'), 0.55, 0.04);
      const leafMat = mat(c('accent', '#2b6e52'), 0.6, 0.03);
      g.add(cyl(0.34, 0.25, 0.52, potMat, 0, 0.26, 0, 24));
      g.add(cyl(0.3, 0.3, 0.05, woodDark, 0, 0.5, 0, 20));
      const stems: [number, number, number, number][] = [
        [0, 0.5, 0.95, 0.05],
        [-0.08, 0.5, 0.78, -0.22],
        [0.09, 0.5, 0.82, 0.2],
      ];
      stems.forEach(([sx, sy, h, rz]) => {
        const stem = cyl(0.025, 0.035, h, woodDark, sx, sy + h / 2, 0, 10);
        stem.rotation.z = rz;
        g.add(stem);
      });
      for (let i = 0; i < 9; i++) {
        const angle = (i * Math.PI * 2) / 9 + (i % 2) * 0.25;
        const layerY = 0.92 + (i % 3) * 0.26;
        const leaf = sphere(0.22, leafMat, 0, 0, 0, 14);
        leaf.scale.set(1.25, 0.25, 0.85);
        leaf.position.set(Math.cos(angle) * 0.28, layerY, Math.sin(angle) * 0.28);
        leaf.rotation.y = -angle;
        leaf.rotation.z = -0.35;
        g.add(leaf);
      }
      break;
    }

    case 'tapete_sala': {
      const baseMat = mat(c('primary', '#ebe3d3'), 0.92, 0);
      const block1Mat = mat(c('accent', '#e05a2b'), 0.88, 0);
      const block2Mat = mat(c('secondary', '#2b6e52'), 0.88, 0);
      g.add(box(1.8, 0.04, 1.32, baseMat, 0, 0.02, 0));
      g.add(box(1.56, 0.045, 1.08, mat('#d8c3a5', 0.92, 0), 0, 0.022, 0));
      g.add(box(0.64, 0.05, 0.74, block1Mat, -0.36, 0.025, -0.08));
      g.add(box(0.56, 0.05, 0.56, block2Mat, 0.36, 0.025, 0.14));
      g.add(cyl(0.24, 0.24, 0.052, mustard, 0.16, 0.026, -0.22, 24));
      break;
    }

    case 'lava_seca': {
      const bodyMat = mat(c('primary', '#c6cdd4'), 0.3, 0.65);
      const panelMat = mat(c('secondary', '#f6f2ea'), 0.45, 0.06);
      const ringMat = mat(c('detail', '#27272a'), 0.4, 0.55);
      g.add(box(0.96, 1.24, 0.86, bodyMat, 0, 0.64, 0));
      g.add(box(0.94, 0.2, 0.05, panelMat, 0, 1.14, 0.43));
      g.add(cyl(0.055, 0.055, 0.05, chrome, 0, 1.14, 0.46, 20).rotateX(Math.PI / 2));
      g.add(
        box(
          0.22,
          0.08,
          0.02,
          mat('#111827', 0.2, 0.2, { emissive: 0x38bdf8, emissiveIntensity: 0.6 }),
          0.28,
          1.14,
          0.46
        )
      );
      g.add(box(0.24, 0.14, 0.03, creamSoft, -0.3, 1.14, 0.45));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 14, 32), ringMat);
      ring.position.set(0, 0.58, 0.44);
      g.add(ring);
      g.add(cyl(0.28, 0.28, 0.04, glassDark, 0, 0.58, 0.43, 28).rotateX(Math.PI / 2));
      break;
    }

    case 'aspirador_robo': {
      const bodyMat = mat(c('primary', '#f6f2ea'), 0.42, 0.1);
      const laserColor = c('accent', '#e05a2b');
      const laserMat = mat(laserColor, 0.2, 0.3, {
        emissive: new THREE.Color(laserColor),
        emissiveIntensity: 0.5,
      });
      g.add(cyl(0.58, 0.58, 0.16, bodyMat, 0, 0.09, 0, 36));
      g.add(cyl(0.59, 0.59, 0.05, darkMetal, 0, 0.06, 0, 36));
      g.add(cyl(0.16, 0.17, 0.09, creamSoft, 0, 0.21, -0.05, 24));
      g.add(cyl(0.14, 0.14, 0.03, laserMat, 0, 0.21, -0.05, 24));
      g.add(cyl(0.06, 0.06, 0.02, laserMat, 0.34, 0.175, 0.22, 16));
      break;
    }

    case 'decoracao':
    default: {
      const potMat = mat(c('primary', '#e05a2b'), 0.55, 0.06);
      const legMat = mat(c('secondary', '#c79968'), 0.62, 0.05);
      const leafMat = mat(c('accent', '#2b6e52'), 0.6, 0.04);
      g.add(cyl(0.36, 0.26, 0.56, potMat, 0, 0.44, 0, 24));
      g.add(cyl(0.32, 0.32, 0.04, woodDark, 0, 0.71, 0, 20));
      [-0.28, 0.28].forEach((x) => {
        g.add(cyl(0.025, 0.025, 0.5, legMat, x, 0.25, 0, 10));
        g.add(cyl(0.025, 0.025, 0.5, legMat, 0, 0.25, x, 10));
      });
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI * 2) / 6;
        const leaf = cyl(0.01, 0.13, 0.65, leafMat, 0, 0, 0, 8);
        leaf.scale.set(1.2, 1, 0.25);
        leaf.position.set(Math.cos(angle) * 0.16, 0.96, Math.sin(angle) * 0.16);
        leaf.rotation.z = -Math.cos(angle) * 0.38;
        leaf.rotation.x = Math.sin(angle) * 0.38;
        g.add(leaf);
      }
      break;
    }
  }

  return normalizeAndCenter(g, 1.55);
}
