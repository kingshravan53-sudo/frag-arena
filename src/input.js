export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.mode = 'auto';
    this.isTouchActive = false;

    // Normalized movement (-1 to 1)
    this.moveX = 0;
    this.moveZ = 0;

    // Look deltas (yaw & pitch)
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;

    // Action states
    this.firing = false;
    this.jumpPressed = false;
    this.reloadPressed = false;

    // Internal tracking
    this.keys = {};
    this.joyTouchId = null;
    this.aimTouchId = null;
    this.lastAimX = 0;
    this.lastAimY = 0;
    this.isDraggingMouse = false;

    this.initKeyboardMouse();
    this.initTouchControls();
  }

  setControlMode(mode) {
    this.mode = mode;
    const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.isTouchActive = mode === 'touch' || (mode === 'auto' && hasTouch);

    const touchEl = document.getElementById('touch-controls');
    if (this.isTouchActive) {
      touchEl.classList.remove('hidden');
    } else {
      touchEl.classList.add('hidden');
    }
  }

  requestDesktopLock() {
    if (this.isTouchActive) return;
    if (this.canvas.requestPointerLock) {
      try {
        this.canvas.requestPointerLock();
      } catch (_) {
        // Fallback to drag-aiming if Smart TV browser blocks Pointer Lock
      }
    }
  }

  initKeyboardMouse() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (e.code === 'Space') this.jumpPressed = true;
      if (e.code === 'KeyR') this.reloadPressed = true;
      if (e.code === 'KeyF') this.firing = true;
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
      if (e.code === 'KeyF') this.firing = false;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.isTouchActive) return;
      if (e.button === 0) {
        this.firing = true;
        this.isDraggingMouse = true;
        if (document.pointerLockElement !== this.canvas) {
          this.requestDesktopLock();
        }
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.firing = false;
        this.isDraggingMouse = false;
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (this.isTouchActive) return;
      if (document.pointerLockElement === this.canvas || this.isDraggingMouse) {
        this.lookDeltaX += e.movementX * 0.0032;
        this.lookDeltaY += e.movementY * 0.0025;
      }
    });
  }

  initTouchControls() {
    const joyZone = document.getElementById('joystick-zone');
    const joyStick = document.getElementById('joystick-stick');
    const aimZone = document.getElementById('aim-zone');
    const btnFire = document.getElementById('btn-touch-fire');
    const btnJump = document.getElementById('btn-touch-jump');
    const btnReload = document.getElementById('btn-touch-reload');

    const maxRadius = 38;
    let joyOriginX = 0;
    let joyOriginY = 0;

    joyZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      this.joyTouchId = t.identifier;
      const rect = document.getElementById('joystick-base').getBoundingClientRect();
      joyOriginX = rect.left + rect.width / 2;
      joyOriginY = rect.top + rect.height / 2;
    }, { passive: false });

    joyZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyTouchId) {
          let dx = t.clientX - joyOriginX;
          let dy = t.clientY - joyOriginY;
          const dist = Math.hypot(dx, dy);
          if (dist > maxRadius) {
            dx = (dx / dist) * maxRadius;
            dy = (dy / dist) * maxRadius;
          }
          joyStick.style.transform = `translate(${dx}px, ${dy}px)`;
          this.moveX = dx / maxRadius;
          this.moveZ = dy / maxRadius;
        }
      }
    }, { passive: false });

    const resetJoy = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyTouchId) {
          this.joyTouchId = null;
          this.moveX = 0;
          this.moveZ = 0;
          joyStick.style.transform = 'translate(0px, 0px)';
        }
      }
    };
    joyZone.addEventListener('touchend', resetJoy);
    joyZone.addEventListener('touchcancel', resetJoy);

    // Right-side touch drag for camera aiming
    aimZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      this.aimTouchId = t.identifier;
      this.lastAimX = t.clientX;
      this.lastAimY = t.clientY;
    }, { passive: false });

    aimZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.aimTouchId) {
          const dx = t.clientX - this.lastAimX;
          const dy = t.clientY - this.lastAimY;
          this.lastAimX = t.clientX;
          this.lastAimY = t.clientY;
          this.lookDeltaX += dx * 0.0065;
          this.lookDeltaY += dy * 0.0045;
        }
      }
    }, { passive: false });

    const resetAim = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.aimTouchId) this.aimTouchId = null;
      }
    };
    aimZone.addEventListener('touchend', resetAim);
    aimZone.addEventListener('touchcancel', resetAim);

    // Action buttons
    btnFire.addEventListener('touchstart', (e) => { e.preventDefault(); this.firing = true; });
    btnFire.addEventListener('touchend', (e) => { e.preventDefault(); this.firing = false; });
    btnJump.addEventListener('touchstart', (e) => { e.preventDefault(); this.jumpPressed = true; });
    btnReload.addEventListener('touchstart', (e) => { e.preventDefault(); this.reloadPressed = true; });
  }

  poll(dt) {
    if (!this.isTouchActive) {
      let kx = 0;
      let kz = 0;
      if (this.keys['KeyW']) kz -= 1;
      if (this.keys['KeyS']) kz += 1;
      if (this.keys['KeyA']) kx -= 1;
      if (this.keys['KeyD']) kx += 1;
      const len = Math.hypot(kx, kz) || 1;
      this.moveX = kx / len;
      this.moveZ = kz / len;

      // Smart TV remote/keyboard arrow-key turning fallback
      if (this.keys['ArrowLeft']) this.lookDeltaX -= 2.4 * dt;
      if (this.keys['ArrowRight']) this.lookDeltaX += 2.4 * dt;
      if (this.keys['ArrowUp']) this.lookDeltaY -= 1.6 * dt;
      if (this.keys['ArrowDown']) this.lookDeltaY += 1.6 * dt;
    }

    const state = {
      moveX: this.moveX,
      moveZ: this.moveZ,
      lookDeltaX: this.lookDeltaX,
      lookDeltaY: this.lookDeltaY,
      firing: this.firing,
      jump: this.jumpPressed,
      reload: this.reloadPressed
    };

    // Reset per-frame deltas and edge triggers
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.jumpPressed = false;
    this.reloadPressed = false;

    return state;
  }
}
