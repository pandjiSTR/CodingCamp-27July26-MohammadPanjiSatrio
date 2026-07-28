// Feature: todo-life-dashboard, Property 17: Deleting a link removes it from the list
// Validates: Requirements 8.7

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

// ─── generateId (inlined from js/app.js) ─────────────────────────────────────

function generateId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

// ─── validateLabel (inlined from js/app.js) ──────────────────────────────────

function validateLabel(str) {
  if (!str || str.trim().length === 0) {
    return { valid: false, error: 'Label is required.' };
  }
  if (str.trim().length > 50) {
    return { valid: false, error: 'Label must be 50 characters or fewer.' };
  }
  return { valid: true, error: null };
}

// ─── validateUrl (inlined from js/app.js) ────────────────────────────────────

function validateUrl(str) {
  if (!str || (!str.startsWith('http://') && !str.startsWith('https://'))) {
    return { valid: false, error: 'Please enter a valid URL starting with http:// or https://.' };
  }
  return { valid: true, error: null };
}

// ─── loadLinks (inlined from js/app.js) ──────────────────────────────────────

function loadLinks() {
  const data = StorageService.get(STORAGE_KEYS.LINKS, []);
  if (!Array.isArray(data)) return [];
  return data.filter(item =>
    item &&
    typeof item.id === 'string' && item.id.length > 0 &&
    typeof item.label === 'string' && item.label.trim().length > 0 && item.label.length <= 50 &&
    typeof item.url === 'string' && (item.url.startsWith('http://') || item.url.startsWith('https://'))
  );
}

// ─── saveLinks (inlined from js/app.js) ──────────────────────────────────────

function saveLinks(links) {
  try {
    StorageService.set(STORAGE_KEYS.LINKS, links);
  } catch (e) {
    if (e.type === 'StorageQuotaError') {
      throw e;
    }
  }
}

// ─── addLink (basic version for testing, inlined from js/app.js) ─────────────

function addLink(label, url) {
  const labelResult = validateLabel(label);
  const urlResult = validateUrl(url);
  if (!labelResult.valid) return labelResult;
  if (!urlResult.valid) return urlResult;

  const links = loadLinks();
  if (links.length >= 20) {
    return { valid: false, error: 'Maximum of 20 links reached.' };
  }

  const newLink = {
    id: generateId(),
    label: label.trim(),
    url: url.trim(),
  };
  links.push(newLink);
  saveLinks(links);
  return { valid: true, error: null, link: newLink };
}

// ─── deleteLink (basic version for testing, inlined from js/app.js) ──────────

function deleteLink(id) {
  const links = loadLinks().filter(l => l.id !== id);
  saveLinks(links);
}

// ─── Link Arbitrary ──────────────────────────────────────────────────────────
// Note: Using fc.uuidV(4) for id to avoid collisions in property tests.
// In the real app, generateId() (via crypto.randomUUID()) produces unique ids.

const linkArb = fc.record({
  id: fc.uuidV(4),
  label: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
  url: fc.constantFrom(
    'http://example.com',
    'https://github.com',
    'https://google.com',
    'https://stackoverflow.com',
    'http://localhost:3000'
  ),
});

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Property 17 — Deleting a link removes it from the list', () => {

  beforeEach(() => {
    localStorageMock.clear();
  });

  it('no entry with id === L.id remains after deleteLink(L.id) for any non-empty link list', () => {
    fc.assert(
      fc.property(
        fc.array(linkArb, { minLength: 1 }),
        (links) => {
          localStorageMock.clear();

          // Seed the links into storage
          saveLinks(links);

          // Pick the last link from the array to delete
          const linkToDelete = links[links.length - 1];

          deleteLink(linkToDelete.id);

          const remaining = loadLinks();

          // No entry should have the deleted id
          const found = remaining.find(l => l.id === linkToDelete.id);
          assert.equal(
            found,
            undefined,
            `Link with id "${linkToDelete.id}" was found after deleteLink()`
          );

          // All other original links should still be present
          for (const original of links) {
            if (original.id === linkToDelete.id) continue;
            const match = remaining.find(l => l.id === original.id);
            assert.notEqual(
              match,
              undefined,
              `Link with id "${original.id}" was unexpectedly removed after deleting a different link`
            );
          }

          // The remaining count should be original length - 1
          assert.equal(
            remaining.length,
            links.length - 1,
            `Expected ${links.length - 1} remaining links but got ${remaining.length}`
          );
        }
      ),
      { numRuns: 100 }
    );
  });

});
