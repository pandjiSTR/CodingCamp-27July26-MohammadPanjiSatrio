/**
 * Unit tests for formatTime / formatDate edge cases
 * Requirements: 1.7
 *
 * Verifies that formatTime() and formatDate() catch internal TypeErrors
 * (caused by null or non-Date arguments) and return the documented fallback
 * strings instead of propagating the exception.
 *
 * Run with: node --test tests/greeting-edge-cases.test.js
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

// ---------------------------------------------------------------------------
// Inline pure functions from js/app.js
// ---------------------------------------------------------------------------

/**
 * Zero-pad a number to at least 2 digits.
 * @param {number} n
 * @returns {string}
 */
function zeroPad(n) {
  return String(n).padStart(2, '0');
}

/**
 * Format a Date object as "HH:MM:SS" with zero-padding.
 * Returns "--:--:--" on any thrown error.
 * @param {Date} date
 * @returns {string}
 */
function formatTime(date) {
  try {
    const h = date.getHours();
    const m = date.getMinutes();
    const s = date.getSeconds();
    return zeroPad(h) + ':' + zeroPad(m) + ':' + zeroPad(s);
  } catch (err) {
    console.warn('[GreetingWidget] formatTime() error:', err);
    return '--:--:--';
  }
}

/**
 * Format a Date object as "DayName, DD MonthName YYYY".
 * Returns "---" on any thrown error.
 * @param {Date} date
 * @returns {string}
 */
function formatDate(date) {
  try {
    return date.toLocaleDateString('en-GB', {
      weekday: 'long',
      day:     '2-digit',
      month:   'long',
      year:    'numeric',
    });
  } catch (err) {
    console.warn('[GreetingWidget] formatDate() error:', err);
    return '---';
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('formatTime — edge cases (Req 1.7)', () => {

  test('formatTime(null) returns "--:--:--" without throwing', () => {
    // null.getHours() throws TypeError — the try/catch should catch it
    let result;
    assert.doesNotThrow(() => {
      result = formatTime(null);
    });
    assert.equal(result, '--:--:--');
  });

  test('formatTime({}) returns "--:--:--" without throwing', () => {
    // {}.getHours is not a function — the try/catch should catch it
    let result;
    assert.doesNotThrow(() => {
      result = formatTime({});
    });
    assert.equal(result, '--:--:--');
  });

});

describe('formatDate — edge cases (Req 1.7)', () => {

  test('formatDate(null) returns "---" without throwing', () => {
    // null.toLocaleDateString() throws TypeError — the try/catch should catch it
    let result;
    assert.doesNotThrow(() => {
      result = formatDate(null);
    });
    assert.equal(result, '---');
  });

  test('formatDate({}) returns "---" without throwing', () => {
    // {}.toLocaleDateString is not a function — the try/catch should catch it
    let result;
    assert.doesNotThrow(() => {
      result = formatDate({});
    });
    assert.equal(result, '---');
  });

});
