import type { Request, Response } from 'express';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { createClient } from '@supabase/supabase-js';

const readEnv = (val?: string): string => (typeof val === 'string' ? val.trim() : '');

if (!getApps().length) {
  const projectId =
    readEnv(process.env.FIREBASE_PROJECT_ID) || readEnv(process.env.VITE_FIREBASE_PROJECT_ID);
  try {
    initializeApp(projectId ? { projectId } : undefined);
  } catch {
    initializeApp();
  }
}

const ALLOWED_UIDS = [
  readEnv(process.env.UID_ORANG_1) || readEnv(process.env.VITE_UID_ORANG_1),
  readEnv(process.env.UID_ORANG_2) || readEnv(process.env.VITE_UID_ORANG_2),
].filter((uid) => Boolean(uid) && uid !== 'UID_ORANG_1' && uid !== 'UID_ORANG_2');

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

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

    const token = authHeader.split('Bearer ')[1];
    let decodedToken;
    try {
      decodedToken = await getAuth().verifyIdToken(token);
    } catch {
      return res.status(401).json({ error: 'Unauthorized: Token Firebase tidak valid atau sudah kedaluwarsa.' });
    }

    const uid = decodedToken.uid;
    const email = decodedToken.email?.toLowerCase() || '';
    const isOwner = email === 'admin.dkrselaawi@gmail.com';
    if (!isOwner && ALLOWED_UIDS.length > 0 && !ALLOWED_UIDS.includes(uid)) {
      return res.status(403).json({ error: 'Forbidden: Akun Anda tidak memiliki izin untuk mengunggah bukti.' });
    }

    const { fileName, action } = (req.body ?? {}) as {
      fileName?: string;
      action?: 'upload' | 'download';
    };

    if (!fileName) {
      return res.status(400).json({ error: 'Nama file wajib disertakan.' });
    }

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return res.status(500).json({ error: 'Konfigurasi Supabase belum lengkap di server.' });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    const bucketName = 'evidence';
    const filePath = `${uid}/${Date.now()}_${fileName}`;

    if (action === 'download') {
      const { data, error } = await supabase.storage
        .from(bucketName)
        .createSignedUrl(fileName, 3600);

      if (error) {
        return res.status(400).json({ error: error.message });
      }

      return res.status(200).json({ signedUrl: data.signedUrl });
    } else {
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
    }
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Terjadi kesalahan pada server.' });
  }
}
