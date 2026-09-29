// 3D hero map: extruded coastline of Istria and the north Adriatic, route lines
// from Rovinj to each airport, a travelling light on the active route.
// Loaded on demand by main.js. The static SVG map underneath is the fallback.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, Group, Shape, ExtrudeGeometry, Mesh,
  MeshStandardMaterial, HemisphereLight, DirectionalLight, PointLight, BufferGeometry,
  Float32BufferAttribute, LineSegments, LineBasicMaterial, LineDashedMaterial, PlaneGeometry,
  ShaderMaterial, UniformsLib, UniformsUtils, Vector3, Vector2, CatmullRomCurve3, Sprite,
  SpriteMaterial, CanvasTexture, AdditiveBlending, MathUtils,
} from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import region from '../data/region.json';

const BG = 0x0f172a;
const LAND_TOP = 0x19253f; // base colour of the land (emissive, so it reads as-is)
const LAND_SIDE = 0x0a1122;
const AMBER = 0xd4b06a; // champagne gold (matches --amber in the CSS)
const AMBER_2 = 0xe8cd97;
const SLATE = 0x7c8ba5;
const DEPTH = 2.2; // land slab thickness (km, exaggerated)
const FOV = 32;
const TAN = Math.tan(MathUtils.degToRad(FOV / 2));
const TILT = 0.92; // polar angle after the lift (rad from vertical)

const { lon0, lat0, kx, ky } = region.proj;
const toKm = ([lon, lat]) => [(lon - lon0) * kx, (lat - lat0) * ky];
// ground plane: x east, z south, y up
const W = (x, y, h = 0) => new Vector3(x, h, -y);
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

