# CleverParse Animation Design Spec

## Overview

Add playful spring-based animations to the CleverParse Obsidian plugin to create delightful micro-interactions that make the plugin feel polished and responsive.

## Design Principles

1. **Spring physics** — Use spring with `stiffness: 300, damping: 20` for natural overshoot-and-settle
2. **Under 300ms** — All user-facing animations complete within 300ms
3. **Subtle but present** — Animations enhance, never distract
4. **Consistent timing** — Similar elements use identical spring params
5. **Respect motion** — Honor `prefers-reduced-motion`

## Tech Stack

- **No external libraries** — Lightweight spring physics implemented in TypeScript
- **CSS custom properties** — Driven by Obsidian's theme system
- **Single stylesheet** — Injected via `injectStylesAndProps()`

---

## Animation Specifications

### 1. Spring Physics Utility (`src/animation.ts`)

Implement a minimal spring physics engine:

```typescript
interface SpringConfig {
  stiffness?: number;  // default: 300
  damping?: number;    // default: 20
  mass?: number;       // default: 1
}

// spring(targetValue, currentValue, velocity, config) → { value, velocity }
// Returns { value, velocity } for next frame
// Animation completes when |velocity| < 0.01 && |target - value| < 0.01

// animate(element, property, targetValue, config)
// Uses requestAnimationFrame, calls spring() per frame
// Cleans up RAF on completion
```

### 2. Progress Modal Animations

#### Modal Entrance (`modal.ts`)
- **Trigger:** When modal opens
- **Animation:** `scale(0.9) opacity(0)` → `scale(1) opacity(1)`
- **Spring params:** `stiffness: 280, damping: 18` (slightly overdamped for elegance)
- **Duration:** ~200ms with overshoot
- **CSS:** `transition: transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 200ms ease-out`

#### Progress Bar
- **Location:** Below "Parsing N document(s)..." header
- **Animation:** Width transitions with spring physics
- **Spring params:** `stiffness: 300, damping: 22` (moderate bounce)
- **Visual:** Uses `var(--background-secondary)` for track, `var(--interactive-accent)` for fill
- **Height:** 4px with 2px border-radius (rounded ends)

#### Log Entry Animations
- **Entrance:** Each new log entry fades in + slides up 8px
- **Stagger delay:** 50ms between entries (max 10 staggered)
- **Spring params:** `stiffness: 350, damping: 25` (snappy)
- **CSS:** `opacity 0→1, translateY(8px→0), 150ms ease-out`

#### Success Item Pop-in
- **Trigger:** When `addSuccessItem()` is called
- **Animation:** `scale(0.8) → scale(1.05) → scale(1.0)` (spring overshoot)
- **Spring params:** `stiffness: 300, damping: 15` (playful bounce)
- **Duration:** ~250ms
- **Also:** Checkmark emoji pulses once (scale 1→1.2→1, 200ms)

#### Error Item Animation
- **Animation:** Shake horizontally (translateX -4px → 4px → -2px → 0), 300ms
- **Color:** Text turns `var(--text-error)` with fade-in

### 3. Settings Animations

#### Collapsible Section
- **Trigger:** Clicking "Bases & Smart Properties" details/summary
- **Animation:** Height expands/collapses smoothly
- **CSS:** `transition: height 250ms ease-in-out, opacity 150ms ease`
- **Content fades in** 50ms after height expansion begins

#### Button Active State
- **Trigger:** On mousedown/touchstart
- **Animation:** `scale(0.95)` with spring return
- **CSS:** `transform: scale(0.95); transition: transform 100ms cubic-bezier(0.34, 1.56, 0.64, 1)`

#### Toggle Switch (within Setting)
- **Animation:** Thumb slides with spring overshoot
- **CSS custom property driven:** `--toggle-thumb-offset` animated via spring

### 4. Status Bar Animation

