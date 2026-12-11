import { createApp } from './app';
import { connectDb, disconnectDb } from './config/db';
import { env } from './config/env';

async function start() {
  await connectDb(env.MONGODB_URI);
  console.log('Connected to MongoDB');

  const server = createApp().listen(env.PORT, () => {
    console.log(`API running at http://localhost:${env.PORT}`);
  });

  // Close the server and the database connection cleanly on Ctrl+C or a stop signal.
  const shutdown = () => {
    server.close(() => {
      void disconnectDb().finally(() => process.exit(0));
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((error) => {
  console.error('Could not start the server:', error);
  process.exit(1);
});
