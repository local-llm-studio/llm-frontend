import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, vi } from "vitest";

afterEach(() => cleanup());

// findBy/waitFor give up after this long: a busy PC (other tests, a build) is slower than 1 s
configure({ asyncUtilTimeout: 5000 });

// jsdom has no matchMedia; the theme code needs it.
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })),
});
