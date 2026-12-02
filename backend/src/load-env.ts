import { config } from 'dotenv';
import { resolve } from 'path';

config({ path: [resolve(process.cwd(), '.env'), resolve(process.cwd(), '..', '.env')], quiet: true });
