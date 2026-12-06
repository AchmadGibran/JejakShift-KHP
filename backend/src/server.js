'use strict';

// Titik masuk lokal/Docker/Render. Di Vercel, `src/app.js` dipakai langsung sebagai fungsi serverless.
const app = require('./app');
const config = require('./config');
const { close } = require('./db/pool');

const server = app.listen(config.port, () => {
  console.log(
    `[server] http://localhost:${config.port}${config.docsEnabled ? '  (docs: /api/docs)' : ''}`,
  );
});

const shutdown = () =>
  server.close(async () => {
    await close();
    process.exit(0);
  });
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
