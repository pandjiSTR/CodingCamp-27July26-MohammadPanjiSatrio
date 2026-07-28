# Implementation Plan: To-Do Life Dashboard

## Overview

Incremental implementation of the To-Do Life Dashboard — a single-page, client-side productivity app built with one HTML file, one CSS file (`css/style.css`), and one JavaScript file (`js/app.js`). The plan follows the Revealing Module Pattern described in the design, wires every module together in the final step, and includes property-based tests (fast-check) for all 20 correctness properties alongside unit tests for every module.

---

## Tasks

- [x] 1. Project scaffolding — folder structure, HTML skeleton, CSS base variables
  - [x] 1.1 Create the folder structure and HTML skeleton
    - Create `index.html` with semantic sections for each widget: `#greeting`, `#timer`, `#todo`, `#quick-links`
    - Add the inline `<script>` in `<head>` that reads `tld_theme` from localStorage and applies `theme-dark` to `<html>` before the CSSOM is built (prevents flash-of-default-theme)
    - Link `css/style.css` in `<head>` and `js/app.js` at the end of `<body>`
    - Add a visible theme-toggle button accessible from all widget areas
    - Add ARIA landmark roles (`main`, `region`) and `aria-label` attributes on each widget section
    - _Requirements: 11.1, 11.2, 9.5, 12.3_
  - [x] 1.2 Write CSS custom properties and base layout
    - Define `--color-bg`, `--color-surface`, `--color-text`, `--color-accent`, and all typography tokens as CSS custom properties on `:root` for the light theme
    - Override the same tokens inside `.theme-dark` for the dark theme
    - Write base reset, typography (≥14 px body), and a responsive grid layout with `@media` breakpoints covering 320 px – 1920 px
    - Style distinct card/panel regions for each widget (`#greeting`, `#timer`, `#todo`, `#quick-links`)
    - _Requirements: 9.1, 9.2, 9.3, 12.1, 12.2, 12.3, 12.4_

- [x] 2. StorageService module
  - [x] 2.1 Implement `StorageService` in `js/app.js`
    - Write the `StorageService` IIFE module with `get(key, defaultValue)`, `set(key, value)`, and `remove(key)`
    - `get`: wrap `localStorage.getItem` + `JSON.parse` in `try/catch`; return `defaultValue` on any error or `null` result
    - `set`: wrap `JSON.stringify` + `localStorage.setItem` in `try/catch`; on `QuotaExceededError` re-throw as a tagged `StorageQuotaError` object
    - `remove`: call `localStorage.removeItem` silently
    - Define the `STORAGE_KEYS` constants object: `tld_theme`, `tld_name`, `tld_timer_duration`, `tld_tasks`, `tld_sort`, `tld_links`
    - _Requirements: 10.1, 10.2, 10.4, 10.5_
  - [x] 2.2 Write unit tests for `StorageService`
    - Test `get()` with a missing key → returns `defaultValue`
    - Test `get()` with malformed JSON → returns `defaultValue` (no throw)
    - Test `set()` quota exceeded → `StorageQuotaError` is thrown, `localStorage` unchanged
    - Test `remove()` with a non-existent key → no error thrown
    - _Requirements: 10.3, 10.5_
  - [x] 2.3 Write property test for `StorageService` — Property 20
    - **Property 20: Malformed LocalStorage data always falls back to widget default**
    - Use `fc.oneof(fc.string(), fc.constant(null), fc.integer())` per widget key to inject invalid values; assert each `load*()` returns the documented default without throwing
    - **Validates: Requirements 10.3**

- [x] 3. `Toast` shared utility
  - [x] 3.1 Implement `Toast` in `js/app.js`
    - Write `Toast.warn(message)` that creates a `<div role="alert">` overlay appended to `document.body`
    - Auto-dismiss after 4 s with a CSS fade-out transition; stack vertically if multiple toasts fire
    - Insert message text via `textContent` (no `innerHTML`)
    - _Requirements: 10.5_

