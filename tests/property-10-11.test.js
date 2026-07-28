// Feature: todo-life-dashboard, Property 10: Adding a valid task grows the task list and places it first
// Feature: todo-life-dashboard, Property 11: Task list persistence round-trip
// Validates: Requirements 5.2, 5.10, 5.11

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

// ─── Task Arbitrary ──────────────────────────────────────────────────────────

const taskArb = fc.record({
  id: fc.string({ minLength: 1 }),
  text: fc.string({ minLength: 1, maxLength: 200 }).filter(s => s.trim().length > 0),
  completed: fc.boolean(),
  createdAt: fc.integer({ min: 0 }),
});

// ─── Helper: generateId (UUID v4, inlined from spec) ─────────────────────────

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
  // Validation rules from design.md: id non-empty string, text 1-200 non-empty, completed bool, createdAt finite number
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

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Property 10 — Adding a valid task grows the task list and places it first', () => {

  beforeEach(() => {
    localStorageMock.clear();
  });

  it('addTask(text) results in length n+1 with task at index 0 matching trimmed input with completed === false', () => {
    fc.assert(
      fc.property(
        fc.array(taskArb),
        fc.string({ minLength: 1, maxLength: 200 }).filter(s => s.trim().length > 0),
        (existingTasks, text) => {
          localStorageMock.clear();

          const trimmed = text.trim();

          // Seed existing tasks through the proper load/save cycle to validate them
          if (existingTasks.length > 0) {
            saveTasks(existingTasks);
          }
          const tasks = loadTasks();

          // Precondition: text must not be a case-insensitive duplicate of any existing task
          if (isDuplicate(trimmed, undefined, tasks)) {
            return; // skip — property only holds for non-duplicate text
          }

          const n = tasks.length;

          const result = addTask(text);

          assert.equal(
            result.valid,
            true,
            `addTask("${text}") should succeed for non-duplicate text`
          );

          const updatedTasks = loadTasks();

          assert.equal(
            updatedTasks.length,
            n + 1,
            `Task list length should be ${n + 1} but got ${updatedTasks.length}`
          );

          assert.equal(
            updatedTasks[0].text,
            trimmed,
            `Task at index 0 should have text "${trimmed}" but got "${updatedTasks[0].text}"`
          );

          assert.equal(
            updatedTasks[0].completed,
            false,
            `Task at index 0 should have completed === false but got ${updatedTasks[0].completed}`
          );

          // Verify the new task has valid id and createdAt
          assert.ok(
            typeof updatedTasks[0].id === 'string' && updatedTasks[0].id.length > 0,
            'New task must have a non-empty id'
          );
          assert.ok(
            typeof updatedTasks[0].createdAt === 'number' && isFinite(updatedTasks[0].createdAt),
            'New task must have a finite createdAt'
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('Property 11 — Task list persistence round-trip', () => {

  beforeEach(() => {
    localStorageMock.clear();
  });

  it('loadTasks() returns structurally equivalent array after saveTasks(tasks)', () => {
    fc.assert(
      fc.property(
        fc.array(taskArb, { maxLength: 50 }),
        (tasks) => {
          localStorageMock.clear();

          saveTasks(tasks);
          const loaded = loadTasks();

          // Every valid task must survive the round-trip
          assert.equal(
            loaded.length,
            tasks.length,
            `Loaded task count (${loaded.length}) should equal saved task count (${tasks.length})`
          );

          for (let i = 0; i < tasks.length; i++) {
            assert.equal(loaded[i].id,        tasks[i].id,        `Task ${i}: id mismatch`);
            assert.equal(loaded[i].text,      tasks[i].text,      `Task ${i}: text mismatch`);
            assert.equal(loaded[i].completed, tasks[i].completed, `Task ${i}: completed mismatch`);
            assert.equal(loaded[i].createdAt, tasks[i].createdAt, `Task ${i}: createdAt mismatch`);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
