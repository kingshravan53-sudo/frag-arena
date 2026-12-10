import { GAME_CONFIG } from './config.js';
import { Arena } from './arena.js';
import { InputManager } from './input.js';
import { GameRenderer } from './renderer.js';

class FragArenaGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.gfx = new GameRenderer(this.canvas);
    this.arena = new Arena(this.gfx.scene);
    this.input = new InputManager(this.canvas);

    this.running = false;
    this.elapsed = 0;
    this.score = 0;

    // Player state
    this.player = {
      x: 0, y: 0, z: 10,
      vy: 0,
      yaw: 0,
      pitch: 0,
      grounded: true,
      hp: GAME_CONFIG.PLAYER.MAX_HP,
      alive: true,
      respawnTimer: 0,
      ammo: GAME_CONFIG.WEAPON.MAG_SIZE,
      reloading: false,
      reloadTimer: 0,
      fireCooldown: 0
    };

    // FPS meter
    this.frameCount = 0;
    this.fpsTimer = 0;

    this.bindUI();
    this.spawnPlayer();
    this.loop = this.loop.bind(this);
    this.lastTime = performance.now();
    requestAnimationFrame(this.loop);
  }

  bindUI() {
    const btnPlay = document.getElementById('btn-play');
    const btnMenu = document.getElementById('btn-menu');
    const gfxSelect = document.getElementById('graphics-select');
    const ctrlSelect = document.getElementById('control-select');

    btnPlay.addEventListener('click', () => {
      this.gfx.setQuality(gfxSelect.value);
      this.input.setControlMode(ctrlSelect.value);
      document.getElementById('main-menu').classList.add('hidden');
      document.getElementById('hud').classList.remove('hidden');
      this.running = true;
      this.input.requestDesktopLock();
    });

    btnMenu.addEventListener('click', () => {
      this.running = false;
      if (document.pointerLockElement) document.exitPointerLock();
      document.getElementById('hud').classList.add('hidden');
      document.getElementById('main-menu').classList.remove('hidden');
    });
  }

  spawnPlayer() {
    const spawns = GAME_CONFIG.PLAYER.SPAWN_POINTS;
    const sp = spawns[Math.floor(Math.random() * spawns.length)];
    this.player.x = sp.x;
    this.player.y = 0;
    this.player.z = sp.z;
    this.player.vy = 0;
    this.player.hp = GAME_CONFIG.PLAYER.MAX_HP;
    this.player.alive = true;
    this.player.ammo = GAME_CONFIG.WEAPON.MAG_SIZE;
    this.player.reloading = false;
    document.getElementById('respawn-overlay').classList.add('hidden');
  }

  damagePlayer(amount) {
    if (!this.player.alive) return;
    this.player.hp = Math.max(0, this.player.hp - amount);
    if (this.player.hp <= 0) {
      this.player.alive = false;
      this.player.respawnTimer = GAME_CONFIG.PLAYER.RESPAWN_TIME;
      document.getElementById('respawn-overlay').classList.remove('hidden');
    }
  }

  startReload() {
    if (this.player.reloading || this.player.ammo === GAME_CONFIG.WEAPON.MAG_SIZE) return;
    this.player.reloading = true;
    this.player.reloadTimer = GAME_CONFIG.WEAPON.RELOAD_TIME;
    document.getElementById('hud-reload-msg').classList.remove('hidden');
  }

  fireWeapon() {
    const p = this.player;
    if (p.reloading || p.fireCooldown > 0) return;
    if (p.ammo <= 0) {
      this.startReload();
      return;
    }

    p.ammo -= 1;
    p.fireCooldown = GAME_CONFIG.WEAPON.FIRE_RATE;

    // Forward vector from player yaw & pitch
    const dirX = -Math.sin(p.yaw) * Math.cos(p.pitch);
    const dirY = Math.sin(p.pitch);
    const dirZ = -Math.cos(p.yaw) * Math.cos(p.pitch);

    const muzzleX = p.x + dirX * 0.9;
    const muzzleY = p.y + 1.25;
    const muzzleZ = p.z + dirZ * 0.9;

    this.gfx.spawnBullet(
      muzzleX, muzzleY, muzzleZ,
      dirX, dirY, dirZ,
      GAME_CONFIG.WEAPON.PROJECTILE_SPEED,
      GAME_CONFIG.WEAPON.PROJECTILE_LIFE
    );

    if (p.ammo === 0) this.startReload();
  }

  update(dt) {
    this.elapsed += dt;
    this.arena.updateTargets(dt, this.elapsed);

    const p = this.player;

    // Handle respawn countdown
    if (!p.alive) {
      p.respawnTimer -= dt;
      document.getElementById('respawn-timer').textContent = Math.max(1, Math.ceil(p.respawnTimer));
      if (p.respawnTimer <= 0) this.spawnPlayer();
      return;
    }

    const ctrl = this.input.poll(dt);

    // Camera look
    p.yaw -= ctrl.lookDeltaX;
    p.pitch = Math.max(-0.55, Math.min(0.55, p.pitch - ctrl.lookDeltaY));

    // Movement relative to camera yaw
    const forwardX = -Math.sin(p.yaw);
    const forwardZ = -Math.cos(p.yaw);
    const rightX = Math.cos(p.yaw);
    const rightZ = -Math.sin(p.yaw);

    const vx = (rightX * ctrl.moveX - forwardX * ctrl.moveZ) * GAME_CONFIG.PLAYER.SPEED;
    const vz = (rightZ * ctrl.moveX - forwardZ * ctrl.moveZ) * GAME_CONFIG.PLAYER.SPEED;

    p.x += vx * dt;
    p.z += vz * dt;

    // Jump & gravity
    if (ctrl.jump && p.grounded) {
      p.vy = GAME_CONFIG.PLAYER.JUMP_FORCE;
      p.grounded = false;
    }
    p.vy -= GAME_CONFIG.GRAVITY * dt;
    p.y += p.vy * dt;
    if (p.y <= 0) {
      p.y = 0;
      p.vy = 0;
      p.grounded = true;
    }

    // Arena & cover collisions
    this.arena.resolveCollision(p, GAME_CONFIG.PLAYER.RADIUS);

    // Stage 1 Hazard Pad check (for testing damage & respawning)
    const pad = GAME_CONFIG.HAZARD_PAD;
    if (Math.hypot(p.x - pad.x, p.z - pad.z) <= pad.radius && p.y < 0.5) {
      this.damagePlayer(pad.dps * dt);
    }

    // Reload & firing
    if (ctrl.reload) this.startReload();
    if (p.reloading) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        p.reloading = false;
        p.ammo = GAME_CONFIG.WEAPON.MAG_SIZE;
        document.getElementById('hud-reload-msg').classList.add('hidden');
      }
    }
    if (p.fireCooldown > 0) p.fireCooldown -= dt;
    if (ctrl.firing) this.fireWeapon();

    // Update pooled projectiles & target hits
    for (const b of this.gfx.bulletPool) {
      if (!b.active) continue;
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, b.y, b.z);

      if (b.life <= 0 || this.arena.pointHitsWall(b.x, b.y, b.z)) {
        b.active = false;
        b.mesh.visible = false;
        continue;
      }

      // Check Stage 1 practice targets
      for (const t of this.arena.targets) {
        if (!t.alive) continue;
        if (Math.hypot(b.x - t.x, b.z - t.z) < 1.0 && Math.abs(b.y - 1.3) < 1.1) {
          b.active = false;
          b.mesh.visible = false;
          t.hp -= GAME_CONFIG.WEAPON.DAMAGE;
          t.mesh.material.color.setHex(0xffffff);
          setTimeout(() => { if (t.alive) t.mesh.material.color.setHex(0xf43f5e); }, 60);

          if (t.hp <= 0) {
            t.alive = false;
            t.mesh.visible = false;
            t.respawnTimer = 2.5;
            this.score += 1;
          }
          break;
        }
      }
    }
  }

  updateHUD(dt) {
    this.frameCount++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      document.getElementById('hud-fps').textContent = Math.round(this.frameCount / this.fpsTimer);
      this.frameCount = 0;
      this.fpsTimer = 0;
    }

    document.getElementById('hud-score').textContent = this.score;
    document.getElementById('hud-hp-text').textContent = `${Math.ceil(this.player.hp)} / ${GAME_CONFIG.PLAYER.MAX_HP}`;
    document.getElementById('hud-hp-fill').style.width = `${(this.player.hp / GAME_CONFIG.PLAYER.MAX_HP) * 100}%`;
    document.getElementById('hud-ammo').textContent = this.player.ammo;
  }

  loop(now) {
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    if (this.running) {
      this.update(dt);
      this.updateHUD(dt);
    }

    this.gfx.updateCamera(this.player);
    this.gfx.render();
    requestAnimationFrame(this.loop);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new FragArenaGame();
});
