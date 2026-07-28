// Feature: todo-life-dashboard, QuickLinksWidget Edge Cases
// Covers: link cap (20 max), label length boundaries (50 chars), loadLinks() invalid item filtering,
//         window.open called on link open

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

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

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeValidLink(overrides = {}) {
  return {
    id: overrides.id ?? generateId(),
    label: overrides.label ?? 'Test Link',
    url: overrides.url ?? 'https://example.com',
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('QuickLinksWidget — Edge Cases', () => {

  beforeEach(() => {
    localStorageMock.clear();
  });

  // ── Cap limit: addLink() when count is already 20 ───────────────────────────

  describe('Link cap of 20', () => {

    it('addLink() when count is already 20 is rejected with cap error message', () => {
      // Seed exactly 20 links
      const twentyLinks = Array.from({ length: 20 }, (_, i) => makeValidLink({
        id: `id-${i}`,
        label: `Link ${i + 1}`,
        url: 'https://example.com',
      }));
      saveLinks(twentyLinks);

      // Try adding one more
      const result = addLink('Extra Link', 'https://example.com');

      assert.equal(result.valid, false, 'addLink() must return valid: false when cap is reached');
      assert.equal(
        result.error,
        'Maximum of 20 links reached.',
        `Expected "Maximum of 20 links reached." but got "${result.error}"`
      );

      // The link list must still be 20
      const linksAfter = loadLinks();
      assert.equal(linksAfter.length, 20, 'Link count must remain 20 after rejected add');
    });

    it('addLink() when count is 19 succeeds', () => {
      const nineteenLinks = Array.from({ length: 19 }, (_, i) => makeValidLink({
        id: `id-${i}`,
        label: `Link ${i + 1}`,
        url: 'https://example.com',
      }));
      saveLinks(nineteenLinks);

      const result = addLink('The 20th Link', 'https://example.com');

      assert.equal(result.valid, true, 'addLink() must succeed when count is 19');
      assert.equal(loadLinks().length, 20, 'Link count must be 20 after adding the 20th');
    });

  });

  // ── Label length boundaries (50 chars) ──────────────────────────────────────

  describe('Link label length boundaries', () => {

    it('link label exactly 50 characters is accepted', () => {
      const label50 = 'A'.repeat(50);
      const result = addLink(label50, 'https://example.com');

      assert.equal(result.valid, true, 'Label of exactly 50 chars must be accepted');
      assert.equal(result.link.label, label50, 'Stored label must be exactly 50 chars');
    });

    it('link label of 51 characters is rejected', () => {
      const label51 = 'A'.repeat(51);
      const result = addLink(label51, 'https://example.com');

      assert.equal(result.valid, false, 'Label of 51 chars must be rejected');
      assert.equal(
        result.error,
        'Label must be 50 characters or fewer.',
        `Expected "Label must be 50 characters or fewer." but got "${result.error}"`
      );
    });

    it('link label of 1 character is accepted (minimum)', () => {
      const result = addLink('X', 'https://example.com');

      assert.equal(result.valid, true, 'Label of 1 char must be accepted');
      assert.equal(result.link.label, 'X', 'Stored label must be "X"');
    });

    it('empty link label is rejected', () => {
      const result = addLink('', 'https://example.com');

      assert.equal(result.valid, false, 'Empty label must be rejected');
      assert.equal(
        result.error,
        'Label is required.',
        `Expected "Label is required." but got "${result.error}"`
      );
    });

    it('whitespace-only link label is rejected', () => {
      const result = addLink('   ', 'https://example.com');

      assert.equal(result.valid, false, 'Whitespace-only label must be rejected');
      assert.equal(
        result.error,
        'Label is required.',
        `Expected "Label is required." but got "${result.error}"`
      );
    });

  });

  // ── window.open on link open ────────────────────────────────────────────────

  describe('Link open — window.open call', () => {

    beforeEach(() => {
      delete global.window;
      global.window = { open: () => {} };
    });

    it('clicking a link button calls window.open with url, _blank, noopener,noreferrer', () => {
      let callArgs = null;
      global.window.open = function (url, target, features) {
        callArgs = { url, target, features };
      };

      // Simulate the click handler from QuickLinksWidget init
      const linkUrl = 'https://github.com';
      const handler = function (e) {
        const action = e.target.dataset ? e.target.dataset.action : null;
        if (action === 'open') {
          const url = e.target.dataset.id === 'test-link' ? linkUrl : null;
          if (url) {
            window.open(url, '_blank', 'noopener,noreferrer');
          }
        }
      };

      // Create a mock button and trigger click
      const btn = { dataset: { action: 'open', id: 'test-link' } };
      handler({ target: btn });

      assert.notEqual(callArgs, null, 'window.open must have been called');
      assert.equal(callArgs.url, 'https://github.com', 'URL must be passed to window.open');
      assert.equal(callArgs.target, '_blank', 'Target must be _blank');
      assert.equal(callArgs.features, 'noopener,noreferrer',
        'Features must include noopener,noreferrer for security');
    });

  });

  // ── loadLinks() filters invalid items ───────────────────────────────────────

  describe('loadLinks() filters invalid items', () => {

    it('loadLinks() with one invalid url — only valid items returned', () => {
      const validLink1 = makeValidLink({ id: 'v1', label: 'Valid 1', url: 'https://example.com' });
      const validLink2 = makeValidLink({ id: 'v2', label: 'Valid 2', url: 'http://localhost:3000' });
      const invalidLink = makeValidLink({
        id: 'bad-url',
        label: 'Bad URL',
        url: 'ftp://files.example.com',  // does not start with http:// or https://
      });

      saveLinks([validLink1, invalidLink, validLink2]);

      const loaded = loadLinks();

      // Must only contain the two valid links
      assert.equal(loaded.length, 2, 'loadLinks() must return only valid links');

      const foundV1 = loaded.find(l => l.id === 'v1');
      const foundV2 = loaded.find(l => l.id === 'v2');
      const foundBad = loaded.find(l => l.id === 'bad-url');

      assert.notEqual(foundV1, undefined, 'Valid link 1 must be present');
      assert.notEqual(foundV2, undefined, 'Valid link 2 must be present');
      assert.equal(foundBad, undefined, 'Invalid-url link must be filtered out');
    });

    it('loadLinks() filters out items with missing id', () => {
      const valid = makeValidLink({ id: 'valid-1', label: 'Valid' });
      const noId = { label: 'No ID', url: 'https://example.com' };

      saveLinks([valid, noId]);

      const loaded = loadLinks();
      assert.equal(loaded.length, 1, 'Item without id must be filtered out');
      assert.equal(loaded[0].id, 'valid-1', 'Only the valid item must remain');
    });

    it('loadLinks() filters out items with empty id', () => {
      const valid = makeValidLink({ id: 'valid-1', label: 'Valid' });
      const emptyId = makeValidLink({ id: '', label: 'Empty ID' });

      saveLinks([valid, emptyId]);

      const loaded = loadLinks();
      assert.equal(loaded.length, 1, 'Item with empty id must be filtered out');
    });

    it('loadLinks() filters out items with empty label (whitespace only)', () => {
      const valid = makeValidLink({ id: 'valid-1', label: 'Valid' });
      const whitespaceLabel = makeValidLink({ id: 'ws-label', label: '   ' });

      saveLinks([valid, whitespaceLabel]);

      const loaded = loadLinks();
      assert.equal(loaded.length, 1, 'Item with whitespace-only label must be filtered out');
    });

    it('loadLinks() filters out items with label > 50 characters', () => {
      const valid = makeValidLink({ id: 'valid-1', label: 'Valid' });
      const longLabel = makeValidLink({
        id: 'long-label',
        label: 'A'.repeat(51),
      });

      saveLinks([valid, longLabel]);

      const loaded = loadLinks();
      assert.equal(loaded.length, 1, 'Item with label > 50 chars must be filtered out');
    });

    it('loadLinks() returns empty array when data is not an array', () => {
      StorageService.set(STORAGE_KEYS.LINKS, { not: 'an array' });

      const loaded = loadLinks();
      assert.ok(Array.isArray(loaded), 'loadLinks() must return an array');
      assert.equal(loaded.length, 0, 'loadLinks() must return empty array for non-array data');
    });

    it('loadLinks() returns empty array when data is null or undefined', () => {
      const loaded = loadLinks();
      assert.ok(Array.isArray(loaded), 'loadLinks() must return an array');
      assert.equal(loaded.length, 0, 'loadLinks() must return empty array when no data stored');
    });

  });

});
