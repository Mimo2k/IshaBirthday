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

export function rosePetalGeometry(color, edgeColor) {
  const geometry = new THREE.PlaneGeometry(1, 1, 14, 14);
  const positions = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const colors = [];
  const base = new THREE.Color(color);
  const edge = new THREE.Color(edgeColor);
  for (let index = 0; index < positions.count; index += 1) {
    const u = uv.getX(index) * 2 - 1;
    const v = uv.getY(index);
    const lip = v ** 3;
    const width = Math.pow(Math.sin(v * 2.78), .74) * (.96 + .065 * u);
    const curl = .29 * Math.abs(u) ** 2 * Math.sin(Math.PI * v * .91);
    const rim = .105 * lip * Math.sin(u * Math.PI * 1.9) + .21 * lip;
    positions.setXYZ(index, u * width * .49 + lip * .12, v - .5 - .16 * lip * u * u, curl + rim);
    const tint = base.clone().lerp(edge, .09 + .34 * v ** 3 + .34 * Math.abs(u) ** 5);
    colors.push(tint.r, tint.g, tint.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function makeBloom(geometry, color) {
  const material = new THREE.MeshPhysicalMaterial({
    color, side: THREE.DoubleSide, vertexColors: true, roughness: .58,
    sheen: .65, sheenColor: color, sheenRoughness: .72,
  });
  const bloom = new THREE.Group();
  const bud = new THREE.Mesh(new THREE.SphereGeometry(.068, 14, 10), litMaterial(color, .54));
  bud.position.z = .123;
  const petals = new THREE.InstancedMesh(geometry, material, 21);
  const petal = new THREE.Object3D();
  let instance = 0;
  for (const [index, layer] of [
    [0, { count: 7, radius: .165, size: .29, depth: .005, tilt: .40 }],
    [1, { count: 6, radius: .119, size: .244, depth: .033, tilt: .58 }],
    [2, { count: 5, radius: .073, size: .187, depth: .080, tilt: .84 }],
    [3, { count: 3, radius: .038, size: .123, depth: .114, tilt: .95 }],
  ]) {
    for (let petalIndex = 0; petalIndex < layer.count; petalIndex += 1) {
      const angle = petalIndex / layer.count * TAU + index * .54;
      petal.position.set(Math.sin(angle) * layer.radius, Math.cos(angle) * layer.radius, layer.depth);
      petal.rotation.set(layer.tilt, 0, -angle, 'ZXY');
      petal.scale.setScalar(layer.size);
      petal.updateMatrix();
      petals.setMatrixAt(instance, petal.matrix);
      instance += 1;
    }
  }
  bloom.add(petals, bud);
  return bloom;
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

function pipingStroke(parent, path, material, radius, z) {
  const curve = new THREE.CatmullRomCurve3(path.getPoints(32).map(point => new THREE.Vector3(point.x, point.y, z)));
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 36, radius, 8, false), material));
  const cap = new THREE.SphereGeometry(radius, 10, 8);
  for (const time of [0, 1]) {
    const end = new THREE.Mesh(cap, material);
    end.position.copy(curve.getPoint(time));
    parent.add(end);
  }
}

function addAge(cake, gold) {
  const two = new THREE.Path();
  two.moveTo(-.36, .105);
  two.bezierCurveTo(-.34, .24, -.085, .23, -.095, .084);
  two.bezierCurveTo(-.10, -.008, -.28, -.062, -.36, -.177);
  two.lineTo(-.085, -.177);
  const three = new THREE.Path();
  three.moveTo(.08, .131);
  three.bezierCurveTo(.14, .231, .34, .225, .35, .111);
  three.bezierCurveTo(.35, .04, .24, .009, .16, .011);
  three.bezierCurveTo(.30, .02, .37, -.027, .37, -.095);
  three.bezierCurveTo(.37, -.22, .13, -.224, .07, -.136);
  const age = new THREE.Group();
  const shadow = litMaterial(0x855123, .47, .14);
  for (const digit of [two, three]) {
    pipingStroke(age, digit, shadow, .041, .011);
    pipingStroke(age, digit, gold, .030, .034);
  }
  age.position.set(0, 1.35, 1.14);
  cake.add(age);
}

function hangBirthdayBanner(parent, gold) {
  const banner = new THREE.Group();
  const letters = 'HAPPY BIRTHDAY';
  const position = index => (index - (letters.length - 1) / 2) * .306;
  const sag = x => 3.91 + .090 * x * x;
  const depth = .24;
  const cord = new THREE.Path();
  cord.moveTo(-2.40, sag(-2.40));
  cord.quadraticCurveTo(0, sag(0) * 2 - sag(2.40), 2.40, sag(2.40));
  const curve = new THREE.CatmullRomCurve3(cord.getPoints(32).map(point => new THREE.Vector3(point.x, point.y, depth)));
  banner.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, .012, 7, false), gold));

  const pennant = new THREE.Shape();
  pennant.moveTo(-.139, .025);
  pennant.lineTo(.139, .025);
  pennant.lineTo(.139, -.354);
  pennant.lineTo(0, -.298);
  pennant.lineTo(-.139, -.354);
  pennant.closePath();
  const flagShape = new THREE.ExtrudeGeometry(pennant, {
    depth: .017, bevelEnabled: true, bevelThickness: .008, bevelSize: .007, bevelSegments: 2, steps: 1,
  });
  const lettering = new THREE.PlaneGeometry(.235, .269);
  const foil = litMaterial(0xe3ac59, .34, .31);
  for (const [index, letter] of Array.from(letters).entries()) {
    if (letter === ' ') continue;
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 112;
    const ink = canvas.getContext('2d');
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.font = 'bold 78px Georgia, serif';
    ink.fillStyle = '#41220d';
    ink.fillText(letter, 48, 59);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const printedLetter = new THREE.Mesh(lettering, new THREE.MeshBasicMaterial({
      map: texture, transparent: true, depthWrite: false, toneMapped: false,
    }));
    printedLetter.position.set(0, -.13, .029);
    const flag = new THREE.Mesh(flagShape, foil);
    const hanger = new THREE.Group();
    const x = position(index);
    hanger.position.set(x, sag(x), depth + .008);
    hanger.rotation.z = .18 * x;
    hanger.add(flag, printedLetter);
    banner.add(hanger);
  }
  parent.add(banner);
  return banner;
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
  addAge(cake, gold);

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

  const floralPetal = rosePetalGeometry(0xbdb6ba, 0xfff3e6);
  for (const [x, y, z, size, color] of [
    [-1.21, .54, 1.17, 1.06, 0x163990], [-.84, .39, 1.39, .82, 0xffedc9],
    [1.04, 1.65, .69, .83, 0x173b9d], [.79, 1.56, .97, .72, 0xffeed0],
  ]) {
    const rose = makeBloom(floralPetal, color);
    rose.position.set(x, y, z);
    rose.rotation.set(.12, x * .25, x * .48);
    rose.scale.setScalar(size);
    cake.add(rose);
  }

  const crown = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(.56, .034, 12, 62, Math.PI), gold);
  band.rotateX(Math.PI / 2);
  band.scale.y = .22;
  crown.add(band);
  for (const x of [-.35, 0, .35]) {
    const arch = new THREE.Path();
    const top = x === 0 ? .40 : .24;
    arch.moveTo(x - .16, .03);
    arch.quadraticCurveTo(x - .20, top * .59, x, top);
    arch.quadraticCurveTo(x + .20, top * .59, x + .16, .03);
    pipingStroke(crown, arch, gold, .021, .06);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(x === 0 ? .070 : .045),
      litMaterial(x === 0 ? 0xffdb93 : 0xffedcf, .2, .3));
    gem.position.set(x, top + .018, .071);
    crown.add(gem);
  }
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

