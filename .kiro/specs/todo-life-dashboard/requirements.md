# Requirements Document

## Introduction

The To-Do Life Dashboard is a client-side web application that serves as a personal productivity homepage. It provides users with a real-time clock, a greeting, a focus (Pomodoro) timer, a to-do list, and quick-access links to favorite websites — all stored locally in the browser with no backend required. The application is built with HTML, CSS, and Vanilla JavaScript, and must function as both a standalone web page and a browser extension across Chrome, Firefox, Edge, and Safari.

Three optional challenges have been selected for this MVP:
- Custom name in greeting
- Prevent duplicate tasks
- Sort tasks

---

## Glossary

- **Dashboard**: The single-page web application described in this document.
- **Greeting_Widget**: The UI component that displays the current time, date, and a personalized greeting message.
- **Timer**: The UI component that implements a countdown focus timer (Pomodoro-style).
- **Todo_List**: The UI component that manages the user's task entries.
- **Task**: A single to-do item consisting of a text label and a completion status.
- **Quick_Links**: The UI component that displays and manages user-defined website shortcut buttons.
- **Link**: A single quick-link entry consisting of a label and a URL.
- **LocalStorage**: The browser's `localStorage` API used as the sole persistence layer.
- **Theme**: The visual color scheme of the Dashboard, either "light" or "dark".
- **Pomodoro_Duration**: The configurable countdown duration of the Timer, defaulting to 25 minutes.

---

## Requirements

### Requirement 1: Real-Time Greeting Widget

**User Story:** As a user, I want to see the current time, date, and a greeting based on the time of day, so that I always have a quick temporal reference when opening the Dashboard.

#### Acceptance Criteria

1. THE Greeting_Widget SHALL display the current local time in HH:MM:SS format, updated every second.
2. THE Greeting_Widget SHALL display the current local date in the format "Day, DD Month YYYY" (e.g., Tuesday, 28 July 2026).
3. WHEN the local hour is between 05:00 and 11:59, THE Greeting_Widget SHALL display the greeting "Good Morning".
4. WHEN the local hour is between 12:00 and 17:59, THE Greeting_Widget SHALL display the greeting "Good Afternoon".
5. WHEN the local hour is between 18:00 and 20:59, THE Greeting_Widget SHALL display the greeting "Good Evening".
6. WHEN the local hour is between 21:00 and 04:59 (inclusive), THE Greeting_Widget SHALL display the greeting "Good Night".
7. IF the system cannot retrieve the local time (e.g., JavaScript Date API failure), THEN THE Greeting_Widget SHALL display "--:--:--" for the time and "---" for the date without throwing an unhandled error.

---

### Requirement 2: Custom Name in Greeting

**User Story:** As a user, I want to personalize the greeting with my name, so that the Dashboard feels tailored to me.

#### Acceptance Criteria

1. THE Greeting_Widget SHALL display an input field or prompt that allows the user to enter a display name (1–50 characters).
2. WHEN the user submits a non-empty name of 1–50 characters, THE Greeting_Widget SHALL append the name to the greeting (e.g., "Good Morning, Alex").
3. IF the user submits a name exceeding 50 characters, THEN THE Greeting_Widget SHALL reject the input and display an inline validation message stating the name must be 50 characters or fewer.
4. WHEN the user saves a name, THE Dashboard SHALL persist the name to LocalStorage under a defined key within 500ms of submission.
5. WHEN the Dashboard loads and a saved name exists in LocalStorage, THE Greeting_Widget SHALL restore and display the saved name without prompting the user again.
6. IF the user clears the name field and saves, THEN THE Greeting_Widget SHALL revert to displaying the greeting without a name and THE Dashboard SHALL remove the name key from LocalStorage.

---

### Requirement 3: Focus Timer

**User Story:** As a user, I want a countdown timer I can start, stop, and reset, so that I can use the Pomodoro technique to manage my focus sessions.

#### Acceptance Criteria

1. THE Timer SHALL display the remaining time in MM:SS format, where MM is zero-padded 00–99 and SS is zero-padded 00–59.
2. WHEN the Dashboard loads and no custom Pomodoro_Duration is saved, THE Timer SHALL initialize with a default duration of 25 minutes (1500 seconds).
3. WHEN the user presses the Start button and the Timer is not running, THE Timer SHALL begin counting down by one second per real-world second, updating the display once per second.
4. WHEN the user presses the Stop button and the Timer is running, THE Timer SHALL pause at the current remaining time, preserving the remaining seconds exactly as displayed at the moment of pause.
5. WHEN the user presses the Reset button, THE Timer SHALL stop any active countdown and restore the display to the current Pomodoro_Duration.
6. WHEN the Timer countdown reaches 00:00, THE Timer SHALL stop and play an audible beep of at least one second duration.
7. WHEN the user presses the Start button and the Timer is already running, THE Timer SHALL take no action.
8. WHEN the user presses the Stop button and the Timer is not running, THE Timer SHALL take no action.

---

### Requirement 4: Configurable Pomodoro Duration

