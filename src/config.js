// Shared game constants (used by client now and Node.js server in Stage 2)
export const GAME_CONFIG = {
  TICK_RATE: 60,
  ARENA_SIZE: 60, // 60x60 playable floor (-30 to +30)
  WALL_HEIGHT: 4.5,
  GRAVITY: 26,

  PLAYER: {
    RADIUS: 0.65,
    HEIGHT: 1.8,
    SPEED: 11,
    JUMP_FORCE: 10.5,
    MAX_HP: 100,
    RESPAWN_TIME: 3.0,
    SPAWN_POINTS: [
      { x: -20, z: -20 },
      { x: 20, z: 20 },
      { x: -20, z: 20 },
      { x: 20, z: -20 }
    ]
  },

  WEAPON: {
    FIRE_RATE: 0.14,       // seconds between shots
    PROJECTILE_SPEED: 52,
    PROJECTILE_LIFE: 1.2,
    DAMAGE: 25,
    MAG_SIZE: 24,
    RELOAD_TIME: 1.3
  },

  // Arena obstacles: { x, z, w, d, h, color }
  // Designed symmetrically for competitive multiplayer
  OBSTACLES: [
    // Center tactical monument
    { x: 0, z: 0, w: 4, d: 4, h: 3.2, color: 0x38bdf8 },
    // Mid-lane cover blocks
    { x: -10, z: 0, w: 2.5, d: 6, h: 2.2, color: 0xf43f5e },
    { x: 10, z: 0, w: 2.5, d: 6, h: 2.2, color: 0xf43f5e },
    { x: 0, z: -10, w: 6, d: 2.5, h: 2.2, color: 0xf59e0b },
    { x: 0, z: 10, w: 6, d: 2.5, h: 2.2, color: 0xf59e0b },
    // Corner pillars
    { x: -15, z: -15, w: 3, d: 3, h: 3.8, color: 0x8b5cf6 },
    { x: 15, z: 15, w: 3, d: 3, h: 3.8, color: 0x8b5cf6 },
    { x: -15, z: 15, w: 3, d: 3, h: 3.8, color: 0x10b981 },
    { x: 15, z: -15, w: 3, d: 3, h: 3.8, color: 0x10b981 }
  ],

  // Stage 1 interactive test targets & hazard zone so shooting, damage, and respawning can be tested solo
  STAGE1_TARGETS: [
    { id: 't1', x: -6, z: -16 },
    { id: 't2', x: 6, z: -16 },
    { id: 't3', x: -16, z: 6 },
    { id: 't4', x: 16, z: -6 }
  ],
  HAZARD_PAD: { x: 0, z: 18, radius: 2.6, dps: 45 }
};