- [x] 4. `ThemeService` module and theme toggle wiring
  - [x] 4.1 Implement `ThemeService` in `js/app.js`
    - Write the `ThemeService` IIFE with `load()`, `save(theme)`, `apply(theme)`, and `toggle()`
    - `apply`: add/remove `theme-dark` class on `document.documentElement`
    - `load`: read `STORAGE_KEYS.THEME` via `StorageService.get`; return `'light'` for any unrecognized value
    - `save`: write value via `StorageService.set`
    - `toggle`: read current theme, flip it, call `save` then `apply`
    - Wire the theme-toggle button's `click` event to `ThemeService.toggle()`
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_
  - [x] 4.2 Write unit tests for `ThemeService`
    - Test `apply('dark')` → `document.documentElement` has class `theme-dark`
    - Test `apply('light')` → `document.documentElement` does NOT have class `theme-dark`
    - Test `load()` with invalid stored value → returns `'light'`
    - _Requirements: 9.2, 9.3, 9.6_
  - [x] 4.3 Write property test for `ThemeService` — Property 19
    - **Property 19: Theme persistence round-trip**
    - Use `fc.constantFrom('light', 'dark')`; assert `ThemeService.load()` returns the same value after `ThemeService.save(theme)`
    - **Validates: Requirements 9.4, 9.5**

- [~] 5. Checkpoint — core infrastructure complete
  - Ensure `StorageService`, `Toast`, and `ThemeService` tests all pass; verify theme toggle works end-to-end in `index.html`. Ask the user if questions arise.

- [ ] 6. `GreetingWidget` — clock, date, greeting, custom name
  - [x] 6.1 Implement `formatTime`, `formatDate`, and `getGreeting` pure functions
    - `formatTime(date)`: return `"HH:MM:SS"` with zero-padding; return `"--:--:--"` on any thrown error
    - `formatDate(date)`: return `"DayName, DD MonthName YYYY"`; return `"---"` on any thrown error
    - `getGreeting(hour)`: return `"Good Morning"` (5–11), `"Good Afternoon"` (12–17), `"Good Evening"` (18–20), `"Good Night"` (21–23, 0–4)
    - `buildGreetingText(hour, name)`: concatenate base greeting with `", " + name` when `name` is non-empty
    - All user text set via `textContent`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7_
  - [x] 6.2 Write property tests for time/date formatting — Properties 1 & 2
    - **Property 1: Time formatting produces valid HH:MM:SS output**
    - Use `fc.date()` to generate arbitrary `Date` objects; assert pattern match and value correctness
    - **Property 2: Date formatting produces valid "Day, DD Month YYYY" output**
    - Use `fc.date()`; assert all four components are correct for the given `Date`
    - **Validates: Requirements 1.1, 1.2**
  - [x] 6.3 Write property tests for greeting logic — Properties 3 & 4
    - **Property 3: Greeting is correctly determined for any hour of the day**
    - Use `fc.integer({ min: 0, max: 23 })`; assert correct greeting string per range
    - **Property 4: Greeting text always contains the user name when a valid name is saved**
    - Use `fc.integer(0, 23)` × `fc.string({ minLength: 1, maxLength: 50 })`; assert result ends with `", " + name`
    - **Validates: Requirements 1.3, 1.4, 1.5, 1.6, 2.2**
  - [x] 6.4 Write unit tests for `formatTime`/`formatDate` edge cases
    - `formatTime` / `formatDate` with a thrown `Date` error → fallback strings returned, no uncaught exception
    - _Requirements: 1.7_
  - [x] 6.5 Implement `validateName`, `saveName`, `loadName` and the name input UI
    - `validateName(str)`: returns `{ valid: false, error: "Name must be 50 characters or fewer." }` for strings > 50 chars; valid otherwise
    - `saveName(name)`: trims, validates, persists via `StorageService`; on empty input calls `StorageService.remove`
    - `loadName()`: reads and returns stored name string, or `""` on missing/invalid data
    - Render a name input field; show inline validation message with `role="alert"` on error; clear message when user modifies input
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_
  - [-] 6.6 Write property test for name persistence — Property 5
    - **Property 5: Name persistence round-trip**
    - Use `fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0)`; assert `loadName()` returns trimmed saved name
    - **Validates: Requirements 2.4, 2.5**
  - [x] 6.7 Write unit tests for name validation boundaries
    - Name exactly 50 characters → accepted; 51 characters → rejected with correct message
    - `loadName()` after `saveName('')` → returns `""`
    - _Requirements: 2.3, 2.6_
  - [-] 6.8 Implement `GreetingWidget.init(container)` — clock interval and DOM assembly
    - Build the full greeting DOM subtree: clock element, date element, greeting element, name input
    - Start `setInterval(tick, 1000)` — each tick calls `formatTime`, `formatDate`, `getGreeting`, updates DOM nodes; wrap in `try/catch`; log errors and show fallback strings
    - _Requirements: 1.1, 1.2, 1.7_

