// Feature: todo-life-dashboard, Property 14: Duplicate detection is case- and whitespace-insensitive for both add and edit
// Validates: Requirements 6.1, 6.3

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

// ─── Case/Whitespace Variation Arbitrary ─────────────────────────────────────
// Generate a combination of prefix whitespace, case transform, and suffix whitespace

const caseTransformArb = fc.constantFrom(
  'lower',    // all lowercase
  'upper',    // all UPPERCASE
  'capital',  // First letter capital
  'swap',     // sWAP cASE
);

const wsChar = fc.constantFrom(' ', '\t');
const prefixWsArb = fc.stringOf(wsChar, { maxLength: 5 });
const suffixWsArb = fc.stringOf(wsChar, { maxLength: 5 });

/**
 * Apply a case transform to the given string.
 */
function applyCaseTransform(str, transform) {
  switch (transform) {
    case 'lower':   return str.toLowerCase();
    case 'upper':   return str.toUpperCase();
    case 'capital': return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
    case 'swap': {
      return str.split('').map(c => {
        const u = c.toUpperCase();
        return c === u ? c.toLowerCase() : u;
      }).join('');
    }
    default: return str;
  }
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Property 14 — Duplicate detection is case- and whitespace-insensitive', () => {

  beforeEach(() => {
    localStorageMock.clear();
  });

  it('addTask rejects any variant (case/whitespace) of an existing task text', () => {
    fc.assert(
      fc.property(
        taskArb,
        prefixWsArb,
        suffixWsArb,
        caseTransformArb,
        (baseTask, prefix, suffix, transform) => {
          localStorageMock.clear();

          // Save a task whose text will serve as the duplicate target
          saveTasks([baseTask]);

          // Generate a case/whitespace variant of the base text
          const cased = applyCaseTransform(baseTask.text, transform);
          const variedText = prefix + cased + suffix;

          // Precondition: the varied text must be a valid task input (non-empty, ≤200 chars after trim)
          const trimmed = variedText.trim();
          if (trimmed.length === 0 || trimmed.length > 200) {
            return; // skip — property only applies to valid text inputs
          }

          // Attempt to add the duplicate
          const result = addTask(variedText);

          assert.equal(
            result.valid,
            false,
            `addTask("${variedText}") should be rejected as duplicate of "${baseTask.text}" ` +
            `(transform: ${transform}, prefix: "${prefix}", suffix: "${suffix}")`
          );

          assert.equal(
            result.error,
            'A task with this name already exists.',
            `Error message should indicate duplicate for "${variedText}"`
          );

          // Verify the task list did NOT grow
          const tasksAfter = loadTasks();
          assert.equal(
            tasksAfter.length,
            1,
            'Task list length should not increase after rejected duplicate add'
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  it('editTask rejects setting another task text to a variant of an existing task', () => {
    fc.assert(
      fc.property(
        fc.array(taskArb, { minLength: 2, maxLength: 10 }),
        prefixWsArb,
        suffixWsArb,
        caseTransformArb,
        (tasks, prefix, suffix, transform) => {
          localStorageMock.clear();

          saveTasks(tasks);

          // Pick the first task's text as the duplicate target
          const targetText = tasks[0].text;
          // Pick the last task to edit
          const editTarget = tasks[tasks.length - 1];

          // Generate a case/whitespace variant of the target text
          const cased = applyCaseTransform(targetText, transform);
          const variedText = prefix + cased + suffix;

          // Precondition: valid input
          const trimmed = variedText.trim();
          if (trimmed.length === 0 || trimmed.length > 200) {
            return;
          }

          // Precondition: edit target must have a DIFFERENT id from the duplicate source
          if (editTarget.id === tasks[0].id) {
            return; // can't self-edit to a duplicate (that would be the same task)
          }

          const result = editTask(editTarget.id, variedText);

          assert.equal(
            result.valid,
            false,
            `editTask("${editTarget.id}", "${variedText}") should be rejected as duplicate of task "${tasks[0].text}" ` +
            `(transform: ${transform}, prefix: "${prefix}", suffix: "${suffix}")`
          );

          // Verify the edited task's text was NOT changed
          const tasksAfter = loadTasks();
          const editedTask = tasksAfter.find(t => t.id === editTarget.id);
          assert.equal(
            editedTask.text,
            editTarget.text,
            `Edited task text should remain "${editTarget.text}", not changed to "${variedText}"`
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});
