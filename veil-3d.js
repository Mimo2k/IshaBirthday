import * as THREE from './vendor/three.module.min.js';
import { addLights, makeView, outlineHeart } from './birthday-3d.js';

const clothVertex = /* glsl */ `
  uniform float time;
  uniform float lift;
  uniform float breeze;
  varying vec2 fabric;
  varying float fold;

  void main() {
    fabric = uv;
    float u = uv.x * 2.0 - 1.0;
    float v = uv.y;
    float flutter = sin(10.0 * u + 4.0 * v - time * 1.15)
      + 0.40 * sin(22.0 * u - 6.0 * v + time * 1.08);
    fold = flutter;

    float drape = 0.89 - 0.30 * exp(-pow((u + 0.65) / 0.62, 2.0));
    float sweep = (1.0 - lift) * (0.38 + 0.80 * exp(-pow((u - 0.22) / 0.91, 2.0)));
    float hem = drape - sweep + flutter * (0.035 + 0.018 * (1.0 - lift))
      + breeze * u * 0.095;
    float x = u * 1.09 + sin(7.0 * v + time * 0.68) * v * 0.045;
    gl_Position = vec4(x, hem + v * (1.88 - hem), 0.0, 1.0);
  }
`;

const clothFragment = /* glsl */ `
  uniform float time;
  uniform float lift;
  varying vec2 fabric;
  varying float fold;

  float thread(float value, float center, float width) {
    float aa = max(fwidth(value), 0.001);
    return 1.0 - smoothstep(width, width + aa, abs(value - center));
  }

  void main() {
    vec2 uv = fabric;
    float crease = pow(clamp(0.52 + 0.37 * fold, 0.0, 1.0), 2.0);
    float rib = sin(70.0 * uv.x + 21.0 * uv.y + 2.0 * fold);
    float warp = 0.5 + 0.5 * sin(uv.x * 1700.0 + uv.y * 20.0);
    float weft = 0.5 + 0.5 * sin(uv.y * 940.0);
    float grain = mix(warp * weft, 0.25, smoothstep(0.001, 0.0035, max(fwidth(uv.x), fwidth(uv.y))));
    float glow = 0.5 + 0.5 * sin(uv.x * 6.9 - time * 0.72);
    vec3 red = mix(vec3(0.19, 0.015, 0.036), vec3(0.88, 0.12, 0.13), crease);
    red += (rib * 0.013 + grain * 0.018 + glow * 0.046) * vec3(1.0, 0.42, 0.35);

    float p = uv.x * 70.0;
    float braid = thread(uv.y, 0.0135 + 0.004 * sin(p * 3.14159), 0.0015)
      + thread(uv.y, 0.0135 - 0.004 * sin(p * 3.14159), 0.0010);
    float cords = thread(uv.y, 0.0020, 0.0008) + thread(uv.y, 0.006, 0.00065)
      + thread(uv.y, 0.023, 0.0007) + 0.7 * thread(uv.y, 0.028, 0.00075);
    vec2 diamond = abs(vec2(fract(p * 0.5) - 0.5, (uv.y - 0.037) * 47.0));
    float stitch = 1.0 - smoothstep(0.042, 0.095, abs(diamond.x + diamond.y - 0.285));
    vec2 dotUV = vec2(uv.x * 46.0 + floor(uv.y * 20.0) * 0.5, uv.y * 20.0);
    vec2 dotPoint = fract(dotUV) - 0.5;
    dotPoint.y *= 1.65;
    float sequin = (1.0 - smoothstep(0.035, 0.11, length(dotPoint))) *
      smoothstep(0.058, 0.11, uv.y) * (0.28 + glow * 0.66);
    float gold = clamp(max(stitch * 0.58, braid * 0.75) + cords * 0.85 + sequin * 0.75, 0.0, 1.0);
    vec3 gilding = mix(vec3(0.62, 0.31, 0.10), vec3(1.0, 0.87, 0.56), 0.34 + 0.55 * glow);
    float alpha = (0.53 + crease * 0.16 - lift * 0.08) * smoothstep(0.0, 0.004, uv.y);
    gl_FragColor = vec4(mix(red, gilding, gold), mix(alpha, 0.96, gold));
  }
`;

