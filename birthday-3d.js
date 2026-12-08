import * as THREE from './vendor/three.module.min.js';

const TAU = Math.PI * 2;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const litMaterial = (color, roughness = .38, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

export function makeView(container, scene, camera, worldWidth, worldHeight, update) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.32;
  const canvas = renderer.domElement;
  let frame = 0;
  let visible = false;

  function draw(time = performance.now()) {
    frame = 0;
    update(time / 1000, motion.matches);
    renderer.render(scene, camera);
    if (visible && !motion.matches && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function invalidate() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function resize() {
    const { width, height } = container.getBoundingClientRect();
    if (!width || !height) return;
    const aspect = width / height;
    const halfHeight = Math.max(worldHeight, worldWidth / aspect) / 2;
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
    renderer.setSize(width, height, false);
    invalidate();
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    container.classList.remove('has-3d');
    cancelAnimationFrame(frame);
    frame = 0;
    visible = false;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    container.classList.add('has-3d');
    visible = canvas.getBoundingClientRect().bottom > 0 && canvas.getBoundingClientRect().top < innerHeight;
    invalidate();
  });
  container.append(canvas);
  new ResizeObserver(resize).observe(container);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) invalidate();
  }).observe(container);
  motion.addEventListener('change', invalidate);
  document.addEventListener('visibilitychange', () => {
    if (visible) invalidate();
  });
  resize();
  return { canvas, invalidate };
}

function shapeHeart() {
  const heart = new THREE.Shape();
  heart.moveTo(0, -.53);
  heart.bezierCurveTo(-.16, -.3, -.75, .03, -.66, .42);
  heart.bezierCurveTo(-.61, .7, -.2, .8, 0, .48);
  heart.bezierCurveTo(.2, .8, .61, .7, .66, .42);
  heart.bezierCurveTo(.75, .03, .16, -.3, 0, -.53);
  return heart;
}

function heartMesh(material) {
  return new THREE.Mesh(new THREE.ExtrudeGeometry(shapeHeart(), {
    depth: .10, bevelEnabled: true, bevelSegments: 2, bevelSize: .06, bevelThickness: .075, steps: 1, curveSegments: 12,
  }), material);
}

export function addLights(scene) {
  scene.add(new THREE.HemisphereLight(0xffecdc, 0x222452, 2.1));
  const key = new THREE.DirectionalLight(0xffdfbd, 3.2);
  key.position.set(-3, 7, 7);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x87a8ff, 2.8);
  rim.position.set(4, 4, -4);
  scene.add(rim);
}

function cylinder(radius, height, material, y, topRadius = radius) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(topRadius, radius, height, 72), material);
  mesh.position.y = y;
  return mesh;
}

function torus(radius, tube, material, y) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 12, 80), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

function addInstances(parent, geometry, material, positions) {
  const mesh = new THREE.InstancedMesh(geometry, material, positions.length);
  const dummy = new THREE.Object3D();
  positions.forEach(({ x, y, z, angle = 0, scale = 1 }, index) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  parent.add(mesh);
}

function rosetteGeometry() {
  const path = new THREE.CatmullRomCurve3(Array.from({ length: 66 }, (_, index) => {
    const progress = index / 65;
    const angle = progress * TAU * 2.4;
    const radius = .025 + progress * .19 + Math.sin(angle * 4) * .016 * progress;
    return new THREE.Vector3(radius * Math.cos(angle), radius * Math.sin(angle), .07 - .056 * progress);
  }));
  return new THREE.TubeGeometry(path, 52, .034, 6, false);
}

function ringPositions(radius, height, count, scale, offset = 0) {
  return Array.from({ length: count }, (_, index) => {
    const angle = index / count * TAU + offset;
    return { x: Math.sin(angle) * radius, y: height, z: Math.cos(angle) * radius, angle, scale };
  });
}

export function outlineHeart(material, size, x, y, z) {
  const points = shapeHeart().getPoints(40).map(point => new THREE.Vector3(point.x * size, point.y * size, 0));
  const path = new THREE.CatmullRomCurve3(points.slice(0, -1), true);
  const heart = new THREE.Mesh(new THREE.TubeGeometry(path, 56, .026, 8, true), material);
  heart.position.set(x, y, z);
  return heart;
}

function makeFlame() {
  const flame = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12),
    new THREE.MeshBasicMaterial({ color: 0xff981e }));
  outer.scale.set(.071, .17, .056);
  const inner = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff1bd }));
  inner.scale.set(.041, .105, .036);
  inner.position.set(0, -.036, .039);
  flame.add(outer, inner);
  return flame;
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 1, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,0.78)');
  gradient.addColorStop(.24, 'rgba(255,255,255,0.42)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

function addGlow(parent, texture, color, x, y, z, size, opacity) {
  const spot = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture, color, transparent: true, depthWrite: false, opacity,
    blending: THREE.AdditiveBlending,
  }));
  spot.position.set(x, y, z);
  spot.scale.set(size, size, 1);
  parent.add(spot);
  return spot;
}

