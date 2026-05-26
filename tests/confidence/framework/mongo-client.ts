import { MongoClient, type Db } from 'mongodb';
import type { ConfidenceBaseConfig } from './types';

export async function withDb<T>(
  config: Pick<ConfidenceBaseConfig, 'mongoDatabase' | 'mongodbUri' | 'suiteName'>,
  fn: (db: Db) => Promise<T>
): Promise<T> {
  const maxAttempts = 5;
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const client = new MongoClient(config.mongodbUri, {
      appName: config.suiteName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'confidence-suite',
      connectTimeoutMS: 12_000,
      serverSelectionTimeoutMS: 12_000,
    });
    try {
      await client.connect();
      return await fn(client.db(config.mongoDatabase));
    } catch (error) {
      lastError = error;
      if (attempt === maxAttempts) {
        throw error;
      }
      await delay(1_500 * attempt + Math.floor(Math.random() * 750));
    } finally {
      await client.close().catch(() => undefined);
    }
  }

  throw lastError;
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
