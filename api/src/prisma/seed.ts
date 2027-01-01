import { db } from './db.js';
import { hashDemoPasswords, seedDemoDirectory } from './demo-data.js';

await seedDemoDirectory(db.orm, await hashDemoPasswords());

await db.close();
