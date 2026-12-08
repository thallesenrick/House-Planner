import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface HeroRoom3DProps {
  accentColor: string;
  className?: string;
}

function makeMat(
  color: string | number,
  roughness = 0.72,
  metalness = 0.06,
  extra?: Partial<THREE.MeshStandardMaterialParameters>
) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extra,
  });
}

function buildCozyLivingRoomVignette(accentColor: string): THREE.Group {
  const root = new THREE.Group();

  // Materials
  const rugMain = makeMat(0xe7dfd1, 0.92, 0.02);
  const rugRim = makeMat(0xd6cbb8, 0.9, 0.02);
  const woodOak = makeMat(0xb8814a, 0.62, 0.05);
  const woodDark = makeMat(0x8d5b31, 0.65, 0.05);
  const fabricCream = makeMat(0xf5eee1, 0.88, 0.02);
  const fabricWarm = makeMat(0xede2cf, 0.9, 0.02);
  const accentPillowMat = makeMat(accentColor, 0.76, 0.04);
  const blanketMat = makeMat(0xe5d8c3, 0.92, 0.01);
  const ceramicPot = makeMat(0xd4673b, 0.56, 0.06);
  const soilMat = makeMat(0x4a3525, 0.95, 0.02);
  const leafDark = makeMat(0x2d6a3e, 0.6, 0.04);
  const leafMid = makeMat(0x3f8b4d, 0.55, 0.04);
  const lampBaseMat = makeMat(0xd99b4e, 0.45, 0.2);
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff6dc,
    emissive: 0xffd57a,
    emissiveIntensity: 0.78,
    roughness: 0.28,
    metalness: 0.02,
  });

  // 1. Woven circular rug
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.78, 0.045, 48), rugMain);
  rug.position.set(0.05, 0.022, 0.05);
  root.add(rug);

  const rugInner = new THREE.Mesh(
    new THREE.RingGeometry(1.18, 1.38, 48),
    rugRim
  );
  rugInner.rotation.x = -Math.PI / 2;
  rugInner.position.set(0.05, 0.047, 0.05);
  root.add(rugInner);

  // 2. Cozy Mid-Century Armchair (right side)
  const chair = new THREE.Group();
  chair.position.set(0.55, 0.045, 0.05);
  chair.rotation.y = -0.22;

  // 4 tapered oak legs
  const legGeo = new THREE.CylinderGeometry(0.036, 0.024, 0.34, 14);
  const legCoords: [number, number][] = [
    [-0.44, -0.36],
    [0.44, -0.36],
    [-0.44, 0.36],
    [0.44, 0.36],
  ];
  legCoords.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, woodOak);
    leg.position.set(lx, 0.17, lz);
    leg.rotation.z = lx > 0 ? 0.08 : -0.08;
    leg.rotation.x = lz > 0 ? -0.07 : 0.07;
    chair.add(leg);
  });

  // Base wood frame
  const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.1, 0.88), woodOak);
  baseFrame.position.set(0, 0.34, 0);
  chair.add(baseFrame);

  // Plush seat cushion
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.24, 0.86), fabricCream);
  seat.position.set(0, 0.5, 0.04);
  chair.add(seat);

  // Soft front roll on seat
  const seatRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.96, 20), fabricCream);
  seatRoll.rotation.z = Math.PI / 2;
  seatRoll.position.set(0, 0.5, 0.45);
  chair.add(seatRoll);

  // Plush backrest
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.78, 0.22), fabricCream);
  back.position.set(0, 0.88, -0.34);
  back.rotation.x = -0.1;
  chair.add(back);

  const backTopRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.02, 20), fabricCream);
  backTopRoll.rotation.z = Math.PI / 2;
  backTopRoll.position.set(0, 1.26, -0.38);
  chair.add(backTopRoll);

  // Left & Right rounded armrests
  [-0.52, 0.52].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.84), fabricWarm);
    arm.position.set(ax, 0.64, -0.02);
    chair.add(arm);

    const armCap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.84, 18), fabricWarm);
    armCap.rotation.x = Math.PI / 2;
    armCap.position.set(ax, 0.86, -0.02);
    chair.add(armCap);
  });

  // Dynamic Accent-Colored Throw Pillow!
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.4, 0.15), accentPillowMat);
  pillow.scale.set(1, 1, 0.85);
  pillow.position.set(0.1, 0.8, -0.12);
  pillow.rotation.set(-0.22, -0.18, -0.1);
  chair.add(pillow);

  // Soft knitted throw blanket draped over right armrest
  const blanketTop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.56), blanketMat);
  blanketTop.position.set(0.54, 0.94, 0.1);
  chair.add(blanketTop);

  const blanketDrop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.54, 0.5), blanketMat);
  blanketDrop.position.set(0.64, 0.66, 0.12);
  blanketDrop.rotation.z = 0.06;
  chair.add(blanketDrop);

  root.add(chair);

  // 3. Round Oak Side Table + Warm Glowing Lamp + Stacked Books (left side)
  const table = new THREE.Group();
  table.position.set(-0.82, 0.045, 0.25);

  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.45, 0.055, 32), woodOak);
  tableTop.position.y = 0.52;
  table.add(tableTop);

  // 3 angled table legs
  [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].forEach((ang) => {
    const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.02, 0.52, 12), woodDark);
    tLeg.position.set(Math.cos(ang) * 0.24, 0.25, Math.sin(ang) * 0.24);
    tLeg.rotation.z = -Math.cos(ang) * 0.12;
    tLeg.rotation.x = Math.sin(ang) * 0.12;
    table.add(tLeg);
  });

  // Glowing mushroom/orb table lamp
  const lampPedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.11, 0.16, 20),
    lampBaseMat
  );
  lampPedestal.position.set(-0.1, 0.62, -0.02);
  table.add(lampPedestal);

  const lampOrb = new THREE.Mesh(new THREE.SphereGeometry(0.165, 24, 20), lampGlowMat);
  lampOrb.scale.set(1.08, 0.88, 1.08);
  lampOrb.position.set(-0.1, 0.81, -0.02);
  table.add(lampOrb);

  // Warm localized point light from the lamp
  const lampPoint = new THREE.PointLight(0xffdca0, 1.2, 2.8);
  lampPoint.position.set(-0.1, 0.86, 0.05);
  table.add(lampPoint);

  // Two cozy stacked books on the table (one tinted with accentColor!)
  const book1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.18), accentPillowMat);
  book1.position.set(0.18, 0.57, 0.1);
  book1.rotation.y = 0.24;
  table.add(book1);

  const book2 = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.04, 0.15), fabricCream);
  book2.position.set(0.17, 0.612, 0.09);
  book2.rotation.y = -0.12;
  table.add(book2);

  root.add(table);

  // 4. Elevated Potted Plant behind the side table
  const plantGroup = new THREE.Group();
  plantGroup.position.set(-0.28, 0.045, -0.62);

  // Tall wood plant stand
  const standTop = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 24), woodOak);
  standTop.position.y = 0.72;
  plantGroup.add(standTop);

  [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].forEach((ang) => {
    const sLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.72, 10), woodDark);
    sLeg.position.set(Math.cos(ang) * 0.18, 0.36, Math.sin(ang) * 0.18);
    plantGroup.add(sLeg);
  });

  // Ceramic terracotta pot
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.34, 24), ceramicPot);
  pot.position.y = 0.91;
  plantGroup.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 20), soilMat);
  soil.position.y = 1.07;
  plantGroup.add(soil);

  // Lush foliage cluster (broad leafy blades radiating upward)
  const leafSpecs = [
    { rx: -0.32, ry: 0.2, rz: 0.35, h: 0.58, w: 0.22, y: 1.32, x: -0.14, z: 0.08, mat: leafMid },
    { rx: -0.2, ry: 1.1, rz: -0.35, h: 0.64, w: 0.24, y: 1.38, x: 0.16, z: 0.06, mat: leafDark },
    { rx: 0.28, ry: 2.2, rz: 0.25, h: 0.56, w: 0.22, y: 1.35, x: -0.08, z: -0.14, mat: leafDark },
    { rx: 0.22, ry: 3.1, rz: -0.28, h: 0.66, w: 0.25, y: 1.44, x: 0.08, z: -0.1, mat: leafMid },
    { rx: -0.1, ry: 0.6, rz: 0.05, h: 0.7, w: 0.22, y: 1.46, x: 0.0, z: 0.0, mat: leafMid },
    { rx: -0.45, ry: 0.1, rz: 0.52, h: 0.48, w: 0.2, y: 1.24, x: -0.22, z: 0.14, mat: leafDark },
    { rx: -0.42, ry: -0.4, rz: -0.48, h: 0.48, w: 0.2, y: 1.25, x: 0.22, z: 0.12, mat: leafMid },
  ];
  leafSpecs.forEach((lf) => {
    const leafGeo = new THREE.SphereGeometry(lf.w, 12, 10);
    leafGeo.scale(0.85, lf.h / lf.w, 0.18);
    const leaf = new THREE.Mesh(leafGeo, lf.mat);
    leaf.position.set(lf.x, lf.y, lf.z);
    leaf.rotation.set(lf.rx, lf.ry, lf.rz);
    plantGroup.add(leaf);
  });

  root.add(plantGroup);

  return root;
}

