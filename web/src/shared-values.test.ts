import apiDemoData from '../../api/src/prisma/demo-data.ts?raw';
import apiSlots from '../../api/src/availability/slots.ts?raw';
import { demoAccounts } from './auth/demo-accounts.ts';
import {
  BOOKING_HORIZON_DAYS,
  CLINIC_TIME_ZONE,
} from './booking/clinic-date.ts';

function readConstant(source: string, name: string): string {
  const match = new RegExp(`export const ${name} = '?([^';]+)'?;`).exec(source);
  if (match === null) {
    throw new Error(`${name} is not in api/src/availability/slots.ts`);
  }
  return match[1];
}

function readDemoPasswords(source: string): Map<string, string> {
  const accounts = source.matchAll(
    /email: '([^']+)',\s*name: '[^']*',\s*role: '[^']*',\s*password: '([^']+)'/g,
  );
  return new Map([...accounts].map(([, email, password]) => [email, password]));
}

describe('values the website shares with the API', () => {
  it('uses the same clinic time zone', () => {
    expect(readConstant(apiSlots, 'CLINIC_TIME_ZONE')).toBe(CLINIC_TIME_ZONE);
  });

  it('lets clients book as far ahead as the API allows', () => {
    expect(Number(readConstant(apiSlots, 'BOOKING_HORIZON_DAYS'))).toBe(
      BOOKING_HORIZON_DAYS,
    );
  });

  it('offers demo logins that the API seed creates', () => {
    const apiPasswords = readDemoPasswords(apiDemoData);

    expect(apiPasswords.size).toBeGreaterThanOrEqual(demoAccounts.length);
    for (const account of demoAccounts) {
      expect(apiPasswords.get(account.email), account.email).toBe(
        account.password,
      );
    }
  });
});
