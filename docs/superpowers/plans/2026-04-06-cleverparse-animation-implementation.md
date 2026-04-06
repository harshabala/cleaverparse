# CleverParse Animation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add playful spring-based animations to the CleverParse Obsidian plugin for delightful micro-interactions.

**Architecture:** Lightweight spring physics utility in TypeScript + CSS stylesheet injected via Obsidian's plugin API. No external animation libraries.

**Tech Stack:** Vanilla TypeScript, CSS custom properties, requestAnimationFrame for spring physics.

---

## File Structure

| File | Responsibility |
|------|----------------|
| `src/animation.ts` | Spring physics engine, easing functions, RAF-based animation helpers |
| `src/styles.css` | All animation keyframes, transition classes, reduced-motion override |
| `src/modal.ts` | Progress modal with animated progress bar, log entries, success/error animations |
| `src/settings.ts` | Spring button classes, collapsible section animation |
| `src/main.ts` | Stylesheet injection on plugin load |

---

## Task 1: Create Spring Physics Utility

**Files:**
- Create: `cleverparse/src/animation.ts`

- [ ] **Step 1: Write spring physics engine**

```typescript
/**
 * Lightweight spring physics for playful animations.
 * No external dependencies.
 */

export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass: number;
}

export const DEFAULT_SPRING: SpringConfig = {
  stiffness: 300,
  damping: 20,
  mass: 1,
};

export const PLAYFUL_SPRING: SpringConfig = {
  stiffness: 300,
  damping: 15,
  mass: 1,
};

export const SNAPPY_SPRING: SpringConfig = {
  stiffness: 350,
  damping: 25,
  mass: 1,
};

export const ELEGANT_SPRING: SpringConfig = {
  stiffness: 280,
  damping: 18,
  mass: 1,
};

/**
 * Advance spring simulation by one step.
 * Returns { value, velocity } for the next frame.
 */
export function springStep(
  currentValue: number,
  currentVelocity: number,
  targetValue: number,
  config: SpringConfig = DEFAULT_SPRING
): { value: number; velocity: number } {
  const { stiffness, damping, mass } = config;
  
  const displacement = currentValue - targetValue;
  const springForce = -stiffness * displacement;
  const dampingForce = -damping * currentVelocity;
  const acceleration = (springForce + dampingForce) / mass;
  
  const newVelocity = currentVelocity + acceleration * (1 / 60); // assuming 60fps
  const newValue = currentValue + newVelocity * (1 / 60);
  
  return { value: newValue, velocity: newVelocity };
}

/**
 * Check if spring animation has effectively completed.
 */
export function springIsDone(
  currentValue: number,
  currentVelocity: number,
  targetValue: number,
  threshold: number = 0.001
): boolean {
  return Math.abs(currentVelocity) < threshold && 
         Math.abs(currentValue - targetValue) < threshold;
}

/**
 * Animate a CSS property using spring physics.
 * Returns a cleanup function to cancel the animation.
 */
export function animateSpring(
  element: HTMLElement,
  property: 'scale' | 'opacity' | 'translateY' | 'translateX' | 'width',
  targetValue: number,
  config: SpringConfig = DEFAULT_SPRING,
  onComplete?: () => void
): () => void {
  let value: number;
  let velocity = 0;
  
  // Initialize from current computed style
  const initial = getComputedStyle(element)[getCSSProperty(property)];
  if (property === 'scale') {
    value = initial === 'none' ? 1 : parseFloat(initial);
  } else if (property === 'opacity') {
    value = parseFloat(initial);
  } else {
    value = parseFloat(initial) || 0;
  }
  
  let rafId: number;
  let cancelled = false;
  
  function tick() {
    if (cancelled) return;
    
    const result = springStep(value, velocity, targetValue, config);
    value = result.value;
    velocity = result.velocity;
    
    applyCSSProperty(element, property, value);
    
    if (!springIsDone(value, velocity, targetValue)) {
      rafId = requestAnimationFrame(tick);
    } else {
      applyCSSProperty(element, property, targetValue);
      onComplete?.();
    }
  }
  
  rafId = requestAnimationFrame(tick);
  
  return () => {
    cancelled = true;
    cancelAnimationFrame(rafId);
  };
}

function getCSSProperty(property: string): string {
  switch (property) {
    case 'scale': return 'transform';
    case 'translateY': return 'transform';
    case 'translateX': return 'transform';
    case 'width': return 'width';
    case 'opacity': return 'opacity';
    default: return property;
  }
}

function applyCSSProperty(element: HTMLElement, property: string, value: number) {
  switch (property) {
    case 'scale':
      element.style.transform = `scale(${value})`;
      break;
    case 'translateY':
      element.style.transform = `translateY(${value}px)`;
      break;
    case 'translateX':
      element.style.transform = `translateX(${value}px)`;
      break;
    case 'opacity':
      element.style.opacity = String(value);
      break;
    case 'width':
      element.style.width = `${value}px`;
      break;
  }
}

/**
 * Add a class temporarily and remove it after a duration.
 */
export function addTemporaryClass(
  element: HTMLElement,
  className: string,
  duration: number = 300
): void {
  element.classList.add(className);
  setTimeout(() => element.classList.remove(className), duration);
}
```

