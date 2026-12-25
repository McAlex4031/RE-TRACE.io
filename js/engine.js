import { Timeline } from './timeline.js';

const GRAVITY = 1800;
const SPEED = 265;
const JUMP = 650;

const PLAYER_W = 25;
const PLAYER_H = 42;

export class Engine {

  constructor(canvas, controls, onUpdate, onComplete, onToast) {

    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    this.controls = controls;

    this.onUpdate = onUpdate;
    this.onComplete = onComplete;
    this.onToast = onToast;

    this.running = false;
    this.last = 0;

    this.camera = 0;
    this.elapsed = 0;

    this.crystals = [];
  }

  setLevels(levels) {

    this.levels = levels;
  }

  load(levelId) {

    this.levelId = levelId;

    this.level = structuredClone(
      this.levels[levelId - 1]
    );

    this.player = {

      x: this.level.start.x,
      y: this.level.start.y,

      vx: 0,
      vy: 0,

      w: PLAYER_W,
      h: PLAYER_H,

      grounded: false,

      action: 'idle',

      facing: 1
    };

    this.timeline = new Timeline(this.level.echoes);

    this.camera = 0;
    this.elapsed = 0;

    this.history = [];

    this.collected = new Set();

    this.relayOn = false;
    this.relay2On = false;
    this.relay3On = false;

    this.finished = false;
    this.paused = false;

    this.onUpdate?.(this);
  }

  start() {

    if (this.running) return;

    this.running = true;

    this.last = performance.now();

    requestAnimationFrame(time => this.loop(time));
  }

  stop() {

    this.running = false;
  }

  loop(now) {

    if (!this.running) return;

    const dt = Math.min(
      (now - this.last) / 1000,
      0.033
    );

    this.last = now;

    if (!this.paused && !this.finished) {
      this.update(dt);
    }

    this.render();

    requestAnimationFrame(time => this.loop(time));
  }

  update(dt) {

    this.elapsed += dt;

    const p = this.player;
    const k = this.controls.keys;

    // Enregistrement temporel

    if (this.controls.consume('record')) {
      this.toggleRecording();
    }

    // Rembobinage

    if (k.rewind) {

      this.rewind(dt);

      this.onUpdate?.(this);

      return;
    }

    if (this.rewinding) {

      this.rewinding = false;

      this.onToast?.('RETOUR TERMINÉ');
    }

    // Déplacement horizontal

    const dir =
      (k.right ? 1 : 0) -
      (k.left ? 1 : 0);

    p.vx = dir * SPEED;

    if (dir) {
      p.facing = dir;
    }

    p.x += p.vx * dt;

    // Saut

    if (this.controls.consume('jump') && p.grounded) {

      p.vy = -JUMP;

      p.grounded = false;
    }

    // Gravité

    p.vy += GRAVITY * dt;

    const oldY = p.y;

    p.y += p.vy * dt;

    p.grounded = false;

    // Collisions avec les plateformes

    for (const [x, y, w, h] of this.level.platforms) {

      if (
        p.x + p.w > x &&
        p.x < x + w &&
        oldY + p.h <= y + 4 &&
        p.y + p.h >= y &&
        p.vy >= 0
      ) {

        p.y = y - p.h;

        p.vy = 0;

        p.grounded = true;
      }
    }

    // Limites du monde

    p.x = Math.max(
      0,
      Math.min(this.level.world - p.w, p.x)
    );

    // Chute

    if (p.y > 650) {

      this.resetPlayer();

      this.onToast?.('TRACE INTERROMPUE');
    }

    p.action = dir
      ? 'run'
      : p.grounded
        ? 'idle'
        : 'jump';

    // Historique temporel

    this.history.push({
      x: p.x,
      y: p.y
    });

    if (this.history.length > 480) {
      this.history.shift();
    }

    // Capture des actions

    this.timeline.capture({

      x: p.x,
      y: p.y,

      action: p.action,

      grounded: p.grounded

    });

    // Mise à jour des échos

    this.timeline.update();

    // Mécanismes

    this.updateRelays();

    this.collectCrystals();

    // Fin du niveau

    if (
      this.isRelayComplete() &&
      this.intersects(p, this.level.door)
    ) {

      this.finished = true;

      this.onComplete?.(
        this.levelId,
        this.collected.size
      );
    }

    // Caméra

    this.camera = Math.max(
      0,
      Math.min(
        this.level.world - this.canvas.width,
        this.player.x - this.canvas.width * 0.38
      )
    );

    this.onUpdate?.(this);
  }