function addDiyaArrangement(parent, gold, texture) {
  const clay = litMaterial(0xa41d31, .42);
  const lacquer = litMaterial(0xd34249, .33, .08);
  const saucer = new THREE.Shape();
  for (let index = 0; index <= 80; index += 1) {
    const angle = index * TAU / 80;
    const radius = .245 + .075 * (.5 + .5 * Math.cos(angle * 8)) ** 1.4;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (index === 0) saucer.moveTo(x, y);
    else saucer.lineTo(x, y);
  }
  const blossom = new THREE.ExtrudeGeometry(saucer, {
    depth: .036, bevelEnabled: true, bevelThickness: .025, bevelSize: .029, bevelSegments: 3, steps: 1,
  });
  blossom.rotateX(-Math.PI / 2);
  const clayCup = new THREE.LatheGeometry([
    new THREE.Vector2(0, .02), new THREE.Vector2(.13, .02), new THREE.Vector2(.22, .09),
    new THREE.Vector2(.24, .17), new THREE.Vector2(.215, .183), new THREE.Vector2(.179, .135),
    new THREE.Vector2(.13, .077), new THREE.Vector2(0, .077),
  ], 40);
  const bead = new THREE.SphereGeometry(.026, 10, 7);
  const trays = [];
  for (const side of [-1, 1]) {
    for (const [x, z] of [[1.97, 1.27], [2.38, 1.03], [2.77, .70], [3.07, .30]]) {
      const diya = new THREE.Group();
      diya.scale.setScalar(.64);
      diya.position.set(side * x, .062, z);
      const flower = new THREE.Mesh(blossom, lacquer);
      flower.position.y = .082;
      diya.add(flower, new THREE.Mesh(clayCup, clay), torus(.226, .014, gold, .177));
      addInstances(diya, bead, gold, ringPositions(.282, .112, 8, 1));
      diya.add(cylinder(.010, .073, clay, .184));
      const flame = makeFlame();
      flame.position.set(0, .331, .036);
      diya.add(flame);
      const glow = addGlow(diya, texture, 0xff8a35, 0, .33, .075, 1.2, .67);
      parent.add(diya);
      trays.push({ flame, glow });
    }
  }
  return trays;
}

