import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Model3DColors, Model3DId } from './catalog';
import { buildFurnitureModel } from './builders';

interface Furniture3DCanvasProps {
  modelId: Model3DId;
  colors?: Model3DColors;
  className?: string;
  autoRotate?: boolean;
  interactive?: boolean;
}

export const Furniture3DCanvas: React.FC<Furniture3DCanvasProps> = React.memo(
  ({
    modelId,
    colors,
    className = 'h-48 w-full',
    autoRotate = false,
    interactive = true,
  }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const pivotRef = useRef<THREE.Group | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const rotStateRef = useRef({ targetY: 0.08, targetX: 0, lastModelId: modelId });
    const autoRotateRef = useRef(autoRotate);
    const requestRenderRef = useRef<() => void>(() => {});

    autoRotateRef.current = autoRotate;

    // Wake render loop when autoRotate turns on
    useEffect(() => {
      if (autoRotate) {
        requestRenderRef.current();
      }
    }, [autoRotate]);

    // Initialize renderer & camera once with demand-driven WebGL rendering (0% idle GPU)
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

      const width = container.clientWidth || 240;
      const height = container.clientHeight || 200;
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.14;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();

      const hemi = new THREE.HemisphereLight(0xfffaf0, 0x5c4d3c, 1.24);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff6e5, 1.48);
      keyLight.position.set(2.5, 4.8, 5.2);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xc7e2ff, 0.65);
      rimLight.position.set(-3.4, 2.5, -3.2);
      scene.add(rimLight);

      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.0, 0.04, 32),
        new THREE.MeshStandardMaterial({
          color: 0xd5ccb8,
          roughness: 0.78,
          metalness: 0.04,
          transparent: true,
          opacity: 0.42,
        })
      );
      plinth.position.y = -0.025;
      scene.add(plinth);

      const pivot = new THREE.Group();
      pivot.rotation.y = rotStateRef.current.targetY;
      pivotRef.current = pivot;
      scene.add(pivot);

      const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
      camera.position.set(0.2, 1.65, 3.6);
      camera.lookAt(0, 0.72, 0);
      cameraRef.current = camera;

      let isDragging = false;
      let lastX = 0;
      let lastY = 0;
      let rafId: number | null = null;
      let dirty = true;

      const animate = () => {
        rafId = null;
        if (autoRotateRef.current && !isDragging) {
          rotStateRef.current.targetY += 0.0065;
          dirty = true;
        }
        const dy = rotStateRef.current.targetY - pivot.rotation.y;
        const dx = rotStateRef.current.targetX - pivot.rotation.x;
        const stillEasing = Math.abs(dy) > 0.0006 || Math.abs(dx) > 0.0006;

        if (stillEasing) {
          pivot.rotation.y += dy * 0.16;
          pivot.rotation.x += dx * 0.16;
          dirty = true;
        } else {
          pivot.rotation.y = rotStateRef.current.targetY;
          pivot.rotation.x = rotStateRef.current.targetX;
        }

        if (dirty) {
          renderer.render(scene, camera);
          dirty = false;
        }

        if (autoRotateRef.current || isDragging || stillEasing) {
          rafId = requestAnimationFrame(animate);
        }
      };

      const scheduleRender = () => {
        dirty = true;
        if (rafId === null) {
          rafId = requestAnimationFrame(animate);
        }
      };

      requestRenderRef.current = scheduleRender;

      const onPointerDown = (e: PointerEvent) => {
        if (!interactive) return;
        isDragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        renderer.domElement.setPointerCapture(e.pointerId);
        scheduleRender();
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!isDragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        rotStateRef.current.targetY += dx * 0.012;
        rotStateRef.current.targetX = Math.max(
          -0.45,
          Math.min(0.45, rotStateRef.current.targetX + dy * 0.008)
        );
        scheduleRender();
      };

      const onPointerUp = (e: PointerEvent) => {
        if (!isDragging) return;
        isDragging = false;
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        scheduleRender();
      };

      if (interactive) {
        renderer.domElement.style.cursor = 'grab';
        renderer.domElement.addEventListener('pointerdown', onPointerDown);
        renderer.domElement.addEventListener('pointermove', onPointerMove);
        renderer.domElement.addEventListener('pointerup', onPointerUp);
        renderer.domElement.addEventListener('pointercancel', onPointerUp);
      }

      const resizeObserver = new ResizeObserver(() => {
        const w = container.clientWidth || 240;
        const h = container.clientHeight || 200;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        scheduleRender();
      });
      resizeObserver.observe(container);

      scheduleRender();

      return () => {
        if (rafId !== null) cancelAnimationFrame(rafId);
        requestRenderRef.current = () => {};
        resizeObserver.disconnect();
        if (interactive) {
          renderer.domElement.removeEventListener('pointerdown', onPointerDown);
          renderer.domElement.removeEventListener('pointermove', onPointerMove);
          renderer.domElement.removeEventListener('pointerup', onPointerUp);
          renderer.domElement.removeEventListener('pointercancel', onPointerUp);
        }
        pivot.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) {
              obj.material.forEach((m) => m.dispose());
            } else {
              obj.material.dispose();
            }
          }
        });
        plinth.geometry.dispose();
        (plinth.material as THREE.Material).dispose();
        renderer.dispose();
        pivotRef.current = null;
        cameraRef.current = null;
        container.innerHTML = '';
      };
    }, [interactive]);

    // Swap model geometry/colors cleanly while preserving front angle (or drag angle on color tweak)
    const colorsKey = JSON.stringify(colors || {});
    useEffect(() => {
      const pivot = pivotRef.current;
      const camera = cameraRef.current;
      if (!pivot || !camera) return;

      if (rotStateRef.current.lastModelId !== modelId) {
        rotStateRef.current.targetY = 0.08;
        rotStateRef.current.targetX = 0;
        rotStateRef.current.lastModelId = modelId;
      }

      while (pivot.children.length > 0) {
        const old = pivot.children[0];
        old.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) {
              obj.material.forEach((m) => m.dispose());
            } else {
              obj.material.dispose();
            }
          }
        });
        pivot.remove(old);
      }

      const model = buildFurnitureModel(modelId, colors);
      pivot.add(model);

      const bbox = new THREE.Box3().setFromObject(model);
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      bbox.getCenter(center);
      bbox.getSize(size);

      const maxDim = Math.max(size.x, size.y, size.z, 1);
      const dist = maxDim * 2.2;
      camera.position.set(dist * 0.12, center.y + dist * 0.34, dist * 1.12);
      camera.lookAt(0, center.y, 0);
      requestRenderRef.current();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [modelId, colorsKey]);

    return <div ref={containerRef} className={`select-none ${className}`} />;
  }
);
