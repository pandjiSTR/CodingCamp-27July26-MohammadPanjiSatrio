// Feature: todo-life-dashboard, TimerWidget unit tests
// Covers: loadDuration() fallback to 1500 on empty storage,
//         onComplete() transitions to IDLE and calls playBeep

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// ─── Mock localStorage ────────────────────────────────────────────────────────

const mockStore = new Map();

global.localStorage = {
  getItem(key) { return mockStore.has(key) ? mockStore.get(key) : null; },
  setItem(key, value) { mockStore.set(key, String(value)); },
  removeItem(key) { mockStore.delete(key); },
  clear() { mockStore.clear(); },
};

beforeEach(() => mockStore.clear());

// ─── Mock setInterval / clearInterval ─────────────────────────────────────────

let intervalCalls = [];
global.setInterval = function (fn, _ms) {
  intervalCalls.push(fn);
  return Symbol('stubInterval');
};
global.clearInterval = function (_id) {};

// ─── Mock window (AudioContext undefined in Node) ─────────────────────────────

let playBeepCalled = false;
global.window = {
  AudioContext: undefined,
  webkitAudioContext: undefined,
};

// ─── STORAGE_KEYS (inlined) ───────────────────────────────────────────────────

const STORAGE_KEYS = Object.freeze({
  THEME:          'tld_theme',
  NAME:           'tld_name',
  TIMER_DURATION: 'tld_timer_duration',
  TASKS:          'tld_tasks',
  SORT:           'tld_sort',
  LINKS:          'tld_links',
});

// ─── StorageService (inlined) ─────────────────────────────────────────────────

const StorageService = (function () {
  function get(key, defaultValue) {
    try { const raw = localStorage.getItem(key); if (raw === null) return defaultValue; return JSON.parse(raw); }
    catch (err) { return defaultValue; }
  }
  function set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) {
      if (err instanceof DOMException && (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED' || err.code === 22 || err.code === 1014))
        throw { type: 'StorageQuotaError', message: err.message, originalError: err };
    }
  }
  function remove(key) { try { localStorage.removeItem(key); } catch (err) {} }
  return { get, set, remove };
})();

// ─── formatTimer (inlined) ────────────────────────────────────────────────────

function formatTimer(totalSeconds) {
  var mm = Math.floor(totalSeconds / 60);
  var ss = totalSeconds % 60;
  return String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
}

// ─── loadDuration (inlined) ───────────────────────────────────────────────────

function loadDuration() {
  var stored = StorageService.get(STORAGE_KEYS.TIMER_DURATION, null);
  if (typeof stored === 'number' && stored >= 1 && stored <= 120) {
    return stored * 60;
  }
  return 1500;
}

// ─── TimerWidget factory (inlined from js/app.js, exposes tick + playBeep for testing) ─

function createTimerWidget() {
  var STATE = Object.freeze({ IDLE: 'IDLE', RUNNING: 'RUNNING', PAUSED: 'PAUSED' });

  var state            = STATE.IDLE;
  var currentDuration  = loadDuration();
  var remainingSeconds = currentDuration;
  var intervalId       = null;

  function playBeep() {
    playBeepCalled = true;
    try {
      var AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
    } catch (err) {}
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
    if (remainingSeconds <= 0) {
      remainingSeconds = 0;
      onComplete();
    }
  }

  function start() {
    if (state === STATE.RUNNING) return;
    state = STATE.RUNNING;
    intervalId = setInterval(tick, 1000);
  }

  function stop() {
    if (state !== STATE.RUNNING) return;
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
    currentDuration  = loadDuration();
    remainingSeconds = currentDuration;
    state = STATE.IDLE;
  }

  function getState() { return state; }
  function getRemainingSeconds() { return remainingSeconds; }
  function forceRemainingSeconds(n) { remainingSeconds = n; }

  return {
    start, stop, reset,
    getState, getRemainingSeconds,
    tick, onComplete, playBeep,
    forceRemainingSeconds,
    STATE,
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('TimerWidget — unit tests', () => {

  // Test 3 from design.md: Timer initialized without saved duration → display shows 25:00
  describe('loadDuration() defaults to 1500 when no duration saved', () => {

    it('returns 1500 when timer_duration key is absent from localStorage', () => {
      mockStore.clear();
      assert.equal(loadDuration(), 1500, 'loadDuration() must return 1500 when no key exists');
    });

    it('returns 1500 when timer_duration is stored as 25', () => {
      StorageService.set(STORAGE_KEYS.TIMER_DURATION, 25);
      assert.equal(loadDuration(), 1500, 'loadDuration() must return 1500 (25 × 60)');
    });

    it('returns 1500 when stored value is non-numeric', () => {
      StorageService.set(STORAGE_KEYS.TIMER_DURATION, 'abc');
      assert.equal(loadDuration(), 1500, 'loadDuration() must return 1500 for non-numeric stored value');
    });

    it('returns 1500 when stored value is out of range (0)', () => {
      StorageService.set(STORAGE_KEYS.TIMER_DURATION, 0);
      assert.equal(loadDuration(), 1500, 'loadDuration() must return 1500 for value < 1');
    });

    it('returns 1500 when stored value is out of range (121)', () => {
      StorageService.set(STORAGE_KEYS.TIMER_DURATION, 121);
      assert.equal(loadDuration(), 1500, 'loadDuration() must return 1500 for value > 120');
    });

  });

  // Test 4 from design.md: Timer reaches 00:00 → playBeep(), state transitions to IDLE
  describe('onComplete — timer reaching zero', () => {

    it('onComplete transitions state to IDLE', () => {
      var timer = createTimerWidget();
      timer.start();
      timer.forceRemainingSeconds(1);
      timer.tick();
      assert.equal(timer.getState(), timer.STATE.IDLE,
        'State must be IDLE after tick that reaches 0');
    });

    it('onComplete calls playBeep() when timer reaches 0', () => {
      playBeepCalled = false;
      var timer = createTimerWidget();
      timer.start();
      timer.forceRemainingSeconds(1);
      timer.tick();
      assert.equal(playBeepCalled, true,
        'playBeep() must be called when timer reaches 0');
    });

    it('onComplete sets remainingSeconds to 0', () => {
      var timer = createTimerWidget();
      timer.start();
      timer.forceRemainingSeconds(0);
      timer.tick();
      assert.equal(timer.getRemainingSeconds(), 0,
        'remainingSeconds must be 0 after onComplete');
    });

    it('onComplete is not called before remainingSeconds reaches 0', () => {
      playBeepCalled = false;
      var timer = createTimerWidget();
      timer.start();
      timer.forceRemainingSeconds(5);
      timer.tick();
      assert.equal(playBeepCalled, false,
        'playBeep() must NOT be called when remaining > 0');
    });

  });

});
