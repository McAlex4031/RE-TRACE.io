const KEY = 'retrace-save-v1';

const VERSION = 1;

const defaults = () => ({

  version: VERSION,

  unlocked: 1,

  completed: [],

  crystals: [],

  bestTimes: {},

  settings: {
    sound: true
  },

  lastLevel: 1
});

function validSave(value) {

  return (
    value &&
    typeof value === 'object' &&
    Number.isInteger(value.unlocked) &&
    value.unlocked >= 1 &&
    Array.isArray(value.completed) &&
    Array.isArray(value.crystals)
  );
}

export const Storage = {

  load() {

    try {

      const raw = localStorage.getItem(KEY);

      if (!raw) {
        return defaults();
      }

      const parsed = JSON.parse(raw);

      if (!validSave(parsed)) {
        return defaults();
      }

      if (parsed.version !== VERSION) {

        return {
          ...defaults(),
          ...parsed,
          version: VERSION
        };
      }

      return {
        ...defaults(),
        ...parsed
      };

    } catch (error) {

      console.warn(
        'Sauvegarde illisible, nouvelle progression créée.',
        error
      );

      return defaults();
    }
  },

  save(data) {

    try {

      localStorage.setItem(
        KEY,
        JSON.stringify({
          ...data,
          version: VERSION
        })
      );

      return true;

    } catch (error) {

      console.error(
        'Impossible de sauvegarder.',
        error
      );

      return false;
    }
  },

  reset() {

    localStorage.removeItem(KEY);

    return defaults();
  },

  export(data) {

    const blob = new Blob(
      [
        JSON.stringify(
          {
            ...data,
            version: VERSION
          },
          null,
          2
        )
      ],
      {
        type: 'application/json'
      }
    );

    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');

    a.href = url;

    a.download = 'retrace-save.json';

    a.click();

    URL.revokeObjectURL(url);
  },

  async import(file) {

    const parsed = JSON.parse(
      await file.text()
    );

    if (
      !validSave(parsed) ||
      parsed.version > VERSION ||
      parsed.completed.some(
        n => !Number.isInteger(n) || n < 1 || n > 6
      )
    ) {

      throw new Error(
        'Fichier de sauvegarde invalide.'
      );
    }

    const clean = {

      ...defaults(),

      ...parsed,

      version: VERSION,

      unlocked: Math.max(
        1,
        Math.min(6, parsed.unlocked)
      )
    };

    this.save(clean);

    return clean;
  }
};
