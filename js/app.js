/* js/app.js
   To-Do Life Dashboard — single-file JavaScript application
   Architecture: Revealing Module Pattern (IIFEs)
   Requirements: 10.1, 10.2, 10.3, 10.4, 10.5
   ============================================================= */

/* =============================================================
   STORAGE_KEYS — shared key constants (Req 10.1)
   ============================================================= */
const STORAGE_KEYS = Object.freeze({
  THEME:          'tld_theme',
  NAME:           'tld_name',
  TIMER_DURATION: 'tld_timer_duration',
  TASKS:          'tld_tasks',
  SORT:           'tld_sort',
  LINKS:          'tld_links',
});

/* =============================================================
   StorageService — thin localStorage wrapper (Req 10.1–10.5)
   ============================================================= */
const StorageService = (function () {

  /**
   * Read and JSON-parse a value from localStorage.
   * Returns defaultValue on any error (missing key, malformed JSON, etc.).
   * @param {string} key
   * @param {*} defaultValue
   * @returns {*}
   */
  function get(key, defaultValue) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return defaultValue;
      return JSON.parse(raw);
    } catch (err) {
      console.warn('[StorageService] get() failed for key:', key, err);
      return defaultValue;
    }
  }

  /**
   * JSON-stringify and write a value to localStorage.
   * Throws a StorageQuotaError object when the storage quota is exceeded.
   * @param {string} key
   * @param {*} value
   */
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
      console.warn('[StorageService] set() failed for key:', key, err);
    }
  }

  /**
   * Remove a key from localStorage. Silent on missing keys.
   * @param {string} key
   */
  function remove(key) {
    try {
      localStorage.removeItem(key);
    } catch (err) {
      console.warn('[StorageService] remove() failed for key:', key, err);
    }
  }

  return { get, set, remove };
})();

/* =============================================================
   Toast — shared non-blocking notification utility (Req 10.5)
   ============================================================= */
const Toast = (function () {
  const DISMISS_DELAY_MS   = 4000;  // auto-dismiss after 4 s
  const FADE_DURATION_MS   = 200;   // matches CSS toast-out animation duration
  const CONTAINER_CLASS    = 'toast-container';
  const TOAST_CLASS        = 'toast';
  const FADE_OUT_CLASS     = 'fade-out';

  /**
   * Return the existing toast container, or create and append a new one.
   * @returns {HTMLElement}
   */
  function getContainer() {
    let container = document.querySelector('.' + CONTAINER_CLASS);
    if (!container) {
      container = document.createElement('div');
      container.className = CONTAINER_CLASS;
      document.body.appendChild(container);
    }
    return container;
  }

  /**
   * Display a warning toast that auto-dismisses after 4 s.
   * Multiple calls stack vertically (CSS flex-direction: column on container).
   * Message is inserted via textContent — never innerHTML.
   * @param {string} message
   */
  function warn(message) {
    const container = getContainer();

    // Create the toast element
    const toast = document.createElement('div');
    toast.setAttribute('role', 'alert');
    toast.className = TOAST_CLASS;
    toast.textContent = String(message);  // textContent only — no innerHTML

    container.appendChild(toast);

    // Schedule auto-dismiss: add fade-out class after delay, then remove element
    const dismissTimer = setTimeout(function () {
      toast.classList.add(FADE_OUT_CLASS);

      // Remove the element after the CSS fade-out animation completes
      const removeTimer = setTimeout(function () {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
        // Clean up the container if it's now empty
        if (container.children.length === 0 && container.parentNode) {
          container.parentNode.removeChild(container);
        }
      }, FADE_DURATION_MS);

      // Store remove timer on element for potential early cleanup
      toast._removeTimer = removeTimer;
    }, DISMISS_DELAY_MS);

    // Store dismiss timer on element for potential early cleanup
    toast._dismissTimer = dismissTimer;
  }

  return { warn };
})();

/* =============================================================
   ThemeService — theme persistence and DOM application (Req 9.1–9.6)
   ============================================================= */