  toggleRecording() {

    if (this.timeline.recording) {

      if (this.timeline.finish()) {

        this.onToast?.('ÉCHO CRÉÉ');

      } else {

        this.onToast?.('TRACE TROP COURTE');
      }

    } else if (this.timeline.start()) {

      this.onToast?.('ENREGISTREMENT...');

    } else {

      this.onToast?.('CAPACITÉ D’ÉCHOS ATTEINTE');
    }
  }

  rewind(dt) {

    if (!this.rewinding) {

      this.rewinding = true;

      this.timeline.recording = false;

      this.onToast?.('REMBOBINAGE TEMPOREL');
    }

    const p = this.player;

    const steps = Math.max(
      1,
      Math.ceil(dt * 180)
    );

    for (let i = 0; i < steps; i++) {

      const state = this.history.pop();

      if (!state) break;

      p.x = state.x;
      p.y = state.y;
    }

    p.vx = 0;
    p.vy = 0;
  }

  resetPlayer() {

    this.player.x = this.level.start.x;
    this.player.y = this.level.start.y;

    this.player.vx = 0;
    this.player.vy = 0;

    this.player.grounded = false;

    this.timeline.clear();

    this.rewinding = false;
  }

  intersects(a, b) {

    return (
      a.x + a.w > b.x &&
      a.x < b.x + b.w &&
      a.y + a.h > b.y &&
      a.y < b.y + b.h
    );
  }

  updateRelays() {

    const all = [
      this.level.relay,
      this.level.relay2,
      this.level.relay3
    ].filter(Boolean);

    const entities = [
      this.player,
      ...this.timeline.echoes.filter(e => e.visible)
    ];

    const active = all.map(relay => {

      return entities.some(entity => {

        return this.intersects(
          {
            x: entity.x,
            y: entity.y,
            w: PLAYER_W,
            h: PLAYER_H
          },
          relay
        );
      });
    });

    this.relayOn = active[0] || false;
    this.relay2On = active[1] || false;
    this.relay3On = active[2] || false;
  }

  isRelayComplete() {

    return (
      this.relayOn &&
      (!this.level.relay2 || this.relay2On) &&
      (!this.level.relay3 || this.relay3On)
    );
  }

  collectCrystals() {

    this.level.crystals.forEach((crystal, index) => {

      if (this.collected.has(index)) return;

      const box = {

        x: crystal[0] - 10,
        y: crystal[1] - 10,

        w: 20,
        h: 20
      };

      if (this.intersects(this.player, box)) {

        this.collected.add(index);

        this.onToast?.(
          'FRAGMENT MÉMORIEL RÉCUPÉRÉ'
        );
      }
    });
  }

