import { createApp } from './app.js';
import { loadConfig } from './config/index.js';

/**
 * Entry point: reads the configuration, starts the HTTP server and stops it cleanly.
 */
function main() {
  let config;
  try {
    config = loadConfig();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }

  const app = createApp({ config });
  const server = app.listen(config.port, () => {
    console.log(`API listening on http://localhost:${config.port} (${config.env})`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received, closing the server`);
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main();