- [ ] 7. `TimerWidget` — countdown, state machine, Web Audio beep
  - [x] 7.1 Implement `formatTimer` and `loadDuration` / `setDuration`
    - `formatTimer(totalSeconds)`: return `"MM:SS"` with zero-padding for 0–7199 seconds
    - `loadDuration()`: read `STORAGE_KEYS.TIMER_DURATION` via `StorageService`; validate range 1–120 min; return `1500` on missing/invalid data
    - `setDuration(minutes)`: validate range; persist `minutes` (not seconds) via `StorageService`; call `reset()` to update display
    - Show inline validation message with `role="alert"` when duration input is out of range
    - _Requirements: 3.1, 4.1, 4.2, 4.3, 4.4, 4.5_
  - [x] 7.2 Write property test for timer display format — Property 6
    - **Property 6: Timer display produces valid MM:SS output for any remaining seconds**
    - Use `fc.integer({ min: 0, max: 7199 })`; assert pattern match and arithmetic correctness
    - **Validates: Requirements 3.1**
  - [x] 7.3 Write property test for timer duration persistence — Property 9
    - **Property 9: Timer duration persistence round-trip**
    - Use `fc.integer({ min: 1, max: 120 })`; assert `loadDuration()` returns `minutes * 60` after `setDuration(minutes)`
    - **Validates: Requirements 4.2, 4.3**
  - [x] 7.4 Implement `TimerWidget` state machine — `start`, `stop`, `reset`, `tick`, `onComplete`
    - Implement internal state: `IDLE | RUNNING | PAUSED`
    - `start()`: transition IDLE/PAUSED → RUNNING; start `setInterval(tick, 1000)`; no-op if already RUNNING
    - `stop()`: transition RUNNING → PAUSED; clear interval; no-op if not RUNNING
    - `reset()`: clear interval; set `remainingSeconds = currentDuration * 60`; transition to IDLE; update display
    - `tick()`: decrement `remainingSeconds`; update display; call `onComplete()` when reaching 0
    - `onComplete()`: clear interval; transition to IDLE; call `playBeep()`
    - Wire Start, Stop, and Reset button click events
    - _Requirements: 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_
  - [x] 7.5 Write property tests for timer state machine — Properties 7 & 8
    - **Property 7: Timer reset always restores display to current duration**
    - Use `fc.constantFrom('IDLE', 'RUNNING', 'PAUSED')` × `fc.integer(1, 120)`; assert `remainingSeconds === currentDuration * 60` and state is IDLE after `reset()`
    - **Property 8: Timer start and stop are idempotent on their respective active states**
    - Use `fc.constantFrom('IDLE', 'RUNNING', 'PAUSED')`; assert calling `start()` on RUNNING and `stop()` on IDLE/PAUSED leaves state and `remainingSeconds` unchanged
    - **Validates: Requirements 3.5, 3.7, 3.8**
  - [-] 7.6 Implement `playBeep()` using Web Audio API
    - Initialize `AudioContext` lazily on first Start button press (fulfills browser autoplay policy)
    - Create `OscillatorNode` at 440 Hz sine wave; connect to `AudioContext.destination`; start and stop after 1 second
    - If `AudioContext` is unavailable, fail silently (no thrown error, only `console.warn`)
    - _Requirements: 3.6_
  - [~] 7.7 Write unit tests for `TimerWidget`
    - Timer initialized without saved duration → display shows `25:00`
    - Timer reaches `00:00` → `playBeep()` called, state transitions to IDLE
    - Duration input `0` → rejected; `121` → rejected; `1` → accepted; `120` → accepted
    - `loadDuration()` with `"abc"` stored → returns `1500`
    - _Requirements: 3.2, 3.6, 4.4, 4.5_

