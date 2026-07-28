// Feature: todo-life-dashboard, Property 20: Malformed LocalStorage data always falls back to widget default
// Validates: Requirements 10.3

import { describe, it, before, after, beforeEach } from 'node:test';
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

// ─── STORAGE_KEYS (copied from js/app.js) ────────────────────────────────────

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
      return defaultValue;
    }
  }

  function set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      // silent
    }
  }

  function remove(key) {
    try {
      localStorage.removeItem(key);
    } catch (err) {
      // silent
    }
  }

  return { get, set, remove };
})();

// ─── load*() functions (inlined / adapted from design spec) ──────────────────

/** Tasks → default [] */
function loadTasks() {
  const data = StorageService.get(STORAGE_KEYS.TASKS, []);
  if (!Array.isArray(data)) return [];
  const valid = data.filter(
    (item) =>
      item &&
      typeof item.id === 'string' && item.id.length > 0 &&
      typeof item.text === 'string' && item.text.length > 0 && item.text.length <= 200 &&
      typeof item.completed === 'boolean' &&
      typeof item.createdAt === 'number' && isFinite(item.createdAt)
  );
  return valid;
}

/** Links → default [] */
function loadLinks() {
  const data = StorageService.get(STORAGE_KEYS.LINKS, []);
  if (!Array.isArray(data)) return [];
  const valid = data.filter(
    (item) =>
      item &&
      typeof item.id === 'string' && item.id.length > 0 &&
      typeof item.label === 'string' && item.label.length > 0 && item.label.length <= 50 &&
      typeof item.url === 'string' && (item.url.startsWith('http://') || item.url.startsWith('https://'))
  );
  return valid;
}

/** Timer → default 1500 seconds */
function loadDuration() {
  const data = StorageService.get(STORAGE_KEYS.TIMER_DURATION, null);
  if (typeof data !== 'number' || !isFinite(data) || data < 1 || data > 120) return 1500;
  return data * 60;
}

/** Theme → default "light" */
function loadTheme() {
  const data = StorageService.get(STORAGE_KEYS.THEME, 'light');
  if (data !== 'light' && data !== 'dark') return 'light';
  return data;
}

/** Sort → default "default" */
function loadSort() {
  const data = StorageService.get(STORAGE_KEYS.SORT, 'default');
  const valid = ['default', 'alpha', 'completed-last'];
  if (!valid.includes(data)) return 'default';
  return data;
}

/** Name → default "" */
function loadName() {
  const data = StorageService.get(STORAGE_KEYS.NAME, '');
  if (typeof data !== 'string') return '';
  return data;
}

// ─── Arbitrary for invalid / malformed values ─────────────────────────────────
//
// fc.oneof(fc.string(), fc.constant(null), fc.integer()) generates values that
// are either non-JSON strings (when stored raw), null, or integers.
// To simulate malformed localStorage we JSON.stringify the value before storing
// it, which means:
//   - fc.string() → a JSON string that might not match the expected schema
//   - fc.constant(null) → stored as the JSON string "null"
//   - fc.integer() → stored as a numeric JSON string like "42"
//
// This is realistic: localStorage only stores strings.

