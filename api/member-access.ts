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
    res.status(405).json({ ok: false, error: 'Method tidak diizinkan. Gunakan POST.' });
    return;
  }

  let parsedBody: unknown = req.body;
  if (typeof parsedBody === 'string') {
    try {
      parsedBody = JSON.parse(parsedBody);
    } catch {
      res.status(400).json({ ok: false, error: 'Format payload JSON tidak valid.' });
      return;
    }
  }

  try {
    await handleMemberAccessRequest(
      {
        method: req.method,
        ip: req.ip || req.socket?.remoteAddress,
        headers: req.headers ?? {},
        body: parsedBody,
      },
      res
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan internal pada server.';
    res.status(500).json({ ok: false, error: msg });
  }
}
