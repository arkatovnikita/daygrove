import { Injectable } from '@nestjs/common';
import { Temporal } from 'temporal-polyfill';

@Injectable()
export class Clock {
  now(): Temporal.Instant {
    return Temporal.Now.instant();
  }

  nowAsDate(): Date {
    return new Date(this.now().epochMilliseconds);
  }
}
