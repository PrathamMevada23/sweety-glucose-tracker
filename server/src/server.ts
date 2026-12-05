import { createApp } from './app.js';
import { readConfig } from './config/env.js';
import { connectDatabase } from './db/client.js';

const config = readConfig();
const { db, pool } = connectDatabase(config.databaseUrl);
const app = createApp(db, config);
const server = app.listen(config.port, () =>
  console.log(`Sweety API is listening on port ${config.port}.`),
);

function shutdown() {
  server.close(() => {
    void pool.end();
  });
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
