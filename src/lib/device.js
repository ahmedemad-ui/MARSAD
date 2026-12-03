// One Android build for every phone: the app picks the full or the lighter look by the device's power.
export function isLite() {
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4; // GB, Chrome/Android only
  const small = Math.min(screen.width, screen.height) < 500;
  return cores <= 4 || mem <= 3 || (small && cores <= 6);
}

export const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Scene sizes for the intro canvas.
export function sceneBudget() {
  return isLite() ? { stars: 380, dots: 7000, fly: 120 } : { stars: 820, dots: 16000, fly: 260 };
}
