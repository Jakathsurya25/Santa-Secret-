import { env, validateEnv } from './config/env.js';
import { initDatabase } from './db/index.js';
import { createApp } from './app.js';

async function bootstrap() {
  try {
    validateEnv();
    const repo = await initDatabase();
    const app = createApp();

    app.listen(env.port, () => {
      console.log(`🎁 Secret Santa, Sorted API listening on http://localhost:${env.port}`);
      console.log(`   Data provider : ${repo.provider}`);
      console.log(`   Auth provider : ${env.authProvider}`);
      console.log(`   Environment   : ${env.nodeEnv}`);
    });
  } catch (err) {
    console.error('❌ Failed to start server:', err.message);
    if (env.dataProvider === 'mongodb') {
      console.error('   Make sure MongoDB is running locally or update MONGODB_URI in server/.env.');
    }
    process.exit(1);
  }
}

bootstrap();
