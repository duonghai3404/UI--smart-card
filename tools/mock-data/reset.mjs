// Explicitly reset local demo data. Never touches PostgreSQL or production data.
import { unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
await import('./generate.mjs');
await import('./validate.mjs');
try { await unlink(resolve('.cache/mock-data-state.json')); console.log('Removed local development overlay'); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