- [~] 8. Checkpoint — widgets 1-3 integrated
  - Ensure GreetingWidget (clock + name) and TimerWidget are functional in `index.html`. Ensure all tests for tasks 6 and 7 pass. Ask the user if questions arise.

- [ ] 9. `TodoWidget` — task CRUD, duplicate check, sort
  - [-] 9.1 Implement `generateId`, `normalizeText`, `isDuplicate`, and `getSortedView`
    - `generateId()`: use `crypto.randomUUID()` with `Math.random` UUID-v4 fallback
    - `normalizeText(str)`: return `str.trim().toLowerCase()`
    - `isDuplicate(text, excludeId?)`: check normalized text against all tasks (excluding `excludeId` when editing)
    - `getSortedView(tasks, sort)`: return a new sorted array without mutating the source; sort options: `'default'` (by `createdAt` asc), `'alpha'` (by `text` asc, case-insensitive), `'completed-last'` (active first, then completed, each group by `createdAt`)
    - _Requirements: 6.1, 6.3, 7.1, 7.2_
  - [-] 9.2 Implement `loadTasks`, `saveTasks`, `loadSort`, and `setSort`
    - `loadTasks()`: read and `JSON.parse` via `StorageService`; validate each item (non-empty `id`, `text` ≤ 200 chars, boolean `completed`, finite `createdAt`); drop invalid items silently; return valid subset or `[]`
    - `saveTasks(tasks)`: serialize and persist via `StorageService`; catch `StorageQuotaError` and call `Toast.warn`
    - `loadSort()`: read sort key; return `'default'` for unrecognized or missing values
    - `setSort(option)`: validate option is in allowed set; persist; re-render list via `renderTaskList()`
    - _Requirements: 5.10, 5.11, 7.3, 7.4, 7.5, 10.3_
  - [~] 9.3 Write property tests for task persistence and add — Properties 10 & 11
    - **Property 10: Adding a valid task grows the task list and places it first**
    - Use `fc.array(taskArb)` × unique `fc.string({ minLength: 1, maxLength: 200 })`; assert list length `n + 1` and first item matches trimmed input with `completed === false`
    - **Property 11: Task list persistence round-trip**
    - Use `fc.array(taskArb, { maxLength: 50 })`; assert `loadTasks()` returns structurally equivalent array after `saveTasks(tasks)`
    - **Validates: Requirements 5.2, 5.10, 5.11**
  - [~] 9.4 Implement `addTask`, `editTask`, `deleteTask`, and `toggleComplete`
    - `addTask(text)`: trim; validate non-empty and ≤ 200 chars; check `isDuplicate`; prepend new `Task` object (`id`, `text`, `completed: false`, `createdAt: Date.now()`); call `saveTasks`; re-render
    - `editTask(id, newText)`: trim; validate non-empty and ≤ 200 chars; check `isDuplicate(text, id)`; update task in array; call `saveTasks`; re-render
    - `deleteTask(id)`: filter task out of array; call `saveTasks`; re-render
    - `toggleComplete(id)`: flip `completed` boolean; call `saveTasks`; update DOM (add/remove strikethrough class)
    - All inline validation errors displayed via `role="alert"` elements; cleared on input change or cancel
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 6.1, 6.2, 6.3, 6.4_
  - [~] 9.5 Write property tests for toggle and delete — Properties 12 & 13
    - **Property 12: Toggle complete is its own inverse**
    - Use `taskArb`; assert `task.completed` after two successive `toggleComplete(id)` calls equals original value
    - **Property 13: Deleting a task removes it from the list**
    - Use `fc.array(taskArb, { minLength: 1 })`; assert no entry with `id === T.id` after `deleteTask(T.id)`
    - **Validates: Requirements 5.6, 5.8, 5.9**
  - [~] 9.6 Write property test for duplicate detection — Property 14
    - **Property 14: Duplicate detection is case- and whitespace-insensitive for both add and edit**
    - Use `taskArb` × `fc.string()` varied case/whitespace forms of the same normalized text; assert both `addTask` and `editTask` reject duplicates
    - **Validates: Requirements 6.1, 6.3**
  - [~] 9.7 Write property test for sort persistence — Property 15
    - **Property 15: Sort preference persistence round-trip**
    - Use `fc.constantFrom('default', 'alpha', 'completed-last')`; assert `loadSort()` returns same value after `setSort(option)`
    - **Validates: Requirements 7.3, 7.4**
  - [~] 9.8 Implement `renderTaskList` and wire event delegation
    - Build task list DOM using a single `<ul>` container with one `click` (and `dblclick` / edit button) listener delegated by `data-id`
    - Render tasks via `getSortedView` and current sort option; insert task text via `textContent`
    - Render edit mode in-place: replace read-only row with an editable `<input>` pre-filled with task text; save on Enter or blur; cancel on Escape
    - Wire the sort control `<select>` to `setSort`
    - Apply `completed` CSS class (strikethrough) for completed tasks
    - _Requirements: 5.4, 5.5, 5.6, 5.8, 7.1, 7.2_
  - [~] 9.9 Write unit tests for `TodoWidget` edge cases
    - Task text `"  "` (whitespace only) → rejected as empty
    - Task text `"  hello  "` → trims and duplicate-detects against `"hello"`
    - Task text exactly 200 characters → accepted; 201 characters → rejected
    - `loadTasks()` with one invalid item in an otherwise valid array → valid items returned, invalid dropped
    - `loadSort()` with `"newest"` stored → returns `"default"`
    - _Requirements: 5.3, 5.7, 6.1, 7.5, 10.3_

