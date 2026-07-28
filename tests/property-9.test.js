// Feature: todo-life-dashboard, Property 9: Timer duration persistence round-trip
// Validates: Requirements 4.2, 4.3

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';

// ─── Mock localStorage for Node.js ───────────────────────────────────────────

class MockLocalStorage {
  constructor() {
    this._store = {};
  }
  getItem(key) {
    return Object.prototype.hasOwnProperty.call(this._store, key)
      ? this._store[key]
      : null;
  }
  setItem(key, value) {
    this._store[key] = String(value);
  }
  removeItem(key) {
    delete this._store[key];
  }
  clear() {
    this._store = {};
  }
}

const mockStorage = new MockLocalStorage();
global.localStorage = mockStorage;

// ─── Mock document.getElementById (setDuration reads #duration-error) ────────

global.document = {
  getElementById: function (_id) {
    return {
      setAttribute: function () {},
      textContent: '',
    };
  },
};

// ─── Stub reset() as a no-op (setDuration calls reset() when defined) ────────

global.reset = function () {};

// ─── STORAGE_KEYS (inlined from js/app.js) ───────────────────────────────────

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

// ─── formatTimer (inlined from js/app.js) ────────────────────────────────────

function formatTimer(totalSeconds) {
  const mm = Math.floor(totalSeconds / 60);
  const ss = totalSeconds % 60;
  const paddedMM = String(mm).padStart(2, '0');
  const paddedSS = String(ss).padStart(2, '0');
  return paddedMM + ':' + paddedSS;
}

// ─── loadDuration (inlined from js/app.js) ───────────────────────────────────

function loadDuration() {
  const stored = StorageService.get(STORAGE_KEYS.TIMER_DURATION, null);
  if (typeof stored === 'number' && stored >= 1 && stored <= 120) {
    return stored * 60;
  }
  return 1500;
}

// ─── setDuration (inlined from js/app.js) ────────────────────────────────────

function setDuration(minutes) {
  const errorEl = document.getElementById('duration-error');

  if (minutes < 1 || minutes > 120) {
    if (errorEl) {
      errorEl.setAttribute('role', 'alert');
      errorEl.textContent = 'Duration must be between 1 and 120 minutes.';
    }
    return;
  }

  if (errorEl) {
    errorEl.textContent = '';
  }

  StorageService.set(STORAGE_KEYS.TIMER_DURATION, minutes);

  if (typeof reset === 'function') {
    reset();
  }
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Property 9 — Timer duration persistence round-trip', () => {

  beforeEach(() => {
    mockStorage.clear();
  });

  it('loadDuration() returns minutes * 60 after setDuration(minutes) for any valid integer 1–120', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 120 }), (minutes) => {
        // Clear storage before each iteration to avoid state leakage
        mockStorage.clear();

        setDuration(minutes);
        const result = loadDuration();

        assert.equal(
          result,
          minutes * 60,
          `loadDuration() returned ${result} but expected ${minutes * 60} after setDuration(${minutes})`
        );
      }),
      { numRuns: 100 }
    );
  });

  it('setDuration then loadDuration concrete examples: 25 → 1500, 1 → 60, 120 → 7200', () => {
    mockStorage.clear();
    setDuration(25);
    assert.equal(loadDuration(), 1500, 'setDuration(25) → loadDuration() should return 1500');

    mockStorage.clear();
    setDuration(1);
    assert.equal(loadDuration(), 60, 'setDuration(1) → loadDuration() should return 60');

    mockStorage.clear();
    setDuration(120);
    assert.equal(loadDuration(), 7200, 'setDuration(120) → loadDuration() should return 7200');
  });

  it('setDuration with out-of-range values does not persist (loadDuration returns default 1500)', () => {
    mockStorage.clear();
    setDuration(0);
    assert.equal(loadDuration(), 1500, 'setDuration(0) should not persist; loadDuration() returns default 1500');

    mockStorage.clear();
    setDuration(121);
    assert.equal(loadDuration(), 1500, 'setDuration(121) should not persist; loadDuration() returns default 1500');
  });

});
