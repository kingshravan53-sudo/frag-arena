import * as THREE from 'three';
import { GAME_CONFIG } from './config.js';

export class Arena {
  constructor(scene) {
    this.scene = scene;
    this.colliders = []; // Array of { minX, maxX, minZ, maxZ, height }
    this.targets = [];   // Stage 1 practice drones
    this.buildEnvironment();
    this.buildStage1Targets();
  }

  buildEnvironment() {
    const half = GAME_CONFIG.ARENA_SIZE / 2;

    // 1. Vibrant Low-Poly Arena Floor
    const floorGeo = new THREE.PlaneGeometry(GAME_CONFIG.ARENA_SIZE, GAME_CONFIG.ARENA_SIZE);
    const floorMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    // Subtle grid lines for spatial clarity on TV & phone screens
    const grid = new THREE.GridHelper(GAME_CONFIG.ARENA_SIZE, 15, 0x38bdf8, 0x334155);
    grid.position.y = 0.02;
    this.scene.add(grid);

    // 2. Perimeter Walls (4 walls in 1 InstancedMesh = 1 draw call)
    const wallGeo = new THREE.BoxGeometry(1, 1, 1);
    const wallMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const wallInstanced = new THREE.InstancedMesh(wallGeo, wallMat, 4);
    const dummy = new THREE.Object3D();
    const h = GAME_CONFIG.WALL_HEIGHT;
    const size = GAME_CONFIG.ARENA_SIZE + 2;

    const perimeter = [
      { x: 0, z: -half - 0.5, sx: size, sz: 1 },
      { x: 0, z: half + 0.5, sx: size, sz: 1 },
      { x: -half - 0.5, z: 0, sx: 1, sz: size },
      { x: half + 0.5, z: 0, sx: 1, sz: size }
    ];

    perimeter.forEach((w, i) => {
      dummy.position.set(w.x, h / 2, w.z);
      dummy.scale.set(w.sx, h, w.sz);
      dummy.updateMatrix();
      wallInstanced.setMatrixAt(i, dummy.matrix);
    });
    this.scene.add(wallInstanced);

    // 3. Cover Obstacles (All obstacles batched into 1 InstancedMesh = 1 draw call!)
    const obsList = GAME_CONFIG.OBSTACLES;
    const obsGeo = new THREE.BoxGeometry(1, 1, 1);
    const obsMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const obsInstanced = new THREE.InstancedMesh(obsGeo, obsMat, obsList.length);
    const color = new THREE.Color();

    obsList.forEach((o, i) => {
      dummy.position.set(o.x, o.h / 2, o.z);
      dummy.scale.set(o.w, o.h, o.d);
      dummy.updateMatrix();
      obsInstanced.setMatrixAt(i, dummy.matrix);
      color.setHex(o.color);
      obsInstanced.setColorAt(i, color);

      this.colliders.push({
        minX: o.x - o.w / 2,
        maxX: o.x + o.w / 2,
        minZ: o.z - o.d / 2,
        maxZ: o.z + o.d / 2,
        height: o.h
      });
    });
    obsInstanced.instanceMatrix.needsUpdate = true;
    if (obsInstanced.instanceColor) obsInstanced.instanceColor.needsUpdate = true;
    this.scene.add(obsInstanced);

    // 4. Stage 1 Lava/Plasma Test Pad (lets you test taking damage & respawning)
    const pad = GAME_CONFIG.HAZARD_PAD;
    const padGeo = new THREE.CylinderGeometry(pad.radius, pad.radius, 0.1, 16);
    const padMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const padMesh = new THREE.Mesh(padGeo, padMat);
    padMesh.position.set(pad.x, 0.05, pad.z);
    this.scene.add(padMesh);
  }

  buildStage1Targets() {
    const geo = new THREE.OctahedronGeometry(0.85, 0);
    GAME_CONFIG.STAGE1_TARGETS.forEach((t) => {
      const mat = new THREE.MeshLambertMaterial({ color: 0xf43f5e });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(t.x, 1.3, t.z);
      this.scene.add(mesh);

      this.targets.push({
        id: t.id,
        mesh,
        x: t.x,
        z: t.z,
        hp: 75,
        maxHp: 75,
        alive: true,
        respawnTimer: 0
      });
    });
  }

  updateTargets(dt, elapsed) {
    for (const t of this.targets) {
      if (!t.alive) {
        t.respawnTimer -= dt;
        if (t.respawnTimer <= 0) {
          t.alive = true;
          t.hp = t.maxHp;
          t.mesh.visible = true;
          t.mesh.material.color.setHex(0xf43f5e);
        }
      } else {
        t.mesh.rotation.y += dt * 2.2;
        t.mesh.position.y = 1.3 + Math.sin(elapsed * 3 + t.x) * 0.2;
      }
    }
  }

  // Circle vs AABB collision resolution
  resolveCollision(pos, radius) {
    const half = GAME_CONFIG.ARENA_SIZE / 2 - radius;
    if (pos.x < -half) pos.x = -half;
    if (pos.x > half) pos.x = half;
    if (pos.z < -half) pos.z = -half;
    if (pos.z > half) pos.z = half;

    for (const box of this.colliders) {
      const closestX = Math.max(box.minX, Math.min(pos.x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = radius - dist;
        pos.x += (dx / dist) * overlap;
        pos.z += (dz / dist) * overlap;
      }
    }
  }

  // Point vs AABB check for projectiles
  pointHitsWall(x, y, z) {
    const half = GAME_CONFIG.ARENA_SIZE / 2;
    if (Math.abs(x) >= half || Math.abs(z) >= half || y <= 0) return true;
    for (const box of this.colliders) {
      if (x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ && y <= box.height) {
        return true;
      }
    }
    return false;
  }
}
