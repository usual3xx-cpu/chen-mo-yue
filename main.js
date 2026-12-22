import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { CONFIG } from "./config.js";
import { createSnow, updateSnow, makeGlowBurst, updateBursts } from "./effects.js";

const mount = document.querySelector("#scene");
const glowButton = document.querySelector("#glowButton");
const buttonText = document.querySelector("#buttonText");

const scene = new THREE.Scene();
scene.background = new THREE.Color(CONFIG.colors.background);
scene.fog = new THREE.FogExp2(0x07172b, 0.035);

const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 4.25, 15.8);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
const isMobile = matchMedia("(max-width: 700px)").matches || (navigator.deviceMemory || 8) <= 4;
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.15 : 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
mount.appendChild(renderer.domElement);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), CONFIG.glow.bloomStrength, CONFIG.glow.bloomRadius, CONFIG.glow.bloomThreshold);
composer.addPass(bloom);

scene.add(new THREE.AmbientLight(0x9bc9e8, 1.25));
const moon = new THREE.DirectionalLight(0xc5e8ff, 2.2);
moon.position.set(-5, 9, 6); scene.add(moon);
const rim = new THREE.PointLight(0x3a9dc4, 34, 22);
rim.position.set(5, 4, -4); scene.add(rim);
const warm = new THREE.PointLight(0xffd49a, 3, 12);
warm.position.set(-3, 2, 5); scene.add(warm);

const tree = new THREE.Group();
tree.scale.setScalar(0.88);
tree.position.y = -0.48;
scene.add(tree);

const trunk = new THREE.Mesh(
  new THREE.CylinderGeometry(0.16, 0.24, 1.35, 10),
  new THREE.MeshStandardMaterial({ color: 0x49382f, roughness: 1 })
);
trunk.position.y = 0.65; tree.add(trunk);

// Natural blue-spruce silhouette: curved boughs with dense, individually
// instanced needles. Instancing keeps the scene smooth on mobile devices.
const foliage = new THREE.Group();
tree.add(foliage);

const boughMaterial = new THREE.MeshStandardMaterial({
  color: 0x17485a, roughness: 0.88, metalness: 0.02
});
const boughCount = 10;
const branchesPerTier = 10;
const needleGeo = new THREE.ConeGeometry(0.022, 0.29, 5);
const needleMat = new THREE.MeshStandardMaterial({
  color: 0x174c5d, roughness: 0.84, metalness: 0.015
});
const needleMat2 = new THREE.MeshStandardMaterial({
  color: 0x236477, roughness: 0.86, metalness: 0.01
});
const needleMat3 = new THREE.MeshStandardMaterial({
  color: 0x103747, roughness: 0.9, metalness: 0.01
});
const needleCapacity = 5200;
const needleMeshes = [
  new THREE.InstancedMesh(needleGeo, needleMat, needleCapacity),
  new THREE.InstancedMesh(needleGeo, needleMat2, needleCapacity),
  new THREE.InstancedMesh(needleGeo, needleMat3, needleCapacity)
];
needleMeshes.forEach(mesh => {
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  foliage.add(mesh);
});
const dummy = new THREE.Object3D();
const up = new THREE.Vector3(0, 1, 0);
let needleCounts = [0, 0, 0];

function addNeedle(position, direction, length, materialIndex, width = 1) {
  const mesh = needleMeshes[materialIndex];
  const index = needleCounts[materialIndex]++;
  if (index >= needleCapacity) return;
  dummy.position.copy(position);
  dummy.quaternion.setFromUnitVectors(up, direction.clone().normalize());
  dummy.scale.set(width, length / 0.29, width);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
}

