import { Engine } from './engine.js';
import { Controls } from './controls.js';
import { Storage } from './storage.js';
import { LEVELS } from './levels.js';
import { AudioFX } from './audio.js';

const $ = id => document.getElementById(id);

const screens = {
  home: $('home-screen'),
  game: $('game-screen'),
  levels: $('levels-screen')
};

let save = Storage.load();
let currentLevel = 1;
let engine = null;
let controls = null;
let toastTimer = null;

const audio = new AudioFX();

function show(name) {
  Object.values(screens).forEach(screen => {
    screen.classList.add('hidden');
  });

  screens[name].classList.remove('hidden');
}

function toast(message) {
  const element = $('toast');

  element.textContent = message;
  element.classList.add('show');

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    element.classList.remove('show');
  }, 1700);
}

function updateHUD(engine) {
  $('echo-count').textContent =
    String(engine.timeline.echoes.length).padStart(2, '0');

  $('record-time').textContent =
    `${engine.timeline.elapsed.toFixed(1)} / 8.0 s`;

  $('timeline-fill').style.width =
    `${Math.min(1, engine.timeline.fill) * 100}%`;

  $('crystal-count').textContent =
    `${engine.collected.size} / ${engine.level.crystals.length}`;
}

function completeLevel(id, crystals) {
  if (!save.completed.includes(id)) {
    save.completed.push(id);
  }

  save.unlocked = Math.max(
    save.unlocked,
    Math.min(LEVELS.length, id + 1)
  );

  save.lastLevel = Math.min(LEVELS.length, id + 1);

  save.crystals = save.crystals.filter(
    crystal => crystal.level !== id
  );

  for (let i = 0; i < crystals; i++) {
    save.crystals.push({
      level: id,
      index: i
    });
  }

  Storage.save(save);
  audio.complete();

  $('complete-title').textContent =
    id === LEVELS.length
      ? 'La mémoire est restaurée.'
      : 'Synchronisation réussie.';

  $('complete-copy').textContent =
    `Niveau terminé · ${crystals} fragment(s) mémoriel(s) récupéré(s).`;

  $('next-btn').textContent =
    id === LEVELS.length
      ? 'REJOUER ↻'
      : 'NIVEAU SUIVANT ↗';

  $('next-btn').dataset.next =
    id === LEVELS.length ? 1 : id + 1;

  $('complete-overlay').classList.remove('hidden');
}

function startGame(id) {
  currentLevel = Math.max(
    1,
    Math.min(LEVELS.length, id)
  );

  save.lastLevel = currentLevel;
  Storage.save(save);

  show('game');

  $('pause-overlay').classList.add('hidden');
  $('complete-overlay').classList.add('hidden');

  $('level-title').textContent =
    LEVELS[currentLevel - 1].name;

  $('level-kicker').textContent =
    `SECTEUR ${String(currentLevel).padStart(2, '0')} / ${LEVELS[currentLevel - 1].sector}`;

  if (engine) engine.stop();
  if (controls) controls.destroy();

  const canvas = $('game-canvas');

  controls = new Controls(canvas);

  engine = new Engine(
    canvas,
    controls,
    updateHUD,
    completeLevel,
    toast
  );

  engine.setLevels(LEVELS);
  engine.load(currentLevel);
  engine.start();

  audio.init();
}

function renderLevels() {
  const list = $('level-list');

  list.innerHTML = '';

  LEVELS.forEach(level => {
    const unlocked = level.id <= save.unlocked;
    const done = save.completed.includes(level.id);

    const button = document.createElement('button');

    button.className = 'level-card';
    button.disabled = !unlocked;

    button.innerHTML = `
      <span>
        SECTEUR ${String(level.id).padStart(2, '0')}
        · ${done ? 'TERMINÉ' : unlocked ? 'ACCESSIBLE' : 'VERROUILLÉ'}
      </span>

      <strong>${level.name}</strong>

      <small>${level.sector}</small>
    `;

    button.addEventListener('click', () => {
      startGame(level.id);
    });

    list.append(button);
  });
}

// Navigation

$('levels-btn').addEventListener('click', () => {
  renderLevels();
  show('levels');
});

$('play-btn').addEventListener('click', () => {
  startGame(1);
});

$('continue-btn').addEventListener('click', () => {
  startGame(
    Math.min(save.lastLevel, save.unlocked)
  );
});

$('exit-btn').addEventListener('click', () => {
  engine?.stop();
  show('home');
});

$('restart-btn').addEventListener('click', () => {
  startGame(currentLevel);
});

// Pause

$('pause-btn').addEventListener('click', () => {
  engine.paused = true;
  $('pause-overlay').classList.remove('hidden');
});

$('resume-btn').addEventListener('click', () => {
  engine.paused = false;
  $('pause-overlay').classList.add('hidden');
});

$('pause-restart-btn').addEventListener('click', () => {
  startGame(currentLevel);
});

// Fin de niveau

$('next-btn').addEventListener('click', () => {
  startGame(Number($('next-btn').dataset.next));
});

$('complete-menu-btn').addEventListener('click', () => {
  engine?.stop();
  show('home');
});

$('levels-back').addEventListener('click', () => {
  show('home');
});

// Bouton continuer

$('continue-btn').disabled =
  save.completed.length === 0 && save.lastLevel === 1;

// Raccourci pause avec Escape

window.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;

  if (screens.game.classList.contains('hidden')) return;

  if (!$('complete-overlay').classList.contains('hidden')) return;

  engine.paused = !engine.paused;

  $('pause-overlay').classList.toggle(
    'hidden',
    !engine.paused
  );
});

// Sauvegarde lors de la fermeture

window.addEventListener('beforeunload', () => {
  if (engine) engine.stop();
});

// Exportation et importation des sauvegardes
// Ctrl + Shift + E : exporter
// Ctrl + Shift + I : importer

window.addEventListener('keydown', async event => {
  if (!(event.ctrlKey && event.shiftKey)) return;

  if (event.key.toLowerCase() === 'e') {
    event.preventDefault();

    Storage.export(save);

    toast('SAUVEGARDE EXPORTÉE');
  }

  if (event.key.toLowerCase() === 'i') {
    event.preventDefault();

    const input = document.createElement('input');

    input.type = 'file';
    input.accept = 'application/json';

    input.onchange = async () => {
      try {
        save = await Storage.import(input.files[0]);

        toast('SAUVEGARDE IMPORTÉE');

        $('continue-btn').disabled = false;

      } catch (error) {
        alert(error.message);
      }
    };

    input.click();
  }
});
