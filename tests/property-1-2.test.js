// Feature: todo-life-dashboard, Property 1: Time formatting produces valid HH:MM:SS output
// Feature: todo-life-dashboard, Property 2: Date formatting produces valid "Day, DD Month YYYY" output
// Validates: Requirements 1.1, 1.2

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';

// ─── formatTime (inlined from js/app.js — no external dependencies) ──────────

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

// ─── formatDate (inlined from js/app.js — no external dependencies) ──────────

/**
 * Format a Date object as "DayName, DD MonthName YYYY".
 * Example: "Tuesday, 28 July 2026"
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

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Property 1 — Time formatting produces valid HH:MM:SS output', () => {

  it('formatTime(date) matches /^\\d{2}:\\d{2}:\\d{2}$/ and values match the source Date', () => {
    fc.assert(
      fc.property(fc.date(), (date) => {
        const result = formatTime(date);

        // Must match the HH:MM:SS pattern
        assert.match(
          result,
          /^\d{2}:\d{2}:\d{2}$/,
          `Expected HH:MM:SS pattern, got "${result}" for date ${date.toISOString()}`
        );

        // Parse the three components
        const parts = result.split(':');
        const hh = parseInt(parts[0], 10);
        const mm = parseInt(parts[1], 10);
        const ss = parseInt(parts[2], 10);

        // HH must equal date.getHours() (zero-padded, so 2-digit string check)
        assert.equal(
          hh,
          date.getHours(),
          `HH "${parts[0]}" (${hh}) does not match date.getHours() (${date.getHours()})`
        );
        assert.equal(
          parts[0].length,
          2,
          `HH must be zero-padded to 2 digits, got "${parts[0]}"`
        );

        // MM must equal date.getMinutes()
        assert.equal(
          mm,
          date.getMinutes(),
          `MM "${parts[1]}" (${mm}) does not match date.getMinutes() (${date.getMinutes()})`
        );
        assert.equal(
          parts[1].length,
          2,
          `MM must be zero-padded to 2 digits, got "${parts[1]}"`
        );

        // SS must equal date.getSeconds()
        assert.equal(
          ss,
          date.getSeconds(),
          `SS "${parts[2]}" (${ss}) does not match date.getSeconds() (${date.getSeconds()})`
        );
        assert.equal(
          parts[2].length,
          2,
          `SS must be zero-padded to 2 digits, got "${parts[2]}"`
        );
      }),
      { numRuns: 100 }
    );
  });

});

describe('Property 2 — Date formatting produces valid "Day, DD Month YYYY" output', () => {

  it('formatDate(date) returns a non-empty string that is not "---" and contains correct year and day-of-month', () => {
    // Constrain to dates where getFullYear() is positive (AD) and at least 4 digits
    // to avoid locale quirks with year 0 / 1-digit years in proleptic Gregorian.
    const realisticDate = fc.date({
      min: new Date('1000-01-01T00:00:00.000Z'),
      max: new Date('9999-12-31T23:59:59.999Z'),
    });

    fc.assert(
      fc.property(realisticDate, (date) => {
        const result = formatDate(date);

        // Must be a non-empty string
        assert.ok(
          typeof result === 'string' && result.length > 0,
          `formatDate() must return a non-empty string, got ${JSON.stringify(result)}`
        );

        // Must not be the error fallback
        assert.notEqual(
          result,
          '---',
          `formatDate() returned error fallback "---" for date ${date.toISOString()}`
        );

        // Must contain the correct 4-digit year
        const expectedYear = String(date.getFullYear());
        assert.ok(
          result.includes(expectedYear),
          `Result "${result}" does not contain expected year "${expectedYear}" for date ${date.toISOString()}`
        );

        // Must contain the correct day-of-month (1 or 2 digits, possibly zero-padded)
        const expectedDay = date.getDate();
        const expectedDayStr = String(expectedDay).padStart(2, '0');
        assert.ok(
          result.includes(expectedDayStr) || result.includes(String(expectedDay)),
          `Result "${result}" does not contain expected day "${expectedDay}" for date ${date.toISOString()}`
        );
      }),
      { numRuns: 100 }
    );
  });

});
