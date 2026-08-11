import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { CONFIG } from './config.js';
import { Input } from './game/input.js';
import { createWorld } from './game/world.js';
import { Player } from './game/player.js';
import { Weapon } from './game/weapon.js';
import { EnemyManager, CASTLE_ENEMY_SPAWNS } from './game/enemies.js';

const canvas = document.getElementById('game');
const blocker = document.getElementById('blocker');
const hud = document.getElementById('hud');
const walkHint = document.getElementById('walk-state');

// --- Renderer ---
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// --- Scene & Camera ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  CONFIG.camera.fov,
  window.innerWidth / window.innerHeight,
  CONFIG.camera.near,
  CONFIG.camera.far,
);
scene.add(camera);

const { collision, spawn } = createWorld(scene);

// --- Pointer Lock ---
const controls = new PointerLockControls(camera, document.body);

blocker.addEventListener('click', () => {
  controls.lock();
});

controls.addEventListener('lock', () => {
  blocker.style.display = 'none';
  hud.classList.add('visible');
});

controls.addEventListener('unlock', () => {
  blocker.style.display = 'flex';
  hud.classList.remove('visible');
});

const input = new Input();
const player = new Player(camera, input, collision, spawn);
const enemies = new EnemyManager(scene, CASTLE_ENEMY_SPAWNS);
const weapon = new Weapon(camera, input, scene, enemies);

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR' && controls.isLocked) {
    weapon.reload();
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const locked = controls.isLocked;

  player.update(dt, locked);
  weapon.update(dt, locked);

  if (locked) {
    enemies.update(dt, player);
  }

  if (walkHint) {
    walkHint.classList.toggle('active', locked && player.isWalking);
  }

  input.endFrame();
  renderer.render(scene, camera);
}

animate();
