// Feature: todo-life-dashboard, Property 7: Timer reset always restores display to current duration
// Feature: todo-life-dashboard, Property 8: Timer start and stop are idempotent on their respective active states
// Validates: Requirements 3.5, 3.7, 3.8

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';

// ─── Mock localStorage for Node.js ───────────────────────────────────────────

class MockLocalStorage {
  constructor() {
    this._store = {};
  }
  getItem(key) {
    return Object.prototype.hasOwnProperty.call(this._store, key)
      ? this._store[key]
      : null;
  }
  setItem(key, value) {
    this._store[key] = String(value);
  }
  removeItem(key) {
    delete this._store[key];
  }
  clear() {
    this._store = {};
  }
}

const mockStorage = new MockLocalStorage();
global.localStorage = mockStorage;

// ─── Mock document.getElementById (TimerWidget reads DOM elements) ───────────

global.document = {
  getElementById: function (_id) {
    return {
      setAttribute: function () {},
      get textContent() { return ''; },
      set textContent(_v) {},
      addEventListener: function () {},
    };
  },
  addEventListener: function () {},
};

// ─── Stub setInterval / clearInterval (avoid real timers) ────────────────────

global.setInterval = function (_fn, _ms) {
  // Return a non-null stub interval ID so clearInterval can detect it
  return Symbol('stubInterval');
};
global.clearInterval = function (_id) {
  // no-op stub
};

// ─── Mock window.AudioContext as undefined (playBeep fails silently) ──────────

global.window = {
  AudioContext: undefined,
  webkitAudioContext: undefined,
};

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

// ─── formatTimer (inlined from js/app.js) ────────────────────────────────────

function formatTimer(totalSeconds) {
  const mm = Math.floor(totalSeconds / 60);
  const ss = totalSeconds % 60;
  const paddedMM = String(mm).padStart(2, '0');
  const paddedSS = String(ss).padStart(2, '0');
  return paddedMM + ':' + paddedSS;
}

// ─── loadDuration (inlined from js/app.js) ───────────────────────────────────

function loadDuration() {
  const stored = StorageService.get(STORAGE_KEYS.TIMER_DURATION, null);
  if (typeof stored === 'number' && stored >= 1 && stored <= 120) {
    return stored * 60;
  }
  return 1500;
}

// ─── setDuration standalone (inlined from js/app.js — pre-TimerWidget path) ──

function setDurationToStorage(minutes) {
  if (minutes < 1 || minutes > 120) return;
  StorageService.set(STORAGE_KEYS.TIMER_DURATION, minutes);
}

// ─── TimerWidget factory ─────────────────────────────────────────────────────
// Re-created for each test run to guarantee a clean, independent state.
// Mirrors the TimerWidget IIFE in js/app.js (state machine + public API).

function createTimerWidget() {
  const STATE = Object.freeze({ IDLE: 'IDLE', RUNNING: 'RUNNING', PAUSED: 'PAUSED' });

  let state            = STATE.IDLE;
  let currentDuration  = loadDuration();   // seconds; reads from localStorage
  let remainingSeconds = currentDuration;
  let intervalId       = null;

  // Web Audio API not available in Node — playBeep always fails silently
  function playBeep() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
    } catch (err) {
      // silent
    }
  }

  function updateDisplay() {
    const el = document.getElementById('timer-display');
    if (el) {
      el.textContent = formatTimer(remainingSeconds);
    }
  }

  function onComplete() {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
    state = STATE.IDLE;
    playBeep();
  }

  function tick() {
    remainingSeconds -= 1;
    updateDisplay();
    if (remainingSeconds <= 0) {
      remainingSeconds = 0;
      onComplete();
    }
  }

  function start() {
    if (state === STATE.RUNNING) return;   // idempotent guard (Req 3.7)
    state      = STATE.RUNNING;
    intervalId = setInterval(tick, 1000);
  }

  function stop() {
    if (state !== STATE.RUNNING) return;   // idempotent guard (Req 3.8)
    state = STATE.PAUSED;
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  function reset() {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
    currentDuration  = loadDuration();   // re-read in case setDuration changed it
    remainingSeconds = currentDuration;
    state            = STATE.IDLE;
    updateDisplay();
  }

  function getState() { return state; }
  function getRemainingSeconds() { return remainingSeconds; }

  return { start, stop, reset, getState, getRemainingSeconds };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Property 7 — Timer reset always restores display to current duration', () => {

  it(
    'reset() sets remainingSeconds === currentDuration * 60 and state === IDLE ' +
    'for any initial state (IDLE/RUNNING/PAUSED) and any valid duration (1–120 min)',
    () => {
      fc.assert(
        fc.property(
          fc.constantFrom('IDLE', 'RUNNING', 'PAUSED'),
          fc.integer({ min: 1, max: 120 }),
          (initialState, minutes) => {
            // Persist duration so loadDuration() picks it up inside reset()
            mockStorage.clear();
            setDurationToStorage(minutes);

            // Create a fresh TimerWidget (reads the just-stored duration)
            const timer = createTimerWidget();

            // Transition to the required initial state
            if (initialState === 'RUNNING') {
              timer.start();
            } else if (initialState === 'PAUSED') {
              timer.start();
              timer.stop();
            }
            // IDLE is the default — no transition needed

            // Act
            timer.reset();

            // Assert: remainingSeconds must equal the stored duration in seconds
            assert.equal(
              timer.getRemainingSeconds(),
              minutes * 60,
              `After reset() from ${initialState} with ${minutes} min: ` +
              `remainingSeconds=${timer.getRemainingSeconds()}, expected=${minutes * 60}`
            );

            // Assert: state must be IDLE
            assert.equal(
              timer.getState(),
              'IDLE',
              `After reset() from ${initialState}: state="${timer.getState()}", expected "IDLE"`
            );
          }
        ),
        { numRuns: 100 }
      );
    }
  );

  it('reset() concrete examples: from RUNNING with 25 min → remainingSeconds=1500, state=IDLE', () => {
    mockStorage.clear();
    setDurationToStorage(25);
    const timer = createTimerWidget();
    timer.start();
    timer.reset();
    assert.equal(timer.getRemainingSeconds(), 1500);
    assert.equal(timer.getState(), 'IDLE');
  });

  it('reset() concrete examples: from PAUSED with 1 min → remainingSeconds=60, state=IDLE', () => {
    mockStorage.clear();
    setDurationToStorage(1);
    const timer = createTimerWidget();
    timer.start();
    timer.stop();
    timer.reset();
    assert.equal(timer.getRemainingSeconds(), 60);
    assert.equal(timer.getState(), 'IDLE');
  });

});