function pairs(flat) {
  const out = [];
  for (let i = 0; i < flat.length; i += 2) out.push([flat[i], flat[i + 1]]);
  return out;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,250,238,1)');
  grd.addColorStop(0.18, 'rgba(232,205,151,0.95)');
  grd.addColorStop(0.45, 'rgba(212,176,106,0.35)');
  grd.addColorStop(1, 'rgba(212,176,106,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

export function init(map, data, opts = {}) {
  const stage = map.querySelector('.map-stage');
  const view = map.dataset.view.split(',').map(Number); // [x0, y0, x1, y1] km
  const V = view[2] - view[0]; // visible width in km (top-down)
  const VH = view[3] - view[1]; // visible height in km
  const center = [(view[0] + view[2]) / 2, (view[1] + view[3]) / 2];
  const reduced = !!opts.reduced;

  // Renderer
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  stage.appendChild(canvas);

  const scene = new Scene();
  scene.fog = new Fog(BG, 600, 1400);
  const camera = new PerspectiveCamera(FOV, 1, 1, 6000);

  // Lights: cool sky, soft key light, warm glow over Rovinj
  scene.add(new HemisphereLight(0xaec3e6, 0x0b1220, 1.1));
  const key = new DirectionalLight(0xffe2b8, 0.8);
  key.position.set(-200, 260, 180);
  scene.add(key);
  const hubEl = map.querySelector('.mk-hub');
  const hub = [+hubEl.dataset.x, +hubEl.dataset.y];
  const glow = new PointLight(AMBER, 6, 105, 0);
  glow.position.copy(W(hub[0], hub[1], 22));
  scene.add(glow);

  // Everything fades out around the camera target, so the cut edges of the data never show
  const fade = { uFadeCenter: { value: new Vector2(center[0], -center[1]) }, uFadeR: { value: V * 0.6 } };
  const withFade = (mat) => {
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, fade);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vFadeXZ;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFadeXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec2 uFadeCenter;\nuniform float uFadeR;\nvarying vec2 vFadeXZ;')
        .replace('#include <fog_fragment>', '#include <fog_fragment>\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(uFadeR * 0.55, uFadeR, distance(vFadeXZ, uFadeCenter)));');
    };
    return mat;
  };

  // Land
  const shapes = region.land.map((flat) => new Shape(pairs(flat).map(([x, y]) => new Vector2(x, y))));
  const landGeo = new ExtrudeGeometry(shapes, { depth: DEPTH, bevelEnabled: false, curveSegments: 1 });
  landGeo.rotateX(-Math.PI / 2);
  const land = new Mesh(landGeo, [
    withFade(new MeshStandardMaterial({ color: 0x2b3b5e, emissive: LAND_TOP, roughness: 0.9, metalness: 0 })),
    withFade(new MeshStandardMaterial({ color: 0x121b30, emissive: LAND_SIDE, roughness: 1, metalness: 0 })),
  ]);
  scene.add(land);

  // Sea: fine dot grid that fades with distance
  const seaMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: UniformsUtils.merge([
      UniformsLib.fog,
      { uColor: { value: new Color(0x71829f) } },
    ]),
    vertexShader: /* glsl */ `
      varying vec2 vW;
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec2 uFadeCenter;
      uniform float uFadeR;
      varying vec2 vW;
      #include <fog_pars_fragment>
      void main() {
        vec2 g = fract(vW / 7.0) - 0.5;
        float d = length(g);
        float w = fwidth(d) * 1.2;
        float dotm = 1.0 - smoothstep(0.12 - w, 0.12 + w, d);
        float fade = 1.0 - smoothstep(uFadeR * 0.3, uFadeR * 0.9, distance(vW, uFadeCenter));
        gl_FragColor = vec4(uColor, dotm * 0.6 * fade);
        #include <fog_fragment>
      }`,
  });
  Object.assign(seaMat.uniforms, fade);
  const sea = new Mesh(new PlaneGeometry(V * 2.6, V * 2.6), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(center[0], -0.05, -center[1]);
  scene.add(sea);

  // Coastline and borders
  const segs = (lines, h) => {
    const pos = [];
    for (const flat of lines) {
      const p = pairs(flat);
      for (let i = 0; i < p.length - 1; i++) {
        pos.push(p[i][0], h, -p[i][1], p[i + 1][0], h, -p[i + 1][1]);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    return g;
  };
  scene.add(new LineSegments(segs(region.coast, DEPTH + 0.04), new LineBasicMaterial({ color: 0xa9b8cf, transparent: true, opacity: 0.55 })));
  const borders = new LineSegments(
    segs(region.borders, DEPTH + 0.08),
    new LineDashedMaterial({ color: 0x8190aa, dashSize: 2.2, gapSize: 2.6, transparent: true, opacity: 0.5 })
  );
  borders.computeLineDistances();
  scene.add(borders);

  // Routes
  const H = DEPTH + 0.45;
  const routes = new Map();
  const routeGroup = new Group();
  scene.add(routeGroup);
  for (const r of data.routes.filter((x) => x.type === 'airport' && x.path)) {
    const pts = r.path.map((ll) => {
      const [x, y] = toKm(ll);
      return W(x, y, H);
    });
    const curve = new CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    const samples = curve.getSpacedPoints(Math.max(40, Math.round(r.km * 0.9)));
    const flat = samples.flatMap((p) => [p.x, p.y, p.z]);
    const mk = (mat) => {
      const g = new LineGeometry();
      g.setPositions(flat);
      const l = new Line2(g, mat);
      l.computeLineDistances();
      routeGroup.add(l);
      return l;
    };
    const dash = mk(new LineMaterial({ color: SLATE, linewidth: 1.6, dashed: true, dashSize: 2.5, gapSize: 3, transparent: true, opacity: 0.75, depthWrite: false }));
    const halo = mk(new LineMaterial({ color: AMBER, linewidth: 10, transparent: true, opacity: 0.16, depthWrite: false }));
    const core = mk(new LineMaterial({ color: AMBER_2, linewidth: 2.8, transparent: true, opacity: 1, depthWrite: false }));
    halo.visible = core.visible = false;
    const xs = samples.map((p) => p.x);
    const zs = samples.map((p) => -p.z);
    routes.set(r.id, {
      curve, dash, halo, core, segments: samples.length - 1,
      box: [Math.min(...xs, hub[0]), Math.min(...zs, hub[1]), Math.max(...xs, hub[0]), Math.max(...zs, hub[1])],
    });
  }

  // Travelling light on the active route
  const tex = glowTexture();
  const comet = new Sprite(new SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, sizeAttenuation: false }));
  scene.add(comet);

  // Labels (HTML) follow projected points
  const labels = Array.from(map.querySelectorAll('.mk, .mk-area')).map((el) => ({
    el,
    p: W(+el.dataset.x, +el.dataset.y, DEPTH + 0.5),
    off: el.classList.contains('mk-area')
      ? 'translate(-50%,-50%)'
      : el.classList.contains('side-l')
        ? `translate(calc(-100% + ${el.classList.contains('mk-hub') ? 9 : 7}px),-50%)`
        : el.classList.contains('side-t')
          ? 'translate(-50%,calc(-100% + 7px))'
          : 'translate(-7px,-50%)',
  }));

  // Camera state (spherical around a target on the ground)
  const cam = {
    tx: center[0], ty: center[1],
    r: VH / (2 * TAN),
    phi: 0.0008, theta: 0,
    userTheta: 0, userPhi: 0,
  };
  let anim = null; // { from, to, t0, dur }
  let width = 1;
  let height = 1;
  let lifted = false;
  let activeId = null;
  let drawStart = 0;
  let lastInteract = -1e9;
  const tmp = new Vector3();

  function placeCamera(now) {
    let theta = cam.theta + cam.userTheta;
    if (lifted && !reduced && now - lastInteract > 2500) theta += Math.sin(now / 5200) * 0.16;
    const phi = MathUtils.clamp(cam.phi + cam.userPhi, 0.0008, 1.2);
    const t = W(cam.tx, cam.ty, 0);
    camera.position.set(
      t.x + cam.r * Math.sin(phi) * Math.sin(theta),
      t.y + cam.r * Math.cos(phi),
      t.z + cam.r * Math.sin(phi) * Math.cos(theta)
    );
    camera.lookAt(t);
    fade.uFadeCenter.value.set(t.x, t.z);
    fade.uFadeR.value = cam.r * 0.62;
    // fade the far side of the map into the page background
    scene.fog.near = cam.r * (0.95 - 0.2 * Math.sin(phi));
    scene.fog.far = cam.r * (2.2 - 0.75 * Math.sin(phi));
  }

  function animateTo(to, dur = 1200) {
    anim = { from: { tx: cam.tx, ty: cam.ty, r: cam.r, phi: cam.phi }, to, t0: performance.now(), dur: reduced ? 1 : dur };
  }

  function frameRoute(id) {
    const r = routes.get(id);
    if (!r) return;
    const [x0, y0, x1, y1] = r.box;
    const size = Math.max(x1 - x0, (y1 - y0) * 1.15, 60) * 1.55;
    const dist = Math.max(size / (2 * TAN), 180);
    animateTo({ tx: (x0 + x1) / 2, ty: (y0 + y1) / 2 - size * 0.06, r: dist, phi: TILT });
  }

  function setActive(id, frame = true) {
    if (!routes.has(id)) return;
    if (activeId && routes.has(activeId)) {
      const prev = routes.get(activeId);
      prev.halo.visible = prev.core.visible = false;
      prev.dash.visible = true;
    }
    activeId = id;
    const r = routes.get(id);
    r.dash.visible = false;
    r.halo.visible = r.core.visible = true;
    drawStart = performance.now();
    if (frame && lifted) frameRoute(id);
    wake();
  }

  function updateLabels() {
    for (const l of labels) {
      tmp.copy(l.p).project(camera);
      const sx = (tmp.x + 1) * 0.5 * width;
      const sy = (1 - tmp.y) * 0.5 * height;
      const out = tmp.z > 1 || sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40;
      l.el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) ${l.off}`;
      l.el.style.opacity = out ? '0' : '';
    }
  }

  function resize() {
    const rect = stage.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    wake();
  }

  // Render loop, paused when the map is off screen or the tab is hidden
  let raf = 0;
  let visible = true;
  function frame(now) {
    raf = 0;
    if (anim) {
      const k = Math.min(1, (now - anim.t0) / anim.dur);
      const e = ease(k);
      for (const key of Object.keys(anim.to)) cam[key] = anim.from[key] + (anim.to[key] - anim.from[key]) * e;
      if (k >= 1) {
        anim = null;
        if (!lifted) {
          lifted = true;
          map.classList.add('is-lifted');
        }
      }
    }
    placeCamera(now);

    // draw-in and travelling light
    const r = activeId && routes.get(activeId);
    if (r) {
      const k = reduced ? 1 : Math.min(1, (now - drawStart) / 900);
      const n = Math.max(1, Math.round(ease(k) * r.segments));
      r.core.geometry.instanceCount = n;
      r.halo.geometry.instanceCount = n;
      const loop = reduced ? 1 : ((now - drawStart) / 3600) % 1;
      const u = 1 - ease(loop); // from the airport towards Rovinj
      comet.position.copy(r.curve.getPointAt(Math.min(0.999, Math.max(0.001, u))));
      comet.position.y += 0.3;
      const px = 26 / height;
      comet.scale.set(px * 2 * TAN, px * 2 * TAN, 1);
      comet.material.opacity = k < 1 ? 0 : Math.sin(Math.PI * Math.min(1, loop * 1.15)) * 0.95 + 0.05;
    }

    renderer.render(scene, camera);
    updateLabels();
    const busy = anim || (!reduced && visible) || (activeId && performance.now() - drawStart < 1000);
    if (busy && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }

  new IntersectionObserver(
    (entries) => {
      visible = entries[0].isIntersecting;
      if (visible) wake();
    },
    { rootMargin: '80px' }
  ).observe(map);
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(resize).observe(stage);

  // Drag to turn (horizontal) and tilt (vertical, mouse). Touch keeps vertical page scroll.
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, th: cam.userTheta, ph: cam.userPhi, id: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
    map.classList.add('is-dragging', 'has-dragged');
    lastInteract = performance.now();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    cam.userTheta = MathUtils.clamp(drag.th + (e.clientX - drag.x) * 0.006, -1.1, 1.1);
    if (e.pointerType === 'mouse') cam.userPhi = MathUtils.clamp(drag.ph + (e.clientY - drag.y) * 0.004, -0.55, 0.25);
    lastInteract = performance.now();
    wake();
  });
  const end = () => {
    drag = null;
    map.classList.remove('is-dragging');
    lastInteract = performance.now();
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  // First frame matches the flat SVG map exactly, then the map lifts into 3D
  resize();
  setActive(opts.active ? opts.active() : map.dataset.active, false);
  placeCamera(performance.now());
  renderer.render(scene, camera);
  updateLabels();
  map.classList.add('is-3d');
  const lift = () => {
    const narrow = width < 520; // phones: come a little closer so labels have room
    animateTo({ tx: center[0] + V * 0.02, ty: center[1] - VH * 0.12, r: (VH / (2 * TAN)) * (narrow ? 0.97 : 1.02), phi: TILT }, 2000);
  };
  setTimeout(() => {
    lift();
    wake();
  }, reduced ? 0 : 450);

  return {
    setActive: (id) => setActive(id, true),
  };
}
