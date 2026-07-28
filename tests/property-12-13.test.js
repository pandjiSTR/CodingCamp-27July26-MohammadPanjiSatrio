// Feature: todo-life-dashboard, Property 12: Toggle complete is its own inverse
// Feature: todo-life-dashboard, Property 13: Deleting a task removes it from the list
// Validates: Requirements 5.6, 5.8, 5.9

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

function toggleComplete(id) {
  const tasks = loadTasks();
  const task = tasks.find(t => t.id === id);
  if (task) {
    task.completed = !task.completed;
    saveTasks(tasks);
  }
  return task;
}

function deleteTask(id) {
  const tasks = loadTasks();
  const filtered = tasks.filter(t => t.id !== id);
  saveTasks(filtered);
  return filtered;
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Property 12 — Toggle complete is its own inverse', () => {

  beforeEach(() => {
    localStorageMock.clear();
  });

  it('toggleComplete(id) called twice returns the task to its original completed value', () => {
    fc.assert(
      fc.property(
        taskArb,
        (task) => {
          localStorageMock.clear();

          // Save the task
          saveTasks([task]);

          // Record original completed value
          const originalCompleted = task.completed;

          // Toggle twice
          toggleComplete(task.id);
          toggleComplete(task.id);

          // Reload and check
          const tasks = loadTasks();
          const reloadedTask = tasks.find(t => t.id === task.id);

          assert.ok(reloadedTask, 'Task should still exist after two toggles');
          assert.equal(
            reloadedTask.completed,
            originalCompleted,
            `After two toggles, completed should be ${originalCompleted} but got ${reloadedTask.completed}`
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('Property 13 — Deleting a task removes it from the list', () => {

  beforeEach(() => {
    localStorageMock.clear();
  });

  it('deleteTask(T.id) results in a task list with no entry matching T.id', () => {
    fc.assert(
      fc.property(
        fc.array(taskArb, { minLength: 1 }),
        (tasks) => {
          localStorageMock.clear();

          saveTasks(tasks);

          // Pick a task to delete (use the last one for determinism within a single iteration)
          const T = tasks[tasks.length - 1];

          deleteTask(T.id);

          const remaining = loadTasks();

          const match = remaining.find(t => t.id === T.id);
          assert.equal(
            match,
            undefined,
            `Task with id "${T.id}" should not exist in the list after deleteTask()`
          );

          // Verify the count decreased by exactly 1
          assert.equal(
            remaining.length,
            tasks.length - 1,
            `Task count should decrease by 1 (from ${tasks.length} to ${tasks.length - 1}) but got ${remaining.length}`
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});
