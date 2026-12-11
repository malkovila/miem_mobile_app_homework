import { clamp } from '../../core/primitives.js';
export function setDuration(state, minutes) {
  state.duration = clamp(Math.round(minutes), 5, 120);
}
