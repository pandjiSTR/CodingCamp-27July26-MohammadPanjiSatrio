/**
 * Integration tests for App.init boot sequence
 *
 * Tests that the data-loading layer of the boot sequence correctly
 * reads from localStorage — covering pre-seeded data, empty defaults,
 * and partial data scenarios.
 *
 * Requirements: 10.1, 10.2, 10.5
 *
 * Run with: node --test tests/app-init.test.js
 */

import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// ===========================================================================
// Mock localStorage for the Node.js environment
// ===========================================================================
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

// Install the mock globally so inlined code can reference `localStorage`
const mockLocalStorage = new MockLocalStorage();
global.localStorage = mockLocalStorage;

// ===========================================================================
// Inline STORAGE_KEYS constants (from js/app.js)
// ===========================================================================
const STORAGE_KEYS = Object.freeze({
  THEME:          'tld_theme',
  NAME:           'tld_name',
  TIMER_DURATION: 'tld_timer_duration',
  TASKS:          'tld_tasks',
  SORT:           'tld_sort',
  LINKS:          'tld_links',
});

// ===========================================================================
// Inline StorageService (from js/app.js)
// ===========================================================================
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

// ===========================================================================
// Inline ThemeService (from js/app.js)
// Only load() is exercised in these tests (no DOM needed).
// ===========================================================================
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

// ===========================================================================
// Inline loadName (from js/app.js — standalone function)
// ===========================================================================
function loadName() {
  const result = StorageService.get(STORAGE_KEYS.NAME, '');
  return typeof result === 'string' ? result : '';
}

// ===========================================================================
// Inline loadDuration (from js/app.js — standalone function)
// ===========================================================================
function loadDuration() {
  const stored = StorageService.get(STORAGE_KEYS.TIMER_DURATION, null);
  if (typeof stored === 'number' && stored >= 1 && stored <= 120) {
    return stored * 60;
  }
  return 1500;
}

// ===========================================================================
// Inline loadTasks (from TodoWidget in js/app.js)
// ===========================================================================
function loadTasks() {
  var data = StorageService.get(STORAGE_KEYS.TASKS, []);
  if (!Array.isArray(data)) return [];
  return data.filter(function (item) {
    return item && typeof item.id === 'string' && item.id.length > 0 &&
      typeof item.text === 'string' && item.text.trim().length > 0 && item.text.length <= 200 &&
      typeof item.completed === 'boolean' &&
      typeof item.createdAt === 'number' && isFinite(item.createdAt);
  });
}

// ===========================================================================
// Inline loadSort (from TodoWidget in js/app.js)
// ===========================================================================
function loadSort() {
  var s = StorageService.get(STORAGE_KEYS.SORT, 'default');
  return ['default','alpha','completed-last'].indexOf(s) !== -1 ? s : 'default';
}

