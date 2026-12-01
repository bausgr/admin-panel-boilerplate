// Entry point. Vercel detects this file (it imports express and default-exports the app) and runs the
// app as one function; locally it listens on PORT.
import type { Express } from 'express';
import { createApp } from './create-app.js';

const app: Express = createApp();

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, () => {
    console.log(`Admin panel running at http://localhost:${port}`);
  });
}

export default app;
