import * as THREE from 'three';

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.quality = 'high';

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f172a);
    this.scene.fog = new THREE.Fog(0x0f172a, 28, 68);

    // Lightweight 2-light setup (zero shadow-map overhead)
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.1);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xffffff, 0.9);
    dir.position.set(18, 32, 14);
    this.scene.add(dir);

    // Perspective Camera (3D Third-Person)
    this.perspCamera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.2, 100);

    // Orthographic Camera (2.5D Smart TV Fallback)
    const aspect = window.innerWidth / window.innerHeight;
    const frustum = 18;
    this.orthoCamera = new THREE.OrthographicCamera(
      -frustum * aspect, frustum * aspect, frustum, -frustum, 0.1, 100
    );
    this.activeCamera = this.perspCamera;

    this.playerMesh = this.createHeroMesh();
    this.scene.add(this.playerMesh);

    // Object-pooled projectiles (32 reusable bullets)
    this.bulletPool = this.createBulletPool(32);

    window.addEventListener('resize', () => this.onResize());
  }

  createHeroMesh() {
    const group = new THREE.Group();

    // Body
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.45, 0.85, 4, 8),
      new THREE.MeshLambertMaterial({ color: 0x38bdf8 })
    );
    body.position.y = 0.9;
    group.add(body);

    // Visor (shows facing direction clearly)
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.22, 0.35),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    visor.position.set(0, 1.35, -0.35);
    group.add(visor);

    // Blaster
    const gun = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.2, 0.75),
      new THREE.MeshLambertMaterial({ color: 0x94a3b8 })
    );
    gun.position.set(0.45, 1.05, -0.45);
    group.add(gun);

    return group;
  }

  createBulletPool(size) {
    const geo = new THREE.SphereGeometry(0.16, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const pool = [];
    for (let i = 0; i < size; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      pool.push({
        active: false,
        mesh,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        life: 0
      });
    }
    return pool;
  }

  setQuality(mode) {
    this.quality = mode;
    if (mode === 'high') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.activeCamera = this.perspCamera;
    } else if (mode === 'low') {
      this.renderer.setPixelRatio(0.75);
      this.activeCamera = this.perspCamera;
    } else if (mode === '2.5d') {
      this.renderer.setPixelRatio(0.85);
      this.activeCamera = this.orthoCamera;
    }
  }

  updateCamera(player) {
    this.playerMesh.visible = player.alive;
    this.playerMesh.position.set(player.x, player.y, player.z);
    this.playerMesh.rotation.y = player.yaw;

    if (this.quality === '2.5d') {
      // Elevated angled top-down camera for weak Smart TV GPUs
      this.orthoCamera.position.set(player.x, 24, player.z + 16);
      this.orthoCamera.lookAt(player.x, 0, player.z);
    } else {
      // Smooth over-the-shoulder third-person camera
      const dist = 5.4;
      const height = 2.6 - Math.sin(player.pitch) * 1.8;
      const camX = player.x + Math.sin(player.yaw) * dist;
      const camZ = player.z + Math.cos(player.yaw) * dist;

      this.perspCamera.position.set(camX, player.y + Math.max(1.1, height), camZ);
      const lookX = player.x - Math.sin(player.yaw) * 10;
      const lookY = player.y + 1.4 + Math.sin(player.pitch) * 6;
      const lookZ = player.z - Math.cos(player.yaw) * 10;
      this.perspCamera.lookAt(lookX, lookY, lookZ);
    }
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / h;
    this.renderer.setSize(w, h);

    this.perspCamera.aspect = aspect;
    this.perspCamera.updateProjectionMatrix();

    const frustum = 18;
    this.orthoCamera.left = -frustum * aspect;
    this.orthoCamera.right = frustum * aspect;
    this.orthoCamera.top = frustum;
    this.orthoCamera.bottom = -frustum;
    this.orthoCamera.updateProjectionMatrix();
  }

  render() {
    this.renderer.render(this.scene, this.activeCamera);
  }
}