const ThemeService = (function () {
  const VALID_THEMES = ['light', 'dark'];
  const DARK_CLASS   = 'theme-dark';

  /**
   * Read the saved theme from localStorage.
   * Returns 'light' for any missing, invalid, or unrecognized value.
   * @returns {'light'|'dark'}
   */
  function load() {
    const stored = StorageService.get(STORAGE_KEYS.THEME, 'light');
    return VALID_THEMES.includes(stored) ? stored : 'light';
  }

  /**
   * Persist the given theme value to localStorage.
   * @param {'light'|'dark'} theme
   */
  function save(theme) {
    StorageService.set(STORAGE_KEYS.THEME, theme);
  }

  /**
   * Apply a theme by adding or removing 'theme-dark' on <html>.
   * @param {'light'|'dark'} theme
   */
  function apply(theme) {
    if (theme === 'dark') {
      document.documentElement.classList.add(DARK_CLASS);
    } else {
      document.documentElement.classList.remove(DARK_CLASS);
    }
  }

  /**
   * Read the current theme, flip it, persist, and apply.
   */
  function toggle() {
    const current = load();
    const next    = current === 'dark' ? 'light' : 'dark';
    save(next);
    apply(next);
  }

  return { load, save, apply, toggle };
})();

/* =============================================================
   Theme-toggle button wiring
   ============================================================= */
document.addEventListener('DOMContentLoaded', function () {
  const themeToggleBtn = document.getElementById('theme-toggle');
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', function () {
      ThemeService.toggle();
    });
  }
});

/* =============================================================
   GreetingWidget — pure functions (Req 1.1–1.7)
   ============================================================= */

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

/* =============================================================
   GreetingWidget — name management (Req 2.1–2.6)
   ============================================================= */

/**
 * Validate a display name string.
 * Rejects strings longer than 50 characters.
 * @param {string} str
 * @returns {{ valid: boolean, error: string|null }}
 */
function validateName(str) {
  if (str.length > 50) {
    return { valid: false, error: 'Name must be 50 characters or fewer.' };
  }
  return { valid: true, error: null };
}

/**
 * Read the stored display name from localStorage.
 * Returns "" when the key is missing or the stored value is not a string.
 * @returns {string}
 */
function loadName() {
  const result = StorageService.get(STORAGE_KEYS.NAME, '');
  return typeof result === 'string' ? result : '';
}

/**
 * Validate and persist a display name.
 * - Trims whitespace from the input.
 * - Empty string after trim → removes the key from localStorage; returns { valid: true }.
 * - Non-empty string → validates with validateName; if invalid returns the error result;
 *   if valid persists the trimmed value and returns { valid: true }.
 * @param {string} name
 * @returns {{ valid: boolean, error: string|null }}
 */
function saveName(name) {
  const trimmed = (name || '').trim();
  if (trimmed === '') {
    StorageService.remove(STORAGE_KEYS.NAME);
    return { valid: true, error: null };
  }
  const validation = validateName(trimmed);
  if (!validation.valid) {
    return validation;
  }
  StorageService.set(STORAGE_KEYS.NAME, trimmed);
  return { valid: true, error: null };
}

/**
 * Wire up the name input field in the Greeting widget.
 * - Pre-fills #name-input with the saved name (if any).
 * - On #name-save click: saves the name; shows inline error on failure or clears error on success.
 * - On #name-input input event: clears the inline error message.
 */
function initNameInput() {
  const input   = document.getElementById('name-input');
  const errorEl = document.getElementById('name-error');
  const saveBtn = document.getElementById('name-save');

  if (!input || !errorEl || !saveBtn) return;

  // Pre-fill with any previously saved name
  input.value = loadName();

  saveBtn.addEventListener('click', function () {
    const result = saveName(input.value);
    if (!result.valid) {
      errorEl.textContent = result.error;
    } else {
      errorEl.textContent = '';
    }
  });

  input.addEventListener('input', function () {
    errorEl.textContent = '';
  });
}

/* =============================================================
   GreetingWidget — clock interval and DOM assembly (Req 1.1, 1.2, 1.7)
   ============================================================= */