for (let tier = 0; tier < boughCount; tier++) {
  const y = 1.22 + tier * 0.59;
  const tierRadius = 2.12 * (1 - tier / (boughCount + 0.45));
  const phase = tier * 0.39;

  for (let branchIndex = 0; branchIndex < branchesPerTier; branchIndex++) {
    const angle = phase + branchIndex / branchesPerTier * Math.PI * 2;
    const length = tierRadius * (0.83 + Math.random() * 0.14);
    const start = new THREE.Vector3(0, y + 0.12, 0);
    const mid = new THREE.Vector3(
      Math.cos(angle) * length * 0.56,
      y - 0.12,
      Math.sin(angle) * length * 0.56
    );
    const tip = new THREE.Vector3(
      Math.cos(angle) * length,
      y - 0.42 - tierRadius * 0.08,
      Math.sin(angle) * length
    );
    const curve = new THREE.QuadraticBezierCurve3(start, mid, tip);
    const branchTube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 8, 0.025 * Math.max(0.35, tierRadius / 2), 4, false),
      boughMaterial
    );
    foliage.add(branchTube);

    // Sprays of short needles follow the branch, angled outward and slightly down.
    const sprayCount = Math.max(6, Math.floor(length * 8));
    for (let s = 0; s <= sprayCount; s++) {
      const t = 0.12 + (s / sprayCount) * 0.88;
      const point = curve.getPoint(t);
      const tangent = curve.getTangent(t).normalize();
      const aroundCount = 5 + Math.floor(Math.random() * 2);
      for (let n = 0; n < aroundCount; n++) {
        const spin = (n / aroundCount) * Math.PI * 2 + Math.random() * 0.45;
        const radial = new THREE.Vector3(
          Math.cos(angle) * 0.62 + Math.cos(spin) * 0.52,
          -0.45 + Math.sin(spin) * 0.25,
          Math.sin(angle) * 0.62 + Math.sin(spin) * 0.52
        ).normalize();
        const direction = tangent.clone().multiplyScalar(0.26).add(radial).normalize();
        const needleLength = 0.18 + Math.random() * 0.2;
        const offset = point.clone().addScaledVector(radial, Math.random() * 0.12);
        const shade = Math.random();
        addNeedle(offset, direction, needleLength, shade < 0.18 ? 1 : shade < 0.45 ? 2 : 0, 0.75 + Math.random() * 0.5);
      }
    }
  }
}
needleMeshes.forEach((mesh, i) => {
  mesh.count = needleCounts[i];
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
});

const ornaments = [];
const ornamentColors = [0xd9efff, 0xffd99a, 0x86cce5, 0xe9f4ff];
const ornamentGeometry = new THREE.SphereGeometry(0.085, 10, 10);
for (let i = 0; i < CONFIG.tree.ornaments; i++) {
  const y = 1.7 + Math.random() * 5.2;
  const fraction = (y - 1.2) / 6.2;
  const r = CONFIG.tree.radius * (1 - fraction) * (0.76 + Math.random() * 0.13);
  const a = Math.random() * Math.PI * 2;
  const material = new THREE.MeshPhysicalMaterial({
    color: ornamentColors[i % ornamentColors.length], metalness: 0.88, roughness: 0.12,
    clearcoat: 1, clearcoatRoughness: 0.08, emissive: 0x061522, emissiveIntensity: 0.1
  });
  const ball = new THREE.Mesh(ornamentGeometry, material);
  ball.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
  tree.add(ball); ornaments.push(ball);
}

const garlandPoints = [];
for (let i = 0; i <= 260; i++) {
  const t = i / 260;
  const y = 1.65 + t * 5.5;
  const radius = CONFIG.tree.radius * (1 - t * 0.91) * 0.96;
  const angle = t * Math.PI * 2 * 5.3;
  garlandPoints.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
}
const garland = new THREE.Mesh(
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(garlandPoints), 260, 0.014, 5, false),
  new THREE.MeshStandardMaterial({ color: 0x6ca6b9, metalness: 0.7, roughness: 0.28, emissive: 0x092b3d })
);
tree.add(garland);

const lightPoints = [];
for (let i = 0; i < 115; i++) {
  const t = Math.random();
  const y = 1.5 + t * 5.55;
  const radius = CONFIG.tree.radius * (1 - t * 0.91) * (0.82 + Math.random() * 0.12);
  const a = Math.random() * Math.PI * 2;
  lightPoints.push(new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius));
}
const lightGroup = new THREE.Group(); tree.add(lightGroup);
const lightMaterials = [];
lightPoints.forEach((p, i) => {
  const mat = new THREE.MeshBasicMaterial({ color: i % 3 ? 0x9deaff : 0xffd99a, transparent: true, opacity: 0.25 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), mat);
  bulb.position.copy(p); lightGroup.add(bulb); lightMaterials.push(mat);
});

const star = new THREE.Mesh(
  new THREE.OctahedronGeometry(0.42, 1),
  new THREE.MeshPhysicalMaterial({ color: 0xffe2a7, emissive: 0xffc76b, emissiveIntensity: 0.55, metalness: 0.25, roughness: 0.18 })
);
star.position.set(0, 7.55, 0); tree.add(star);
const starHalo = new THREE.PointLight(0xffd58b, 2.5, 5);
starHalo.position.copy(star.position); tree.add(starHalo);

const base = new THREE.Mesh(
  new THREE.CylinderGeometry(0.68, 0.8, 0.28, 48),
  new THREE.MeshStandardMaterial({ color: 0x19364a, metalness: 0.65, roughness: 0.32 })
);
base.position.y = 0.15; tree.add(base);