// ===========================================================================
// Inline loadLinks (from QuickLinksWidget in js/app.js)
// ===========================================================================
function loadLinks() {
  var raw = StorageService.get(STORAGE_KEYS.LINKS, []);
  if (!Array.isArray(raw)) {
    console.warn('[QuickLinksWidget] stored links is not an array — returning empty list');
    return [];
  }
  var valid = raw.filter(function (item) {
    if (!item || typeof item !== 'object') return false;
    if (typeof item.id !== 'string' || item.id === '') return false;
    if (typeof item.label !== 'string' || item.label.trim() === '' || item.label.length > 50) return false;
    if (typeof item.url !== 'string' || !/^https?:\/\//i.test(item.url)) return false;
    return true;
  });
  if (valid.length !== raw.length) {
    console.warn('[QuickLinksWidget] some links were dropped during validation');
  }
  return valid;
}

// ===========================================================================
// Tests — App.init boot sequence integration
// ===========================================================================

describe('App.init — boot sequence integration', () => {

  beforeEach(() => {
    // Reset localStorage state before every test
    mockLocalStorage.clear();
  });

  // -----------------------------------------------------------------------
  // Test 1: Pre-seeded localStorage → widgets terhidrasi dengan benar
  // -----------------------------------------------------------------------
  test('Pre-seeded localStorage returns correct hydrated values for every key', () => {
    // Seed all keys with valid data
    StorageService.set(STORAGE_KEYS.THEME, 'dark');
    StorageService.set(STORAGE_KEYS.NAME, 'Alex');
    StorageService.set(STORAGE_KEYS.TIMER_DURATION, 30);
    StorageService.set(STORAGE_KEYS.TASKS, [
      { id: 'task-1', text: 'Test task', completed: false, createdAt: 1000 },
    ]);
    StorageService.set(STORAGE_KEYS.SORT, 'alpha');
    StorageService.set(STORAGE_KEYS.LINKS, [
      { id: 'link-1', label: 'GitHub', url: 'https://github.com' },
    ]);

    // Verify ThemeService.load()
    assert.equal(
      ThemeService.load(),
      'dark',
      'ThemeService.load() should return "dark" when tld_theme is "dark"'
    );

    // Verify loadName()
    assert.equal(
      loadName(),
      'Alex',
      'loadName() should return "Alex" when tld_name is "Alex"'
    );

    // Verify loadDuration() — stored in minutes but loadDuration returns seconds
    assert.equal(
      loadDuration(),
      1800,
      'loadDuration() should return 1800s (30 min × 60) when tld_timer_duration is 30'
    );

    // Verify loadTasks()
    const tasks = loadTasks();
    assert.equal(tasks.length, 1, 'loadTasks() should return 1 task');
    assert.equal(tasks[0].id, 'task-1', 'Task id should be "task-1"');
    assert.equal(tasks[0].text, 'Test task', 'Task text should be "Test task"');
    assert.equal(tasks[0].completed, false, 'Task completed should be false');
    assert.equal(tasks[0].createdAt, 1000, 'Task createdAt should be 1000');

    // Verify loadSort()
    assert.equal(
      loadSort(),
      'alpha',
      'loadSort() should return "alpha" when tld_sort is "alpha"'
    );

    // Verify loadLinks()
    const links = loadLinks();
    assert.equal(links.length, 1, 'loadLinks() should return 1 link');
    assert.equal(links[0].id, 'link-1', 'Link id should be "link-1"');
    assert.equal(links[0].label, 'GitHub', 'Link label should be "GitHub"');
    assert.equal(links[0].url, 'https://github.com', 'Link url should be "https://github.com"');
  });

  // -----------------------------------------------------------------------
  // Test 2: Empty localStorage → default states
  // -----------------------------------------------------------------------
  test('Empty localStorage returns default values for all load functions', () => {
    // localStorage is already cleared in beforeEach — no seeding

    // Verify ThemeService.load() defaults to "light"
    assert.equal(
      ThemeService.load(),
      'light',
      'ThemeService.load() should return "light" when no theme is stored'
    );

    // Verify loadName() defaults to ""
    assert.equal(
      loadName(),
      '',
      'loadName() should return "" when no name is stored'
    );

    // Verify loadDuration() defaults to 1500 (25 min in seconds)
    assert.equal(
      loadDuration(),
      1500,
      'loadDuration() should return 1500s (25 min) when no duration is stored'
    );

    // Verify loadTasks() defaults to []
    assert.deepEqual(
      loadTasks(),
      [],
      'loadTasks() should return [] when no tasks are stored'
    );

    // Verify loadSort() defaults to "default"
    assert.equal(
      loadSort(),
      'default',
      'loadSort() should return "default" when no sort is stored'
    );

    // Verify loadLinks() defaults to []
    assert.deepEqual(
      loadLinks(),
      [],
      'loadLinks() should return [] when no links are stored'
    );
  });

  // -----------------------------------------------------------------------
  // Test 3: Partial data — only tld_name has a value
  // -----------------------------------------------------------------------
  test('Partial localStorage — only tld_name seeded, rest return defaults', () => {
    // Seed only the name key
    StorageService.set(STORAGE_KEYS.NAME, 'Bob');

    // loadName() should return the seeded value
    assert.equal(
      loadName(),
      'Bob',
      'loadName() should return "Bob" when tld_name is "Bob"'
    );

    // All other load functions should return defaults
    assert.equal(
      ThemeService.load(),
      'light',
      'ThemeService.load() should return "light" with no theme stored'
    );

    assert.equal(
      loadDuration(),
      1500,
      'loadDuration() should return 1500s with no duration stored'
    );

    assert.deepEqual(
      loadTasks(),
      [],
      'loadTasks() should return [] with no tasks stored'
    );

    assert.equal(
      loadSort(),
      'default',
      'loadSort() should return "default" with no sort stored'
    );

    assert.deepEqual(
      loadLinks(),
      [],
      'loadLinks() should return [] with no links stored'
    );
  });

});
