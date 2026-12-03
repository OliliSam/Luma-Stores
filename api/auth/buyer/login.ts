import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleAuthApiRequest } from '../../../server/authHandler.js';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  await handleAuthApiRequest(req, res);
}