// A soft snowbank slowly gathers around the foot of the tree.
const snowBank = new THREE.Mesh(
  new THREE.SphereGeometry(1, 24, 12),
  new THREE.MeshStandardMaterial({ color: 0xd9efff, roughness: 0.82, metalness: 0.02, transparent: true, opacity: 0.82 })
);
snowBank.scale.set(1.28, 0.12, 1.28);
snowBank.position.set(0, 0.16, 0);
tree.add(snowBank);
const snowDrifts = new THREE.Group();
for (let i = 0; i < 9; i++) {
  const drift = new THREE.Mesh(
    new THREE.SphereGeometry(0.42 + Math.random() * 0.24, 10, 7),
    new THREE.MeshStandardMaterial({ color: i % 2 ? 0xc9e7f7 : 0xeaf7ff, roughness: 0.9, transparent: true, opacity: 0.0 })
  );
  const a = i / 9 * Math.PI * 2;
  drift.position.set(Math.cos(a) * (0.75 + Math.random() * 0.35), 0.12, Math.sin(a) * (0.75 + Math.random() * 0.35));
  drift.scale.y = 0.12;
  snowDrifts.add(drift);
}
tree.add(snowDrifts);
const snow = createSnow(scene);
const bursts = [];
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.045;
controls.enablePan = false; controls.minDistance = 10; controls.maxDistance = 21;
controls.minPolarAngle = Math.PI * 0.28; controls.maxPolarAngle = Math.PI * 0.58;
controls.target.set(0, 4.35, 0);
controls.autoRotate = true; controls.autoRotateSpeed = 0.48;

let glowing = false;
let glowLevel = 0;
const clock = new THREE.Clock();
const originalExposure = 1.15;
let frameAccumulator = 0;
let snowGather = 0;
const bulbBase = lightMaterials.map((_, i) => 0.18 + (i % 5) * 0.025);

glowButton.addEventListener("click", () => {
  glowing = !glowing;
  glowButton.setAttribute("aria-pressed", String(glowing));
  buttonText.textContent = glowing ? "Tree is glowing" : "Light up the tree";
  if (glowing) {
    bursts.push(makeGlowBurst(scene, new THREE.Vector3(0, 3.8, 0)));
    bursts.push(makeGlowBurst(scene, new THREE.Vector3(0, 7.5, 0)));
    bursts.push(makeGlowBurst(scene, new THREE.Vector3(-1.1, 5.4, 0.4)));
    controls.autoRotate = false;
    setTimeout(() => { if (glowing) controls.autoRotate = true; }, 2600);
  }
});

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const frameInterval = isMobile ? 1000 / 30 : 1000 / 45;
  if (now - frameAccumulator < frameInterval) return;
  const elapsed = frameAccumulator ? Math.min((now - frameAccumulator) / 1000, 0.05) : 0.016;
  frameAccumulator = now;
  const delta = elapsed;
  const time = now / 1000;
  glowLevel += ((glowing ? 1 : 0) - glowLevel) * Math.min(1, delta * 1.7);
  tree.rotation.y += delta * 0.045;
  star.rotation.y += delta * 0.7;
  star.rotation.z = Math.sin(time * 1.2) * 0.08;
  const pulse = 0.5 + (Math.sin(time * 2.2) + 1) * 0.5;
  star.scale.setScalar(1 + pulse * 0.055 + glowLevel * 0.08);
  star.material.emissiveIntensity = 0.55 + pulse * 0.35 + glowLevel * 2.1;
  starHalo.intensity = 2.2 + pulse * 1.2 + glowLevel * 13;
  for (let i = 0; i < lightMaterials.length; i++) {
    const twinkle = 0.16 + (Math.sin(time * (1.8 + (i % 4) * 0.24) + i * 1.7) + 1) * 0.14;
    lightMaterials[i].opacity = twinkle + glowLevel * (0.55 + (i % 4) * 0.08);
  }
  for (let i = 0; i < ornaments.length; i++) {
    ornaments[i].material.emissiveIntensity = 0.08 + glowLevel * 0.75 + (Math.sin(time * 1.7 + i * 1.3) + 1) * 0.055;
  }
  warm.intensity = 3 + glowLevel * 5;
  rim.intensity = 34 + glowLevel * 20;
  bloom.strength = CONFIG.glow.bloomStrength + glowLevel * (CONFIG.glow.activeBloomStrength - CONFIG.glow.bloomStrength);
  renderer.toneMappingExposure = originalExposure + glowLevel * 0.12;
  snowGather = Math.min(1, snowGather + delta * 0.012);
  snowBank.scale.set(1.28 + snowGather * 0.16, 0.12 + snowGather * 0.035, 1.28 + snowGather * 0.16);
  snowDrifts.children.forEach((drift, i) => {
    drift.material.opacity = snowGather * (0.38 + (i % 3) * 0.08);
    drift.scale.y = 0.12 + snowGather * 0.05;
  });
  updateSnow(snow, delta);
  updateBursts(bursts, delta);
  controls.update();
  // Skip the expensive bloom composer during the calm state.
  if (glowLevel > 0.025) composer.render();
  else renderer.render(scene, camera);
}
animate();

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.15 : 1.5));
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  bloom.setSize(innerWidth, innerHeight);
});
