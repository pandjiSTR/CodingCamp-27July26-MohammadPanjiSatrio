# Design Document — To-Do Life Dashboard

## Overview

The To-Do Life Dashboard is a fully client-side productivity homepage built with exactly one HTML file, one CSS file (`css/style.css`), and one JavaScript file (`js/app.js`). There is no build step, no server, and no external dependencies — the application runs directly in the browser using Vanilla JavaScript and the native `localStorage` API.

The application is composed of five independent widgets rendered inside a single page:

| Widget | Purpose |
|---|---|
| Greeting_Widget | Real-time clock, date, time-of-day greeting, custom name |
| Timer | Configurable Pomodoro countdown timer |
| Todo_List | Task management with sort, duplicate prevention, and persistence |
| Quick_Links | User-defined website shortcut buttons |
| Theme Toggle | Light / dark mode switch, applied before first render |

All persistent state lives in `localStorage`. The application reads all stored data once at startup, hydrates the in-memory state object, and then renders. Every mutation synchronously writes back to `localStorage` before the UI updates.

---

## Architecture

### Module Structure

Because the project is constrained to a single JavaScript file, the code is organized into logical modules using the **Revealing Module Pattern** (immediately-invoked function expressions / closures). Each widget owns its state, its DOM manipulation helpers, and its `localStorage` read/write. A thin `App` coordinator ties them together at boot time.

```
js/app.js
├── StorageService       — thin wrapper around localStorage with error handling
├── GreetingWidget       — clock, date, greeting, name management
├── TimerWidget          — countdown logic, beep, duration config
├── TodoWidget           — task CRUD, duplicate check, sort
├── QuickLinksWidget     — link CRUD, URL validation
├── ThemeService         — theme read/write, class toggle on <html>
└── App.init()           — entry point: load data → apply theme → render widgets
```

### Boot Sequence

```mermaid
sequenceDiagram
    participant Browser
    participant ThemeService
    participant StorageService
    participant Widgets

    Browser->>ThemeService: DOMContentLoaded (inline script in <head>)
    ThemeService->>Browser: apply saved theme class to <html> (prevents flash)
    Browser->>StorageService: App.init() — read all keys
    StorageService-->>Browser: hydrated state objects (or defaults)
    Browser->>Widgets: render each widget with hydrated state
    Browser->>GreetingWidget: start clock setInterval (1 s)
```

The theme is applied via a **small inline script in `<head>`** so it executes before the CSSOM is constructed, eliminating the flash-of-default-theme. All other logic lives in `js/app.js`, loaded at the end of `<body>`.

### Rendering Strategy

Widgets use **direct DOM manipulation** — no virtual DOM or template engine. Each widget exposes an `init(container, state)` method that builds its DOM subtree once, then exposes targeted update methods (e.g., `updateClock()`, `renderTaskList()`) to mutate only the affected nodes. This keeps repaints minimal.

### Cross-Cutting Concerns

- **Error Boundaries**: Every `localStorage` access is wrapped in `try/catch`. Every `JSON.parse` is guarded. Failures produce console warnings and fall back to defaults; they never surface uncaught exceptions.
- **Input Sanitization**: All user-supplied text is inserted via `textContent` (never `innerHTML`) to prevent XSS.
- **Event Delegation**: Large lists (tasks, links) use a single event listener on the container element, delegating to child controls by `data-id` attributes.

---

## Components and Interfaces

### StorageService

Central read/write gateway for `localStorage`. All other modules use this service; they never call `localStorage` directly.

```js
StorageService = {
  get(key, defaultValue)  // JSON.parse with fallback; returns defaultValue on any error
  set(key, value)         // JSON.stringify + setItem; throws StorageError on quota exceeded
  remove(key)             // removeItem; silent on missing key
}
```

`set()` propagates a `StorageQuotaError` upward so each widget can catch it and show a non-blocking warning via a shared `Toast.warn(message)` helper.

### ThemeService

