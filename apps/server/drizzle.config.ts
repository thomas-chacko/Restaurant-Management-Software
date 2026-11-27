import { defineConfig } from 'drizzle-kit';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

export default defineConfig({
  // Where our schema definitions are (without connection to avoid circular deps)
  schema: './src/models/schema.ts',
  
  // Where to output generated migrations
  out: './drizzle',
  
  // Database dialect
  dialect: 'postgresql',
  
  // Database connection
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  
  // Verbose logging (helpful for debugging)
  verbose: true,
  
  // Strict mode (catch errors early)
  strict: true,
});
