import type { Checkpoint } from "./adminApi";

export function suggestNextCheckpointCode(
  checkpoints: readonly Checkpoint[],
): string | null {
  const maximum = checkpoints.reduce((currentMaximum, checkpoint) => {
    const match = /^LKU-CP-([0-9]{4})$/.exec(checkpoint.code);
    return match
      ? Math.max(currentMaximum, Number.parseInt(match[1] ?? "0", 10))
      : currentMaximum;
  }, 0);
  if (maximum >= 9999) {
    return null;
  }
  return `LKU-CP-${String(maximum + 1).padStart(4, "0")}`;
}