function addCake(cake, materials, texture) {
  const { gold, ivory, butter, navy, silk, pearl } = materials;
  const rosette = rosetteGeometry();
  const bead = new THREE.SphereGeometry(.052, 10, 8);
  cake.add(cylinder(1.93, .105, gold, .17), cylinder(1.87, .055, pearl, .25));
  cake.add(torus(1.9, .024, gold, .266));
  cake.add(cylinder(1.48, .73, butter, .64, 1.46));
  cake.add(cylinder(1.16, .7, ivory, 1.32, 1.13));
  cake.add(cylinder(.86, .63, navy, 1.98, .83));
  cake.add(cylinder(1.16, .12, silk, 1.025, 1.16));
  cake.add(torus(1.16, .018, gold, 1.082), torus(1.16, .018, gold, .969));
  addInstances(cake, rosette, butter, [
    ...ringPositions(1.48, .45, 21, 1.04),
    ...ringPositions(1.46, .79, 21, 1.03, .13),
  ]);
  addInstances(cake, rosette, navy, [
    ...ringPositions(.85, 1.82, 13, .91),
    ...ringPositions(.83, 2.14, 13, .91, .21),
  ]);
  addInstances(cake, bead, gold, [
    ...ringPositions(1.14, 1.61, 31, .79),
    ...ringPositions(.83, 2.29, 22, .65, .13),
    ...ringPositions(.89, 1.98, 12, .6, .11),
  ]);
  cake.add(outlineHeart(gold, .32, -.095, 1.34, 1.155),
    outlineHeart(gold, .28, .13, 1.31, 1.17));

  function bowWing(direction) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(.17 * direction, .09, .43 * direction, .28, .49 * direction, .19);
    shape.quadraticCurveTo(.56 * direction, .01, .48 * direction, -.14);
    shape.quadraticCurveTo(.28 * direction, -.17, 0, -.045);
    return new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {
      depth: .034, bevelEnabled: true, bevelSize: .026, bevelThickness: .04, bevelSegments: 2, steps: 1,
    }), silk);
  }
  const bow = new THREE.Group();
  const knot = new THREE.Mesh(new THREE.SphereGeometry(.105, 16, 10), gold);
  knot.scale.set(.65, .82, .7);
  bow.add(bowWing(-1), bowWing(1), knot);
  bow.position.set(0, .99, 1.20);
  cake.add(bow);

  for (const [x, y, z, size, material] of [
    [-1.15, .54, 1.15, 1.45, navy], [-.89, .42, 1.36, 1.21, ivory],
    [1.02, 1.65, .69, 1.15, navy], [.81, 1.58, .95, .96, ivory],
  ]) {
    const rose = new THREE.Mesh(rosette, material);
    rose.position.set(x, y, z);
    rose.scale.setScalar(size);
    cake.add(rose);
  }

  const crown = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(.56, .034, 12, 62, Math.PI), gold);
  band.rotateX(Math.PI / 2);
  band.scale.y = .22;
  crown.add(band);
  crown.add(outlineHeart(gold, .31, 0, .24, .07));
  crown.add(outlineHeart(gold, .23, -.34, .15, .06), outlineHeart(gold, .23, .34, .15, .06));
  const jewel = heartMesh(new THREE.MeshPhysicalMaterial({
    color: 0xf1b666, roughness: .22, metalness: .24, clearcoat: 1,
  }));
  jewel.scale.setScalar(.095);
  jewel.position.set(0, .24, .09);
  crown.add(jewel);
  crown.position.set(0, 2.31, .57);
  cake.add(crown);
  const flames = [];
  for (const [x, z, height] of [[-.39, -.15, .48], [0, -.23, .66], [.39, -.15, .48]]) {
    const candle = cylinder(.038, height, ivory, 2.29 + height / 2);
    candle.position.x = x;
    candle.position.z = z;
    cake.add(candle);
    for (let row = 1; row <= 4; row += 1) {
      const stripe = torus(.038, .009, gold, 2.3 + height * row / 5);
      stripe.position.x = x;
      stripe.position.z = z;
      cake.add(stripe);
    }
    const stem = cylinder(.009, .075, navy, 2.31 + height);
    stem.position.set(x, 2.31 + height, z);
    cake.add(stem);
    const flame = makeFlame();
    flame.position.set(x, 2.465 + height, z);
    const glow = addGlow(cake, texture, 0xff9d49, x, flame.position.y, z + .055, .75, .68);
    cake.add(flame);
    flames.push({ flame, glow });
  }
  return flames;
}