const GreetingWidget = (function () {
  let intervalId = null;

  /**
   * One clock tick: read the current time and update all greeting DOM nodes.
   * Wrapped in try/catch — on error, shows fallback strings and logs the error.
   */
  function tick() {
    try {
      const now     = new Date();
      const timeEl  = document.getElementById('greeting-time');
      const dateEl  = document.getElementById('greeting-date');
      const greetEl = document.getElementById('greeting-text');

      if (timeEl)  timeEl.textContent  = formatTime(now);
      if (dateEl)  dateEl.textContent  = formatDate(now);
      if (greetEl) greetEl.textContent = buildGreetingText(now.getHours(), loadName());
    } catch (err) {
      console.warn('[GreetingWidget] tick() error:', err);
      // Show fallback strings so the widget never goes blank
      const timeEl = document.getElementById('greeting-time');
      const dateEl = document.getElementById('greeting-date');
      if (timeEl) timeEl.textContent = '--:--:--';
      if (dateEl) dateEl.textContent = '---';
    }
  }

  /**
   * Initialise the Greeting widget.
   * - Runs an immediate first tick so the display is populated before 1 s elapses.
   * - Starts a 1-second interval for subsequent ticks.
   * - Wires the name input controls.
   */
  function init() {
    // Immediate first tick — no blank clock on load
    tick();
    // Update every second
    intervalId = setInterval(tick, 1000);
    // Wire the name input / save button
    initNameInput();
  }

  return { init };
})();

/* =============================================================
   TimerWidget — formatting and duration functions (Req 3.1, 4.1–4.5)
   ============================================================= */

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

/**
 * Read the saved timer duration from localStorage.
 * Validates that the stored value is a number in the range [1, 120].
 * Returns 1500 (25 minutes in seconds) for any missing or invalid data.
 * @returns {number} duration in seconds
 */
function loadDuration() {
  const stored = StorageService.get(STORAGE_KEYS.TIMER_DURATION, null);
  if (typeof stored === 'number' && stored >= 1 && stored <= 120) {
    return stored * 60;
  }
  return 1500;
}

/**
 * Validate and persist a new timer duration.
 * Delegates to TimerWidget.setDuration once that IIFE is defined.
 * Shows an inline error message in #duration-error when out of range.
 * Persists the value in minutes (not seconds) and calls reset() to refresh the display.
 * @param {number} minutes — must be in range [1, 120]
 */
function setDuration(minutes) {
  // Delegate to TimerWidget once it is available (defined further below)
  if (typeof TimerWidget !== 'undefined' && TimerWidget.setDuration) {
    TimerWidget.setDuration(minutes);
    return;
  }

  const errorEl = document.getElementById('duration-error');

  if (minutes < 1 || minutes > 120) {
    if (errorEl) {
      errorEl.setAttribute('role', 'alert');
      errorEl.textContent = 'Duration must be between 1 and 120 minutes.';
    }
    return;
  }

  if (errorEl) {
    errorEl.textContent = '';
  }

  StorageService.set(STORAGE_KEYS.TIMER_DURATION, minutes);
}

/* =============================================================
   TimerWidget — state machine: IDLE | RUNNING | PAUSED
   Requirements: 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 4.1–4.5
   ============================================================= */