- [ ] **Step 2: Add CSS custom property animation helpers**

```typescript
/**
 * Animate a CSS custom property (like --toggle-thumb-offset).
 */
export function animateCSSVariable(
  element: HTMLElement,
  variableName: string,
  targetValue: number,
  config: SpringConfig = DEFAULT_SPRING
): () => void {
  const initial = parseFloat(
    getComputedStyle(element).getPropertyValue(variableName) || '0'
  );
  
  let value = initial;
  let velocity = 0;
  let rafId: number;
  let cancelled = false;
  
  function tick() {
    if (cancelled) return;
    
    const result = springStep(value, velocity, targetValue, config);
    value = result.value;
    velocity = result.velocity;
    
    element.style.setProperty(variableName, String(value));
    
    if (!springIsDone(value, velocity, targetValue)) {
      rafId = requestAnimationFrame(tick);
    } else {
      element.style.setProperty(variableName, String(targetValue));
    }
  }
  
  rafId = requestAnimationFrame(tick);
  
  return () => {
    cancelled = true;
    cancelAnimationFrame(rafId);
  };
}
```

- [ ] **Step 3: Add reduced motion check**

```typescript
/**
 * Check if user prefers reduced motion.
 */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Get appropriate animation config based on user preferences.
 */
export function getAnimationConfig(preferred: SpringConfig): SpringConfig {
  if (prefersReducedMotion()) {
    return { stiffness: 1000, damping: 100, mass: 1 }; // Near-instant
  }
  return preferred;
}
```

- [ ] **Step 4: Commit**

```bash
cd /Users/harshabalakrishnan/Documents/CleaverParse/cleverparse
git add src/animation.ts
git commit -m "feat: add spring physics animation utility"
```

---

## Task 2: Create CSS Stylesheet

**Files:**
- Create: `cleverparse/src/styles.css`

- [ ] **Step 1: Write animation keyframes and classes**

