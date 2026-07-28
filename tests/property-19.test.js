// Feature: todo-life-dashboard, Property 19: Theme persistence round-trip
// Validates: Requirements 9.4, 9.5

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';

// ─── localStorage mock for Node.js environment ───────────────────────────────

const localStorageStore = new Map();

const localStorageMock = {
  getItem(key) {
    return localStorageStore.has(key) ? localStorageStore.get(key) : null;
  },
  setItem(key, value) {
    localStorageStore.set(key, String(value));
  },
  removeItem(key) {
    localStorageStore.delete(key);
  },
  clear() {
    localStorageStore.clear();
  },
};

// Install the mock globally so inlined code can reference `localStorage`
global.localStorage = localStorageMock;

// ─── document.documentElement mock (needed by ThemeService.apply) ─────────────

const classSet = new Set();

global.document = {
  documentElement: {
    classList: {
      add(cls) { classSet.add(cls); },
      remove(cls) { classSet.delete(cls); },
      contains(cls) { return classSet.has(cls); },
    },
  },
};

// ─── STORAGE_KEYS (inlined from js/app.js) ────────────────────────────────────

const STORAGE_KEYS = Object.freeze({
  THEME:          'tld_theme',
  NAME:           'tld_name',
  TIMER_DURATION: 'tld_timer_duration',
  TASKS:          'tld_tasks',
  SORT:           'tld_sort',
  LINKS:          'tld_links',
});

// ─── StorageService (inlined from js/app.js) ─────────────────────────────────

const StorageService = (function () {
  function get(key, defaultValue) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return defaultValue;
      return JSON.parse(raw);
    } catch (err) {
      console.warn('[StorageService] get() failed for key:', key, err);
      return defaultValue;
    }
  }

  function set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      if (
        err instanceof DOMException &&
        (err.name === 'QuotaExceededError' ||
          err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
          err.code === 22 ||
          err.code === 1014)
      ) {
        const quota = { type: 'StorageQuotaError', message: err.message, originalError: err };
        throw quota;
      }
      console.warn('[StorageService] set() failed for key:', key, err);
    }
  }

  function remove(key) {
    try {
      localStorage.removeItem(key);
    } catch (err) {
      console.warn('[StorageService] remove() failed for key:', key, err);
    }
  }

  return { get, set, remove };
})();

// ─── ThemeService (inlined from js/app.js) ───────────────────────────────────

const ThemeService = (function () {
  const VALID_THEMES = ['light', 'dark'];
  const DARK_CLASS   = 'theme-dark';

  function load() {
    const stored = StorageService.get(STORAGE_KEYS.THEME, 'light');
    return VALID_THEMES.includes(stored) ? stored : 'light';
  }

  function save(theme) {
    StorageService.set(STORAGE_KEYS.THEME, theme);
  }

  function apply(theme) {
    if (theme === 'dark') {
      document.documentElement.classList.add(DARK_CLASS);
    } else {
      document.documentElement.classList.remove(DARK_CLASS);
    }
  }

  function toggle() {
    const current = load();
    const next    = current === 'dark' ? 'light' : 'dark';
    save(next);
    apply(next);
  }

  return { load, save, apply, toggle };
})();

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Property 19 — Theme persistence round-trip', () => {

  beforeEach(() => {
    localStorageMock.clear();
    classSet.clear();
  });

  it('ThemeService.load() returns the same theme after ThemeService.save(theme)', () => {
    fc.assert(
      fc.property(fc.constantFrom('light', 'dark'), (theme) => {
        localStorageMock.clear();

        ThemeService.save(theme);
        const loaded = ThemeService.load();

        assert.equal(
          loaded,
          theme,
          `Expected ThemeService.load() to return "${theme}" after saving it, but got "${loaded}"`
        );
      }),
      { numRuns: 100 }
    );
  });

});
