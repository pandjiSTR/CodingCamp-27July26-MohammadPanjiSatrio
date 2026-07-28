// Feature: todo-life-dashboard, Property 16: Adding a valid link grows the link list
// Feature: todo-life-dashboard, Property 18: Link list persistence round-trip
// Validates: Requirements 8.2, 8.8, 8.9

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

describe('Property 16 — Adding a valid link grows the link list', () => {

  beforeEach(() => {
    localStorageMock.clear();
  });

  it('addLink(label, url) results in link list of length n + 1 with correct label and url', () => {
    fc.assert(
      fc.property(
        fc.array(linkArb, { maxLength: 19 }),
        linkArb,
        (existingLinks, newLinkArb) => {
          localStorageMock.clear();

          // Seed existing links
          saveLinks(existingLinks);

          const result = addLink(newLinkArb.label, newLinkArb.url);

          // addLink must report success
          assert.equal(
            result.valid,
            true,
            `addLink("${newLinkArb.label}", "${newLinkArb.url}") returned valid: false with error: ${result.error}`
          );

          const links = loadLinks();

          // Length must be n + 1
          assert.equal(
            links.length,
            existingLinks.length + 1,
            `Expected length ${existingLinks.length + 1} but got ${links.length}`
          );

          // The last entry (or matching entry) should have the given label and url
          const added = links.find(l => l.label === newLinkArb.label.trim() && l.url === newLinkArb.url.trim());
          assert.notEqual(
            added,
            undefined,
            `Could not find link with label "${newLinkArb.label.trim()}" and url "${newLinkArb.url.trim()}" in the list`
          );

          // The added link must have a non-empty id
          assert.ok(
            added.id && added.id.length > 0,
            'Added link must have a non-empty id'
          );
        }
      ),
      { numRuns: 100 }
    );
  });

});

describe('Property 18 — Link list persistence round-trip', () => {

  beforeEach(() => {
    localStorageMock.clear();
  });

  it('loadLinks() returns structurally equivalent array after saveLinks(links)', () => {
    fc.assert(
      fc.property(
        fc.array(linkArb, { maxLength: 20 }),
        (originalLinks) => {
          localStorageMock.clear();

          saveLinks(originalLinks);
          const loaded = loadLinks();

          // Must have same length
          assert.equal(
            loaded.length,
            originalLinks.length,
            `Expected ${originalLinks.length} links but got ${loaded.length}`
          );

          // Every original link must be present in the loaded result (by id)
          // Note: loadLinks() returns items as-is from storage (no trimming on load).
          // The `label.trim()` and `url.trim()` normalization happens at addLink(),
          // not at loadLinks(). So we compare against the original stored values.
          for (const original of originalLinks) {
            const match = loaded.find(l => l.id === original.id);
            assert.notEqual(
              match,
              undefined,
              `Link with id "${original.id}" not found after round-trip`
            );
            assert.equal(
              match.label,
              original.label,
              `Label mismatch for link ${original.id}: expected "${original.label}" but got "${match.label}"`
            );
            assert.equal(
              match.url,
              original.url,
              `URL mismatch for link ${original.id}: expected "${original.url}" but got "${match.url}"`
            );
          }
        }
      ),
      { numRuns: 100 }
    );
  });

});