function addDiya(parent, gold, texture, x, z) {
  const darkRed = litMaterial(0x8c111c, .31);
  const red = litMaterial(0xbe1c30, .32);
  const cup = new THREE.Group();
  cup.position.set(x, .13, z);
  const bowl = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0, 0), new THREE.Vector2(.16, 0), new THREE.Vector2(.26, .085),
    new THREE.Vector2(.34, .19), new THREE.Vector2(.31, .22), new THREE.Vector2(.25, .16),
    new THREE.Vector2(.17, .08), new THREE.Vector2(0, .08),
  ], 40), darkRed);
  cup.add(bowl, torus(.31, .016, gold, .198));
  const petalGeometry = new THREE.SphereGeometry(1, 16, 10);
  for (const { x, y, z, angle } of ringPositions(.256, .19, 10, 1)) {
    const petal = new THREE.Mesh(petalGeometry, red);
    petal.position.set(x, y, z);
    petal.rotation.set(.45, angle, 0, 'YXZ');
    petal.scale.set(.113, .034, .14);
    cup.add(petal);
  }
  const flame = makeFlame();
  flame.scale.setScalar(.77);
  flame.position.set(.05, .41, .1);
  cup.add(flame);
  addGlow(cup, texture, 0xff4b31, .05, .43, .16, .87, .66);
  parent.add(cup);
  return flame;
}

function makeBalloons(parent, materials) {
  const geometry = new THREE.SphereGeometry(1, 24, 16);
  const knotGeometry = new THREE.ConeGeometry(.075, .13, 8);
  const balloons = [];
  const arc = (angle, radius) => [radius * Math.cos(angle), .46 + 4.17 * Math.sin(angle)];
  function balloon(angle, index, outer) {
    const group = new THREE.Group();
    const size = outer ? .37 + .075 * Math.sin(index * 4.2) : .28 + .045 * Math.cos(index * 5);
    const color = materials[index % materials.length];
    const latex = new THREE.Mesh(geometry, color);
    latex.scale.set(size * .91, size * 1.11, size * .87);
    latex.position.y = size * .10;
    const knot = new THREE.Mesh(knotGeometry, color);
    knot.position.y = -size * 1.02;
    group.rotation.z = Math.cos(angle * 3.3) * .43;
    const [x, y] = arc(angle, outer ? 3.05 : 2.77);
    group.position.set(x, y + (outer ? .09 : -.21), outer ? -.74 : -.31);
    group.add(latex, knot);
    parent.add(group);
    latex.userData.balloon = group;
    group.userData.homeY = group.position.y;
    balloons.push(group);
  }
  for (let index = 0; index < 22; index += 1) balloon(.04 + index / 21 * 3.06, index, true);
  for (let index = 0; index < 18; index += 1) balloon(.01 + index / 17 * 3.10, index + 1, false);
  return balloons;
}

