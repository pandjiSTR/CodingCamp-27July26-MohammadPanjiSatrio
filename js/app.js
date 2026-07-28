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

function validateName(str) {
  if (!str || str.trim().length === 0) {
    return { valid: false, error: 'Name cannot be empty.' };
  }
  if (str.trim().length > 50) {
    return { valid: false, error: 'Name must be 50 characters or fewer.' };
  }
  return { valid: true, error: null };
}

function loadName() {
  const result = StorageService.get(STORAGE_KEYS.NAME, '');
  return typeof result === 'string' ? result : '';
}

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

/* =============================================================
   GreetingWidget — clock interval, name toggle, auto-save (Req 1.1–1.7, 2.1–2.6)
   Pattern: Revealing Module Pattern (IIFE)
   ============================================================= */
const GreetingWidget = (function () {
  let intervalId = null;
  let cachedName = '';

  function updateGreetingText() {
    const greetEl = document.getElementById('greeting-text');
    if (greetEl) {
      greetEl.textContent = buildGreetingText(new Date().getHours(), cachedName);
    }
  }

  function showNameEdit() {
    const display = document.getElementById('name-display');
    const edit = document.getElementById('name-edit');
    const input = document.getElementById('name-input');
    if (display) display.hidden = true;
    if (edit) edit.hidden = false;
    if (input) { input.value = cachedName; input.focus(); input.select(); }
  }

  function showNameDisplay() {
    const display = document.getElementById('name-display');
    const edit = document.getElementById('name-edit');
    if (display) display.hidden = false;
    if (edit) edit.hidden = true;
  }

  function handleNameSave() {
    const input = document.getElementById('name-input');
    const errorEl = document.getElementById('name-error');
    if (!input) return;

    const result = saveName(input.value);
    if (!result.valid) {
      if (errorEl) errorEl.textContent = result.error;
      return;
    }

    if (errorEl) errorEl.textContent = '';
    cachedName = (input.value || '').trim();
    updateGreetingText();

    if (cachedName) {
      showNameDisplay();
    } else {
      showNameEdit();
    }
  }

  function tick() {
    try {
      const now = new Date();
      const timeEl = document.getElementById('greeting-time');
      const dateEl = document.getElementById('greeting-date');

      if (timeEl) timeEl.textContent = formatTime(now);
      if (dateEl) dateEl.textContent = formatDate(now);
      updateGreetingText();
    } catch (err) {
      console.warn('[GreetingWidget] tick() error:', err);
      const timeEl = document.getElementById('greeting-time');
      const dateEl = document.getElementById('greeting-date');
      if (timeEl) timeEl.textContent = '--:--:--';
      if (dateEl) dateEl.textContent = '---';
    }
  }

  function initNameInput() {
    const input = document.getElementById('name-input');
    const errorEl = document.getElementById('name-error');
    const editBtn = document.getElementById('name-edit-btn');

    if (!input) return;

    cachedName = loadName();

    if (cachedName) {
      showNameDisplay();
      input.value = cachedName;
    } else {
      showNameEdit();
    }

    if (editBtn) {
      editBtn.addEventListener('click', function (e) {
        e.preventDefault();
        showNameEdit();
      });
    }

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleNameSave();
      }
      if (e.key === 'Escape') {
        if (cachedName) {
          showNameDisplay();
        }
      }
    });

    input.addEventListener('blur', function () {
      const trimmed = (input.value || '').trim();
      if (trimmed !== cachedName) {
        handleNameSave();
      }
    });

    input.addEventListener('input', function () {
      if (errorEl) errorEl.textContent = '';
    });
  }

  function init() {
    tick();
    intervalId = setInterval(tick, 1000);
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





/* =============================================================
   TodoWidget — task CRUD, sort, duplicate check (Req 5-7)
   ============================================================= */
function generateId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    var r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}
function normalizeText(str) { return str.trim().toLowerCase(); }

