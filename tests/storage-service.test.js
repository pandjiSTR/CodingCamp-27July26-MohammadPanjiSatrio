/**
 * Unit tests for StorageService
 * Requirements: 10.3, 10.5
 *
 * Run with: node --test tests/storage-service.test.js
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
    if (this._shouldThrowQuota) {
      const err = new Error('QuotaExceededError: The quota has been exceeded.');
      err.name = 'QuotaExceededError';
      err.code = 22;
      // Make it look like a DOMException so the StorageService recognises it
      Object.setPrototypeOf(err, DOMException.prototype);
      err.name = 'QuotaExceededError';
      throw err;
    }
    this._store.set(key, value);
  }

  removeItem(key) {
    this._store.delete(key);
  }

  clear() {
    this._store.clear();
  }

  /** Call this before a set() that should simulate quota exceeded */
  simulateQuotaExceeded(yes = true) {
    this._shouldThrowQuota = yes;
  }
}

// Install the mock globally (StorageService references `localStorage` directly)
const mockLocalStorage = new MockLocalStorage();
global.localStorage = mockLocalStorage;

// ---------------------------------------------------------------------------
// Inline StorageService logic
// (copied verbatim from js/app.js — no imports needed for vanilla JS source)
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
// Tests
// ---------------------------------------------------------------------------

describe('StorageService', () => {

  beforeEach(() => {
    // Reset localStorage state and quota flag before every test
    mockLocalStorage.clear();
    mockLocalStorage.simulateQuotaExceeded(false);
  });

  // -------------------------------------------------------------------------
  // get() — missing key
  // -------------------------------------------------------------------------
  test('get() with a missing key returns the defaultValue', () => {
    const result = StorageService.get('tld_nonexistent_key', 'myDefault');
    assert.equal(result, 'myDefault');
  });

  test('get() with a missing key returns defaultValue when defaultValue is an object', () => {
    const defaultVal = { tasks: [] };
    const result = StorageService.get('tld_missing', defaultVal);
    assert.deepEqual(result, defaultVal);
  });

  // -------------------------------------------------------------------------
  // get() — malformed JSON
  // -------------------------------------------------------------------------
  test('get() with malformed JSON returns the defaultValue without throwing', () => {
    // Manually inject malformed JSON directly into the mock store
    mockLocalStorage._store.set('tld_tasks', '{ this is not valid json ]]]');

    let result;
    assert.doesNotThrow(() => {
      result = StorageService.get('tld_tasks', []);
    });
    assert.deepEqual(result, []);
  });

  test('get() with malformed JSON returns defaultValue for primitive default', () => {
    mockLocalStorage._store.set('tld_theme', 'not"json');

    let result;
    assert.doesNotThrow(() => {
      result = StorageService.get('tld_theme', 'light');
    });
    assert.equal(result, 'light');
  });

  // -------------------------------------------------------------------------
  // set() — quota exceeded
  // -------------------------------------------------------------------------
  test('set() throws a StorageQuotaError when quota is exceeded', () => {
    mockLocalStorage.simulateQuotaExceeded(true);

    let thrown;
    try {
      StorageService.set('tld_tasks', [{ id: '1', text: 'hello', completed: false, createdAt: 0 }]);
    } catch (err) {
      thrown = err;
    }

    assert.ok(thrown, 'Expected an error to be thrown');
    assert.equal(thrown.type, 'StorageQuotaError', 'Error type should be StorageQuotaError');
    assert.ok(typeof thrown.message === 'string', 'Error message should be a string');
    assert.ok(thrown.originalError, 'originalError should be present');
  });

  test('set() quota exceeded leaves localStorage unchanged (item not written)', () => {
    // Pre-seed an existing value
    mockLocalStorage._store.set('tld_tasks', JSON.stringify([]));

    mockLocalStorage.simulateQuotaExceeded(true);

    try {
      StorageService.set('tld_tasks', [{ id: '99', text: 'overflow', completed: false, createdAt: 0 }]);
    } catch (_) {
      // expected
    }

    // The stored value should still be the original empty array
    const raw = mockLocalStorage.getItem('tld_tasks');
    assert.equal(raw, JSON.stringify([]), 'localStorage should not have been mutated after quota error');
  });

  // -------------------------------------------------------------------------
  // remove() — non-existent key
  // -------------------------------------------------------------------------
  test('remove() with a non-existent key does not throw', () => {
    assert.doesNotThrow(() => {
      StorageService.remove('tld_key_that_does_not_exist');
    });
  });

  test('remove() with an existing key removes it silently', () => {
    mockLocalStorage._store.set('tld_name', JSON.stringify('Alice'));
    StorageService.remove('tld_name');
    assert.equal(mockLocalStorage.getItem('tld_name'), null);
  });

});
