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


