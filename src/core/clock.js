/** Injectable time source. Production uses wall time; tests provide a fake clock. */
export const systemClock = Object.freeze({ now: () => Date.now() });
