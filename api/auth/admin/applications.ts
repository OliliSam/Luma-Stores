import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleAuthApiRequest } from '../../../server/authHandler.js';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const handled = await handleAuthApiRequest(req, res);

  if (!handled) {
    res.statusCode = 404;
    res.end('Not found');
  }
}
