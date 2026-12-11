export function remaining(session, now = Date.now()) {
  return session.paused
    ? session.remaining
    : Math.max(0, Math.ceil((session.deadline - now) / 1000));
}