```css
/* CleverParse Animation Stylesheet */

/* Modal entrance - spring in */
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

/* Progress bar container */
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

/* Log entry stagger animation */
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

/* Success item pop-in with spring bounce */
.cleverparse-success-item {
  animation: cleverparse-pop-in 250ms cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
}

@keyframes cleverparse-pop-in {
  0% { transform: scale(0.8); opacity: 0; }
  60% { transform: scale(1.05); }
  100% { transform: scale(1); opacity: 1; }
}

/* Checkmark pulse on success */
.cleverparse-check-pulse {
  display: inline-block;
  animation: cleverparse-check-pulse 200ms ease-out;
}

@keyframes cleverparse-check-pulse {
  0% { transform: scale(1); }
  50% { transform: scale(1.2); }
  100% { transform: scale(1); }
}

/* Error shake animation */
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

/* Button spring press effect */
.cleverparse-btn-spring {
  transition: transform 100ms cubic-bezier(0.34, 1.56, 0.64, 1);
}

.cleverparse-btn-spring:active {
  transform: scale(0.95);
}

/* Open note button hover */
.cleverparse-open-btn {
  transition: transform 100ms cubic-bezier(0.34, 1.56, 0.64, 1),
              box-shadow 100ms ease;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
}

.cleverparse-open-btn:hover {
  transform: scale(1.05);
  box-shadow: 0 2px 8px rgba(0,0,0,0.15);
}

/* Open note button entrance */
.cleverparse-open-btn-enter {
  opacity: 0;
  transform: translateX(10px);
  animation: cleverparse-btn-enter 150ms ease-out forwards;
}

@keyframes cleverparse-btn-enter {
  to {
    opacity: 1;
    transform: translateX(0);
  }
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

/* Settings collapsible animation */
.cleverparse-settings-details {
  overflow: hidden;
  transition: height 250ms ease-in-out, opacity 150ms ease;
}

.cleverparse-settings-details[open] .cleverparse-settings-content {
  animation: cleverparse-fade-in 150ms ease-out 50ms forwards;
  opacity: 0;
}

@keyframes cleverparse-fade-in {
  to { opacity: 1; }
}

/* Reduced motion - disable all animations */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

- [ ] **Step 2: Commit**

```bash
cd /Users/harshabalakrishnan/Documents/CleaverParse/cleverparse
git add src/styles.css
git commit -m "feat: add animation stylesheet with spring keyframes"
```

---

## Task 3: Update Modal with Animations

**Files:**
- Modify: `cleverparse/src/modal.ts`

- [ ] **Step 1: Read current modal.ts to understand line numbers**

(The file was read earlier. Key changes needed:)
- Add progress bar HTML in `onOpen()`
- Update `addSuccessItem()` to use spring animation classes
- Update `addErrorItem()` to use shake animation class
- Add staggered class to new log entries

- [ ] **Step 2: Add progress bar to onOpen()**

Replace line 24-25 (`const summary = this.contentContainer.createEl("h4");`) with:

```typescript
const summary = this.contentContainer.createEl("h4");
summary.setText(`Parsing ${this.totalFiles} document(s)...`);