  render() {

    const c = this.ctx;

    const w = this.canvas.width;
    const h = this.canvas.height;

    const cam = this.camera;

    c.clearRect(0, 0, w, h);

    // Fond

    const bg = c.createLinearGradient(0, 0, 0, h);

    bg.addColorStop(0, '#101b31');
    bg.addColorStop(1, '#080e19');

    c.fillStyle = bg;

    c.fillRect(0, 0, w, h);

    c.save();

    c.translate(-cam, 0);

    this.drawBackground(c, cam);

    // Plateformes

    this.level.platforms.forEach(([x, y, pw, ph]) => {

      c.fillStyle = '#192940';

      c.fillRect(x, y, pw, ph);

      c.fillStyle = '#69e6e1';

      c.globalAlpha = 0.55;

      c.fillRect(x, y, pw, 3);

      c.globalAlpha = 1;

      c.fillStyle = '#293e59';

      for (let i = x + 10; i < x + pw - 5; i += 24) {

        c.fillRect(i, y + ph - 5, 10, 2);
      }
    });

    // Relais

    this.drawRelay(
      c,
      this.level.relay,
      this.relayOn
    );

    if (this.level.relay2) {

      this.drawRelay(
        c,
        this.level.relay2,
        this.relay2On
      );
    }

    if (this.level.relay3) {

      this.drawRelay(
        c,
        this.level.relay3,
        this.relay3On
      );
    }

    // Cristaux

    this.level.crystals.forEach((point, index) => {

      if (this.collected.has(index)) return;

      const bob = Math.sin(this.elapsed * 3 + index) * 4;

      c.save();

      c.translate(point[0], point[1] + bob);

      c.rotate(Math.PI / 4);

      c.fillStyle = '#a88bff';

      c.shadowColor = '#a88bff';
      c.shadowBlur = 18;

      c.fillRect(-7, -7, 14, 14);

      c.restore();
    });

    // Porte

    const d = this.level.door;

    c.fillStyle = this.isRelayComplete()
      ? '#69e6e1'
      : '#34445c';

    c.shadowColor = this.isRelayComplete()
      ? '#69e6e1'
      : 'transparent';

    c.shadowBlur = this.isRelayComplete() ? 28 : 0;

    c.fillRect(d.x, d.y, d.w, d.h);

    c.shadowBlur = 0;

    c.fillStyle = '#0b1321';

    c.fillRect(
      d.x + 7,
      d.y + 8,
      d.w - 14,
      d.h - 8
    );

    c.fillStyle = this.isRelayComplete()
      ? '#69e6e1'
      : '#59677c';

    c.fillRect(d.x + 13, d.y + 35, 5, 5);

    // Échos

    this.timeline.echoes.forEach(e => {

      if (!e.visible) return;

      c.save();

      c.globalAlpha = e.active ? 0.48 : 0.23;

      c.fillStyle = '#a88bff';

      c.shadowColor = '#a88bff';
      c.shadowBlur = 20;

      this.drawCharacter(
        c,
        e.x,
        e.y,
        PLAYER_W,
        PLAYER_H
      );

      c.restore();
    });

    // Joueur

    c.fillStyle = '#69e6e1';

    c.shadowColor = '#69e6e1';
    c.shadowBlur = 16;

    this.drawCharacter(
      c,
      this.player.x,
      this.player.y,
      PLAYER_W,
      PLAYER_H
    );

    c.shadowBlur = 0;

    c.restore();

    this.drawVignette(c, w, h);

    // Texte de synchronisation

    c.fillStyle = this.isRelayComplete()
      ? '#69e6e1'
      : '#aab8cc';

    c.font = '12px monospace';

    c.fillText(
      this.isRelayComplete()
        ? 'SYNCHRONISATION STABLE — REJOIGNEZ LA SORTIE'
        : 'ACTIVEZ LES RELAIS POUR OUVRIR LA PORTE',
      22,
      34
    );
  }

  drawCharacter(c, x, y, w, h) {

    c.fillRect(
      x,
      y + 9,
      w,
      h - 9
    );

    c.beginPath();

    c.arc(
      x + w / 2,
      y + 7,
      9,
      0,
      Math.PI * 2
    );

    c.fill();

    c.fillStyle = '#eafaff';

    c.fillRect(
      x + w / 2 + 2,
      y + 5,
      3,
      3
    );
  }

  drawRelay(c, relay, on) {

    if (!relay) return;

    c.save();

    c.fillStyle = on
      ? '#69e6e1'
      : '#36465e';

    c.shadowColor = on
      ? '#69e6e1'
      : 'transparent';

    c.shadowBlur = on ? 22 : 0;

    c.fillRect(
      relay.x,
      relay.y,
      relay.w,
      relay.h
    );

    c.fillStyle = '#0b1422';

    c.fillRect(
      relay.x + 7,
      relay.y + 7,
      relay.w - 14,
      relay.h - 14
    );

    c.restore();
  }

  drawBackground(c, cam) {

    for (let i = 0; i < 38; i++) {

      const x = i * 95 + (i % 3) * 17;
      const y = 65 + (i * 73) % 310;

      c.fillStyle = i % 4 === 0
        ? '#a88bff55'
        : '#8ba8c755';

      c.fillRect(x, y, 2, 2);
    }

    c.fillStyle = '#111e32';

    for (let i = 0; i < 30; i++) {

      const x = i * 110;

      c.fillRect(
        x,
        120 + (i % 4) * 28,
        32,
        350
      );

      c.fillStyle = '#182a43';

      c.fillRect(
        x + 8,
        140 + (i % 4) * 28,
        3,
        180
      );

      c.fillStyle = '#111e32';
    }
  }

  drawVignette(c, w, h) {

    const gradient = c.createRadialGradient(
      w / 2,
      h / 2,
      h * 0.2,
      w / 2,
      h / 2,
      h * 0.8
    );

    gradient.addColorStop(0, 'transparent');
    gradient.addColorStop(1, '#02061199');

    c.fillStyle = gradient;

    c.fillRect(0, 0, w, h);
  }
}
