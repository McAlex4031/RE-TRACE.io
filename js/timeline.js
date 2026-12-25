const MAX_RECORD = 8;

export class Timeline {

  constructor(maxEchoes = 1) {

    this.maxEchoes = maxEchoes;

    this.recording = false;

    this.frames = [];

    this.echoes = [];

    this.rewindIndex = 0;

    this.limit = MAX_RECORD * 60;
  }

  start() {

    if (this.echoes.length >= this.maxEchoes) {
      return false;
    }

    this.recording = true;

    this.frames = [];

    return true;
  }

  capture(state) {

    if (!this.recording) return;

    if (this.frames.length < this.limit) {

      this.frames.push({
        ...state
      });
    }
  }

  finish() {

    this.recording = false;

    if (this.frames.length < 12) {

      this.frames = [];

      return false;
    }

    this.echoes.push({

      frames: this.frames,

      index: 0,

      active: true,

      x: this.frames[0].x,

      y: this.frames[0].y,

      visible: true

    });

    this.frames = [];

    return true;
  }

  update() {

    for (const echo of this.echoes) {

      if (!echo.active) continue;

      if (echo.index < echo.frames.length) {

        const frame = echo.frames[echo.index++];

        echo.x = frame.x;

        echo.y = frame.y;

        echo.action = frame.action;

        echo.grounded = frame.grounded;

      } else {

        echo.active = false;

        echo.visible = true;
      }
    }
  }

  clear() {

    this.recording = false;

    this.frames = [];

    this.echoes = [];
  }

  get elapsed() {

    return this.frames.length / 60;
  }

  get fill() {

    return this.frames.length / this.limit;
  }
}