var TodoWidget = (function () {
  var tasks = [];
  var sortOption = 'default';

  function isDuplicate(text, excludeId) {
    var norm = normalizeText(text);
    for (var i = 0; i < tasks.length; i++) {
      if (excludeId && tasks[i].id === excludeId) continue;
      if (normalizeText(tasks[i].text) === norm) return true;
    }
    return false;
  }

  function getSortedView(arr, sort) {
    var copy = arr.slice();
    if (sort === 'alpha') {
      copy.sort(function (a, b) { return normalizeText(a.text).localeCompare(normalizeText(b.text)); });
    } else if (sort === 'completed-last') {
      copy.sort(function (a, b) {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return a.createdAt - b.createdAt;
      });
    } else {
      copy.sort(function (a, b) { return a.createdAt - b.createdAt; });
    }
    return copy;
  }

  function saveTasks(t) {
    try { StorageService.set(STORAGE_KEYS.TASKS, t); }
    catch (err) { if (err && err.type === 'StorageQuotaError') Toast.warn('Storage full — changes may not be saved.'); }
  }

  function loadTasks() {
    var data = StorageService.get(STORAGE_KEYS.TASKS, []);
    if (!Array.isArray(data)) return [];
    return data.filter(function (item) {
      return item && typeof item.id === 'string' && item.id.length > 0 &&
        typeof item.text === 'string' && item.text.trim().length > 0 && item.text.length <= 200 &&
        typeof item.completed === 'boolean' &&
        typeof item.createdAt === 'number' && isFinite(item.createdAt);
    });
  }

  function loadSort() {
    var s = StorageService.get(STORAGE_KEYS.SORT, 'default');
    return ['default','alpha','completed-last'].indexOf(s) !== -1 ? s : 'default';
  }

  function saveSort(o) { StorageService.set(STORAGE_KEYS.SORT, o); }

  function renderTaskList() {
    var el = document.getElementById('task-list');
    if (!el) return;
    el.textContent = '';
    if (tasks.length === 0) return;
    var sorted = getSortedView(tasks, sortOption);
    for (var i = 0; i < sorted.length; i++) {
      var task = sorted[i];
      var li = document.createElement('li');
      li.className = 'todo__item';
      li.dataset.id = task.id;
      var cb = document.createElement('input');
      cb.type = 'checkbox'; cb.className = 'todo__item-checkbox'; cb.checked = task.completed;
      cb.setAttribute('aria-label', 'Mark task as done');
      var span = document.createElement('span');
      span.className = 'todo__item-text' + (task.completed ? ' completed' : '');
      span.textContent = task.text;
      var actions = document.createElement('div');
      actions.className = 'todo__item-actions';
      var editBtn = document.createElement('button');
      editBtn.className = 'btn btn--icon'; editBtn.textContent = 'Edit'; editBtn.dataset.action = 'edit';
      var delBtn = document.createElement('button');
      delBtn.className = 'btn btn--danger'; delBtn.textContent = 'Delete'; delBtn.dataset.action = 'delete';
      actions.appendChild(editBtn); actions.appendChild(delBtn);
      li.appendChild(cb); li.appendChild(span); li.appendChild(actions);
      el.appendChild(li);
    }
  }

  function showError(msg) {
    var el = document.getElementById('task-error');
    if (el) { el.setAttribute('role', 'alert'); el.textContent = msg; }
  }
  function clearError() {
    var el = document.getElementById('task-error');
    if (el) el.textContent = '';
  }

  function addTask(text) {
    var t = (text || '').trim();
    if (t === '') { showError('Task cannot be empty.'); return { valid: false }; }
    if (t.length > 200) { showError('Task must be 200 characters or fewer.'); return { valid: false }; }
    if (isDuplicate(t)) { showError('A task with this name already exists.'); return { valid: false }; }
    clearError();
    tasks.unshift({ id: generateId(), text: t, completed: false, createdAt: Date.now() });
    saveTasks(tasks); renderTaskList();
    return { valid: true };
  }

  function editTask(id, newText) {
    var t = (newText || '').trim();
    if (t === '') { showError('Task cannot be empty.'); return { valid: false }; }
    if (t.length > 200) { showError('Task must be 200 characters or fewer.'); return { valid: false }; }
    if (isDuplicate(t, id)) { showError('A task with this name already exists.'); return { valid: false }; }
    clearError();
    for (var i = 0; i < tasks.length; i++) { if (tasks[i].id === id) { tasks[i].text = t; break; } }
    saveTasks(tasks); renderTaskList();
    return { valid: true };
  }

  function deleteTask(id) {
    tasks = tasks.filter(function (t) { return t.id !== id; });
    saveTasks(tasks); renderTaskList();
  }

  function toggleComplete(id) {
    for (var i = 0; i < tasks.length; i++) { if (tasks[i].id === id) { tasks[i].completed = !tasks[i].completed; break; } }
    saveTasks(tasks); renderTaskList();
  }

  function setSort(o) { sortOption = o; saveSort(o); renderTaskList(); }

  function init() {
    tasks = loadTasks();
    sortOption = loadSort();
    renderTaskList();
    var sel = document.getElementById('sort-select');
    if (sel) { sel.value = sortOption; sel.addEventListener('change', function () { setSort(sel.value); }); }
    var btn = document.getElementById('task-add');
    var inp = document.getElementById('task-input');
    var err = document.getElementById('task-error');
    if (btn && inp) {
      btn.addEventListener('click', function () { addTask(inp.value); inp.value = ''; });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { addTask(inp.value); inp.value = ''; } });
    }
    if (inp && err) { inp.addEventListener('input', function () { err.textContent = ''; }); }
    var list = document.getElementById('task-list');
    if (list) {
      list.addEventListener('click', function (e) {
        var t = e.target; var item = t.closest('.todo__item'); if (!item) return;
        var id = item.dataset.id;
        if (t.type === 'checkbox') { toggleComplete(id); return; }
        var act = t.dataset ? t.dataset.action : null;
        if (act === 'delete') { deleteTask(id); }
        else if (act === 'edit') {
          var task = tasks.filter(function (x) { return x.id === id; })[0];
          if (!task) return;
          var span = item.querySelector('.todo__item-text');
          if (!span) return;
          var inp2 = document.createElement('input');
          inp2.type = 'text'; inp2.className = 'todo__item-edit-input'; inp2.value = task.text; inp2.maxLength = 200;
          span.parentNode.replaceChild(inp2, span); inp2.focus(); inp2.select();
          inp2.addEventListener('keydown', function (ev) {
            if (ev.key === 'Enter') { ev.preventDefault(); editTask(id, inp2.value); }
            else if (ev.key === 'Escape') { tasks = loadTasks(); renderTaskList(); }
          });
          inp2.addEventListener('blur', function () { setTimeout(function () { editTask(id, inp2.value); }, 150); });
        }
      });
    }
  }

  return { init: init, addTask: addTask, editTask: editTask, deleteTask: deleteTask, toggleComplete: toggleComplete, setSort: setSort, loadTasks: loadTasks, saveTasks: saveTasks, loadSort: loadSort };
})();