describe('Property 8 — Timer start and stop are idempotent on their respective active states', () => {

  it(
    'start() on RUNNING leaves state=RUNNING and remainingSeconds unchanged; ' +
    'stop() on IDLE or PAUSED leaves state and remainingSeconds unchanged',
    () => {
      fc.assert(
        fc.property(
          fc.constantFrom('IDLE', 'RUNNING', 'PAUSED'),
          (initialState) => {
            mockStorage.clear();
            setDurationToStorage(25);   // fixed 25-min duration for simplicity

            const timer = createTimerWidget();

            // Transition to the required initial state
            if (initialState === 'RUNNING') {
              timer.start();
            } else if (initialState === 'PAUSED') {
              timer.start();
              timer.stop();
            }
            // IDLE is the default

            const stateBefore     = timer.getState();
            const remainingBefore = timer.getRemainingSeconds();

            if (initialState === 'RUNNING') {
              // Calling start() again on a RUNNING timer must be a no-op
              timer.start();
              assert.equal(
                timer.getState(),
                stateBefore,
                `start() on RUNNING changed state from "${stateBefore}" to "${timer.getState()}"`
              );
              assert.equal(
                timer.getRemainingSeconds(),
                remainingBefore,
                `start() on RUNNING changed remainingSeconds from ${remainingBefore} to ${timer.getRemainingSeconds()}`
              );
            } else {
              // Calling stop() on IDLE or PAUSED must be a no-op
              timer.stop();
              assert.equal(
                timer.getState(),
                stateBefore,
                `stop() on ${initialState} changed state from "${stateBefore}" to "${timer.getState()}"`
              );
              assert.equal(
                timer.getRemainingSeconds(),
                remainingBefore,
                `stop() on ${initialState} changed remainingSeconds from ${remainingBefore} to ${timer.getRemainingSeconds()}`
              );
            }
          }
        ),
        { numRuns: 100 }
      );
    }
  );

  it('start() on RUNNING is idempotent — concrete: state stays RUNNING', () => {
    mockStorage.clear();
    setDurationToStorage(25);
    const timer = createTimerWidget();
    timer.start();
    const remainingBefore = timer.getRemainingSeconds();
    timer.start();   // second start() — must be no-op
    assert.equal(timer.getState(), 'RUNNING');
    assert.equal(timer.getRemainingSeconds(), remainingBefore);
  });

  it('stop() on IDLE is idempotent — concrete: state stays IDLE', () => {
    mockStorage.clear();
    setDurationToStorage(25);
    const timer = createTimerWidget();
    // timer is IDLE by default
    const remainingBefore = timer.getRemainingSeconds();
    timer.stop();    // stop() on IDLE — must be no-op
    assert.equal(timer.getState(), 'IDLE');
    assert.equal(timer.getRemainingSeconds(), remainingBefore);
  });

  it('stop() on PAUSED is idempotent — concrete: state stays PAUSED', () => {
    mockStorage.clear();
    setDurationToStorage(25);
    const timer = createTimerWidget();
    timer.start();
    timer.stop();    // RUNNING → PAUSED
    const remainingBefore = timer.getRemainingSeconds();
    timer.stop();    // second stop() on PAUSED — must be no-op
    assert.equal(timer.getState(), 'PAUSED');
    assert.equal(timer.getRemainingSeconds(), remainingBefore);
  });

});