function addRangoli(parent, material) {
  // The design follows the platform ellipse so the petals remain inside the gold rim.
  for (const [radius, width] of [[3.27, .011], [2.98, .008]]) {
    const line = torus(radius, width, material, .064);
    line.scale.y = .57;
    parent.add(line);
  }
  for (let index = 1; index < 12; index += 1) {
    const angle = index * Math.PI / 12;
    const line = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, step) => {
      const phase = step * TAU / 24;
      const radius = 3.11 + Math.sin(phase) * .15;
      const sweep = angle + Math.cos(phase) * .080;
      return new THREE.Vector3(Math.cos(sweep) * radius, .073, Math.sin(sweep) * radius * .57);
    }), true);
    parent.add(new THREE.Mesh(new THREE.TubeGeometry(line, 27, .009, 5, true), material));
  }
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
  addRangoli(group, materials.gold);
  scene.add(group);

  const flames = addCake(cake, materials, texture);
  const diyas = addDiyaArrangement(group, materials.gold, texture);
  const latex = [0x1c399b, 0xf5f0e0, 0x5370c5, 0xfcf6f6, 0x14245f].map(color =>
    new THREE.MeshPhysicalMaterial({ color, roughness: .35, clearcoat: .92, clearcoatRoughness: .27 }));
  const balloons = makeBalloons(group, latex);
  const banner = hangBirthdayBanner(group, materials.gold);
  const pointer = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  let sway = 0;
  let extinguished = false;
  let diyaLightingStarted = null;

  const view = makeView(container, scene, camera, 7.3, 5.95, (time, reduced) => {
    cake.rotation.y = reduced ? 0 : Math.sin(time * .46) * .082 + sway * .14;
    banner.position.y = reduced ? 0 : Math.sin(time * 1.35) * .018;
    balloons.forEach((balloon, index) => {
      balloon.position.y = balloon.userData.homeY + (reduced ? 0 : Math.sin(time * 1.25 + index * .59) * .046);
    });
    flames.forEach(({ flame, glow }, index) => {
      flame.visible = glow.visible = !extinguished;
      flame.scale.y = reduced ? 1 : .88 + Math.sin(time * 12 + index) * .12;
      flame.rotation.z = reduced ? 0 : Math.sin(time * 9 + index) * .18;
      glow.material.opacity = .58 + (reduced ? 0 : .1 * Math.sin(time * 13 + index));
    });
    diyas.forEach(({ flame, glow }, index) => {
      const delay = reduced ? 0 : (index % 4) * .11 + (index < 4 ? 0 : .075);
      const elapsed = diyaLightingStarted === null ? 0 : time - diyaLightingStarted + .04;
      flame.visible = glow.visible = diyaLightingStarted !== null && elapsed >= delay;
      flame.rotation.z = reduced ? 0 : Math.sin(time * 8 + index) * .14;
      glow.material.opacity = reduced ? .69 : .61 + Math.sin(time * 10 + index * .67) * .09;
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
    setDiyasLit(value) {
      diyaLightingStarted = value ? performance.now() / 1000 : null;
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
