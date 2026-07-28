// Feature: todo-life-dashboard, Property 15: Sort preference persistence round-trip
// Validates: Requirements 7.3, 7.4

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

// ─── TodoWidget sort functions (inlined from spec) ────────────────────────────

const VALID_SORT_OPTIONS = Object.freeze(['default', 'alpha', 'completed-last']);

function loadSort() {
  const val = StorageService.get(STORAGE_KEYS.SORT, 'default');
  return VALID_SORT_OPTIONS.includes(val) ? val : 'default';
}

function setSort(option) {
  StorageService.set(STORAGE_KEYS.SORT, option);
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Property 15 — Sort preference persistence round-trip', () => {

  beforeEach(() => {
    localStorageMock.clear();
  });

  it('loadSort() returns the same value after setSort(option) for any valid sort option', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('default', 'alpha', 'completed-last'),
        (option) => {
          localStorageMock.clear();

          setSort(option);
          const loaded = loadSort();

          assert.equal(
            loaded,
            option,
            `loadSort() returned "${loaded}" but expected "${option}" after setSort("${option}")`
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});