```js
ThemeService = {
  apply(theme)   // adds/removes 'theme-dark' class on document.documentElement
  toggle()       // reads current, flips, persists, applies
  load()         // returns 'light' | 'dark' from localStorage, default 'light'
  save(theme)    // persists 'light' | 'dark' to STORAGE_KEYS.THEME
}
```

### GreetingWidget

```js
GreetingWidget = {
  init(container)        // builds DOM, starts clock interval
  // Internal helpers:
  formatTime(date)       // → "HH:MM:SS" string; returns "--:--:--" on error
  formatDate(date)       // → "Day, DD Month YYYY" string; returns "---" on error
  getGreeting(hour)      // → "Good Morning|Afternoon|Evening|Night"
  buildGreetingText(hour, name) // → e.g. "Good Morning, Alex"
  saveName(name)         // validates + persists to STORAGE_KEYS.NAME
  loadName()             // → string (1–50 chars) or "" from localStorage
  validateName(str)      // → { valid: bool, error: string | null }
}
```

Clock updates via `setInterval(tick, 1000)`. Each tick calls `formatTime` and `formatDate` inside a `try/catch`; on failure the fallback strings are displayed and the error is logged.

### TimerWidget

```js
TimerWidget = {
  init(container, initialDuration)  // builds DOM, sets initial display
  start()         // IDLE/PAUSED → RUNNING; no-op if already RUNNING
  stop()          // RUNNING → PAUSED; no-op if not RUNNING
  reset()         // any state → IDLE; restores display to currentDuration
  setDuration(minutes) // validates, persists, resets display; rejects if out of range
  loadDuration()  // → seconds (integer); default 1500; falls back on invalid data
  formatTimer(totalSeconds) // → "MM:SS" string
  // Internal:
  tick()          // called by setInterval every 1 s; decrements; fires onComplete at 0
  onComplete()    // stops interval, plays beep
  playBeep()      // AudioContext sine wave, ≥1 s duration
}
```

Timer state machine:

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> RUNNING : start()
    RUNNING --> PAUSED : stop()
    PAUSED --> RUNNING : start()
    RUNNING --> IDLE : reset()
    PAUSED --> IDLE : reset()
    RUNNING --> IDLE : onComplete()
