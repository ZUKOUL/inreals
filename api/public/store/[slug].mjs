// Expose only the published demo store for the requested slug.
import { handleRequest } from '../../../server.mjs';

export const runtime = 'nodejs';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.writeHead(405, { Allow: 'GET' });
    return res.end();
  }
  await handleRequest(req, res);
}