**User Story:** As a user, I want to change the default timer duration, so that I can adapt the focus sessions to my preferred work interval.

#### Acceptance Criteria

1. THE Timer SHALL provide a numeric input control that allows the user to specify a custom Pomodoro_Duration as a whole number of minutes between 1 and 120 (inclusive).
2. WHEN the user sets a new Pomodoro_Duration, THE Dashboard SHALL persist the value to LocalStorage and THE Timer display SHALL update immediately to reflect the new duration.
3. WHEN the Dashboard loads and a saved Pomodoro_Duration exists in LocalStorage, THE Timer SHALL initialize to the saved duration instead of the default 25 minutes.
4. IF the user enters a Pomodoro_Duration less than 1 minute or greater than 120 minutes, THEN THE Timer SHALL reject the input and display an inline validation message and THE Timer SHALL retain the previously valid Pomodoro_Duration.
5. IF the saved Pomodoro_Duration in LocalStorage is missing, non-numeric, less than 1, or greater than 120, THEN THE Timer SHALL fall back to the 25-minute default without throwing an unhandled error.

---

### Requirement 5: To-Do List — Core Task Management

**User Story:** As a user, I want to add, edit, mark as done, and delete tasks, so that I can track what I need to accomplish during the day.

#### Acceptance Criteria

1. THE Todo_List SHALL provide a text input field (maximum 200 characters) and an "Add" button to create new tasks.
2. WHEN the user submits a non-empty task text, THE Todo_List SHALL add a new Task with an uncompleted status at the top of the task list.
3. IF the user submits an empty task text, THEN THE Todo_List SHALL reject the submission and display an inline validation message below the input field.
4. WHEN the user activates the edit action on a Task, THE Todo_List SHALL replace the read-only task view in-place with an editable field pre-filled with the existing text (maximum 200 characters).
5. WHEN the user saves an edited Task, THE Todo_List SHALL update the Task text and persist the change to LocalStorage within 500ms.
6. WHEN the user marks a Task as done, THE Todo_List SHALL apply a strikethrough style to that Task.
7. IF the user saves an edited Task with an empty text, THEN THE Todo_List SHALL reject the save, display an inline validation message below the edit field, and retain the original task text.
8. WHEN the user unmarks a completed Task, THE Todo_List SHALL remove the completed style and restore the Task to an active state within 300ms.
9. WHEN the user deletes a Task, THE Todo_List SHALL remove the Task from the list and from LocalStorage.
10. THE Dashboard SHALL persist all Task entries (text and completion status) to LocalStorage after every add, edit, complete, or delete operation.
11. WHEN the Dashboard loads and saved Tasks exist in LocalStorage, THE Todo_List SHALL restore all Tasks with their saved completion status within 500ms of load.

---

### Requirement 6: Prevent Duplicate Tasks

**User Story:** As a user, I want the system to prevent me from adding identical tasks, so that my list stays clean and free of unintentional duplicates.

#### Acceptance Criteria

1. WHEN the user submits a new task whose text exactly matches the text of an existing Task (case-insensitive, after trimming leading and trailing whitespace), THE Todo_List SHALL reject the submission and the task is not added to the list.
2. WHEN a duplicate task submission is rejected, THE Todo_List SHALL display an inline message informing the user that the task already exists and SHALL remain visible until the user modifies the input text or cancels the add action.
3. WHEN the user edits a Task and saves with a text that matches another existing Task (case-insensitive, after trimming leading and trailing whitespace), THE Todo_List SHALL reject the save and display an inline duplication message and THE Todo_List SHALL retain the original task text in the editable field.
4. WHEN the inline duplication warning is displayed and the user modifies the input text or cancels the edit, THE Todo_List SHALL dismiss the duplication warning.

---

### Requirement 7: Sort Tasks

**User Story:** As a user, I want to sort my task list, so that I can view tasks in a meaningful order.

#### Acceptance Criteria

1. THE Todo_List SHALL provide a sort control with at least the following options: "Default (creation order)", "Alphabetical (A–Z)", and "Completed last". WHEN no saved sort preference exists, THE Todo_List SHALL default to "Default (creation order)".
2. WHEN the user selects a sort option, THE Todo_List SHALL re-render the task list in the selected order within 100ms.
3. THE Dashboard SHALL persist the user's selected sort option to LocalStorage, storing the sort option as a string value under a dedicated LocalStorage key.
4. WHEN the Dashboard loads and a saved sort option exists in LocalStorage, THE Todo_List SHALL render tasks in the saved sort order without displaying the default order first.
5. IF the saved sort option in LocalStorage is missing or does not match a valid option, THEN THE Todo_List SHALL fall back to "Default (creation order)".

---

### Requirement 8: Quick Links

**User Story:** As a user, I want to add, manage, and use shortcut buttons to favorite websites, so that I can navigate to them quickly from the Dashboard.

#### Acceptance Criteria