```

`playBeep()` uses the **Web Audio API** (`AudioContext` + `OscillatorNode`) to generate a 440 Hz sine wave for 1 second. This requires no external file and works in all target browsers.

### TodoWidget

```js
TodoWidget = {
  init(container, initialTasks, initialSort)
  addTask(text)           // validates, deduplicates, prepends, persists
  editTask(id, newText)   // validates, deduplicates (excluding self), persists
  deleteTask(id)          // removes from array and storage
  toggleComplete(id)      // flips completed boolean, persists
  setSort(option)         // 'default'|'alpha'|'completed-last'; persists; re-renders
  loadTasks()             // → Task[] (parsed + validated); default []
  saveTasks(tasks)        // serializes and persists via StorageService
  loadSort()              // → SortOption; default 'default'
  // Internal:
  normalizeText(str)      // trim + toLowerCase (used for duplicate detection)
  isDuplicate(text, excludeId?) // → bool
  getSortedView(tasks, sort)    // → Task[] sorted; does NOT mutate source array
  renderTaskList()        // re-renders the visible task list in sorted order
}
```

### QuickLinksWidget

```js
QuickLinksWidget = {
  init(container, initialLinks)
  addLink(label, url)     // validates label + URL, enforces 20-link cap, persists
  deleteLink(id)          // removes from array and storage
  loadLinks()             // → Link[] (parsed + validated); default []
  saveLinks(links)        // serializes and persists via StorageService
  validateLabel(str)      // → { valid: bool, error: string | null }
  validateUrl(str)        // → { valid: bool, error: string | null }
}
```

### Toast (shared utility)

```js
Toast = {
  warn(message)  // displays a non-blocking overlay message for 4 s, then fades out
}
```

Used by StorageService to surface quota errors and by widgets for inline feedback. Appended to `document.body`; stacks vertically if multiple toasts fire.

---

## Data Models

### LocalStorage Key Schema

All keys use a shared prefix (`tld_`) to avoid collisions with other applications.

| Key | Type | Default | Description |
|---|---|---|---|
| `tld_theme` | `"light" \| "dark"` | `"light"` | Current theme |
| `tld_name` | `string (0–50 chars)` | `""` | User display name |
| `tld_timer_duration` | `number (1–120)` | `25` | Pomodoro duration in minutes |
| `tld_tasks` | `Task[]` | `[]` | All task entries |
| `tld_sort` | `"default" \| "alpha" \| "completed-last"` | `"default"` | Task sort preference |
| `tld_links` | `Link[]` | `[]` | All quick-link entries |

All values are stored as JSON strings via `JSON.stringify`. Keys that hold primitives (theme, name, sort, duration) are stored as plain JSON values (e.g., `"\"light\""`, `"25"`).

### Task

```ts
interface Task {
  id: string;         // UUID v4 generated at creation time
  text: string;       // 1–200 characters (trimmed before storage)
  completed: boolean; // false = active, true = done
  createdAt: number;  // Date.now() at creation — used for "Default" sort order
}
```

**Validation rules on load:**
- `id` must be a non-empty string
- `text` must be a non-empty string ≤ 200 characters
- `completed` must be a boolean
- `createdAt` must be a finite number
- Any task failing validation is **dropped silently** and the valid subset is used

### Link

```ts
interface Link {
  id: string;    // UUID v4 generated at creation time
  label: string; // 1–50 characters (trimmed before storage)
  url: string;   // must begin with http:// or https://
}
```

**Validation rules on load:**
- `id` must be a non-empty string
- `label` must be a non-empty string ≤ 50 characters
- `url` must be a non-empty string starting with `http://` or `https://`
- Any link failing validation is dropped silently

### In-Memory State Shape

```js
const state = {
  theme: 'light',       // string
  name: '',             // string
  timerDuration: 1500,  // seconds
  tasks: [],            // Task[]
  sort: 'default',      // SortOption
  links: [],            // Link[]
};
```

This object is the single source of truth at runtime. All widget mutations update this object and then call `StorageService.set()`. Widgets read from this object, not from `localStorage` directly (after initial hydration).

### UUID Generation

Since no crypto library is available, UUIDs are generated using `crypto.randomUUID()` (supported in all target browsers as of 2021). Fallback for older environments:

