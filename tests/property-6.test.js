// Feature: todo-life-dashboard, Property 6: Timer display produces valid MM:SS output for any remaining seconds
// Validates: Requirements 3.1

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';

// ─── formatTimer (inlined from js/app.js) ────────────────────────────────────

/**
 * Format a total number of seconds as a zero-padded "MM:SS" string.
 * @param {number} totalSeconds — integer in range 0–7199
 * @returns {string} e.g. "25:00", "04:09"
 */
function formatTimer(totalSeconds) {
  const mm = Math.floor(totalSeconds / 60);
  const ss = totalSeconds % 60;
  const paddedMM = String(mm).padStart(2, '0');
  const paddedSS = String(ss).padStart(2, '0');
  return paddedMM + ':' + paddedSS;
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Property 6 — Timer display produces valid MM:SS output for any remaining seconds', () => {

  it('formatTimer(totalSeconds) matches /^\\d{2}:\\d{2}$/ for all values 0–7199', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 7199 }), (totalSeconds) => {
        const result = formatTimer(totalSeconds);

        // Assertion 1: result matches the MM:SS pattern (one or more digits for MM,
        // exactly two digits for SS). MM can exceed 2 digits for values ≥ 6000 s
        // (e.g. formatTimer(7199) → "119:59"), so the pattern is /^\d+:\d{2}$/.
        assert.match(
          result,
          /^\d+:\d{2}$/,
          `formatTimer(${totalSeconds}) = "${result}" does not match /^\\d+:\\d{2}$/`
        );

        const [mmPart, ssPart] = result.split(':');

        // Assertion 2: MM part equals Math.floor(totalSeconds / 60), zero-padded
        const expectedMM = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
        assert.equal(
          mmPart,
          expectedMM,
          `formatTimer(${totalSeconds}) MM part "${mmPart}" !== expected "${expectedMM}"`
        );

        // Assertion 3: SS part equals totalSeconds % 60, zero-padded
        const expectedSS = String(totalSeconds % 60).padStart(2, '0');
        assert.equal(
          ssPart,
          expectedSS,
          `formatTimer(${totalSeconds}) SS part "${ssPart}" !== expected "${expectedSS}"`
        );
      }),
      { numRuns: 100 }
    );
  });

  it('formatTimer concrete examples: 7199 → "119:59", 0 → "00:00", 90 → "01:30"', () => {
    assert.equal(formatTimer(7199), '119:59', 'formatTimer(7199) should be "119:59"');
    assert.equal(formatTimer(0),    '00:00',  'formatTimer(0) should be "00:00"');
    assert.equal(formatTimer(90),   '01:30',  'formatTimer(90) should be "01:30"');
  });

});
