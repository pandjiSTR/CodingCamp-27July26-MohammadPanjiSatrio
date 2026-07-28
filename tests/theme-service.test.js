/**
 * Unit tests for ThemeService
 * Requirements: 9.2, 9.3, 9.6
 *
 * Run with: node --test tests/theme-service.test.js
 */

import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// ---------------------------------------------------------------------------
// Mock localStorage for the Node.js environment
// ---------------------------------------------------------------------------
class MockLocalStorage {
  constructor() {
    this._store = new Map();
  }

  getItem(key) {
    return this._store.has(key) ? this._store.get(key) : null;
  }

  setItem(key, value) {
    this._store.set(key, value);
  }

  removeItem(key) {
    this._store.delete(key);
  }

  clear() {
    this._store.clear();
  }
}

// Install the mock globally
const mockLocalStorage = new MockLocalStorage();
global.localStorage = mockLocalStorage;

// ---------------------------------------------------------------------------
// Mock document.documentElement with a classList implementation
// ---------------------------------------------------------------------------
class MockClassList {
  constructor() {
    this._classes = new Set();
  }

  add(cls) {
    this._classes.add(cls);
  }

  remove(cls) {
    this._classes.delete(cls);
  }

  contains(cls) {
    return this._classes.has(cls);
  }

  clear() {
    this._classes.clear();
  }
}

const mockClassList = new MockClassList();

global.document = {
  documentElement: {
    classList: mockClassList,
  },
};

// ---------------------------------------------------------------------------
// Inline STORAGE_KEYS constants (from js/app.js)
// ---------------------------------------------------------------------------
const STORAGE_KEYS = Object.freeze({
  THEME:          'tld_theme',
  NAME:           'tld_name',
  TIMER_DURATION: 'tld_timer_duration',
  TASKS:          'tld_tasks',
  SORT:           'tld_sort',
  LINKS:          'tld_links',
});

// ---------------------------------------------------------------------------
// Inline StorageService logic (from js/app.js)
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// Inline ThemeService logic (from js/app.js)
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('ThemeService', () => {

  beforeEach(() => {
    // Reset localStorage and classList state before every test
    mockLocalStorage.clear();
    mockClassList.clear();
  });

  // -------------------------------------------------------------------------
  // apply() — dark theme
  // -------------------------------------------------------------------------
  test("apply('dark') adds 'theme-dark' class to documentElement", () => {
    ThemeService.apply('dark');
    assert.ok(
      document.documentElement.classList.contains('theme-dark'),
      "Expected documentElement to have class 'theme-dark' after apply('dark')"
    );
  });

  // -------------------------------------------------------------------------
  // apply() — light theme
  // -------------------------------------------------------------------------
  test("apply('light') removes 'theme-dark' class from documentElement", () => {
    // Pre-add the class to simulate a previously applied dark theme
    document.documentElement.classList.add('theme-dark');

    ThemeService.apply('light');

    assert.ok(
      !document.documentElement.classList.contains('theme-dark'),
      "Expected documentElement NOT to have class 'theme-dark' after apply('light')"
    );
  });

  test("apply('light') does not add 'theme-dark' when it was not present", () => {
    // classList starts empty (cleared in beforeEach)
    ThemeService.apply('light');

    assert.ok(
      !document.documentElement.classList.contains('theme-dark'),
      "Expected documentElement NOT to have class 'theme-dark' when apply('light') is called on a clean state"
    );
  });

  // -------------------------------------------------------------------------
  // load() — invalid stored values fall back to 'light'
  // -------------------------------------------------------------------------
  test("load() returns 'light' when stored value is an unrecognized string", () => {
    mockLocalStorage._store.set(STORAGE_KEYS.THEME, JSON.stringify('invalid'));
    assert.equal(ThemeService.load(), 'light');
  });

  test("load() returns 'light' when stored value is a number", () => {
    mockLocalStorage._store.set(STORAGE_KEYS.THEME, JSON.stringify(123));
    assert.equal(ThemeService.load(), 'light');
  });

  test("load() returns 'light' when stored value is null (key missing)", () => {
    // Nothing stored — key is absent
    assert.equal(ThemeService.load(), 'light');
  });

  test("load() returns 'light' when stored value is malformed JSON", () => {
    mockLocalStorage._store.set(STORAGE_KEYS.THEME, '{ not valid json }');
    assert.equal(ThemeService.load(), 'light');
  });

  // -------------------------------------------------------------------------
  // load() — valid stored values are returned as-is
  // -------------------------------------------------------------------------
  test("load() returns 'dark' when 'dark' is stored", () => {
    mockLocalStorage._store.set(STORAGE_KEYS.THEME, JSON.stringify('dark'));
    assert.equal(ThemeService.load(), 'dark');
  });

  test("load() returns 'light' when 'light' is stored", () => {
    mockLocalStorage._store.set(STORAGE_KEYS.THEME, JSON.stringify('light'));
    assert.equal(ThemeService.load(), 'light');
  });

});
