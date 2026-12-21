import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';

const readEnv = (val?: string): string => (typeof val === 'string' ? val.trim() : '');

const ALLOWED_UIDS = [
  readEnv(process.env.UID_ORANG_1) || readEnv(process.env.VITE_UID_ORANG_1),
  readEnv(process.env.UID_ORANG_2) || readEnv(process.env.VITE_UID_ORANG_2),
].filter((uid) => Boolean(uid) && uid !== 'UID_ORANG_1' && uid !== 'UID_ORANG_2');

const SUPABASE_URL = readEnv(process.env.SUPABASE_URL);
const SUPABASE_SERVICE_ROLE_KEY = readEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);

function timingSafeTextEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyHmacAdminToken(token: string): { uid: string; email: string } | null {
  const secret = readEnv(process.env.SESSION_SECRET);
  if (secret.length < 16) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, sig] = parts;
  if (!encodedPayload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
  if (!timingSafeTextEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as {
      uid?: string;
      email?: string;
      exp?: number;
      accountType?: string;
      kind?: string;
    };
    if (parsed.kind === 'member') return null;
    if (typeof parsed.uid !== 'string' || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    if (parsed.accountType !== 'admin_utama') return null;
    return { uid: parsed.uid, email: (parsed.email || '').toLowerCase() };
  } catch {
    return null;
  }
}

async function verifyFirebaseBearer(token: string): Promise<{ uid: string; email: string } | null> {
  try {
    const [{ initializeApp, getApps }, { getAuth }] = await Promise.all([
      import('firebase-admin/app'),
      import('firebase-admin/auth'),
    ]);
    if (!getApps().length) {
      const projectId =
        readEnv(process.env.FIREBASE_PROJECT_ID) || readEnv(process.env.VITE_FIREBASE_PROJECT_ID);
      try {
        initializeApp(projectId ? { projectId } : undefined);
      } catch {
        initializeApp();
      }
    }
    const decoded = await getAuth().verifyIdToken(token);
    return { uid: decoded.uid, email: (decoded.email || '').toLowerCase() };
  } catch {
    return null;
  }
}

function sanitizeStorageFileName(raw: string): string | null {
  const cleaned = raw.trim().replace(/\\/g, '/');
  if (!cleaned || cleaned.includes('..') || cleaned.startsWith('/')) return null;
  return cleaned;
}

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized: Token autentikasi tidak ditemukan.' });
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const hmacIdentity = verifyHmacAdminToken(token);
    const identity = hmacIdentity || (await verifyFirebaseBearer(token));

    if (!identity) {
      return res.status(401).json({ error: 'Unauthorized: Token tidak valid atau sudah kedaluwarsa.' });
    }

    const { uid, email } = identity;
    const isOwner = Boolean(hmacIdentity) || email === 'admin.dkrselaawi@gmail.com';
    if (!isOwner && ALLOWED_UIDS.length > 0 && !ALLOWED_UIDS.includes(uid)) {
      return res.status(403).json({ error: 'Forbidden: Akun Anda tidak memiliki izin untuk mengunggah bukti.' });
    }

    const { fileName, action } = (req.body ?? {}) as {
      fileName?: string;
      action?: 'upload' | 'download';
    };

    const safeFileName = typeof fileName === 'string' ? sanitizeStorageFileName(fileName) : null;
    if (!safeFileName) {
      return res.status(400).json({ error: 'Nama file tidak valid.' });
    }

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return res.status(500).json({ error: 'Konfigurasi Supabase belum lengkap di server.' });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    const bucketName = 'evidence';

    if (action === 'download') {
      if (!isOwner && !safeFileName.startsWith(`${uid}/`)) {
        return res.status(403).json({ error: 'Forbidden: Anda tidak memiliki izin mengakses file ini.' });
      }
      const { data, error } = await supabase.storage
        .from(bucketName)
        .createSignedUrl(safeFileName, 3600);

      if (error) {
        return res.status(400).json({ error: error.message });
      }

      return res.status(200).json({ signedUrl: data.signedUrl });
    }

    const baseName = safeFileName.split('/').pop() || '';
    if (!baseName || baseName.length > 180) {
      return res.status(400).json({ error: 'Nama file tidak valid.' });
    }
    const filePath = `${uid}/${Date.now()}_${baseName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

    const { data, error } = await supabase.storage
      .from(bucketName)
      .createSignedUploadUrl(filePath);

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    return res.status(200).json({
      signedUrl: data.signedUrl,
      path: data.path,
      token: data.token,
      fullPath: filePath,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Terjadi kesalahan pada server.' });
  }
}