export function createCakeScene(container, onPop) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera();
  camera.position.set(0, 4.35, 14);
  camera.lookAt(0, 2.48, 0);
  addLights(scene);
  const texture = glowTexture();
  const materials = {
    gold: litMaterial(0xe5a751, .29, .53), ivory: litMaterial(0xffe1ad, .49),
    butter: litMaterial(0xf8d7a6, .55), navy: litMaterial(0x102a93, .39),
    silk: litMaterial(0x122e86, .23), pearl: litMaterial(0xfff0d8, .33),
  };
  const group = new THREE.Group();
  const cake = new THREE.Group();
  const base = cylinder(3.4, .14, litMaterial(0x141a32, .33, .26), -.02);
  base.scale.z = .57;
  group.add(base);
  const ring = torus(3.39, .015, materials.gold, .055);
  ring.scale.y = .57;
  group.add(ring, cake);
  scene.add(group);

  const flames = addCake(cake, materials, texture);
  const diyas = [-2.52, 2.52].map(x => addDiya(group, materials.gold, texture, x, .80));
  const latex = [0x1c399b, 0xf5f0e0, 0x5370c5, 0xfcf6f6, 0x14245f].map(color =>
    new THREE.MeshPhysicalMaterial({ color, roughness: .35, clearcoat: .92, clearcoatRoughness: .27 }));
  const balloons = makeBalloons(group, latex);
  const pointer = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  let sway = 0;
  let extinguished = false;

  const view = makeView(container, scene, camera, 7.3, 5.95, (time, reduced) => {
    cake.rotation.y = reduced ? 0 : Math.sin(time * .46) * .082 + sway * .14;
    balloons.forEach((balloon, index) => {
      balloon.position.y = balloon.userData.homeY + (reduced ? 0 : Math.sin(time * 1.25 + index * .59) * .046);
    });
    flames.forEach(({ flame, glow }, index) => {
      flame.visible = glow.visible = !extinguished;
      flame.scale.y = reduced ? 1 : .88 + Math.sin(time * 12 + index) * .12;
      flame.rotation.z = reduced ? 0 : Math.sin(time * 9 + index) * .18;
      glow.material.opacity = .58 + (reduced ? 0 : .1 * Math.sin(time * 13 + index));
    });
    diyas.forEach((flame, index) => {
      flame.rotation.z = reduced ? 0 : Math.sin(time * 8 + index) * .14;
    });
  });
  container.classList.add('has-3d');

  function intersection(event) {
    const bounds = view.canvas.getBoundingClientRect();
    pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, 1 - (event.clientY - bounds.top) / bounds.height * 2);
    raycaster.setFromCamera(pointer, camera);
    const targets = balloons.filter(balloon => balloon.visible).map(balloon => balloon.children[0]);
    return raycaster.intersectObjects(targets, false)[0]?.object.userData.balloon;
  }

  function pop(balloon) {
    if (!balloon) return;
    balloon.visible = false;
    const point = new THREE.Vector3();
    balloon.getWorldPosition(point).project(camera);
    onPop((1 + point.x) * 50, (1 - point.y) * 50);
    view.invalidate();
  }
  view.canvas.addEventListener('pointermove', event => {
    const bounds = view.canvas.getBoundingClientRect();
    sway = (event.clientX - bounds.left) / bounds.width * 2 - 1;
    view.canvas.style.cursor = intersection(event) ? 'pointer' : '';
  });
  view.canvas.addEventListener('pointerleave', () => { sway = 0; });
  view.canvas.addEventListener('click', event => pop(intersection(event)));

  return {
    setExtinguished(value) {
      extinguished = value;
      view.invalidate();
    },
    popBalloon() {
      const available = balloons.filter(balloon => balloon.visible);
      pop(available[Math.floor(Math.random() * available.length)]);
      return available.length > 1;
    },
    resetBalloons() {
      balloons.forEach(balloon => { balloon.visible = true; });
      view.invalidate();
    },
  };
}

export function createFloatingHearts(container, blue = false) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera();
  camera.position.set(0, 0, 9);
  addLights(scene);
  const colors = blue ? [0x647bcf, 0xf1dfc5, 0x9b4b52] : [0xc44d48, 0xe9a36f, 0xffbeab];
  const materials = colors.map(color => new THREE.MeshPhysicalMaterial({
    color, metalness: .33, roughness: .36, transparent: true, opacity: .69, clearcoat: .46,
  }));
  const locations = [[-.43, .29], [.45, -.32], [-.39, -.26], [.40, .28], [.27, .37], [-.47, .06], [.47, .12]];
  const hearts = locations.map(([x, y], index) => {
    const heart = heartMesh(materials[index % materials.length]);
    heart.scale.setScalar(.08 + (index % 3) * .042);
    scene.add(heart);
    return { heart, x, y };
  });
  makeView(container, scene, camera, 5.4, 4.4, (time, reduced) => {
    hearts.forEach(({ heart, x, y }, index) => {
      heart.position.set(x * (camera.right - camera.left), y * (camera.top - camera.bottom) +
        (reduced ? 0 : Math.sin(time * .78 + index) * .14), 0);
      heart.rotation.set(.24, reduced ? index * .45 : time * .68 + index, index % 2 ? -.28 : .34);
    });
  });
}