// Progress bar
const progressBar = this.contentContainer.createDiv({ cls: "cleverparse-progress-bar" });
this.progressFill = progressBar.createDiv({ cls: "cleverparse-progress-fill" });
this.progressFill.style.width = "0%";
```

Add `progressFill` to the class properties:
```typescript
contentContainer!: HTMLElement;
logContainer!: HTMLElement;
cancelBtn!: HTMLButtonElement;
progressFill!: HTMLElement;  // ADD THIS
onCancel: () => void;
totalFiles: number;
parsedCount: number;
```

- [ ] **Step 3: Add updateProgress() method**

```typescript
updateProgress(percent: number) {
  if (this.progressFill) {
    this.progressFill.style.width = `${Math.min(100, Math.max(0, percent))}%`;
  }
}
```

- [ ] **Step 4: Update log() to add stagger class**

Replace `const entry = this.logContainer.createDiv();` with:

```typescript
const entry = this.logContainer.createDiv({ cls: "cleverparse-log-entry" });
// Apply stagger delay for first 10 entries
const entryCount = this.logContainer.children.length;
if (entryCount <= 10) {
  entry.style.animationDelay = `${(entryCount - 1) * 50}ms`;
}
```

- [ ] **Step 5: Update addSuccessItem() for spring animation**

Replace the success item creation (lines 56-74) with:

```typescript
addSuccessItem(fileName: string, targetPath: string) {
  this.parsedCount++;
  this.log(`✅ ${fileName} parsed successfully.`);
  
  // Update progress bar
  const percent = (this.parsedCount / this.totalFiles) * 100;
  this.updateProgress(percent);
  
  // Find the just-added log entry and mark it as success
  const entries = this.logContainer.querySelectorAll('.cleverparse-log-entry');
  const lastEntry = entries[entries.length - 1];
  if (lastEntry) {
    lastEntry.classList.add('cleverparse-success-item');
    // Pulse the checkmark
    const checkmark = lastEntry.querySelector('span');
    if (checkmark) {
      setTimeout(() => {
        checkmark.classList.add('cleverparse-check-pulse');
      }, 50);
    }
  }
  
  // Add "Open note" button for this file with stagger
  const itemRow = this.logContainer.createDiv({ 
    cls: "cleverparse-success-item",
    attr: { style: "display: flex; justify-content: space-between; align-items: center; margin-top: 5px;" }
  });
  itemRow.style.animationDelay = '100ms';
  
  const fileSpan = itemRow.createSpan({ text: `Parsed: ${fileName}` });
  
  const openBtn = itemRow.createEl("button", { 
    text: "Open note", 
    cls: "mod-cta cleverparse-open-btn cleverparse-open-btn-enter" 
  });
  openBtn.style.animationDelay = '200ms';
  openBtn.style.padding = "4px 12px";
  openBtn.style.fontSize = "0.8em";
  openBtn.onclick = async () => {
    const file = this.app.vault.getAbstractFileByPath(targetPath);
    if (file) {
      await this.app.workspace.getLeaf(true).openFile(file as any);
      this.close();
    }
  };

  if (this.parsedCount >= this.totalFiles) {
    this.titleEl.setText("CleverParse Finished");
    this.cancelBtn.innerText = "Close";
    this.cancelBtn.className = "mod-cta";
    this.cancelBtn.onclick = () => this.close();
  }
}
```

- [ ] **Step 6: Update addErrorItem() for shake animation**

Replace lines 83-91 with:

```typescript
addErrorItem(fileName: string, errorMessage: string) {
  this.parsedCount++;
  
  // Update progress bar
  const percent = (this.parsedCount / this.totalFiles) * 100;
  this.updateProgress(percent);
  
  const entry = this.logContainer.createDiv({ cls: "cleverparse-log-entry cleverparse-error-item" });
  entry.setText(`❌ Failed: ${fileName} - ${errorMessage}`);
  entry.style.color = "var(--text-error)";
  this.logContainer.scrollTop = this.logContainer.scrollHeight;
  
  if (this.parsedCount >= this.totalFiles) {
    this.titleEl.setText("CleverParse Finished (with errors)");
    this.cancelBtn.innerText = "Close";
    this.cancelBtn.onclick = () => this.close();
  }
}
```

Note: Remove the `log()` call and set text directly on entry to apply error class.

- [ ] **Step 7: Commit**

```bash
cd /Users/harshabalakrishnan/Documents/CleaverParse/cleverparse
git add src/modal.ts
git commit -m "feat: add progress bar and spring animations to modal"
```

---

## Task 4: Update Settings with Animations

**Files:**
- Modify: `cleverparse/src/settings.ts`

- [ ] **Step 1: Add spring class to buttons**

Find all `.addButton()` calls and add `cleverparse-btn-spring` class:

For the "Test LiteParse" button (line 78-79):
```typescript
.addButton(btn => btn
  .setButtonText("Run Test")
  .setClass("cleverparse-btn-spring")
  .onClick(async () => { ... }))
