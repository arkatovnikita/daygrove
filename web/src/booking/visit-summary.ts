import { formatLongDay } from './clinic-date.ts';

interface Visit {
  serviceName: string;
  doctorName: string;
  date: string;
  time: string;
}

export function visitSummary(visit: Visit): string {
  return `${visit.serviceName} with ${visit.doctorName} on ${formatLongDay(visit.date)} at ${visit.time} London time.`;
}