```js
function generateId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

---

### Property 1: Time formatting produces valid HH:MM:SS output

*For any* valid `Date` object, `formatTime(date)` shall return a string that matches the pattern `HH:MM:SS` where `HH` is the zero-padded hour (00–23), `MM` is the zero-padded minute (00–59), and `SS` is the zero-padded second (00–59), and the numeric values match those of the source `Date`.

**Validates: Requirements 1.1**

---

### Property 2: Date formatting produces valid "Day, DD Month YYYY" output

*For any* valid `Date` object, `formatDate(date)` shall return a string where the day name, numeric day, month name, and four-digit year are all correct for the given `Date`, formatted as `"DayName, DD MonthName YYYY"`.

**Validates: Requirements 1.2**

---

### Property 3: Greeting is correctly determined for any hour of the day

*For any* integer hour value in the range 0–23, `getGreeting(hour)` shall return exactly one of `"Good Morning"`, `"Good Afternoon"`, `"Good Evening"`, or `"Good Night"`, with the range assignments: 5–11 → Morning, 12–17 → Afternoon, 18–20 → Evening, 21–23 and 0–4 → Night.

**Validates: Requirements 1.3, 1.4, 1.5, 1.6**

---

### Property 4: Greeting text always contains the user name when a valid name is saved

*For any* valid name string of 1–50 characters and any hour 0–23, `buildGreetingText(hour, name)` shall return a string that ends with `", " + name` appended to the base greeting.

**Validates: Requirements 2.2**

---

### Property 5: Name persistence round-trip

*For any* string of 1–50 non-whitespace-only characters, calling `saveName(name)` followed by `loadName()` shall return a string equal to the saved name (trimmed).

**Validates: Requirements 2.4, 2.5**

---

### Property 6: Timer display produces valid MM:SS output for any remaining seconds

*For any* integer `totalSeconds` in the range 0–7199 (0 to 119 minutes 59 seconds), `formatTimer(totalSeconds)` shall return a string matching `MM:SS` where `MM` is zero-padded (00–99) and `SS` is zero-padded (00–59), and the values are arithmetically correct.

**Validates: Requirements 3.1**

---

### Property 7: Timer reset always restores display to current duration

*For any* timer in any state (IDLE, RUNNING, or PAUSED) and any valid `currentDuration`, calling `reset()` shall set `remainingSeconds` to `currentDuration * 60` and transition the timer to IDLE state.

**Validates: Requirements 3.5**

---

### Property 8: Timer start and stop are idempotent on their respective active states

*For any* RUNNING timer, calling `start()` shall leave the timer state and `remainingSeconds` unchanged. *For any* timer in IDLE or PAUSED state, calling `stop()` shall leave the timer state and `remainingSeconds` unchanged.

**Validates: Requirements 3.7, 3.8**

---

### Property 9: Timer duration persistence round-trip

*For any* integer duration in the range 1–120, calling `setDuration(minutes)` followed by `loadDuration()` shall return a value equal to `minutes * 60` seconds.

**Validates: Requirements 4.2, 4.3**

---

### Property 10: Adding a valid task grows the task list and places it first

*For any* task list of length `n` and any non-empty string `text` of 1–200 characters (after trimming) that is not a case-insensitive duplicate of an existing task, calling `addTask(text)` shall result in a task list of length `n + 1` where the task at index 0 has `text` equal to the trimmed input and `completed === false`.

**Validates: Requirements 5.2**

---

### Property 11: Task list persistence round-trip

*For any* array of valid `Task` objects (with mixed `completed` states), calling `saveTasks(tasks)` followed by `loadTasks()` shall return an array structurally equivalent to the original (same `id`, `text`, `completed`, `createdAt` for every entry).

**Validates: Requirements 5.10, 5.11**

---

### Property 12: Toggle complete is its own inverse

*For any* task, calling `toggleComplete(id)` twice in succession shall return the task to its original `completed` state.

**Validates: Requirements 5.6, 5.8**

---

### Property 13: Deleting a task removes it from the list

*For any* non-empty task list and any task `T` in that list, calling `deleteTask(T.id)` shall result in a task list that contains no entry with `id === T.id`.

**Validates: Requirements 5.9**

---

### Property 14: Duplicate detection is case- and whitespace-insensitive for both add and edit

*For any* task list containing a task with text `T`, adding a new task whose text normalizes to `T.trim().toLowerCase()` shall be rejected. Editing any other existing task to a text that normalizes to the same value shall also be rejected.

**Validates: Requirements 6.1, 6.3**

---

### Property 15: Sort preference persistence round-trip

*For any* valid sort option string (`"default"`, `"alpha"`, `"completed-last"`), calling `setSort(option)` followed by `loadSort()` shall return the same option string.

**Validates: Requirements 7.3, 7.4**

---

### Property 16: Adding a valid link grows the link list

*For any* link list of length `n < 20` and any valid `(label, url)` pair (label 1–50 chars, url starts with `http://` or `https://`), calling `addLink(label, url)` shall result in a link list of length `n + 1` containing an entry with the given label and url.

**Validates: Requirements 8.2**

---

### Property 17: Deleting a link removes it from the list

*For any* non-empty link list and any link `L` in that list, calling `deleteLink(L.id)` shall result in a link list that contains no entry with `id === L.id`.

**Validates: Requirements 8.7**

---

### Property 18: Link list persistence round-trip

*For any* array of valid `Link` objects, calling `saveLinks(links)` followed by `loadLinks()` shall return an array structurally equivalent to the original (same `id`, `label`, `url` for every entry).

