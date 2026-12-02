import 'dotenv/config';
import { createApp } from './app.js';
import { runMigrations } from './db/schema.js';
import { seedDemoData } from './db/seed.js';

runMigrations();
if (process.env.DEMO_MODE !== 'false') {
  seedDemoData(false);
}

const port = Number(process.env.PORT || 4000);
const app = createApp();

app.listen(port, '0.0.0.0', () => {
  console.log(`Feni Porda Gallery API running at http://localhost:${port}`);
});
