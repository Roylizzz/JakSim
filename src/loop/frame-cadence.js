// Phase is a deadline, not the timestamp of the last accepted rAF. Rounding
// each interval up to a whole refresh would turn a 60 cap into 37.5 at 75 Hz.
export function createFrameCadence() {
  let deadline = null;
  let start = null, intervals = 0;
  return {
    reset() {
      deadline = start = null;
      intervals = 0;
    },
    accept(now, cap) {
      if (!cap) {
        deadline = null;
        return true;
      }
      const period = 1000 / cap;
      if (deadline !== null && now + 0.5 < deadline) return false;
      // Keep fractional overshoot, but never replay missed frames after a stall.
      if (deadline === null || now - deadline >= period) deadline = now;
      deadline += period;
      return true;
    },
    // Mean wall-clock interval between successful composer submissions.
    // This is independent of simulation dt, AQ, and display refresh callbacks.
    record(now) {
      if (start === null) { start = now; return 0; }
      const elapsed = now - start;
      intervals++;
      if (elapsed < 500) return 0;
      const mean = elapsed / intervals;
      start = now;
      intervals = 0;
      return mean;
    },
  };
}
