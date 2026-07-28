// Feature: todo-life-dashboard, Property 3: Greeting is correctly determined for any hour of the day
// Feature: todo-life-dashboard, Property 4: Greeting text always contains the user name when a valid name is saved
// Validates: Requirements 1.3, 1.4, 1.5, 1.6, 2.2

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';

// ─── getGreeting (inlined from js/app.js) ────────────────────────────────────

/**
 * Return the appropriate time-of-day greeting for the given hour (0–23).
 *   5–11  → "Good Morning"
 *  12–17  → "Good Afternoon"
 *  18–20  → "Good Evening"
 *   0–4, 21–23 → "Good Night"
 * @param {number} hour  Integer 0–23
 * @returns {string}
 */
function getGreeting(hour) {
  if (hour >= 5 && hour <= 11)  return 'Good Morning';
  if (hour >= 12 && hour <= 17) return 'Good Afternoon';
  if (hour >= 18 && hour <= 20) return 'Good Evening';
  return 'Good Night';
}

// ─── buildGreetingText (inlined from js/app.js) ───────────────────────────────

/**
 * Build the full greeting string, optionally including the user's name.
 * When name (after trimming) is non-empty, appends ", <name>" to the base greeting.
 * @param {number} hour  Integer 0–23
 * @param {string} name  User display name (may be empty)
 * @returns {string}
 */
function buildGreetingText(hour, name) {
  const base    = getGreeting(hour);
  const trimmed = (name || '').trim();
  return trimmed.length > 0 ? base + ', ' + trimmed : base;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('Property 3 — Greeting is correctly determined for any hour of the day', () => {

  it('getGreeting(hour) returns the correct greeting string for every hour 0–23', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 23 }), (hour) => {
        const result = getGreeting(hour);

        if (hour >= 5 && hour <= 11) {
          assert.equal(
            result,
            'Good Morning',
            `Expected "Good Morning" for hour ${hour}, got "${result}"`
          );
        } else if (hour >= 12 && hour <= 17) {
          assert.equal(
            result,
            'Good Afternoon',
            `Expected "Good Afternoon" for hour ${hour}, got "${result}"`
          );
        } else if (hour >= 18 && hour <= 20) {
          assert.equal(
            result,
            'Good Evening',
            `Expected "Good Evening" for hour ${hour}, got "${result}"`
          );
        } else {
          // hours 0–4 and 21–23
          assert.equal(
            result,
            'Good Night',
            `Expected "Good Night" for hour ${hour}, got "${result}"`
          );
        }
      }),
      { numRuns: 100 }
    );
  });

});

describe('Property 4 — Greeting text always contains the user name when a valid name is saved', () => {

  it('buildGreetingText(hour, name) result ends with ", " + name.trim() for any valid name and hour', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 23 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        (hour, name) => {
          const result = buildGreetingText(hour, name);
          const trimmedName = name.trim();
          const expectedSuffix = ', ' + trimmedName;

          assert.ok(
            result.endsWith(expectedSuffix),
            `Expected result to end with "${expectedSuffix}", but got "${result}"`
          );
        }
      ),
      { numRuns: 100 }
    );
  });

});
