// Keyboard and pointer input. Keys are edge-triggered: a press sets a flag
// the game loop reads once, then clears, so holding a key never repeats an
// action. Pointer clicks are reported in logical (1280x720) coordinates.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.jump = false;
    this.dash = false;
    this.slide = false;
    this.click = null;
    this.anyKey = false;
    this.keys = new Set();
    this.onKey = (event) => {
      if (event.repeat) return;
      this.anyKey = true;
      switch (event.code) {
        case 'Space':
        case 'ArrowUp':
        case 'KeyW':
          this.jump = true;
          event.preventDefault();
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'KeyX':
          this.dash = true;
          event.preventDefault();
          break;
        case 'ArrowDown':
        case 'KeyS':
          this.slide = true;
          event.preventDefault();
          break;
        default:
          break;
      }
      this.keys.add(event.code);
    };
    this.onUp = (event) => {
      this.keys.delete(event.code);
    };
    this.onPointer = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      const scale = Math.min(rect.width / 1280, rect.height / 720);
      const ox = (rect.width - 1280 * scale) / 2;
      const oy = (rect.height - 720 * scale) / 2;
      this.click = {
        x: (event.clientX - rect.left - ox) / scale,
        y: (event.clientY - rect.top - oy) / scale,
      };
      this.anyKey = true;
    };
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onUp);
    canvas.addEventListener('pointerdown', this.onPointer);
  }

  /** Read this frame's presses, then clear them. */
  take() {
    const pressed = { jump: this.jump, dash: this.dash, slide: this.slide };
    this.jump = false;
    this.dash = false;
    this.slide = false;
    return pressed;
  }

  takeClick() {
    const click = this.click;
    this.click = null;
    return click;
  }

  consumeAnyKey() {
    const any = this.anyKey;
    this.anyKey = false;
    return any;
  }
}
