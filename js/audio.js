export class AudioFX {

  constructor() {

    this.ctx = null;

    this.enabled = true;
  }

  init() {

    if (!this.ctx) {

      const Ctx =
        window.AudioContext ||
        window.webkitAudioContext;

      if (Ctx) {
        this.ctx = new Ctx();
      }
    }

    if (this.ctx?.state === 'suspended') {

      this.ctx.resume();
    }
  }

  tone(
    freq = 440,
    duration = 0.12,
    type = 'sine',
    volume = 0.035
  ) {

    if (!this.enabled) return;

    this.init();

    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();

    const gain = this.ctx.createGain();

    osc.type = type;

    osc.frequency.value = freq;

    gain.gain.setValueAtTime(
      volume,
      this.ctx.currentTime
    );

    gain.gain.exponentialRampToValueAtTime(
      0.001,
      this.ctx.currentTime + duration
    );

    osc.connect(gain);

    gain.connect(this.ctx.destination);

    osc.start();

    osc.stop(
      this.ctx.currentTime + duration
    );
  }

  jump() {

    this.tone(
      390,
      0.09,
      'triangle'
    );
  }

  echo() {

    this.tone(
      520,
      0.16,
      'sine'
    );

    this.tone(
      780,
      0.22,
      'sine',
      0.018
    );
  }

  crystal() {

    this.tone(
      880,
      0.2,
      'sine'
    );
  }

  complete() {

    this.tone(523, 0.16);

    setTimeout(() => {
      this.tone(659, 0.16);
    }, 120);

    setTimeout(() => {
      this.tone(784, 0.3);
    }, 240);
  }
}
