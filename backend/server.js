import { createApp } from './src/app.js';
import { env } from './src/config/env.js';
import { connectSql } from './src/config/db.js';

const app = createApp();

async function bootstrap() {
  try {
    await connectSql();

    app.listen(env.port, () => {
      console.log(`Tiffany chatbot API is running on port ${env.port}`);
    });
  } catch (error) {
    console.error('Failed to start Tiffany chatbot API:', error);
    process.exit(1);
  }
}

bootstrap();