#### Parse Completion Pulse
- **Trigger:** After batch completes, status bar updates
- **Animation:** Text color briefly flashes `var(--interactive-accent)` then fades to `var(--text-muted)`
- **Duration:** 600ms total (300ms flash, 300ms fade)
- **CSS:** `transition: color 300ms ease`

### 5. "Open Note" Button (in Modal)

#### Hover Animation
- **Animation:** `scale(1.05)` with spring, subtle shadow lift
- **Spring params:** `stiffness: 400, damping: 20` (snappy, responsive)
- **CSS:** `transform: scale(1.05); box-shadow: 0 2px 8px rgba(0,0,0,0.15)`

#### Staggered Entrance
- **When:** After success item appears
- **Animation:** `opacity 0→1, translateX(10px→0)`
- **Delay:** 100ms after item pop-in completes
- **Duration:** 150ms

### 6. Notice Animations

#### Success Notice
- **Animation:** Slide down from top + fade in (like Obsidian's native notices)
- **Spring params:** `stiffness: 300, damping: 22`
- **Duration:** ~200ms

#### Error Notice
- **Animation:** Shake (same as error log items)
- **Duration:** 300ms

---

## CSS Stylesheet (`src/styles.css`)

```css
/* Spring transition for modal entrance */
.cleverparse-progress-container {
  animation: cleverparse-spring-in 200ms cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
}

@keyframes cleverparse-spring-in {
  from {
    opacity: 0;
    transform: scale(0.92) translateY(8px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

/* Progress bar */
.cleverparse-progress-bar {
  height: 4px;
  border-radius: 2px;
  background: var(--background-secondary);
  overflow: hidden;
  margin: 12px 0;
}

.cleverparse-progress-fill {
  height: 100%;
  background: var(--interactive-accent);
  border-radius: 2px;
  transition: width 150ms cubic-bezier(0.34, 1.56, 0.64, 1);
}

/* Log entry stagger */
.cleverparse-log-entry {
  opacity: 0;
  transform: translateY(8px);
  animation: cleverparse-fade-slide-in 150ms ease-out forwards;
}

@keyframes cleverparse-fade-slide-in {
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Success item pop */
.cleverparse-success-item {
  animation: cleverparse-pop-in 250ms cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
}

@keyframes cleverparse-pop-in {
  0% { transform: scale(0.8); opacity: 0; }
  60% { transform: scale(1.05); }
  100% { transform: scale(1); opacity: 1; }
}

/* Error shake */
.cleverparse-error-item {
  animation: cleverparse-shake 300ms ease-out forwards;
}

@keyframes cleverparse-shake {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-4px); }
  40% { transform: translateX(4px); }
  60% { transform: translateX(-2px); }
  80% { transform: translateX(2px); }
}

/* Button spring press */
.cleverparse-btn-spring {
  transition: transform 100ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.cleverparse-btn-spring:active {
  transform: scale(0.95);
}

/* Status bar pulse */
.cleverparse-status-pulse {
  animation: cleverparse-pulse 600ms ease-out forwards;
}

@keyframes cleverparse-pulse {
  0% { color: var(--interactive-accent); }
  50% { color: var(--interactive-accent); }
  100% { color: var(--text-muted); }
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## File Changes

| File | Change |
|------|--------|
| `src/animation.ts` | **New** — Spring physics utility |
| `src/styles.css` | **New** — All animation keyframes and classes |
| `src/modal.ts` | Add progress bar, animate log entries, spring entrances |
| `src/settings.ts` | Add spring classes to buttons, animate collapsible |
| `src/main.ts` | Inject stylesheet, status bar pulse on finish |

---

## Acceptance Criteria

1. Modal entrance has visible spring overshoot (scale past 1.0 then settle)
2. Progress bar fills smoothly with slight bounce at end
3. Log entries fade+slide in with 50ms stagger
4. Success items pop in with bounce
5. Error items shake
6. Settings collapsible expands smoothly
7. Buttons scale down on press with spring return
8. Status bar pulses accent color on completion
9. All animations respect `prefers-reduced-motion`
10. No animation exceeds 300ms for user-initiated actions
