import { handleMemberAccessRequest } from './_lib/authCore.js';

interface VercelRequestLike {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
  ip?: string;
}

interface VercelResponseLike {
  setHeader?: (name: string, value: string) => void;
  status: (code: number) => VercelResponseLike;
  json: (data: unknown) => void;
}

export default async function handler(req: VercelRequestLike, res: VercelResponseLike) {
  if ((req.method || 'GET').toUpperCase() !== 'POST') {
    res.setHeader?.('Allow', 'POST');
    res.status(405).json({ error: 'Method tidak diizinkan. Gunakan POST.' });
    return;
  }

  await handleMemberAccessRequest(
    {
      method: req.method,
      ip: req.ip || req.socket?.remoteAddress,
      headers: req.headers ?? {},
      body: req.body,
    },
    res
  );
}
