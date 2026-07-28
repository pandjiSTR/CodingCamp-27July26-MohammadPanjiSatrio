// Feature: todo-life-dashboard, Property 5: Name persistence round-trip
// Validates: Requirements 2.4, 2.5

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';

// ─── Mock localStorage for Node.js ───────────────────────────────────────────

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

// ─── validateName (inlined from js/app.js) ───────────────────────────────────

function validateName(str) {
  if (str.length > 50) {
    return { valid: false, error: 'Name must be 50 characters or fewer.' };
  }
  return { valid: true, error: null };
}

// ─── loadName (inlined from js/app.js) ───────────────────────────────────────

function loadName() {
  const result = StorageService.get(STORAGE_KEYS.NAME, '');
  return typeof result === 'string' ? result : '';
}

// ─── saveName (inlined from js/app.js) ───────────────────────────────────────

function saveName(name) {
  const trimmed = (name || '').trim();
  if (trimmed === '') {
    StorageService.remove(STORAGE_KEYS.NAME);
    return { valid: true, error: null };
  }
  const validation = validateName(trimmed);
  if (!validation.valid) {
    return validation;
  }
  StorageService.set(STORAGE_KEYS.NAME, trimmed);
  return { valid: true, error: null };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Property 5 — Name persistence round-trip', () => {

  beforeEach(() => {
    localStorageMock.clear();
  });

  it('loadName() returns name.trim() after saveName(name) for any valid name string', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        (name) => {
          // Clear storage before each iteration to avoid state leakage
          localStorageMock.clear();

          const result = saveName(name);

          // saveName must report success for a valid name
          assert.equal(
            result.valid,
            true,
            `saveName("${name}") returned valid: false with error: ${result.error}`
          );

          const loaded = loadName();

          assert.equal(
            loaded,
            name.trim(),
            `loadName() returned "${loaded}" but expected "${name.trim()}" after saveName("${name}")`
          );
        }
      ),
      { numRuns: 100 }
    );
  });

});
