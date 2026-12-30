import { MarkFrame, type MarkProps } from "./MarkFrame";

export type MoodLevel = 1 | 2 | 3 | 4 | 5;

/** Silhouette per level; exported so tests can assert the five outlines differ. */
export const MOOD_PATHS: Record<MoodLevel, string> = {
  1: "M3 17h18M8 17a4 4 0 0 0 8 0",
  2: "M3 17h18M8.5 17a5 5 0 0 1 7 0",
  3: "M3 17h18M8 17a4 4 0 0 1 8 0",
  4: "M3 17h18M15.5 11a3.5 3.5 0 1 1-7 0a3.5 3.5 0 0 1 7 0",
  5: "M3 17h18M15 10a3 3 0 1 1-6 0a3 3 0 0 1 6 0M12 3.5v1.5M6.5 5.8l1 1M17.5 5.8l-1 1M4.5 10h1.5M18 10h1.5",
};

export function MoodShape({ level, ...rest }: MarkProps & { level: MoodLevel }) {
  return (
    <MarkFrame {...rest}>
      <path d={MOOD_PATHS[level]} />
    </MarkFrame>
  );
}
