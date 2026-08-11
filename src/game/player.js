import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { getGroundHeight, collidesSolid } from './collision.js';

/**
 * CS tarzı FPS oyuncu:
 * - WASD: ileri / geri / strafe
 * - Space: zıpla + yerçekimi
 * - Shift: yavaş / sessiz yürüme
 * - Harita sınırları (deniz + kenarlar)
 */
export class Player {
  constructor(camera, input, collision, spawn) {
    this.camera = camera;
    this.input = input;
    this.collision = collision;

    const eye = CONFIG.player.eyeHeight;
    this.position = new THREE.Vector3(
      spawn?.x ?? CONFIG.world.spawn.x,
      (spawn?.y ?? CONFIG.world.spawn.y) + eye,
      spawn?.z ?? CONFIG.world.spawn.z,
    );
    this.velocity = new THREE.Vector3();
    this.onGround = true;
    this.isWalking = false;
    this.health = CONFIG.player.maxHealth;
    this.maxHealth = CONFIG.player.maxHealth;
    this.hpEl = document.getElementById('hp');
    this._updateHpHud();

    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._wish = new THREE.Vector3();
  }

  takeDamage(amount) {
    if (this.health <= 0) return;
    this.health = Math.max(0, this.health - amount);
    this._updateHpHud();
  }

  _updateHpHud() {
    if (this.hpEl) {
      this.hpEl.textContent = `HP: ${Math.ceil(this.health)}`;
      this.hpEl.style.color = this.health > 50 ? '#7dff9a' : this.health > 25 ? '#ffcc33' : '#ff5555';
    }
  }

  update(dt, locked) {
    const { walkSpeed, runSpeed, jumpVelocity, gravity, eyeHeight, radius, stepHeight } =
      CONFIG.player;

    if (!locked) {
      this.velocity.x = 0;
      this.velocity.z = 0;
      this.isWalking = false;
      this._resolveVertical(dt, gravity, eyeHeight, stepHeight);
      this._clampToBounds();
      this._syncCamera();
      return;
    }

    // --- Bakış yönüne göre hareket eksenleri (Y yok) ---
    this.camera.getWorldDirection(this._forward);
    this._forward.y = 0;
    if (this._forward.lengthSq() < 1e-6) {
      this._forward.set(0, 0, -1);
    } else {
      this._forward.normalize();
    }
    this._right.crossVectors(this._forward, new THREE.Vector3(0, 1, 0)).normalize();

    // WASD: ilerleme, geri, strafe
    this._wish.set(0, 0, 0);
    if (this.input.pressed('KeyW')) this._wish.add(this._forward);
    if (this.input.pressed('KeyS')) this._wish.sub(this._forward);
    if (this.input.pressed('KeyD')) this._wish.add(this._right);
    if (this.input.pressed('KeyA')) this._wish.sub(this._right);

    this.isWalking = this.input.isWalking;

    if (this._wish.lengthSq() > 0) {
      this._wish.normalize();
      const speed = this.isWalking ? walkSpeed : runSpeed;
      this.velocity.x = this._wish.x * speed;
      this.velocity.z = this._wish.z * speed;
    } else {
      this.velocity.x = 0;
      this.velocity.z = 0;
    }

    // Space: yerdeyken zıpla
    if (this.onGround && this.input.pressed('Space')) {
      this.velocity.y = jumpVelocity;
      this.onGround = false;
    }

    const headOffset = 0.25;
    const feetOf = (y) => y - eyeHeight;
    const headOf = (y) => y + headOffset;

    const tryMove = (nx, nz) => {
      if (!this._insideBounds(nx, nz)) return false;

      const curFeet = feetOf(this.position.y);
      const groundAt = getGroundHeight(this.collision, nx, nz, curFeet, stepHeight);
      const probeY =
        groundAt !== null && groundAt > curFeet && groundAt <= curFeet + stepHeight
          ? groundAt + eyeHeight
          : this.position.y;

      if (collidesSolid(this.collision, nx, nz, feetOf(probeY), headOf(probeY), radius)) {
        return false;
      }
      if (groundAt !== null && groundAt > curFeet && groundAt <= curFeet + stepHeight) {
        this.position.y = groundAt + eyeHeight;
      }
      return true;
    };

    const nextX = this.position.x + this.velocity.x * dt;
    if (tryMove(nextX, this.position.z)) {
      this.position.x = nextX;
    } else {
      this.velocity.x = 0;
    }

    const nextZ = this.position.z + this.velocity.z * dt;
    if (tryMove(this.position.x, nextZ)) {
      this.position.z = nextZ;
    } else {
      this.velocity.z = 0;
    }

    this._resolveVertical(dt, gravity, eyeHeight, stepHeight);
    this._clampToBounds();
    this._syncCamera();
  }

  _insideBounds(x, z) {
    const b = CONFIG.world.bounds;
    const r = CONFIG.player.radius;
    return (
      x >= b.minX + r &&
      x <= b.maxX - r &&
      z >= b.minZ + r &&
      z <= b.maxZ - r
    );
  }

  _clampToBounds() {
    const b = CONFIG.world.bounds;
    const r = CONFIG.player.radius;
    this.position.x = THREE.MathUtils.clamp(this.position.x, b.minX + r, b.maxX - r);
    this.position.z = THREE.MathUtils.clamp(this.position.z, b.minZ + r, b.maxZ - r);
  }

  _resolveVertical(dt, gravity, eyeHeight, stepHeight) {
    if (!this.onGround) {
      this.velocity.y -= gravity * dt;
      this.position.y += this.velocity.y * dt;
    }

    const ground = getGroundHeight(
      this.collision,
      this.position.x,
      this.position.z,
      this.position.y - eyeHeight,
      stepHeight,
    );

    if (ground !== null) {
      const targetEye = ground + eyeHeight;
      const currentFeet = this.position.y - eyeHeight;

      if (this.velocity.y <= 0 && currentFeet <= ground + 0.05) {
        this.position.y = targetEye;
        this.velocity.y = 0;
        this.onGround = true;
      } else if (this.onGround) {
        if (ground > currentFeet && ground <= currentFeet + stepHeight) {
          this.position.y = targetEye;
        } else if (ground < currentFeet) {
          this.onGround = false;
        } else {
          this.position.y = targetEye;
        }
      }
    } else if (this.onGround) {
      this.onGround = false;
    }

    // Güvenlik ağı — yine de düşerse spawn'a al
    if (this.position.y < -3) {
      const spawn = CONFIG.world.spawn;
      this.position.set(spawn.x, spawn.y + eyeHeight, spawn.z);
      this.velocity.set(0, 0, 0);
      this.onGround = true;
    }
  }

  _syncCamera() {
    this.camera.position.copy(this.position);
  }
}