function rosePetal() {
  const geometry = new THREE.PlaneGeometry(1, 1, 10, 12);
  const positions = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const colors = [];
  const red = new THREE.Color(0xca172b);
  const blush = new THREE.Color(0xffa2ae);
  for (let index = 0; index < positions.count; index += 1) {
    const u = uv.getX(index) * 2 - 1;
    const v = uv.getY(index);
    const width = Math.pow(Math.sin(v * 2.72), .85) * (.95 + .08 * u);
    const rim = Math.abs(u) ** 2 * .15 + Math.sin(v * Math.PI) * .16;
    positions.setXYZ(index, u * width * .5 + v * v * .10, v - .5, rim + .18 * v ** 4);
    const color = red.clone().lerp(blush, .13 + .38 * v ** 2 + .29 * Math.abs(u) ** 4);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function createBridalVeil(container) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera();
  camera.position.z = 8;
  addLights(scene);
  const uniforms = {
    time: { value: 0 }, lift: { value: 0 }, breeze: { value: 0 },
  };
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 100, 18), new THREE.ShaderMaterial({
    uniforms, vertexShader: clothVertex, fragmentShader: clothFragment,
    transparent: true, depthWrite: false,
  }));
  cloth.frustumCulled = false;
  cloth.renderOrder = 1;
  scene.add(cloth);

  const petals = [];
  const petalGeometry = rosePetal();
  const petalMaterial = new THREE.MeshPhysicalMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: .62, sheen: 1,
    sheenColor: 0xee7990, sheenRoughness: .65, transparent: true, opacity: .83,
  });
  for (let index = 0; index < 19; index += 1) {
    const mesh = new THREE.Mesh(petalGeometry, petalMaterial);
    mesh.renderOrder = 2;
    mesh.scale.setScalar(.065 + (index % 5) * .041);
    scene.add(mesh);
    petals.push(mesh);
  }
  let started = performance.now() / 1000;
  let pointer = 0;
  let easedPointer = 0;
  const hero = container.closest('.hero');
  hero.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    const bounds = hero.getBoundingClientRect();
    pointer = (event.clientX - bounds.left) / bounds.width * 2 - 1;
  });
  hero.addEventListener('pointerleave', () => { pointer = 0; });

  const view = makeView(container, scene, camera, 6, 4.2, (time, reduced) => {
    const elapsed = Math.max(0, time - started);
    const progress = Math.min(Math.max((elapsed - .26) / 3.65, 0), 1);
    const lift = 3 * progress * progress - 2 * progress ** 3;
    easedPointer += (pointer - easedPointer) * .045;
    uniforms.lift.value = reduced ? 1 : lift;
    uniforms.time.value = reduced ? 0 : time;
    uniforms.breeze.value = reduced ? 0 : easedPointer + Math.sin(time * .42) * .26;
    const width = camera.right - camera.left;
    const height = camera.top - camera.bottom;
    petals.forEach((petal, index) => {
      petal.visible = !reduced;
      const travel = ((time * (.04 + (index % 3) * .007) + index * .271) % 1);
      const side = index % 2 === 0 ? -1 : 1;
      const edge = .29 + (index % 7) * .035;
      petal.position.set(side * width * edge + Math.sin(time * .91 + index) * .29,
        (.59 - travel * 1.17) * height, .24 + index * .025);
      petal.rotation.set(time * (.56 + (index % 3) * .12) + index, time * .68 + index * .74,
        side * time * .59 + index);
      const fade = Math.min(1, travel * 13, (1 - travel) * 13);
      petal.scale.setScalar((.07 + (index % 5) * .039) * fade);
    });
  });
  container.classList.add('has-3d');
  return {
    replay() {
      started = performance.now() / 1000;
      view.invalidate();
    },
  };
}

export function createHeartCharm(container) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera();
  camera.position.set(0, .38, 6);
  camera.lookAt(0, 0, 0);
  addLights(scene);
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xf2ba67, roughness: .2, metalness: .42, clearcoat: .85 });
  const roseGold = new THREE.MeshPhysicalMaterial({ color: 0xeb9b8d, roughness: .25, metalness: .39, clearcoat: .7 });
  const charm = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.TorusGeometry(.76, .025, 12, 88), gold);
  charm.add(frame);
  const rings = new THREE.Group();
  const first = outlineHeart(gold, .64, -.12, .06, .045);
  const second = outlineHeart(roseGold, .54, .18, -.08, -.04);
  first.rotation.y = -.38;
  second.rotation.y = .52;
  rings.add(first, second);
  charm.add(rings);
  const bead = new THREE.SphereGeometry(.035, 12, 8);
  for (let index = 0; index < 16; index += 1) {
    const beadMesh = new THREE.Mesh(bead, index % 4 === 0 ? roseGold : gold);
    const angle = index / 16 * Math.PI * 2;
    beadMesh.position.set(Math.cos(angle) * .76, Math.sin(angle) * .76, .018);
    charm.add(beadMesh);
  }
  scene.add(charm);
  makeView(container, scene, camera, 1.9, 1.9, (time, reduced) => {
    charm.rotation.x = reduced ? .12 : Math.sin(time * .83) * .22;
    charm.rotation.y = reduced ? -.13 : Math.sin(time * 1.08) * .50;
    rings.rotation.z = reduced ? -.10 : -.10 + Math.sin(time * .88) * .14;
  });
  container.classList.add('has-3d');
}