- [ ] 10. `QuickLinksWidget` — link CRUD and validation
  - [~] 10.1 Implement `validateLabel`, `validateUrl`, `loadLinks`, and `saveLinks`
    - `validateLabel(str)`: return `{ valid: false, error: "Label is required." }` for empty; valid for 1–50 chars after trim
    - `validateUrl(str)`: return `{ valid: false, error: "Please enter a valid URL starting with http:// or https://." }` if not starting with `http://` or `https://`
    - `loadLinks()`: read and `JSON.parse` via `StorageService`; validate each item (non-empty `id`, `label` ≤ 50 chars, `url` starts with `http://` or `https://`); drop invalid items silently; return valid subset or `[]`
    - `saveLinks(links)`: serialize and persist; catch `StorageQuotaError` and call `Toast.warn`
    - _Requirements: 8.3, 8.4, 8.8, 8.9, 8.10, 10.3_
  - [~] 10.2 Write property tests for link persistence and add — Properties 16 & 18
    - **Property 16: Adding a valid link grows the link list**
    - Use `fc.array(linkArb, { maxLength: 19 })` × `linkArb`; assert list length `n + 1` with correct `label` and `url`
    - **Property 18: Link list persistence round-trip**
    - Use `fc.array(linkArb, { maxLength: 20 })`; assert `loadLinks()` returns structurally equivalent array after `saveLinks(links)`
    - **Validates: Requirements 8.2, 8.8, 8.9**
  - [~] 10.3 Implement `addLink`, `deleteLink`, and enforce the 20-link cap
    - `addLink(label, url)`: validate label and url; check count < 20; append new `Link` object (`id`, `label`, `url`); call `saveLinks`; re-render
    - If count ≥ 20 after add, disable the "Add Link" button and display `"Maximum of 20 links reached."` near the button
    - `deleteLink(id)`: filter link out of array; call `saveLinks`; re-render; re-enable Add Link button if count drops below 20
    - All inline validation errors shown via `role="alert"`; cleared on input change
    - Open links via `window.open(url, '_blank', 'noopener,noreferrer')`
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8_
  - [~] 10.4 Write property test for link delete — Property 17
    - **Property 17: Deleting a link removes it from the list**
    - Use `fc.array(linkArb, { minLength: 1 })`; assert no entry with `id === L.id` after `deleteLink(L.id)`
    - **Validates: Requirements 8.7**
  - [~] 10.5 Implement `QuickLinksWidget.init(container, initialLinks)` and event delegation
    - Build link list DOM with a single `click` listener delegated by `data-id` for delete actions
    - Render each link as a `<button>` with label text (set via `textContent`); clicking opens URL in new tab
    - Wire the "Add Link" form submit
    - _Requirements: 8.1, 8.5, 8.6, 8.9_
  - [~] 10.6 Write unit tests for `QuickLinksWidget`
    - `addLink()` when count is already 20 → rejected, button disabled, cap message shown
    - Link label exactly 50 characters → accepted; 51 characters → rejected
    - Link button click → `window.open(url, '_blank', 'noopener,noreferrer')` called
    - `loadLinks()` with stored data that has one invalid `url` → only valid items returned
    - _Requirements: 8.3, 8.4, 8.5, 8.10_

