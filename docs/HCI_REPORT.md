# HCI Report — Student Life Planner

## Visual identity "Ink & Ember"
Warm-paper light theme and deep-ink dark theme, six accent colours, subtle glassmorphism, aurora/grain background, comfortable/compact density. Lightweight 3D: **Momentum Orbit** (CSS 3D + SVG rings: completion, focus, streak, XP) with pointer tilt, drag-to-spin, keyboard/hover inspection; canvas confetti on task completion; count-up numbers; sparklines; chart tooltips. No WebGL / external libraries.

## Nielsen's 10 heuristics
| # | Heuristic | Implementation |
|---|---|---|
| 1 | Visibility of system status | Sync indicator, toasts (aria-live), progress rings, completion animation + XP feedback, orb readouts, active nav state, document title per view |
| 2 | Match with real world | Student vocabulary (tasks, deadlines, focus, streak), localized dates/numbers, prayer/habit domains |
| 3 | User control & freedom | Undo in toasts and Ctrl+Z, Esc closes modals, cancel buttons, confirm for destructive actions |
| 4 | Consistency & standards | Single design-token system, uniform buttons/badges/cards/modals, standard keyboard behaviour |
| 5 | Error prevention | Required-field validation with inline message, confirm dialogs, medication safety banner, no double-dose guidance |
| 6 | Recognition over recall | Icons + labels, visible filters, search with shortcut hint, onboarding tour |
| 7 | Flexibility & efficiency | Shortcuts (N, /, Ctrl+Z), drag reorder, quick add, density and accent settings, collapsible sidebar |
| 8 | Aesthetic & minimalist design | Clear hierarchy, generous spacing, decorative motion limited and optional |
| 9 | Error recovery | Plain-language errors, undo of delete/complete, safe fallback DB |
| 10 | Help & documentation | Onboarding tour (re-launchable from Settings), tooltips/hints, orb hint |

## Accessibility
Skip link; visible focus rings; modal focus trap, inert background and focus restore; Enter/Space on role=button elements; aria-live toasts; chart aria summaries; 44px touch targets; reduced motion (OS setting and in-app toggle, also disables 3D/confetti); forced-colors and print styles; colour never the only signal (labels/icons).

## Languages
English, French, Arabic with full RTL (logical CSS properties, bidi isolation of numbers/times). UI strings via key dictionary plus a phrase/pattern translation layer (`i18n-phrases.js`) that also translates dynamically inserted content; user-entered data is never translated.

## Verification performed
Automated Playwright runs (Chromium, PHP built-in server, SQLite fallback): 18 views × light/dark × EN/FR/AR with no console/page errors and no horizontal overflow; 20 interaction checks (orb, keyboard, completion animation, undo, focus trap, validation, accent switch, sidebar collapse, reduced motion, mobile drawer). Not tested: real MySQL under XAMPP.
