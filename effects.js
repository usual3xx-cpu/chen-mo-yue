import * as THREE from "three";
import { CONFIG } from "./config.js";

export function createSnow(scene) {
  const count = CONFIG.snow.count;
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * CONFIG.snow.area;
    positions[i * 3 + 1] = Math.random() * 13 - 2;
    positions[i * 3 + 2] = (Math.random() - 0.5) * CONFIG.snow.area;
    speeds[i] = 0.55 + Math.random() * 0.9;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xd9f2ff, size: 0.04, transparent: true, opacity: 0.78,
    depthWrite: false, sizeAttenuation: true
  });
  const snow = new THREE.Points(geometry, material);
  scene.add(snow);
  snow.userData.speeds = speeds;
  return snow;
}

export function updateSnow(snow, delta) {
  const p = snow.geometry.attributes.position.array;
  const speeds = snow.userData.speeds;
  for (let i = 0; i < speeds.length; i++) {
    p[i * 3 + 1] -= delta * speeds[i] * 0.55;
    p[i * 3] += Math.sin((p[i * 3 + 1] + i) * 0.12) * delta * 0.06;
    if (p[i * 3 + 1] < -2.2) {
      p[i * 3 + 1] = 10.5 + Math.random() * 3;
      p[i * 3] = (Math.random() - 0.5) * CONFIG.snow.area;
      p[i * 3 + 2] = (Math.random() - 0.5) * CONFIG.snow.area;
    }
  }
  snow.geometry.attributes.position.needsUpdate = true;
}

// One shared geometry/material and instancing keep the lighting burst cheap.
export function makeGlowBurst(scene, position) {
  const count = 34;
  const geometry = new THREE.SphereGeometry(0.026, 5, 5);
  const material = new THREE.MeshBasicMaterial({ color: 0xffe4ad, transparent: true, opacity: 0.95 });
  const burst = new THREE.InstancedMesh(geometry, material, count);
  const dummy = new THREE.Object3D();
  const velocities = [];
  const lives = [];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.25 + Math.random() * 1.2;
    dummy.position.set(Math.cos(a) * r, (Math.random() - 0.5) * 2.3, Math.sin(a) * r);
    dummy.scale.setScalar(0.7 + Math.random() * 1.1);
    dummy.updateMatrix();
    burst.setMatrixAt(i, dummy.matrix);
    velocities.push(new THREE.Vector3(dummy.position.x * 0.35, 0.6 + Math.random(), dummy.position.z * 0.35));
    lives.push(0.7 + Math.random() * 0.9);
  }
  burst.instanceMatrix.needsUpdate = true;
  burst.position.copy(position);
  burst.userData.velocities = velocities;
  burst.userData.lives = lives;
  burst.userData.dummy = dummy;
  scene.add(burst);
  return burst;
}

export function updateBursts(bursts, delta) {
  for (let b = bursts.length - 1; b >= 0; b--) {
    const burst = bursts[b];
    const { velocities, lives, dummy } = burst.userData;
    let alive = false;
    for (let i = 0; i < lives.length; i++) {
      lives[i] -= delta;
      if (lives[i] <= 0) continue;
      alive = true;
      dummy.position.addScaledVector(velocities[i], delta);
      dummy.scale.setScalar(Math.max(0, lives[i]) * 0.8);
      dummy.updateMatrix();
      burst.setMatrixAt(i, dummy.matrix);
    }
    burst.instanceMatrix.needsUpdate = true;
    if (!alive) {
      burst.parent?.remove(burst);
      burst.geometry.dispose();
      burst.material.dispose();
      bursts.splice(b, 1);
    }
  }
}