```

For the Cancel button in modal (already has class via `.setWarning()`, which is fine).

- [ ] **Step 2: Wrap collapsible section with animation classes**

Replace lines 165-167:
```typescript
const basesDetails = containerEl.createEl("details", { cls: "cleverparse-settings-details" });
basesDetails.createEl("summary", { text: "Bases & Smart Properties", cls: "cleverparse-settings-summary" });
const basesContainer = basesDetails.createDiv({ cls: "cleverparse-settings-content" });
```

- [ ] **Step 3: Commit**

```bash
cd /Users/harshabalakrishnan/Documents/CleaverParse/cleverparse
git add src/settings.ts
git commit -m "feat: add spring animations to settings UI"
```

---

## Task 5: Inject Stylesheet in Main Plugin

**Files:**
- Modify: `cleverparse/src/main.ts`

- [ ] **Step 1: Add stylesheet injection in onload()**

Add after line 11 (`await this.loadSettings();`):

```typescript
// Inject animation stylesheet
const style = document.createElement('style');
style.id = 'cleverparse-animations';
try {
  // Try to import the CSS as a raw string
  const css = require('./styles.css');
  style.textContent = css;
  document.head.appendChild(style);
} catch (e) {
  // Fallback: CSS will be loaded via esbuild CSS loader
  // This path works when using esbuild's CSS bundling
  console.log('CleverParse: CSS loaded via esbuild');
}
```

Actually, for Obsidian plugins with esbuild, the correct approach is:

```typescript
// In onload(), after loadSettings:
this.register(() => {
  const styleEl = document.getElementById('cleverparse-animations');
  if (styleEl) styleEl.remove();
});
```

And ensure esbuild is configured to bundle the CSS. Check `esbuild.config.mjs`:

- [ ] **Step 2: Verify esbuild config handles CSS**

Read `esbuild.config.mjs` and ensure CSS is bundled. If not, update it to use a CSS loader plugin.

- [ ] **Step 3: Add status bar pulse helper**

Add to `main.ts`:
```typescript
triggerStatusPulse() {
  const el = this.statusBarItem;
  el.classList.remove('cleverparse-status-pulse');
  void el.offsetWidth; // Force reflow to restart animation
  el.classList.add('cleverparse-status-pulse');
}
```

- [ ] **Step 4: Call pulse after parse completion**

In `commands.ts`, after batch completes, call `triggerStatusPulse()` via the callback.

But wait - `commands.ts` doesn't have access to the plugin instance directly. The `onProgress` callback is passed. We need to modify the callback signature to also accept a "pulse" signal.

In `main.ts` command callbacks (lines 27, 34), modify `updateStatusBar` to also accept a `pulse` boolean:

```typescript
updateStatusBar(status: string, secondsAgo: number, pulse?: boolean) {
  if (status === "Ready") {
    this.statusBarItem.setText(`CleverParse: Ready`);
  } else {
    this.statusBarItem.setText(`CleverParse: Last parsed ${status} • ${secondsAgo}s ago`);
  }
  if (pulse) {
    this.triggerStatusPulse();
  }
}
```

Then in `commands.ts` at line 93-94, after batch completes:
```typescript
if (onProgress) {
  onProgress(`${files.length} files`, elapsed, true); // true = pulse
}
```

- [ ] **Step 5: Commit**

```bash
cd /Users/harshabalakrishnan/Documents/CleaverParse/cleverparse
git add src/main.ts src/commands.ts esbuild.config.mjs
git commit -m "feat: inject animation stylesheet and add status bar pulse"
```

---

## Task 6: Verify Build and Test

**Files:**
- None (verification only)

- [ ] **Step 1: Run esbuild to verify CSS bundles correctly**

```bash
cd /Users/harshabalakrishnan/Documents/CleaverParse/cleverparse
npm run build
```

Expected: Builds without errors, main.js includes bundled CSS.

- [ ] **Step 2: Verify no TypeScript errors**

```bash
npm run lint 2>&1 || npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 3: Test plugin in Obsidian**

Copy plugin to vault's `.obsidian/plugins/cleverparse/` and enable.
Manual verification:
- [ ] Modal springs in with bounce
- [ ] Progress bar fills smoothly
- [ ] Log entries stagger in
- [ ] Success items pop with bounce
- [ ] Error items shake
- [ ] Buttons scale on press
- [ ] Status bar pulses on completion

---

## Spec Coverage Check

| Spec Requirement | Task |
|-----------------|------|
| Spring physics utility | Task 1 |
| Modal entrance with overshoot | Task 2, Task 3 |
| Progress bar with spring fill | Task 2, Task 3 |
| Log entry stagger (50ms) | Task 2, Task 3 |
| Success item pop-in bounce | Task 2, Task 3 |
| Error item shake | Task 2, Task 3 |
| Settings collapsible smooth | Task 2, Task 4 |
| Button spring press | Task 2, Task 4 |
| Status bar pulse | Task 2, Task 5 |
| Open note button hover/enter | Task 2, Task 3 |
| prefers-reduced-motion support | Task 2 |
| CSS stylesheet injection | Task 5 |

---

## Implementation Order

1. **Task 1** — Spring physics utility (foundation)
2. **Task 2** — CSS stylesheet (defines all animations)
3. **Task 3** — Modal (main animation target)
4. **Task 4** — Settings (secondary animations)
5. **Task 5** — Main plugin + stylesheet injection
6. **Task 6** — Build verification

---

## Notes

- The spring physics in `animation.ts` is provided as a reference implementation. Most animations will use CSS `cubic-bezier` for the spring feel since that's smoother than JS-driven springs for simple cases. The JS spring utility is available for cases where we need runtime-computed values (like the progress bar width).
- Obsidian's theming system via CSS variables ensures animations look good in both light and dark modes.
- The `register()` in main.ts ensures CSS is removed when the plugin is disabled.
