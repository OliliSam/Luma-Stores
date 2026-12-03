import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleAuthApiRequest } from '../../server/authHandler.js';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const handled = await handleAuthApiRequest(req, res);
  if (!handled && !res.writableEnded) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Auth route not found.' }));
  }
}
