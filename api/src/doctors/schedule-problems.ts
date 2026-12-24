export interface WorkingInterval {
  weekday: number;
  startTime: string;
  endTime: string;
}

export function findScheduleProblem(
  intervals: WorkingInterval[],
): string | null {
  for (const interval of intervals) {
    if (interval.startTime >= interval.endTime) {
      return `On day ${interval.weekday}, ${interval.startTime} must be earlier than ${interval.endTime}`;
    }
  }

  const sortedIntervals = [...intervals].sort((first, second) => {
    if (first.weekday !== second.weekday) {
      return first.weekday - second.weekday;
    }
    return first.startTime.localeCompare(second.startTime);
  });

  for (let index = 1; index < sortedIntervals.length; index++) {
    const previous = sortedIntervals[index - 1];
    const current = sortedIntervals[index];

    if (
      previous.weekday === current.weekday &&
      previous.endTime > current.startTime
    ) {
      return `On day ${current.weekday}, ${previous.startTime}-${previous.endTime} overlaps ${current.startTime}-${current.endTime}`;
    }
  }

  return null;
}