**Validates: Requirements 8.8, 8.9**

---

### Property 19: Theme persistence round-trip

*For any* theme value in `{'light', 'dark'}`, calling `ThemeService.save(theme)` followed by `ThemeService.load()` shall return the same theme value.

**Validates: Requirements 9.4, 9.5**

---

### Property 20: Malformed LocalStorage data always falls back to the widget default

*For any* string stored under a widget's `localStorage` key that is either not valid JSON, is `null`, or is missing required fields, loading that widget's data via its `load*()` function shall return the widget's documented default state (Tasks → `[]`, Links → `[]`, Timer → 1500 s, Theme → `"light"`, Sort → `"default"`, Name → `""`), without throwing any unhandled exception.

**Validates: Requirements 10.3**

---

## Error Handling

### LocalStorage Errors

| Scenario | Detection | Response |
|---|---|---|
| `JSON.parse` throws (malformed data) | `try/catch` around every `get()` call | Return `defaultValue`; `console.warn` the key and raw value |
| Missing key (`getItem` returns `null`) | Null check in `StorageService.get()` | Return `defaultValue` silently |
| `setItem` throws `QuotaExceededError` | `try/catch` in `StorageService.set()` | Re-throw as `StorageQuotaError`; caller shows `Toast.warn("Storage full — changes may not be saved.")` |
| Task array field validation fails | Per-item validation in `loadTasks()` | Drop invalid items, use valid subset; log warning |
| Link array field validation fails | Per-item validation in `loadLinks()` | Drop invalid items, use valid subset; log warning |
| Saved timer duration invalid | Range check in `loadDuration()` | Return `1500` (25 min default) |
| Saved sort option unrecognized | Set membership check in `loadSort()` | Return `"default"` |
| Saved theme value invalid | Set membership check in `ThemeService.load()` | Return `"light"` |

### Clock / Date API Errors

`formatTime()` and `formatDate()` wrap `new Date()` and all date-method calls in `try/catch`. On any error they return `"--:--:--"` and `"---"` respectively, and log to console. The clock `setInterval` does not propagate errors to the global scope.

### Input Validation Errors

All validation errors are displayed as **inline messages** immediately below the relevant input field, using `role="alert"` for screen-reader accessibility. Inline messages are cleared when the user modifies the input. Inline validation errors are distinct from the Toast system (which is for storage errors).

| Validation | Field | Message |
|---|---|---|
| Empty task text | Task input | "Task cannot be empty." |
| Task text > 200 chars | Task input | "Task must be 200 characters or fewer." |
| Duplicate task (add) | Task input | "A task with this name already exists." |
| Duplicate task (edit) | Task edit field | "A task with this name already exists." |
| Empty edited task | Task edit field | "Task cannot be empty." |
| Name > 50 chars | Name input | "Name must be 50 characters or fewer." |
| Duration out of range | Duration input | "Duration must be between 1 and 120 minutes." |
| Empty link label | Label input | "Label is required." |
| Invalid link URL | URL input | "Please enter a valid URL starting with http:// or https://." |
| Link cap reached | Add Link button (disabled) | "Maximum of 20 links reached." |

### Web Audio API

`playBeep()` initializes `AudioContext` lazily on first user gesture (Start button press) to comply with browser autoplay policies. If `AudioContext` is unavailable (e.g., Safari < 14.1 with Web Audio disabled), the beep silently fails and only the visual completion state is applied.

---

## Testing Strategy

### Dual Testing Approach

Both unit tests and property-based tests are used. They complement each other: unit tests verify specific concrete behaviors and edge cases; property-based tests verify universal invariants across large generated input spaces.

### Property-Based Testing Library

