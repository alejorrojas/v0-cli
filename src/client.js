import { createClient } from 'v0-sdk';

export function createV0Client(apiKey) {
  return createClient({
    apiKey,
    baseUrl: process.env.V0_API_URL,
  });
}
