// Expose this nested URL explicitly on Vercel. The shared router validates
// dates and product IDs and reads only the synthetic commerce dataset.
import { handleRequest } from '../../server.mjs';

export const runtime = 'nodejs';

export default async function handler(req, res) {
  await handleRequest(req, res);
}