**[fast-check](https://github.com/dubzzz/fast-check)** (MIT licence) is chosen as the PBT library. It supports all target browsers via a UMD bundle, has no peer dependencies, and is actively maintained. Each property test is configured with a minimum of **100 iterations** (`numRuns: 100`).

Each property test carries a comment tag in the format:
```
// Feature: todo-life-dashboard, Property N: <property text>
```

### Unit Test Coverage (Example-Based)

These scenarios are covered by example-based unit tests:

- `StorageService.get()` with a missing key → returns `defaultValue`
- `StorageService.set()` quota exceeded → `Toast.warn()` called, in-memory state unchanged
- Timer initialized without saved duration → display shows `25:00`
- Timer reaches `00:00` → `playBeep()` called, state transitions to IDLE
- `QuickLinksWidget.addLink()` at cap of 20 → rejected, button disabled, message shown
- `ThemeService.apply('dark')` → `document.documentElement` has class `theme-dark`
- `ThemeService.apply('light')` → `document.documentElement` does not have class `theme-dark`
- Link button click → `window.open(url, '_blank', 'noopener,noreferrer')` called
- Name cleared → `loadName()` returns `""`

### Property Test Implementations

Each property in the Correctness Properties section maps to exactly one property-based test:

| Property | Arbitraries Used |
|---|---|
| 1 — Time formatting | `fc.date()` |
| 2 — Date formatting | `fc.date()` |
| 3 — Greeting by hour | `fc.integer({ min: 0, max: 23 })` |
| 4 — Greeting with name | `fc.integer(0,23)` × `fc.string({ minLength: 1, maxLength: 50 })` |
| 5 — Name persistence round-trip | `fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0)` |
| 6 — Timer display | `fc.integer({ min: 0, max: 7199 })` |
| 7 — Timer reset | `fc.constantFrom('IDLE','RUNNING','PAUSED')` × `fc.integer(1,120)` |
| 8 — Idempotent start/stop | `fc.constantFrom('IDLE','RUNNING','PAUSED')` |
| 9 — Duration persistence | `fc.integer({ min: 1, max: 120 })` |
| 10 — Add task grows list | `fc.array(taskArb)` × `fc.string(1,200).filter(unique)` |
| 11 — Task list round-trip | `fc.array(taskArb, { maxLength: 50 })` |
| 12 — Toggle complete inverse | `taskArb` |
| 13 — Delete removes task | `fc.array(taskArb, { minLength: 1 })` |
| 14 — Duplicate detection | `taskArb` × `fc.string` (same text, varied case/whitespace) |
| 15 — Sort persistence | `fc.constantFrom('default','alpha','completed-last')` |
| 16 — Add link grows list | `fc.array(linkArb, { maxLength: 19 })` × `linkArb` |
| 17 — Delete link | `fc.array(linkArb, { minLength: 1 })` |
| 18 — Link list round-trip | `fc.array(linkArb, { maxLength: 20 })` |
| 19 — Theme persistence | `fc.constantFrom('light','dark')` |
| 20 — Malformed data fallback | `fc.oneof(fc.string(), fc.constant(null), fc.integer())` per widget key |

### Edge Case Tests

The following boundary conditions are each covered by one dedicated unit test:

- `formatTime` / `formatDate` with a thrown `Date` error → fallback strings
- Name exactly 50 characters → accepted; 51 characters → rejected
- Timer duration exactly 1 and exactly 120 → accepted; 0 and 121 → rejected
- Task text exactly 200 characters → accepted; 201 characters → rejected
- Link label exactly 50 characters → accepted; 51 characters → rejected
- Task text `"  "` (whitespace only) → rejected as empty
- Task text `"  hello  "` → trimmed duplicate detection against `"hello"`
- `loadTasks()` with one invalid item in an otherwise valid array → valid items returned, invalid dropped
- `addLink()` when count is already 20 → rejected
- `loadDuration()` with `"abc"` in localStorage → returns 1500
- `loadSort()` with `"newest"` in localStorage → returns `"default"`

### Responsive Layout Testing

Responsive behavior (320 px – 1920 px) is verified through browser DevTools device emulation and manual testing across Chrome, Firefox, Edge, and Safari. Breakpoints are defined in `css/style.css` using `@media` queries. No automated visual regression tooling is required for this project scope.
