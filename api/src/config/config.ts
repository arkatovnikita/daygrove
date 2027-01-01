import 'dotenv/config';
import { readConfig } from './read-config.js';

export const config = readConfig(process.env);
