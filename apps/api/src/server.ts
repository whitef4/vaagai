import { createServer } from 'node:http';

import { createApp } from './app.js';
import { env } from './env.js';

const app = createApp();
const server = createServer(app);

server.listen(env.port, () => {
  console.log(`API listening on port ${env.port}`);
});
