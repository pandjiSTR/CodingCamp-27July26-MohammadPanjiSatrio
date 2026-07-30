# To-Do Life Dashboard

A personal productivity homepage built with pure Vanilla JavaScript — no frameworks, no build tools, no dependencies. Everything runs directly in the browser and persists locally.

![HTML](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)
![CSS](https://img.shields.io/badge/CSS3-1572B6?style=flat&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)
![localStorage](https://img.shields.io/badge/Storage-localStorage-4f46e5?style=flat)
![License](https://img.shields.io/badge/License-MIT-green?style=flat)

---

## Features

**Greeting Widget**
- Real-time clock updated every second (HH:MM:SS)
- Current date in "Day, DD Month YYYY" format
- Time-of-day greeting — Good Morning / Afternoon / Evening / Night
- Custom name input that persists across sessions

**Focus Timer**
- Pomodoro-style countdown with Start / Stop / Reset controls
- Configurable duration from 1 to 120 minutes
- Audible beep on completion via Web Audio API
- State machine: IDLE → RUNNING → PAUSED → IDLE

**To-Do List**
- Add, edit, delete, and mark tasks as complete
- Duplicate detection (case-insensitive, whitespace-trimmed)
- Three sort modes: Default (creation order), Alphabetical, Completed Last
- All changes persisted to `localStorage` immediately

**Quick Links**
- Save up to 20 shortcut buttons to your favorite websites
- URL validation (must start with `http://` or `https://`)
- Links open in a new tab (`noopener,noreferrer`)

**Light / Dark Mode**
- Theme toggle with smooth transition (< 200ms)
- Applied before first render to prevent flash-of-default-theme
- Preference persisted to `localStorage`

---

## Demo

Open `index.html` directly in any modern browser — no server required.

```
git clone https://github.com/pandjiSTR/CodingCamp-27July26-MohammadPanjiSatrio.git
cd CodingCamp-27July26-MohammadPanjiSatrio
# open index.html in your browser
```

Or just double-click `index.html`.

---

## Project Structure

```
.
├── index.html          # Single HTML file — full app markup
├── css/
│   └── style.css       # CSS custom properties, layout, light/dark themes
└── js/
    └── app.js          # All application logic (Revealing Module Pattern)
```

No `node_modules`. No build step. No config files. Three files, that's it.

---

## Architecture

All JavaScript lives in a single `js/app.js` file, organized using the **Revealing Module Pattern** (IIFEs). Each module owns its state, DOM manipulation, and `localStorage` read/write.

```
js/app.js
├── STORAGE_KEYS        — shared localStorage key constants
├── StorageService      — thin localStorage wrapper with error handling
├── Toast               — non-blocking warning notifications
├── ThemeService        — theme persistence and DOM class toggling
├── GreetingWidget      — clock, date, greeting, name management
├── TimerWidget         — countdown state machine + Web Audio beep
├── TodoWidget          — task CRUD, duplicate check, sort
├── QuickLinksWidget    — link CRUD, URL validation
└── App.init()          — boot sequence: load → apply theme → render
```

**Key design decisions:**
- All user input is set via `textContent` (never `innerHTML`) — no XSS vectors
- Every `localStorage` access is wrapped in `try/catch` with safe fallbacks
- Large lists use event delegation (one listener per container, not per item)
- Theme applied in `<head>` inline script before CSSOM builds — no theme flash

---

## Browser Support

Works in the latest stable versions of:

| Browser | Support |
|---------|---------|
| Chrome  | ✅ |
| Firefox | ✅ |
| Edge    | ✅ |
| Safari  | ✅ |

No polyfills or transpilation required.

---

## LocalStorage Schema

All keys use the `tld_` prefix to avoid collisions.

| Key | Type | Default |
|-----|------|---------|
| `tld_theme` | `"light" \| "dark"` | `"light"` |
| `tld_name` | `string` (0–50 chars) | `""` |
| `tld_timer_duration` | `number` (1–120, in minutes) | `25` |
| `tld_tasks` | `Task[]` | `[]` |
| `tld_sort` | `"default" \| "alpha" \| "completed-last"` | `"default"` |
| `tld_links` | `Link[]` | `[]` |

---

## Built With

- HTML5 — semantic markup, ARIA roles and labels
- CSS3 — custom properties, CSS Grid, responsive breakpoints (320px–1920px)
- Vanilla JavaScript (ES6+) — no frameworks, no libraries
- Web Audio API — for the timer completion beep
- `localStorage` — sole persistence layer, entirely client-side

---

## License

MIT
