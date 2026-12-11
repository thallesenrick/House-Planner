import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Transparent still life: the card itself supplies the background. */
export function HeroStillLife3D({ accentColor }: { accentColor: string }) {
  const host = useRef<HTMLDivElement>(null);
  const updatePalette = useRef<(accent: string) => void>(() => {});

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' }); }
    catch { return; }
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-2, 2, 1.5, -1.5, .1, 30);
    const root = new THREE.Group();
    scene.add(root);
    const material = (color: number, roughness = .8) => new THREE.MeshStandardMaterial({ color, roughness });
    const ceramic = material(0xeee5d8, .47);
    const paper = material(0xf4ecde);
    const cover = material(0xded0bc);
    const coverAccent = material(0xddd4d0);
    const wood = material(0x6c6045);
    const foliage = material(0x899459, .65);
    const foliageLight = material(0xb2b67a, .65);
    const blue = material(0x709af4, .5);
    const pink = material(0xf2a9d0, .6);
    const ivory = material(0xf4f1fa, .6);
    const mesh = (geometry: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = root) => {
      const item = new THREE.Mesh(geometry, mat); parent.add(item); return item;
    };
    const vase = new THREE.Group();
    vase.position.set(.64, 0, -.15);
    root.add(vase);
    const profile = [
      [0, .025], [.22, .025], [.31, .06], [.38, .19], [.39, .36], [.34, .56], [.22, .70], [.16, .77],
      [.16, .83], [.18, .85], [.18, .88], [.145, .88], [.13, .83], [.13, .76], [.18, .69], [.27, .54], [.30, .2], [0, .12],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    mesh(new THREE.LatheGeometry(profile, 64), ceramic, vase);
    const stems = new THREE.Group(); vase.add(stems);
    const leafGeometry = new THREE.SphereGeometry(1, 12, 8);
    const directions = [
      [-.35, 1.65, -.08], [.08, 1.98, -.13], [.43, 1.70, .03],
    ];
    directions.forEach(([x, y, z], branch) => {
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, .77, 0), new THREE.Vector3(x * .18, 1.4, z), new THREE.Vector3(x, y, z));
      mesh(new THREE.TubeGeometry(curve, 20, .007, 5, false), wood, stems);
      for (let j = 3; j < 10; j += 2) {
        const point = curve.getPoint(j / 10);
        const side = j % 2 ? 1 : -1;
        const tip = point.clone().add(new THREE.Vector3(side * (.12 + (j % 3) * .025), .065, .025));
        const twig = new THREE.LineCurve3(point, tip);
        mesh(new THREE.TubeGeometry(twig, 1, .003, 4, false), wood, stems);
        const leaf = mesh(leafGeometry, (branch + j) % 3 ? foliage : foliageLight, stems);
        leaf.position.copy(tip);
        leaf.scale.set(.085, .16, .025);
        leaf.rotation.set(.25 + branch * .2, branch * .8, -side * .8);
      }
    });
    const books = new THREE.Group(); books.position.set(-.25, .025, .55); root.add(books);
    [0, 1, 2].forEach(i => {
      const book = new THREE.Group(); book.position.y = i * .185; book.rotation.y = i ? -.12 : .05; books.add(book);
      const binding = i === 2 ? blue : i ? coverAccent : cover;
      mesh(new RoundedBoxGeometry(1.03, .13, .66, 2, .025), paper, book).position.y = .085;
      [.012, .16].forEach(y => { mesh(new RoundedBoxGeometry(1.08, .025, .70, 2, .012), binding, book).position.y = y; });
      const spine = mesh(new THREE.BoxGeometry(.035, .17, .70), binding, book); spine.position.set(-.53, .085, 0);
      for (let j = 0; j < 4; j++) {
        const line = mesh(new THREE.BoxGeometry(.98, .002, .001), cover, book);
        line.position.set(.01, .045 + j * .025, .331);
      }
    });
    // A compact mushroom lamp, candle and catchall balance the larger plant.
    const lamp = new THREE.Group(); lamp.position.set(-1.12, 0, -.4); root.add(lamp);
    mesh(new THREE.CylinderGeometry(.32, .34, .07, 40), blue, lamp).position.y = .04;
    mesh(new THREE.CylinderGeometry(.055, .075, .88, 24), ivory, lamp).position.y = .49;
    const shade = mesh(new THREE.SphereGeometry(.52, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), pink, lamp);
    shade.position.y = .95; shade.scale.y = .65;
    const diffuser = mesh(new THREE.CircleGeometry(.49, 40), ivory, lamp);
    diffuser.rotation.x = Math.PI / 2; diffuser.position.y = .949;
    const lampLight = new THREE.PointLight(0xffd8ec, .45, 2.5); lampLight.position.set(-1.12, .88, -.4); scene.add(lampLight);
    const candle = new THREE.Group(); candle.position.set(1.28, 0, .6); root.add(candle);
    mesh(new THREE.CylinderGeometry(.18, .18, .32, 40), pink, candle).position.y = .16;
    const wax = mesh(new THREE.CylinderGeometry(.155, .155, .012, 32), ivory, candle); wax.position.y = .323;
    mesh(new THREE.CylinderGeometry(.008, .008, .04, 8), wood, candle).position.y = .345;
    const tray = mesh(new THREE.CylinderGeometry(.32, .3, .055, 40), ceramic);
    tray.position.set(-1.18, .035, .72); tray.scale.z = .78;
    const pebble = mesh(new THREE.SphereGeometry(.105, 20, 12), blue);
    pebble.position.set(-1.15, .105, .72); pebble.scale.set(1.2, .55, .9);
    const pictureFrame = new THREE.Group(); pictureFrame.position.set(-.35, .6, -.59); pictureFrame.rotation.y = -.12; root.add(pictureFrame);
    mesh(new RoundedBoxGeometry(.62, .87, .055, 3, .045), ivory, pictureFrame);
    mesh(new THREE.PlaneGeometry(.5, .73), coverAccent, pictureFrame).position.z = .03;
    const art = mesh(new THREE.CircleGeometry(.18, 32), blue, pictureFrame); art.position.set(0, .08, .035);
    const artBase = mesh(new RoundedBoxGeometry(.37, .17, .008, 2, .05), pink, pictureFrame); artBase.position.set(0, -.19, .035);
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
    const context = canvas.getContext('2d');
    if (context) {
      const gradient = context.createRadialGradient(64, 64, 4, 64, 64, 64);
      gradient.addColorStop(0, 'rgba(0,0,0,.23)'); gradient.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = gradient; context.fillRect(0, 0, 128, 128);
    }
    const shadowTexture = new THREE.CanvasTexture(canvas);
    const shadow = mesh(new THREE.PlaneGeometry(4.5, 2.8), new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, .005, .12);
    const ambient = new THREE.HemisphereLight(0xfffaf4, 0x8c91aa, 2); scene.add(ambient);
    const key = new THREE.DirectionalLight(0xfff4e6, 3.4); key.position.set(-3, 5, 4); scene.add(key);
    const rim = new THREE.DirectionalLight(0xffffff, 1.3); rim.position.set(3, 3, -2); scene.add(rim);
    let frame = 0;
    let visible = true;
    let activeAccent = accentColor;
    let target = 0;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const draw = () => {
      frame = 0;
      if (!visible || document.hidden) return;
      root.rotation.y += (target - root.rotation.y) * .06;
      stems.rotation.z = preference.matches ? 0 : Math.sin(performance.now() * .00055) * .014;
      renderer.render(scene, camera);
      if (!preference.matches) frame = requestAnimationFrame(draw);
    };
    const request = () => { if (!frame) frame = requestAnimationFrame(draw); };
    const palette = (accent: string) => {
      activeAccent = accent;
      const dark = document.documentElement.classList.contains('dark');
      const color = new THREE.Color(accent);
      ceramic.color.set(dark ? 0x9b9da8 : 0xf0e8dc).lerp(color, dark ? .22 : .10);
      coverAccent.color.set(dark ? 0x8b8f9c : 0xe5ded5).lerp(color, .32);
      foliage.color.set(dark ? 0x6b9b94 : 0x8db6a5);
      foliageLight.color.set(dark ? 0x97bfb2 : 0xb3d1bc);
      blue.color.set(dark ? 0x648ce6 : 0x709af4);
      pink.color.set(dark ? 0xd689b5 : 0xf2a9d0);
      ivory.color.set(dark ? 0xb9bed0 : 0xf4f1fa);
      paper.color.set(dark ? 0xb5b5bd : 0xf4ecde);
      cover.color.set(dark ? 0x85838d : 0xded0bc);
      ambient.intensity = dark ? 1.5 : 2;
      key.intensity = dark ? 2 : 3.4;
      rim.color.copy(color).lerp(new THREE.Color(0xffffff), .7);
      renderer.toneMappingExposure = dark ? .9 : 1.05;
      request();
    };
    updatePalette.current = palette;
    const theme = new MutationObserver(() => palette(activeAccent));
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    const resize = new ResizeObserver(() => {
      const width = container.clientWidth || 400, height = container.clientHeight || 292;
      renderer.setSize(width, height);
      const aspect = width / height;
      const span = Math.max(2.55, 3.65 / aspect);
      camera.left = -span * aspect / 2; camera.right = span * aspect / 2;
      camera.top = span / 2; camera.bottom = -span / 2;
      camera.position.set(2.4, 2.8, 7); camera.lookAt(0, .9, 0); camera.updateProjectionMatrix(); request();
    });
    resize.observe(container);
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) request(); }); intersection.observe(container);
    const move = (event: PointerEvent) => {
      if (preference.matches) return;
      const rect = container.getBoundingClientRect(); target = ((event.clientX - rect.left) / rect.width - .5) * .18; request();
    };
    const leave = () => { target = 0; request(); };
    const resume = () => { if (!document.hidden) request(); };
    container.addEventListener('pointermove', move); container.addEventListener('pointerleave', leave);
    document.addEventListener('visibilitychange', resume); preference.addEventListener('change', request);
    palette(accentColor);
    return () => {
      cancelAnimationFrame(frame); resize.disconnect(); intersection.disconnect(); theme.disconnect();
      container.removeEventListener('pointermove', move); container.removeEventListener('pointerleave', leave);
      document.removeEventListener('visibilitychange', resume); preference.removeEventListener('change', request);
      const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
      scene.traverse(object => { if (object instanceof THREE.Mesh) { geometries.add(object.geometry); (Array.isArray(object.material) ? object.material : [object.material]).forEach(m => materials.add(m)); } });
      geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); shadowTexture.dispose(); renderer.dispose();
      renderer.domElement.remove(); updatePalette.current = () => {};
    };
  }, []);
  useEffect(() => updatePalette.current(accentColor), [accentColor]);
  return <div ref={host} className="overview-still-life-3d" role="img" aria-label="Composição 3D com planta, livros, luminária, quadro, vela e bandeja em azul e rosa" />;
}
