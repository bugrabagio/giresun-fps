/** Klavye + fare — CS tarzı WASD / zıpla / yürü / ateş */
export class Input {
  constructor() {
    this.keys = new Set();
    this.mouse = { left: false, right: false };
    this._keysJust = new Set();
    this._mouseJust = new Set();

    window.addEventListener('keydown', (e) => {
      if (!this.keys.has(e.code)) {
        this._keysJust.add(e.code);
      }
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        if (!this.mouse.left) this._mouseJust.add('left');
        this.mouse.left = true;
      }
      if (e.button === 2) {
        if (!this.mouse.right) this._mouseJust.add('right');
        this.mouse.right = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 2) this.mouse.right = false;
    });

    window.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('blur', () => {
      this.keys.clear();
      this._keysJust.clear();
      this.mouse.left = false;
      this.mouse.right = false;
      this._mouseJust.clear();
    });
  }

  pressed(code) {
    return this.keys.has(code);
  }

  justPressed(code) {
    return this._keysJust.has(code);
  }

  mousePressed(button = 'left') {
    return this.mouse[button];
  }

  mouseJustPressed(button = 'left') {
    return this._mouseJust.has(button);
  }

  /** Her frame sonunda çağır — justPressed bayraklarını temizler */
  endFrame() {
    this._keysJust.clear();
    this._mouseJust.clear();
  }

  get isWalking() {
    return this.pressed('ShiftLeft') || this.pressed('ShiftRight');
  }
}