const invalidArb = fc.oneof(fc.string(), fc.constant(null), fc.integer());

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('Property 20 — Malformed LocalStorage data always falls back to widget default', () => {

  beforeEach(() => {
    localStorageMock.clear();
  });

  it('loadTasks() returns [] for any malformed value stored under tld_tasks', () => {
    fc.assert(
      fc.property(invalidArb, (badValue) => {
        localStorageMock.clear();
        // Store the malformed value directly as a JSON-stringified form
        localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(badValue));

        let result;
        assert.doesNotThrow(() => { result = loadTasks(); });
        assert.ok(Array.isArray(result), 'loadTasks() must return an array');
        // A string/null/integer cannot be a valid Task array — expect []
        assert.deepEqual(result, []);
      }),
      { numRuns: 100 }
    );
  });

  it('loadLinks() returns [] for any malformed value stored under tld_links', () => {
    fc.assert(
      fc.property(invalidArb, (badValue) => {
        localStorageMock.clear();
        localStorage.setItem(STORAGE_KEYS.LINKS, JSON.stringify(badValue));

        let result;
        assert.doesNotThrow(() => { result = loadLinks(); });
        assert.ok(Array.isArray(result), 'loadLinks() must return an array');
        assert.deepEqual(result, []);
      }),
      { numRuns: 100 }
    );
  });

  it('loadDuration() returns 1500 for any malformed value stored under tld_timer_duration', () => {
    fc.assert(
      fc.property(invalidArb, (badValue) => {
        localStorageMock.clear();
        localStorage.setItem(STORAGE_KEYS.TIMER_DURATION, JSON.stringify(badValue));

        let result;
        assert.doesNotThrow(() => { result = loadDuration(); });
        // A string or null stored for duration is invalid → must fall back to 1500.
        // An integer could be valid (1–120) or invalid (outside range). We only
        // assert the invariant: result must always be a valid seconds value.
        assert.ok(
          typeof result === 'number' && isFinite(result) && result > 0,
          `loadDuration() must return a positive finite number, got ${result}`
        );
        // If the stored integer is outside 1–120, it must fall back to 1500
        if (typeof badValue === 'number') {
          if (badValue < 1 || badValue > 120 || !isFinite(badValue)) {
            assert.equal(result, 1500, `Out-of-range integer ${badValue} must fall back to 1500`);
          }
        } else {
          // string or null → always 1500
          assert.equal(result, 1500, `Non-numeric value must fall back to 1500`);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('loadTheme() returns "light" for any malformed value stored under tld_theme', () => {
    fc.assert(
      fc.property(invalidArb, (badValue) => {
        localStorageMock.clear();
        localStorage.setItem(STORAGE_KEYS.THEME, JSON.stringify(badValue));

        let result;
        assert.doesNotThrow(() => { result = loadTheme(); });
        // Result must always be either 'light' or 'dark'
        assert.ok(
          result === 'light' || result === 'dark',
          `loadTheme() must return "light" or "dark", got ${JSON.stringify(result)}`
        );
        // A string/null/integer that is not "light" or "dark" must fall back to "light"
        if (badValue !== 'light' && badValue !== 'dark') {
          assert.equal(result, 'light', `Invalid theme value must fall back to "light"`);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('loadSort() returns "default" for any malformed value stored under tld_sort', () => {
    fc.assert(
      fc.property(invalidArb, (badValue) => {
        localStorageMock.clear();
        localStorage.setItem(STORAGE_KEYS.SORT, JSON.stringify(badValue));

        let result;
        assert.doesNotThrow(() => { result = loadSort(); });
        const validSorts = ['default', 'alpha', 'completed-last'];
        assert.ok(
          validSorts.includes(result),
          `loadSort() must return a valid sort option, got ${JSON.stringify(result)}`
        );
        // A string/null/integer that is not a recognized sort key must fall back to "default"
        if (!validSorts.includes(badValue)) {
          assert.equal(result, 'default', `Unrecognized sort value must fall back to "default"`);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('loadName() returns "" for any non-string malformed value stored under tld_name', () => {
    fc.assert(
      fc.property(invalidArb, (badValue) => {
        localStorageMock.clear();
        localStorage.setItem(STORAGE_KEYS.NAME, JSON.stringify(badValue));

        let result;
        assert.doesNotThrow(() => { result = loadName(); });
        assert.ok(
          typeof result === 'string',
          `loadName() must always return a string, got ${typeof result}`
        );
        // null and integer are not strings → must fall back to ""
        if (typeof badValue !== 'string') {
          assert.equal(result, '', `Non-string value must fall back to ""`);
        }
        // Note: a string value IS returned as-is by loadName() since any stored
        // string is a valid name value from StorageService's perspective.
      }),
      { numRuns: 100 }
    );
  });

});
