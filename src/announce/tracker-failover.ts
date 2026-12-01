export const MAX_CONSECUTIVE_FAILURES = 5;

export interface TrackerPosition {
  trackerIndex: number;
  consecutiveFailures: number;
}

export function advanceOnFailure(position: TrackerPosition, trackerCount: number): TrackerPosition & { switched: boolean } {
  const consecutiveFailures = position.consecutiveFailures + 1;

  if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES && trackerCount > 1) {
    return {
      trackerIndex: (position.trackerIndex + 1) % trackerCount,
      consecutiveFailures: 0,
      switched: true,
    };
  }

  return { trackerIndex: position.trackerIndex, consecutiveFailures, switched: false };
}
