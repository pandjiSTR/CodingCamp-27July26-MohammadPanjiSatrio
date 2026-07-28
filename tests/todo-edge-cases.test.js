// Feature: todo-life-dashboard, Edge cases for TodoWidget
// Validates: Requirements 5.2, 5.3, 5.5, 5.10, 5.11, 6.1, 6.3, 7.5, 10.3

import { describe, test, beforeEach } from 'node:test';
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

// ─── Helper: generateId (UUID v4) ────────────────────────────────────────────

function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

// ─── TodoWidget functions (inlined from spec — no import from app.js) ────────

function loadTasks() {
  const raw = StorageService.get(STORAGE_KEYS.TASKS, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter(t =>
    t && typeof t.id === 'string' && t.id.length > 0 &&
    typeof t.text === 'string' && t.text.length > 0 && t.text.length <= 200 &&
    typeof t.completed === 'boolean' &&
    typeof t.createdAt === 'number' && isFinite(t.createdAt)
  );
}

function saveTasks(tasks) {
  StorageService.set(STORAGE_KEYS.TASKS, tasks);
}

function normalizeText(str) {
  return String(str).trim().toLowerCase();
}

function isDuplicate(text, excludeId, tasks) {
  const normalized = normalizeText(text);
  return tasks.some(t => t.id !== excludeId && normalizeText(t.text) === normalized);
}

function addTask(text) {
  const trimmed = String(text).trim();
  if (trimmed === '' || trimmed.length > 200) {
    return { valid: false, error: 'Invalid task' };
  }

  const tasks = loadTasks();
  if (isDuplicate(trimmed, undefined, tasks)) {
    return { valid: false, error: 'A task with this name already exists.' };
  }

  const newTask = {
    id: generateId(),
    text: trimmed,
    completed: false,
    createdAt: Date.now(),
  };

  tasks.unshift(newTask);
  saveTasks(tasks);
  return { valid: true, task: newTask };
}

function editTask(id, newText) {
  const trimmed = String(newText).trim();
  if (trimmed === '' || trimmed.length > 200) {
    return { valid: false, error: 'Invalid task' };
  }

  const tasks = loadTasks();
  if (isDuplicate(trimmed, id, tasks)) {
    return { valid: false, error: 'A task with this name already exists.' };
  }

  const task = tasks.find(t => t.id === id);
  if (!task) return { valid: false, error: 'Task not found' };

  task.text = trimmed;
  saveTasks(tasks);
  return { valid: true };
}

function loadSort() {
  const val = StorageService.get(STORAGE_KEYS.SORT, 'default');
  return ['default', 'alpha', 'completed-last'].includes(val) ? val : 'default';
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('TodoWidget — edge cases', () => {

  beforeEach(() => {
    localStorageMock.clear();
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Edge case 1: Whitespace-only task text → rejected as empty
  // ─────────────────────────────────────────────────────────────────────────────
  test('addTask("  ") with whitespace-only text is rejected as invalid', () => {
    const result = addTask('  ');
    assert.equal(result.valid, false, 'addTask with whitespace-only should return valid: false');
    assert.equal(result.error, 'Invalid task');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Edge case 2: Task with leading/trailing whitespace → trimmed duplicate detection
  // ─────────────────────────────────────────────────────────────────────────────
  test('addTask("  hello  ") is detected as duplicate of existing task "hello"', () => {
    // Add the base task first
    const addResult = addTask('hello');
    assert.equal(addResult.valid, true, 'addTask("hello") should succeed');

    // Now try adding with surrounding whitespace
    const dupResult = addTask('  hello  ');
    assert.equal(dupResult.valid, false, 'addTask("  hello  ") should be rejected as duplicate');
    assert.equal(
      dupResult.error,
      'A task with this name already exists.',
      'Error should indicate duplicate'
    );

    // Verify only one task exists
    const tasks = loadTasks();
    assert.equal(tasks.length, 1, 'Only one task should exist');
    assert.equal(tasks[0].text, 'hello', 'Original task text should remain "hello"');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Edge case 3: Task text length boundary — exactly 200 chars accepted, 201 rejected
  // ─────────────────────────────────────────────────────────────────────────────
  test('addTask with text exactly 200 characters is accepted', () => {
    const text200 = 'a'.repeat(200);
    const result = addTask(text200);
    assert.equal(result.valid, true, 'addTask with 200-char text should succeed');
    assert.ok(result.task, 'Result should contain the new task object');
    assert.equal(result.task.text, text200, 'Task text should be the original 200-char string');
  });

  test('addTask with text of 201 characters is rejected', () => {
    const text201 = 'a'.repeat(201);
    const result = addTask(text201);
    assert.equal(result.valid, false, 'addTask with 201-char text should return valid: false');
    assert.equal(result.error, 'Invalid task');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Edge case 4: loadTasks with mixed valid/invalid items → valid ones returned
  // ─────────────────────────────────────────────────────────────────────────────
  test('loadTasks() drops invalid items and returns only valid ones', () => {
    const validTask = {
      id: 'valid-1',
      text: 'Valid task',
      completed: false,
      createdAt: 1000,
    };

    const invalidTasks = [
      null,
      { id: '', text: 'empty-id', completed: false, createdAt: 2000 },        // empty id
      { id: 'no-text', text: '', completed: false, createdAt: 3000 },          // empty text
      { id: 'long-text', text: 'x'.repeat(201), completed: false, createdAt: 4000 }, // text too long
      { id: 'no-completed', text: 'hello', createdAt: 5000 },                  // missing completed
      { id: 'bad-created', text: 'hello', completed: false, createdAt: NaN },  // NaN createdAt
      { id: 'str-created', text: 'hello', completed: false, createdAt: '100' },// string createdAt
      'just a string',
      42,
    ];

    // Store mixed array directly via StorageService
    StorageService.set(STORAGE_KEYS.TASKS, [validTask, ...invalidTasks]);

    const loaded = loadTasks();

    assert.equal(loaded.length, 1, 'Only one valid task should survive the filter');
    assert.equal(loaded[0].id, 'valid-1', 'Valid task id should be preserved');
    assert.equal(loaded[0].text, 'Valid task', 'Valid task text should be preserved');
    assert.equal(loaded[0].completed, false, 'Valid task completed should be preserved');
    assert.equal(loaded[0].createdAt, 1000, 'Valid task createdAt should be preserved');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Edge case 5: loadSort with unrecognized option "newest" → returns "default"
  // ─────────────────────────────────────────────────────────────────────────────
  test('loadSort() with "newest" stored in localStorage returns "default"', () => {
    StorageService.set(STORAGE_KEYS.SORT, 'newest');
    const sortOption = loadSort();
    assert.equal(sortOption, 'default', 'loadSort() should return "default" for unrecognized "newest"');
  });
});
