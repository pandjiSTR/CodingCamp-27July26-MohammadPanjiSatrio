/**
 * Unit tests for name validation boundaries
 * Requirements: 2.3, 2.6
 *
 * Run with: node --test tests/name-validation.test.js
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

const mockLocalStorage = new MockLocalStorage();
global.localStorage = mockLocalStorage;

// ---------------------------------------------------------------------------
// Inline constants and modules (from js/app.js)
// ---------------------------------------------------------------------------
const STORAGE_KEYS = Object.freeze({
  THEME:          'tld_theme',
  NAME:           'tld_name',
  TIMER_DURATION: 'tld_timer_duration',
  TASKS:          'tld_tasks',
  SORT:           'tld_sort',
  LINKS:          'tld_links',
});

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

/**
 * Validate a display name string.
 * Rejects strings longer than 50 characters.
 * @param {string} str
 * @returns {{ valid: boolean, error: string|null }}
 */
function validateName(str) {
  if (str.length > 50) {
    return { valid: false, error: 'Name must be 50 characters or fewer.' };
  }
  return { valid: true, error: null };
}

/**
 * Read the stored display name from localStorage.
 * Returns "" when the key is missing or the stored value is not a string.
 * @returns {string}
 */
function loadName() {
  const result = StorageService.get(STORAGE_KEYS.NAME, '');
  return typeof result === 'string' ? result : '';
}

/**
 * Validate and persist a display name.
 * Trims whitespace from the input first.
 * Empty string after trim → removes the key; returns { valid: true }.
 * Non-empty → validates; if invalid returns error; if valid persists and returns { valid: true }.
 * @param {string} name
 * @returns {{ valid: boolean, error: string|null }}
 */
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

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('Name validation boundaries', () => {

  beforeEach(() => {
    mockLocalStorage.clear();
  });

  // -------------------------------------------------------------------------
  // validateName — boundary: exactly 50 characters
  // -------------------------------------------------------------------------
  test('validateName with exactly 50 characters returns { valid: true, error: null }', () => {
    const name50 = 'a'.repeat(50);
    const result = validateName(name50);
    assert.deepEqual(result, { valid: true, error: null });
  });

  // -------------------------------------------------------------------------
  // validateName — boundary: exactly 51 characters
  // -------------------------------------------------------------------------
  test('validateName with 51 characters returns { valid: false, error: "Name must be 50 characters or fewer." }', () => {
    const name51 = 'a'.repeat(51);
    const result = validateName(name51);
    assert.deepEqual(result, { valid: false, error: 'Name must be 50 characters or fewer.' });
  });

  // -------------------------------------------------------------------------
  // saveName / loadName — 50-character name round-trip
  // -------------------------------------------------------------------------
  test('saveName with 50-char name succeeds; loadName returns that name', () => {
    const name50 = 'a'.repeat(50);
    const saveResult = saveName(name50);
    assert.deepEqual(saveResult, { valid: true, error: null });
    assert.equal(loadName(), name50);
  });

  // -------------------------------------------------------------------------
  // saveName / loadName — 51-character name is rejected and NOT stored
  // -------------------------------------------------------------------------
  test('saveName with 51-char name returns invalid result and does not persist the name', () => {
    const name51 = 'a'.repeat(51);
    const saveResult = saveName(name51);
    assert.equal(saveResult.valid, false);
    assert.equal(saveResult.error, 'Name must be 50 characters or fewer.');
    // Nothing should have been stored
    assert.equal(loadName(), '');
  });

  // -------------------------------------------------------------------------
  // saveName('') / loadName — empty string clears stored name
  // -------------------------------------------------------------------------
  test("saveName('') succeeds; loadName returns empty string", () => {
    // First store something so we can confirm it gets cleared
    saveName('Alice');
    assert.equal(loadName(), 'Alice');

    const saveResult = saveName('');
    assert.deepEqual(saveResult, { valid: true, error: null });
    assert.equal(loadName(), '');
  });

  // -------------------------------------------------------------------------
  // saveName('  ') / loadName — whitespace-only treated as empty
  // -------------------------------------------------------------------------
  test("saveName('  ') (whitespace only) is treated as empty; loadName returns empty string", () => {
    // First store something to confirm it gets cleared
    saveName('Bob');
    assert.equal(loadName(), 'Bob');

    const saveResult = saveName('  ');
    assert.deepEqual(saveResult, { valid: true, error: null });
    assert.equal(loadName(), '');
  });

});
