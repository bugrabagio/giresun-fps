/** CS tarzı FPS — Giresun Kalesi ayarları */
export const CONFIG = {
  player: {
    eyeHeight: 1.6,
    radius: 0.35,
    /** Shift ile sessiz yürüme */
    walkSpeed: 2.8,
    /** Varsayılan koşu */
    runSpeed: 6.8,
    jumpVelocity: 7.8,
    gravity: 22,
    stepHeight: 0.4,
    maxHealth: 100,
  },
  weapon: {
    fireRate: 0.1,
    magazine: 30,
    reserve: 90,
    recoilKick: 0.04,
    gunRecoil: 0.09,
    range: 250,
    maxImpacts: 80,
    /** Oyuncu mermisi hasarı */
    damage: 34,
  },
  enemy: {
    health: 100,
    damage: 8,
    aggroRange: 32,
    fireRange: 28,
    fireRate: 0.55,
    turnSpeed: 3.2,
  },
  camera: {
    fov: 75,
    near: 0.1,
    far: 500,
  },
  world: {
    groundSize: 100,
    spawn: { x: 2, y: 0, z: 30 },
    /**
     * Oynanabilir alan — denize / harita dışına düşmeyi engeller.
     * minZ kuzey (deniz) tarafı kıyı çizgisi.
     */
    bounds: {
      minX: -45,
      maxX: 45,
      minZ: -34,
      maxZ: 42,
    },
  },
};
