/**
 * ╔ PINGUIN NEXT — RELEASE MODE
 * ╠ ПРИЗНАЧЕННЯ: Розділяє production та робочі демонстрації.
 * ║ ЗАЛЕЖНОСТІ: Vite compile-time flag.
 * ║ ПУБЛІЧНИЙ API: RELEASE_MODE.
 * ║ ПРИНЦИП: Робочі демо не потрапляють у production bundle.
 * ╚
 */
export const RELEASE_MODE = typeof __PG_RELEASE__ !== 'undefined' && __PG_RELEASE__;
