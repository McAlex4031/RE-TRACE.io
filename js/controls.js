export class Controls {

  constructor(canvas) {

    this.keys = {
      left: false,
      right: false,
      jump: false,
      rewind: false
    };

    this.pressed = new Set();

    this.canvas = canvas;

    this.down = event => {

      const key = this.map(event);

      if (!key) return;

      if ([
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        ' ',
        'a',
        'd',
        'w',
        'r',
        'e'
      ].includes(event.key)) {

        event.preventDefault();
      }

      if (!this.keys[key]) {
        this.pressed.add(key);
      }

      this.keys[key] = true;
    };

    this.up = event => {

      const key = this.map(event);

      if (key) {
        this.keys[key] = false;
      }
    };

    window.addEventListener('keydown', this.down);
    window.addEventListener('keyup', this.up);

    window.addEventListener('blur', () => {
      this.clear();
    });

    document.querySelectorAll('.mobile-controls button')
      .forEach(button => {

        const key = button.dataset.key;

        const start = event => {

          event.preventDefault();

          if (key === 'record') {

            this.pressed.add('record');

            return;
          }

          if (!this.keys[key]) {
            this.pressed.add(key);
          }

          this.keys[key] = true;

          button.setPointerCapture?.(event.pointerId);
        };

        const end = event => {

          event.preventDefault();

          if (key !== 'record') {
            this.keys[key] = false;
          }
        };

        button.addEventListener('pointerdown', start);
        button.addEventListener('pointerup', end);
        button.addEventListener('pointercancel', end);
        button.addEventListener('lostpointercapture', end);

      });
  }

  map(event) {

    const key = event.key.length === 1
      ? event.key.toLowerCase()
      : event.key;

    return ({
      ArrowLeft: 'left',
      a: 'left',

      ArrowRight: 'right',
      d: 'right',

      ArrowUp: 'jump',
      w: 'jump',
      ' ': 'jump',

      r: 'rewind',
      e: 'record'

    })[key] || null;
  }

  consume(key) {

    const result = this.pressed.has(key);

    this.pressed.delete(key);

    return result;
  }

  consumeAny() {

    const values = [...this.pressed];

    this.pressed.clear();

    return values;
  }

  clear() {

    Object.keys(this.keys).forEach(key => {
      this.keys[key] = false;
    });

    this.pressed.clear();
  }

  destroy() {

    window.removeEventListener('keydown', this.down);
    window.removeEventListener('keyup', this.up);
  }
}
