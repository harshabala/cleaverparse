import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SPRING, getAnimationConfig, prefersReducedMotion, springIsDone, springStep } from "../src/animation";

function simulate(target: number, config = DEFAULT_SPRING, maxSteps = 2000) {
    let value = 0;
    let velocity = 0;
    for (let i = 0; i < maxSteps; i++) {
        ({ value, velocity } = springStep(value, velocity, target, config));
        if (springIsDone(value, velocity, target)) return { steps: i + 1, value };
    }
    return { steps: maxSteps, value };
}

describe("spring physics", () => {
    it("moves toward the target", () => {
        const { value } = springStep(0, 0, 100);
        expect(value).toBeGreaterThan(0);
    });
    it("is stable and settles on the target", () => {
        const r = simulate(100);
        expect(r.steps).toBeLessThan(2000);
        expect(r.value).toBeCloseTo(100, 2);
    });
    it("holds still when already at the target", () => {
        expect(springStep(5, 0, 5)).toEqual({ value: 5, velocity: 0 });
    });
    it("reports done only when both position and velocity are small", () => {
        expect(springIsDone(1, 0, 1)).toBe(true);
        expect(springIsDone(1, 5, 1)).toBe(false);
        expect(springIsDone(2, 0, 1)).toBe(false);
    });
});

describe("reduced motion", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("is false without a browser environment", () => {
        expect(prefersReducedMotion()).toBe(false);
        expect(getAnimationConfig(DEFAULT_SPRING)).toBe(DEFAULT_SPRING);
    });
    it("returns a near-instant spring when the user prefers reduced motion", () => {
        vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
        expect(prefersReducedMotion()).toBe(true);
        expect(getAnimationConfig(DEFAULT_SPRING).stiffness).toBeGreaterThan(DEFAULT_SPRING.stiffness);
    });
});
