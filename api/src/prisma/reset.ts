import { Temporal } from 'temporal-polyfill';
import { CLINIC_TIME_ZONE } from '../availability/slots.js';
import { db } from './db.js';
import { resetDemoData } from './demo-data.js';

await resetDemoData(db, Temporal.Now.plainDateISO(CLINIC_TIME_ZONE));

await db.close();