const TimerWidget = (function () {

  /* ---- State ---- */
  const STATE = Object.freeze({ IDLE: 'IDLE', RUNNING: 'RUNNING', PAUSED: 'PAUSED' });

  let state            = STATE.IDLE;
  let currentDuration  = loadDuration();   // seconds; read once at module load
  let remainingSeconds = currentDuration;
  let intervalId       = null;

  /* ---- AudioContext (lazy) ---- */
  let audioCtx = null;

  /* ------------------------------------------------------------------
     updateDisplay — push the current remainingSeconds into #timer-display
     ------------------------------------------------------------------ */
  function updateDisplay() {
    const el = document.getElementById('timer-display');
    if (el) {
      el.textContent = formatTimer(remainingSeconds);
    }
  }

  /* ------------------------------------------------------------------
     playBeep — 440 Hz sine wave for 1 s via Web Audio API (Req 3.6)
     Placeholder: full implementation in task 7.6.
     Fails silently if AudioContext is unavailable.
     ------------------------------------------------------------------ */
  function playBeep() {
    try {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        console.warn('[TimerWidget] AudioContext not available — beep skipped.');
        return;
      }
      if (!audioCtx) {
        audioCtx = new AudioContextClass();
      }
      const osc  = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type      = 'sine';
      osc.frequency.setValueAtTime(440, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.5, audioCtx.currentTime);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(audioCtx.currentTime);
      osc.stop(audioCtx.currentTime + 1);   // 1-second beep
    } catch (err) {
      console.warn('[TimerWidget] playBeep() error:', err);
    }
  }

  /* ------------------------------------------------------------------
     onComplete — called when tick() reaches 0 (Req 3.6)
     Clears interval, transitions to IDLE, plays beep.
     ------------------------------------------------------------------ */
  function onComplete() {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
    state = STATE.IDLE;
    playBeep();
  }

  /* ------------------------------------------------------------------
     tick — called every 1 s by setInterval (Req 3.4)
     Decrements remainingSeconds, updates display, fires onComplete at 0.
     ------------------------------------------------------------------ */
  function tick() {
    remainingSeconds -= 1;
    updateDisplay();
    if (remainingSeconds <= 0) {
      remainingSeconds = 0;   // clamp — no negative display
      onComplete();
    }
  }

  /* ------------------------------------------------------------------
     start — IDLE/PAUSED → RUNNING (Req 3.2, 3.7)
     No-op if already RUNNING.
     ------------------------------------------------------------------ */
  function start() {
    if (state === STATE.RUNNING) return;   // idempotent guard (Req 3.7)
    state      = STATE.RUNNING;
    intervalId = setInterval(tick, 1000);
  }

  /* ------------------------------------------------------------------
     stop — RUNNING → PAUSED (Req 3.3, 3.8)
     No-op if not RUNNING.
     ------------------------------------------------------------------ */
  function stop() {
    if (state !== STATE.RUNNING) return;   // idempotent guard (Req 3.8)
    state = STATE.PAUSED;
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  /* ------------------------------------------------------------------
     reset — any state → IDLE (Req 3.5)
     Clears interval, reloads currentDuration, resets display.
     ------------------------------------------------------------------ */
  function reset() {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
    currentDuration  = loadDuration();          // re-read in case setDuration changed it
    remainingSeconds = currentDuration;
    state            = STATE.IDLE;
    updateDisplay();
  }

  /* ------------------------------------------------------------------
     setDuration_internal — validate, persist, and reset display (Req 4.1–4.5)
     ------------------------------------------------------------------ */
  function setDuration_internal(minutes) {
    const errorEl = document.getElementById('duration-error');

    if (typeof minutes !== 'number' || minutes < 1 || minutes > 120) {
      if (errorEl) {
        errorEl.setAttribute('role', 'alert');
        errorEl.textContent = 'Duration must be between 1 and 120 minutes.';
      }
      return;
    }

    if (errorEl) {
      errorEl.textContent = '';
    }

    StorageService.set(STORAGE_KEYS.TIMER_DURATION, minutes);
    reset();   // reloads currentDuration from storage and refreshes display
  }

  /* ------------------------------------------------------------------
     init — initialize display and wire button events
     ------------------------------------------------------------------ */
  function init() {
    // Seed display from persisted (or default) duration
    currentDuration  = loadDuration();
    remainingSeconds = currentDuration;
    updateDisplay();

    // Start button
    const startBtn = document.getElementById('timer-start');
    if (startBtn) {
      startBtn.addEventListener('click', function () {
        // Lazily resume AudioContext on first user gesture (browser autoplay policy)
        if (audioCtx && audioCtx.state === 'suspended') {
          audioCtx.resume().catch(function (e) {
            console.warn('[TimerWidget] AudioContext resume failed:', e);
          });
        }
        start();
      });
    }

    // Stop button
    const stopBtn = document.getElementById('timer-stop');
    if (stopBtn) {
      stopBtn.addEventListener('click', function () {
        stop();
      });
    }

    // Reset button
    const resetBtn = document.getElementById('timer-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        reset();
      });
    }

    // Duration save button
    const durationSaveBtn = document.getElementById('duration-save');
    const durationInput   = document.getElementById('duration-input');
    if (durationSaveBtn && durationInput) {
      durationSaveBtn.addEventListener('click', function () {
        const minutes = parseInt(durationInput.value, 10);
        setDuration_internal(minutes);
      });

      // Clear duration error on input change
      durationInput.addEventListener('input', function () {
        const errorEl = document.getElementById('duration-error');
        if (errorEl) errorEl.textContent = '';
      });
    }
  }

  /* ---- Public API ---- */
  return {
    init,
    start,
    stop,
    reset,
    setDuration: setDuration_internal,
    loadDuration,
    /** Expose state for property-based testing */
    getState: function () { return state; },
    /** Expose remainingSeconds for property-based testing */
    getRemainingSeconds: function () { return remainingSeconds; },
  };
})();

/* Wire GreetingWidget on DOMContentLoaded (Req 1.1, 1.2, 1.7) */
document.addEventListener('DOMContentLoaded', function () {
  GreetingWidget.init();
});

/* Wire TimerWidget on DOMContentLoaded */
document.addEventListener('DOMContentLoaded', function () {
  TimerWidget.init();
});
