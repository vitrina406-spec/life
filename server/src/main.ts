import { loadConfig } from './config';
import { createApp } from './app';

async function main() {
  const cfg = loadConfig();
  const app = await createApp(cfg);
  await app.listen(cfg.PORT, '0.0.0.0');
  console.log(`LIFE API слушает порт ${cfg.PORT} (${cfg.NODE_ENV})`);
}
main().catch((e) => { console.error(e); process.exit(1); });