export const HeroRoom3D: React.FC<HeroRoom3DProps> = React.memo(
  ({ accentColor, className = '' }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const groupRef = useRef<THREE.Group | null>(null);
    const renderRef = useRef<() => void>(() => {});
    const targetRotRef = useRef({ y: 0.05, x: 0 });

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

      const w = container.clientWidth || 360;
      const h = container.clientHeight || 200;
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.16;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();

      const hemi = new THREE.HemisphereLight(0xfff9f0, 0x7c6a58, 1.32);
      scene.add(hemi);

      const key = new THREE.DirectionalLight(0xfff5e4, 1.45);
      key.position.set(3.2, 5.2, 4.6);
      scene.add(key);

      const rim = new THREE.DirectionalLight(0xdbeafe, 0.55);
      rim.position.set(-4.0, 2.8, -2.5);
      scene.add(rim);

      const pivot = new THREE.Group();
      pivot.position.set(0, -0.78, 0);
      groupRef.current = pivot;
      scene.add(pivot);

      const camera = new THREE.PerspectiveCamera(31, w / h, 0.1, 30);
      const fitCamera = () => {
        const distance = Math.max(4.8, 3.85 / (2 * Math.tan(THREE.MathUtils.degToRad(15.5)) * camera.aspect));
        camera.position.set(0.15, distance * 0.22, distance);
        camera.lookAt(0.05, 0.02, 0);
        camera.updateProjectionMatrix();
      };
      fitCamera();

      let rafId: number | null = null;
      let dirty = true;
      let visible = true;
      const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
      const start = performance.now();

      const animate = () => {
        rafId = null;
        if (!visible || document.hidden) return;
        const time = (performance.now() - start) / 1000;
        const idle = !motionPreference.matches;
        const targetY = targetRotRef.current.y + (idle ? Math.sin(time * 0.5) * 0.055 : 0);
        const dy = targetY - pivot.rotation.y;
        const dx = targetRotRef.current.x - pivot.rotation.x;
        const easing = Math.abs(dy) > 0.0005 || Math.abs(dx) > 0.0005;

        if (easing) {
          pivot.rotation.y += dy * 0.12;
          pivot.rotation.x += dx * 0.12;
          dirty = true;
        } else {
          pivot.rotation.y = targetY;
          pivot.rotation.x = targetRotRef.current.x;
        }

        pivot.position.y = -0.78 + (idle ? Math.sin(time * 0.9) * 0.035 : 0);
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

      // Subtle playful parallax on pointer hover
      const onPointerMove = (e: PointerEvent) => {
        if (motionPreference.matches) return;
        const rect = container.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        targetRotRef.current.y = 0.05 + nx * 0.18;
        targetRotRef.current.x = ny * 0.06;
        scheduleRender();
      };

      const onPointerLeave = () => {
        targetRotRef.current.y = 0.05;
        targetRotRef.current.x = 0;
        scheduleRender();
      };

      container.addEventListener('pointermove', onPointerMove, { passive: true });
      container.addEventListener('pointerleave', onPointerLeave);

      const resizeObserver = new ResizeObserver(() => {
        const rw = container.clientWidth || 360;
        const rh = container.clientHeight || 200;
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
      const resume = () => { if (!document.hidden) scheduleRender(); };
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
        pivot.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          }
        });
        renderer.dispose();
        groupRef.current = null;
        container.innerHTML = '';
      };
    }, []);

    // Rebuild vignette cleanly whenever accentColor changes so pillow & book match live!
    useEffect(() => {
      const pivot = groupRef.current;
      if (!pivot) return;

      while (pivot.children.length > 0) {
        const old = pivot.children[0];
        old.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          }
        });
        pivot.remove(old);
      }

      pivot.add(buildCozyLivingRoomVignette(accentColor));
      renderRef.current();
    }, [accentColor]);

    return (
      <div className={`relative flex items-center justify-center ${className}`}>
        {/* Soft accent-tinted arch backdrop matching mockup */}
        <div
          className="pointer-events-none absolute inset-x-3 bottom-1 h-[84%] rounded-t-[140px] rounded-b-[40px]"
          style={{
            background:
              'radial-gradient(ellipse at 52% 45%, var(--accent-tint-15) 0%, var(--accent-tint-06) 65%, transparent 100%)',
          }}
        />
        <div ref={containerRef} className="relative z-10 h-full w-full cursor-pointer select-none" />
      </div>
    );
  }
);
