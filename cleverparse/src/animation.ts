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
 * Advance spring simulation by one step (60fps assumption).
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
  
  const newVelocity = currentVelocity + acceleration * (1 / 60);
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

  if (prefersReducedMotion()) {
    applyCSSProperty(element, property, targetValue);
    onComplete?.();
    return () => {};
  }

  // Initialize from current computed style
  const cssProps = getComputedStyle(element) as unknown as Record<string, string>;
  const initial = cssProps[getCSSProperty(property)] || '';
  if (property === 'scale') {
    value = initial === 'none' ? 1 : parseFloat(initial);
  } else if (property === 'opacity') {
    value = parseFloat(initial);
  } else {
    value = parseFloat(initial) || 0;
  }
  
  let rafId = 0;
  let cancelled = false;
  
  function tick() {
    if (cancelled) return;
    
    const result = springStep(value, velocity, targetValue, config);
    value = result.value;
    velocity = result.velocity;
    
    applyCSSProperty(element, property, value);
    
    if (!springIsDone(value, velocity, targetValue)) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      applyCSSProperty(element, property, targetValue);
      onComplete?.();
    }
  }
  
  rafId = window.requestAnimationFrame(tick);
  
  return () => {
    cancelled = true;
    window.cancelAnimationFrame(rafId);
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
  window.setTimeout(() => element.classList.remove(className), duration);
}

/**
 * Animate a CSS custom property (like --toggle-thumb-offset).
 */
export function animateCSSVariable(
  element: HTMLElement,
  variableName: string,
  targetValue: number,
  config: SpringConfig = DEFAULT_SPRING
): () => void {
  if (prefersReducedMotion()) {
    element.style.setProperty(variableName, String(targetValue));
    return () => {};
  }

  const initial = parseFloat(getComputedStyle(element).getPropertyValue(variableName)) || 0;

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
      rafId = window.requestAnimationFrame(tick);
    } else {
      element.style.setProperty(variableName, String(targetValue));
    }
  }
  
  rafId = window.requestAnimationFrame(tick);
  
  return () => {
    cancelled = true;
    window.cancelAnimationFrame(rafId);
  };
}

/**
 * Check if user prefers reduced motion.
 */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