- [~] 11. Checkpoint — all widgets individually functional
  - Ensure `TodoWidget` and `QuickLinksWidget` tests all pass and widgets render correctly in `index.html`. Ask the user if questions arise.

- [ ] 12. `App.init()` — boot sequence and full wiring
  - [~] 12.1 Implement `App.init()` — hydrate state and render all widgets
    - Read all persisted data at startup via `StorageService` calls: theme, name, timer duration, tasks, sort, links
    - Call `ThemeService.apply` with loaded theme (occurs after the `<head>` inline script, confirming consistency)
    - Call each widget's `init(container, hydratedState)` in order: `GreetingWidget`, `TimerWidget`, `TodoWidget`, `QuickLinksWidget`
    - Attach `App.init()` to `DOMContentLoaded`
    - _Requirements: 10.2, 9.5, 11.1, 12.1_
  - [~] 12.2 Implement responsive CSS refinements and accessibility polish
    - Verify all interactive elements have `:focus-visible` styles and sufficient color-contrast ratios for both themes
    - Ensure all `role="alert"` validation messages are correctly associated with their input fields via `aria-describedby`
    - Test responsive grid at 320 px, 768 px, 1280 px, and 1920 px breakpoints in CSS
    - _Requirements: 11.2, 12.2, 12.4_
  - [~] 12.3 Write integration tests for `App.init()` boot sequence
    - Verify that pre-seeded `localStorage` data is correctly hydrated into each widget's initial render
    - Verify that a completely empty `localStorage` produces default states for all widgets without thrown errors
    - _Requirements: 10.2, 10.3_

- [~] 13. Final checkpoint — full integration
  - Ensure all tests pass (unit + property-based). Open `index.html` in a browser and verify all widgets load with correct persisted state, the theme toggle works without flash, the timer counts down and beeps, tasks persist across page reloads, links open in new tabs, and the layout is correct at 320 px and 1920 px viewports. Ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP delivery
- Each task references specific requirements and design document sections for full traceability
- Property-based tests use **fast-check** with `numRuns: 100` minimum; each test carries a comment tag `// Feature: todo-life-dashboard, Property N: <description>`
- Unit tests and property tests are complementary — unit tests cover specific examples and edge cases; property tests validate universal invariants
- All user-supplied text must be inserted via `textContent` (never `innerHTML`) throughout implementation
- The `<head>` inline theme script must remain minimal and self-contained — it may not reference `js/app.js`
- `crypto.randomUUID()` is used for ID generation with the `Math.random` fallback for environments where it is unavailable

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1", "3.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "4.1"] },
    { "id": 3, "tasks": ["4.2", "4.3", "6.1", "7.1"] },
    { "id": 4, "tasks": ["6.2", "6.3", "6.4", "6.5", "7.2", "7.3", "7.4"] },
    { "id": 5, "tasks": ["6.6", "6.7", "6.8", "7.5", "7.6", "9.1", "9.2", "10.1"] },
    { "id": 6, "tasks": ["7.7", "9.3", "9.4", "10.2", "10.3"] },
    { "id": 7, "tasks": ["9.5", "9.6", "9.7", "9.8", "10.4", "10.5"] },
    { "id": 8, "tasks": ["9.9", "10.6", "12.1"] },
    { "id": 9, "tasks": ["12.2", "12.3"] }
  ]
}
```