/* =============================================================
   QuickLinksWidget — link management (Req 8.1–8.10)
   Pattern: Revealing Module Pattern (IIFE)
   ============================================================= */
const QuickLinksWidget = (function () {
  var MAX_LINKS = 20;
  var links = [];

  /* ------------------------------------------------------------------
     generateId — UUID v4 via crypto.randomUUID with fallback
     ------------------------------------------------------------------ */
  function generateId() {
    if (window.crypto && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    /* Fallback for older environments */
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  /* ------------------------------------------------------------------
     validateLabel — empty check (Req 8.1, 8.3)
     @param {string} str
     @returns {{ valid: boolean, error: string|null }}
     ------------------------------------------------------------------ */
  function validateLabel(str) {
    var trimmed = (str || '').trim();
    if (trimmed === '') {
      return { valid: false, error: 'Label is required.' };
    }
    return { valid: true, error: null };
  }

  /* ------------------------------------------------------------------
     validateUrl — must start with http:// or https:// (Req 8.1, 8.4)
     @param {string} str
     @returns {{ valid: boolean, error: string|null }}
     ------------------------------------------------------------------ */
  function validateUrl(str) {
    var trimmed = (str || '').trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      return { valid: false, error: 'Please enter a valid URL starting with http:// or https://.' };
    }
    return { valid: true, error: null };
  }

  /* ------------------------------------------------------------------
     loadLinks — read from localStorage, validate per item (Req 8.9, 8.10)
     Drops items that fail validation (id non-empty, label 1-50, url http/https).
     @returns {Link[]}
     ------------------------------------------------------------------ */
  function loadLinks() {
    var raw = StorageService.get(STORAGE_KEYS.LINKS, []);
    if (!Array.isArray(raw)) {
      console.warn('[QuickLinksWidget] stored links is not an array — returning empty list');
      return [];
    }
    var valid = raw.filter(function (item) {
      if (!item || typeof item !== 'object') return false;
      if (typeof item.id !== 'string' || item.id === '') return false;
      if (typeof item.label !== 'string' || item.label.trim() === '' || item.label.length > 50) return false;
      if (typeof item.url !== 'string' || !/^https?:\/\//i.test(item.url)) return false;
      return true;
    });
    if (valid.length !== raw.length) {
      console.warn('[QuickLinksWidget] some links were dropped during validation');
    }
    return valid;
  }

  /* ------------------------------------------------------------------
     saveLinks — persist via StorageService, catch StorageQuotaError (Req 8.8)
     @param {Link[]} linksToSave
     ------------------------------------------------------------------ */
  function saveLinks(linksToSave) {
    try {
      StorageService.set(STORAGE_KEYS.LINKS, linksToSave);
    } catch (err) {
      if (err && err.type === 'StorageQuotaError') {
        Toast.warn('Storage full — changes may not be saved.');
      } else {
        console.warn('[QuickLinksWidget] saveLinks() error:', err);
      }
    }
  }

  /* ------------------------------------------------------------------
     renderLinkList — build DOM for all links (Req 8.2, 8.5, 8.6, 8.7)
     Each link renders as a button to open and a delete button.
     ------------------------------------------------------------------ */
  function renderLinkList() {
    var listEl = document.getElementById('link-list');
    if (!listEl) return;

    /* Clear existing items — textContent never innerHTML */
    listEl.textContent = '';

    links.forEach(function (link) {
      var item = document.createElement('div');
      item.className = 'links__item';
      item.setAttribute('role', 'listitem');
      item.dataset.id = link.id;

      /* Open-link button */
      var linkBtn = document.createElement('button');
      linkBtn.className = 'btn links__btn';
      linkBtn.textContent = link.label;
      linkBtn.dataset.action = 'open';
      linkBtn.dataset.id = link.id;
      linkBtn.setAttribute('type', 'button');

      /* Delete button */
      var delBtn = document.createElement('button');
      delBtn.className = 'btn links__delete-btn';
      delBtn.textContent = '\u2715';
      delBtn.dataset.action = 'delete';
      delBtn.dataset.id = link.id;
      delBtn.setAttribute('type', 'button');
      delBtn.setAttribute('aria-label', 'Delete link: ' + link.label);

      item.appendChild(linkBtn);
      item.appendChild(delBtn);
      listEl.appendChild(item);
    });

    updateAddButtonState();
  }

  /* ------------------------------------------------------------------
     updateAddButtonState — disable Add Link at cap 20 (Req 8.5)
     ------------------------------------------------------------------ */
  function updateAddButtonState() {
    var addBtn = document.getElementById('link-add');
    var capMsg = document.getElementById('link-cap-message');
    if (!addBtn || !capMsg) return;

    if (links.length >= MAX_LINKS) {
      addBtn.disabled = true;
      capMsg.textContent = 'Maximum of 20 links reached.';
    } else {
      addBtn.disabled = false;
      capMsg.textContent = '';
    }
  }

  /* ------------------------------------------------------------------
     addLink — validate label & URL, enforce cap, persist, re-render (Req 8.1–8.5, 8.8)
     @param {string} label
     @param {string} url
     ------------------------------------------------------------------ */
  function addLink(label, url) {
    var labelResult = validateLabel(label);
    var urlResult   = validateUrl(url);
    var labelErrorEl = document.getElementById('link-label-error');
    var urlErrorEl   = document.getElementById('link-url-error');

    /* Clear previous inline errors */
    if (labelErrorEl) labelErrorEl.textContent = '';
    if (urlErrorEl)   urlErrorEl.textContent   = '';

    if (!labelResult.valid) {
      if (labelErrorEl) labelErrorEl.textContent = labelResult.error;
      return;
    }

    if (!urlResult.valid) {
      if (urlErrorEl) urlErrorEl.textContent = urlResult.error;
      return;
    }

    /* Enforce 20-link cap */
    if (links.length >= MAX_LINKS) {
      updateAddButtonState();
      return;
    }

    var newLink = {
      id:    generateId(),
      label: label.trim(),
      url:   url.trim(),
    };

    links.push(newLink);
    saveLinks(links);
    renderLinkList();

    /* Clear input fields after successful add */
    var labelInput = document.getElementById('link-label-input');
    var urlInput   = document.getElementById('link-url-input');
    if (labelInput) labelInput.value = '';
    if (urlInput)   urlInput.value   = '';
  }

  /* ------------------------------------------------------------------
     deleteLink — remove by id, persist, re-render (Req 8.7, 8.8)
     @param {string} id
     ------------------------------------------------------------------ */
  function deleteLink(id) {
    links = links.filter(function (link) {
      return link.id !== id;
    });
    saveLinks(links);
    renderLinkList();
  }

  /* ------------------------------------------------------------------
     handleListClick — delegated click handler for #link-list (Req 8.6, 8.7)
     data-action="open"  → window.open with '_blank', 'noopener,noreferrer'
     data-action="delete" → deleteLink()
     ------------------------------------------------------------------ */
  function handleListClick(event) {
    var target = event.target;
    var action = target.dataset.action;
    var id     = target.dataset.id;
    if (!action || !id) return;

    event.preventDefault();

    if (action === 'delete') {
      deleteLink(id);
    } else if (action === 'open') {
      var link = links.find(function (l) { return l.id === id; });
      if (link) {
        window.open(link.url, '_blank', 'noopener,noreferrer');
      }
    }
  }

  /* ------------------------------------------------------------------
     init — wire DOM events, load initial state (Req 8.1, 8.9, 8.10)
     @param {string}  [containerId]  — unused (DOM wired by ID); kept for API compat
     @param {Link[]}  [initialLinks] — optional preloaded links
     ------------------------------------------------------------------ */
  function init(containerId, initialLinks) {
    links = (initialLinks !== undefined) ? initialLinks : loadLinks();
    renderLinkList();

    /* #link-add click → addLink */
    var addBtn = document.getElementById('link-add');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        var labelInput = document.getElementById('link-label-input');
        var urlInput   = document.getElementById('link-url-input');
        addLink(labelInput ? labelInput.value : '', urlInput ? urlInput.value : '');
      });
    }

    /* #link-list delegated click → open or delete */
    var listEl = document.getElementById('link-list');
    if (listEl) {
      listEl.addEventListener('click', handleListClick);
    }

    /* Clear inline errors on input change */
    var labelInput   = document.getElementById('link-label-input');
    var urlInput     = document.getElementById('link-url-input');
    var labelErrorEl = document.getElementById('link-label-error');
    var urlErrorEl   = document.getElementById('link-url-error');

    if (labelInput && labelErrorEl) {
      labelInput.addEventListener('input', function () {
        labelErrorEl.textContent = '';
      });
    }

    if (urlInput && urlErrorEl) {
      urlInput.addEventListener('input', function () {
        urlErrorEl.textContent = '';
      });
    }
  }

  /* ---- Public API ---- */
  return {
    init:         init,
    addLink:      addLink,
    deleteLink:   deleteLink,
    loadLinks:    loadLinks,
    saveLinks:    saveLinks,
    validateLabel: validateLabel,
    validateUrl:  validateUrl,
  };
})();

/* =============================================================
   App — boot sequence (Req 10.2, 12.1)
   ============================================================= */
const App = (function () {

  function init() {
    // 1. Wire theme toggle button
    var themeToggleBtn = document.getElementById('theme-toggle');
    if (themeToggleBtn) {
      themeToggleBtn.addEventListener('click', function () {
        ThemeService.toggle();
      });
    }

    // 2. Initialize all widgets with hydrated state
    GreetingWidget.init();
    TimerWidget.init();
    TodoWidget.init();
    QuickLinksWidget.init('quick-links');
  }

  return { init: init };
})();

document.addEventListener('DOMContentLoaded', function () {
  App.init();
});