1. THE Quick_Links SHALL provide input fields for a link label (1–50 characters) and a URL (must begin with http:// or https://), and an "Add Link" button.
2. WHEN the user clicks the "Add Link" button after providing a valid label and URL, THE Quick_Links SHALL create a new Link button visible on the Dashboard.
3. IF the user submits an empty label, THEN THE Quick_Links SHALL reject the submission and display "Label is required."
4. IF the user submits a URL that does not begin with http:// or https://, THEN THE Quick_Links SHALL reject the submission and display "Please enter a valid URL starting with http:// or https://."
5. THE Quick_Links SHALL not accept more than 20 Links total; IF the limit is reached, THEN THE Quick_Links SHALL disable the Add Link button and display "Maximum of 20 links reached."
6. WHEN the user clicks a Link button, THE Dashboard SHALL open the associated URL in a new browser tab without navigating away from the Dashboard.
7. WHEN the user deletes a Link, THE Quick_Links SHALL remove the Link button from the Dashboard and from LocalStorage.
8. THE Dashboard SHALL persist all Link entries to LocalStorage after every add or delete operation.
9. WHEN the Dashboard loads and saved Links exist in LocalStorage, THE Quick_Links SHALL restore all Link buttons within 500ms of load.
10. IF LocalStorage is unavailable or the stored links data is unreadable, THEN THE Quick_Links SHALL initialize with an empty list without throwing an unhandled error.

---

### Requirement 9: Light / Dark Mode

**User Story:** As a user, I want to toggle between a light and dark color scheme, so that I can adjust the Dashboard to my visual preference or ambient lighting.

#### Acceptance Criteria

1. THE Dashboard SHALL provide a toggle control (e.g., a button or switch) to switch between light and dark Theme, visible and accessible from all areas of the Dashboard.
2. WHEN the user activates the dark Theme, THE Dashboard SHALL apply a dark color scheme to all UI components within 200 milliseconds of the user activating the toggle.
3. WHEN the user activates the light Theme, THE Dashboard SHALL apply a light color scheme to all UI components within 200 milliseconds of the user activating the toggle.
4. WHEN the user changes the Theme, THE Dashboard SHALL persist the selected Theme value ('light' or 'dark') to LocalStorage under a designated Theme key.
5. WHEN the Dashboard loads and a saved Theme exists in LocalStorage, THE Dashboard SHALL apply the saved Theme before rendering the UI, preventing a flash of the default Theme.
6. WHEN the Dashboard loads and no saved Theme exists in LocalStorage, THE Dashboard SHALL apply the light Theme by default.

---

### Requirement 10: Data Integrity and Persistence

**User Story:** As a user, I want my data to be reliably saved and restored, so that I never lose my tasks, links, or preferences between sessions.

#### Acceptance Criteria

1. THE Dashboard SHALL use a defined, documented LocalStorage key schema to avoid key collisions.
2. WHEN the Dashboard initializes, THE Dashboard SHALL read all persisted data from LocalStorage before rendering any widget.
3. IF LocalStorage data for a widget is missing or malformed (data that cannot be parsed as valid JSON or is missing required fields), THEN THE Dashboard SHALL initialize that widget with its default state (Tasks → empty list, Links → empty list, Timer → 25 minutes, Theme → light, Sort → Default, Name → empty) without throwing an unhandled error.
4. WHEN the user performs an action that modifies persistent data, THE Dashboard SHALL save the updated data to LocalStorage synchronously before the next user interaction is possible.
5. IF a LocalStorage write operation fails (e.g., quota exceeded), THEN THE Dashboard SHALL display a non-blocking warning message to the user without losing in-memory application state.

---

### Requirement 11: Structural and Compatibility Constraints

**User Story:** As a developer, I want the codebase to follow a strict file structure and be compatible with all major browsers, so that the project remains maintainable and universally accessible.

#### Acceptance Criteria

1. THE Dashboard SHALL be implemented using exactly one HTML file, one CSS file located in a `css/` directory, and one JavaScript file located in a `js/` directory.
2. THE Dashboard SHALL satisfy all acceptance criteria defined in this document in the latest stable versions of Chrome, Firefox, Edge, and Safari without polyfills or transpilation.
3. THE Dashboard SHALL use no external JavaScript frameworks, libraries, or CSS frameworks; only Vanilla JavaScript and native CSS.
4. THE Dashboard SHALL use no backend server; all logic and data storage SHALL be entirely client-side.

---

### Requirement 12: Performance and Visual Design

**User Story:** As a user, I want the Dashboard to load quickly and present a clean, readable interface, so that it serves as an effective and pleasant homepage.

#### Acceptance Criteria

1. WHEN a user opens the Dashboard on a connection of 10 Mbps or faster, THE Dashboard SHALL render all visible UI components within 2 seconds.
2. THE Dashboard SHALL maintain a responsive layout that adapts to viewport widths from 320px to at least 1920px.
3. THE Dashboard SHALL visually separate each widget (Greeting_Widget, Timer, Todo_List, Quick_Links) with distinct bounding regions (e.g., cards, panels, or bordered sections) so that each section is distinguishable at a glance.
4. THE Dashboard SHALL use a readable base font size of at least 14px for body text.
