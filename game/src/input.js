// Keyboard, mouse and pointer-lock plumbing. It reports intent; the game turns
// that intent into mining, building and hotbar choices.

export class Input {
  constructor(canvas, handlers = {}) {
    this.canvas = canvas;
    this.handlers = handlers;
    this.keys = new Set();
    this.enabled = false;
    this.locked = false;
    this.lookSensitivity = 0.0022;

    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    window.addEventListener('keyup', (event) => this.onKeyUp(event));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('mousedown', (event) => this.onMouseDown(event));
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    document.addEventListener('mousemove', (event) => this.onMouseMove(event));
    document.addEventListener('pointerlockchange', () => this.onLockChange());
    canvas.addEventListener('wheel', (event) => this.onWheel(event), { passive: false });
  }

  get forward() { return this.keys.has('KeyW') || this.keys.has('ArrowUp'); }
  get back() { return this.keys.has('KeyS') || this.keys.has('ArrowDown'); }
  get left() { return this.keys.has('KeyA') || this.keys.has('ArrowLeft'); }
  get right() { return this.keys.has('KeyD') || this.keys.has('ArrowRight'); }
  get jump() { return this.keys.has('Space'); }
  get sprint() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); }

  requestLock() {
    if (!this.enabled) return;
    const result = this.canvas.requestPointerLock?.();
    if (result && typeof result.catch === 'function') result.catch(() => {});
  }

  exitLock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  onKeyDown(event) {
    if (!this.enabled) return;
    this.keys.add(event.code);
    if (event.code === 'Space') event.preventDefault();
    if (event.code === 'Enter' && !this.locked) {
      this.requestLock();
      return;
    }
    const digit = Number(event.code.replace('Digit', ''));
    if (event.code.startsWith('Digit') && digit >= 1 && digit <= 4) {
      this.handlers.onSelect?.(digit - 1);
    }
    if (event.code === 'KeyE') this.handlers.onOffer?.();
    if (event.code === 'KeyR') this.handlers.onRestart?.();
    if (event.code === 'KeyM') this.handlers.onMute?.();
  }

  onKeyUp(event) {
    this.keys.delete(event.code);
  }

  onMouseDown(event) {
    if (!this.enabled) return;
    if (!this.locked) {
      this.requestLock();
      return;
    }
    if (event.button === 0) this.handlers.onBreak?.();
    if (event.button === 2) this.handlers.onPlace?.();
  }

  onMouseMove(event) {
    if (!this.locked || !this.enabled) return;
    this.handlers.onLook?.(event.movementX * this.lookSensitivity, event.movementY * this.lookSensitivity);
  }

  onWheel(event) {
    if (!this.enabled || !this.locked) return;
    event.preventDefault();
    this.handlers.onCycle?.(event.deltaY > 0 ? 1 : -1);
  }

  onLockChange() {
    this.locked = document.pointerLockElement === this.canvas;
    if (!this.locked) this.keys.clear();
    this.handlers.onLock?.(this.locked);
  }
}
