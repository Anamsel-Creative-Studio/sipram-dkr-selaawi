import { useCallback, useEffect, useRef, useState } from 'react';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { INITIAL_SEED_DATA } from '../data/seedData';
import {
  DATA_COLLECTION_KEYS,
  DataCollectionKey,
  db,
  FIRESTORE_COLLECTIONS,
} from '../lib/firebase';
import {
  Agenda,
  AnggaranKegiatan,
  Anggota,
  AuditLogAction,
  AuditLogEntry,
  BeritaItem,
  CheckInResult,
  DokumenKegiatan,
  Inventaris,
  IuranAnggota,
  KategoriInventaris,
  KondisiAset,
  NotulensiRapat,
  Organisasi,
  PartisipanKarier,
  PasbaraAngkatan,
  Pembina,
  PeminjamanInventaris,
  PengaturanAgenda,
  Pengurus,
  PesertaAgenda,
  RencanaKegiatan,
  RiwayatDiklat,
  SipramukaData,
  SuratMenyurat,
  ToastItem,
  TransaksiKeuangan,
} from '../types/sipramuka';
import { formatJakartaTimeNow, generateTicketCode, todayISODate } from '../utils/exportUtils';
import {
  compressImageDataUrlForFirestore,
  deleteDokumenChunksFromFirestore,
  deleteSuratChunksFromFirestore,
  fetchAllFromFirestoreOnce,
  handleFirestoreError,
  OperationType,
  patchFirestoreDoc,
  removeFirestoreDoc,
  saveDokumenWithChunksToFirestore,
  savePengaturanToFirestore,
  saveSuratWithChunksToFirestore,
  seedFirestoreIfEmpty,
  testFirestoreConnection,
  upsertFirestoreDoc,
  writeFullDatasetToFirestore,
} from '../utils/firestoreSync';
import { parseQrCodePayload } from '../utils/ktaQrUtils';
import { isPublicRegistrationRoute } from '../utils/publicRouteUtils';

const LOCAL_CACHE_KEY = 'sipramuka_firestore_cache_v1';
const THEME_CACHE_KEY = 'sipramuka_theme_mode_v1';

function isPembinaJabatan(jabatan: string | undefined): boolean {
  const lower = (jabatan ?? '').toLowerCase();
  return (
    lower.includes('pembina') ||
    lower.includes('pembimbing') ||
    lower.includes('kamabigus') ||
    lower.includes('mabigus')
  );
}

function normalizeNtaKey(nta: string | undefined): string {
  return (nta ?? '').trim().toUpperCase();
}

function buildAnggotaFromPengurus(
  payload: Omit<Pengurus, 'id'> | Pengurus,
  id: number
): Anggota {
  return {
    id,
    nta: payload.nta,
    nama: payload.nama,
    gender: payload.gender,
    golongan: 'Penegak',
    tingkatan: 'Bantara',
    ambalan: payload.unit && payload.unit !== '-' ? payload.unit : '-',
    status: payload.status === 'Aktif' ? 'Aktif' : 'Cuti',
    kotaKelahiran: payload.kotaKelahiran,
    tanggalLahir: payload.tanggalLahir,
    provinsi: payload.provinsi,
    kabupaten: payload.kabupaten,
    kecamatan: payload.kecamatan,
    kelurahan: payload.kelurahan,
    alamatLengkap: payload.alamatLengkap,
    noTelepon: payload.noTelepon,
    email: payload.email,
    rujukanNta: payload.rujukanNta,
    foto: payload.foto,
    ktaFotoAdjust: payload.ktaFotoAdjust,
  };
}

function readLocalThemeMode(): 'dark' | 'light' {
  const fallback: 'dark' | 'light' = INITIAL_SEED_DATA.pengaturanAgenda.themeMode ?? 'light';
  try {
    const savedTheme = localStorage.getItem(THEME_CACHE_KEY);
    if (savedTheme === 'light' || savedTheme === 'dark') {
      return savedTheme;
    }
  } catch {
    // Ignore restricted storage access
  }
  return fallback;
}

function getInitialEmptyState(): SipramukaData {
  const cachedTheme = readLocalThemeMode();

  return {
    pengurus: [],
    pembina: [],
    organisasi: [],
    pasbaraAngkatan: [],
    anggota: [],
    partisipanKarier: [],
    diklat: [],
    inventaris: [],
    kategoriInventaris: [],
    peminjamanInventaris: [],
    agenda: [],
    pesertaAgenda: [],
    berita: [],
    suratMenyurat: [],
    dokumenKegiatan: [],
    notulensiRapat: [],
    iuranAnggota: [],
    anggaranKegiatan: [],
    transaksiKeuangan: [],
    rencanaKegiatan: [],
    auditLogs: [],
    pengaturanAgenda: {
      ...INITIAL_SEED_DATA.pengaturanAgenda,
      themeMode: cachedTheme,
    },
    lastSyncedAt: new Date().toISOString(),
  };
}

function normalizeFirestorePrimitives<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => normalizeFirestorePrimitives(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (typeof obj.toDate === 'function') {
      try {
        const dt = (obj.toDate as () => Date)();
        return (Number.isNaN(dt.getTime()) ? '' : dt.toISOString()) as unknown as T;
      } catch {
        return '' as unknown as T;
      }
    }
    if (
      typeof obj.seconds === 'number' &&
      typeof obj.nanoseconds === 'number' &&
      Object.keys(obj).length <= 3
    ) {
      const dt = new Date(obj.seconds * 1000);
      return (Number.isNaN(dt.getTime()) ? '' : dt.toISOString()) as unknown as T;
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      out[k] = normalizeFirestorePrimitives(v);
    }
    return out as T;
  }
  return value;
}

function sanitizeObjectArray<T>(input: unknown): T[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((item): item is T => Boolean(item && typeof item === 'object'))
    .map((item) => normalizeFirestorePrimitives(item));
}

function readOfflineCache(): SipramukaData | null {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SipramukaData> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      pengurus: sanitizeObjectArray<Pengurus>(parsed.pengurus),
      pembina: sanitizeObjectArray<Pembina>(parsed.pembina),
      organisasi: sanitizeObjectArray<Organisasi>(parsed.organisasi),
      pasbaraAngkatan: sanitizeObjectArray<PasbaraAngkatan>(parsed.pasbaraAngkatan),
      anggota: sanitizeObjectArray<Anggota>(parsed.anggota),
      partisipanKarier: sanitizeObjectArray<PartisipanKarier>(parsed.partisipanKarier),
      diklat: sanitizeObjectArray<RiwayatDiklat>(parsed.diklat),
      inventaris: sanitizeObjectArray<Inventaris>(parsed.inventaris),
      kategoriInventaris: sanitizeObjectArray<KategoriInventaris>(parsed.kategoriInventaris),
      peminjamanInventaris: sanitizeObjectArray<PeminjamanInventaris>(parsed.peminjamanInventaris),
      agenda: sanitizeObjectArray<Agenda>(parsed.agenda),
      pesertaAgenda: sanitizeObjectArray<PesertaAgenda>(parsed.pesertaAgenda),
      berita: sanitizeObjectArray<BeritaItem>(parsed.berita),
      suratMenyurat: sanitizeObjectArray<SuratMenyurat>(parsed.suratMenyurat),
      dokumenKegiatan: sanitizeObjectArray<DokumenKegiatan>(parsed.dokumenKegiatan),
      notulensiRapat: sanitizeObjectArray<NotulensiRapat>(parsed.notulensiRapat),
      iuranAnggota: sanitizeObjectArray<IuranAnggota>(parsed.iuranAnggota),
      anggaranKegiatan: sanitizeObjectArray<AnggaranKegiatan>(parsed.anggaranKegiatan),
      transaksiKeuangan: sanitizeObjectArray<TransaksiKeuangan>(parsed.transaksiKeuangan),
      rencanaKegiatan: sanitizeObjectArray<RencanaKegiatan>(parsed.rencanaKegiatan),
      auditLogs: sanitizeObjectArray<AuditLogEntry>(parsed.auditLogs),
      pengaturanAgenda: {
        ...INITIAL_SEED_DATA.pengaturanAgenda,
        ...(parsed.pengaturanAgenda && typeof parsed.pengaturanAgenda === 'object'
          ? parsed.pengaturanAgenda
          : {}),
        themeMode: readLocalThemeMode(),
      },
      lastSyncedAt:
        typeof parsed.lastSyncedAt === 'string' && parsed.lastSyncedAt
          ? parsed.lastSyncedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export interface UseSipramukaStoreOptions {
  /**
   * When false (e.g., on the unauthenticated login screen), only subscribes to
   * pengaturan/default instead of opening 19 collection listeners immediately.
   * Defaults to true.
   */
  enableFullSync?: boolean;
}

export function useSipramukaStore(options: UseSipramukaStoreOptions = {}) {
  const { enableFullSync = true } = options;
  const initialBootstrapRef = useRef<{ data: SipramukaData; hasWarmCache: boolean } | null>(null);
  if (!initialBootstrapRef.current) {
    const cached = readOfflineCache();
    initialBootstrapRef.current = {
      data: cached ?? getInitialEmptyState(),
      hasWarmCache: Boolean(cached),
    };
  }

  const [data, setData] = useState<SipramukaData>(() => initialBootstrapRef.current!.data);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(
    () => !initialBootstrapRef.current!.hasWarmCache
  );
  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  const dataRef = useRef<SipramukaData>(data);
  dataRef.current = data;

  const hasHydratedRemoteRef = useRef(false);
  const pendingSettingsRef = useRef<Partial<PengaturanAgenda>>({});
  const settingsDebounceRef = useRef<number | null>(null);
  const suratPdfCacheRef = useRef<Map<number, string>>(new Map());
  const dokumenPdfCacheRef = useRef<Map<number, string>>(new Map());
  const auditActorRef = useRef<{ actor: string; actorRole: string }>({
    actor: 'Sistem',
    actorRole: 'Pengelola',
  });

  const setAuditActor = useCallback((actor: string, actorRole: string) => {
    auditActorRef.current = {
      actor: (actor || '').trim() || 'Sistem',
      actorRole: (actorRole || '').trim() || 'Pengelola',
    };
  }, []);

  const logAudit = useCallback(
    (action: AuditLogAction, entity: string, summary: string, targetId?: string) => {
      const entry: AuditLogEntry = {
        id: Date.now() + Math.floor(Math.random() * 1000),
        timestamp: new Date().toISOString(),
        actor: auditActorRef.current.actor,
        actorRole: auditActorRef.current.actorRole,
        action,
        entity,
        ...(targetId ? { targetId } : {}),
        summary,
      };
      setData((prev) => ({
        ...prev,
        auditLogs: [entry, ...(prev.auditLogs ?? [])].slice(0, 300),
      }));
      void upsertFirestoreDoc('auditLogs', entry).catch((err) => {
        handleFirestoreError(err, OperationType.WRITE, `auditLogs/${entry.id}`);
      });
    },
    []
  );

  const addToast = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const cleanMsg = (message || '').trim();
    if (!cleanMsg) return;
    const id = Date.now() + Math.floor(Math.random() * 1000);
    const duration = type === 'error' ? 5500 : 3800;
    setToasts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.type === type && last.message === cleanMsg) {
        return prev;
      }
      return [...prev.slice(-4), { id, message: cleanMsg, type }];
    });
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Debounce read-only local snapshot persistence so bursty onSnapshot hydration never stalls main thread
  useEffect(() => {
    if (isInitialLoading) return;
    try {
      if (data.pengaturanAgenda.themeMode) {
        localStorage.setItem(THEME_CACHE_KEY, data.pengaturanAgenda.themeMode);
      }
    } catch {
      // Ignore quota errors
    }

    // Avoid rewriting an empty/unhydrated cache on initial mount
    if (!enableFullSync && !hasHydratedRemoteRef.current) return;

    const timerId = window.setTimeout(() => {
      try {
        const cachePayload: SipramukaData = {
          ...data,
          suratMenyurat: data.suratMenyurat.map((s) =>
            (s.lampiranChunkCount && s.lampiranChunkCount > 0) ||
            (s.lampiranDataUrl && s.lampiranDataUrl.length > 650_000)
              ? { ...s, lampiranDataUrl: undefined }
              : s
          ),
          dokumenKegiatan: data.dokumenKegiatan.map((d) =>
            (d.lampiranChunkCount && d.lampiranChunkCount > 0) ||
            (d.lampiranDataUrl && d.lampiranDataUrl.length > 650_000)
              ? { ...d, lampiranDataUrl: undefined }
              : d
          ),
        };
        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(cachePayload));
      } catch {
        // Ignore quota errors in restricted browsing modes
      }
    }, 900);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [data, isInitialLoading, enableFullSync]);

  // Lightweight listener for pengaturan/default so brand identity & theme load fast on all routes
  useEffect(() => {
    let cancelled = false;
    let seedCheckStarted = false;

    const finishInitialLoading = () => {
      if (!cancelled) {
        setIsInitialLoading(false);
      }
    };

    const initialTimeoutId = window.setTimeout(() => {
      if (cancelled) return;
      setData((prev) => {
        const hasAnyData = DATA_COLLECTION_KEYS.some(
          (k) => Array.isArray(prev[k]) && prev[k].length > 0
        );
        return hasAnyData ? prev : (initialBootstrapRef.current?.data ?? INITIAL_SEED_DATA);
      });
      finishInitialLoading();
    }, 900);

    const isPublicRoute = isPublicRegistrationRoute();
    const isDisabled =
      typeof window !== 'undefined' &&
      localStorage.getItem('sipramuka_firestore_disabled') === 'true';

    if (isPublicRoute || isDisabled) {
      window.clearTimeout(initialTimeoutId);
      setData((prev) => {
        const hasAnyData = DATA_COLLECTION_KEYS.some(
          (k) => Array.isArray(prev[k]) && prev[k].length > 0
        );
        return hasAnyData ? prev : (initialBootstrapRef.current?.data ?? INITIAL_SEED_DATA);
      });
      finishInitialLoading();
      return () => {
        cancelled = true;
      };
    }

    void testFirestoreConnection();

    const unsubSettings = onSnapshot(
      doc(db, FIRESTORE_COLLECTIONS.pengaturan, 'default'),
      (docSnap) => {
        if (cancelled) return;
        window.clearTimeout(initialTimeoutId);
        if (docSnap.exists()) {
          try {
            localStorage.setItem('sipramuka_firestore_seeded_v1', '1');
          } catch {}
          const { themeMode: _ignoredRemoteTheme, ...remoteWithoutTheme } =
            docSnap.data() as Partial<PengaturanAgenda>;
          hasHydratedRemoteRef.current = true;
          setData((prev) => ({
            ...prev,
            pengaturanAgenda: {
              ...INITIAL_SEED_DATA.pengaturanAgenda,
              ...remoteWithoutTheme,
              themeMode: prev.pengaturanAgenda.themeMode ?? readLocalThemeMode(),
            },
            lastSyncedAt: new Date().toISOString(),
          }));
        } else if (enableFullSync && !seedCheckStarted) {
          seedCheckStarted = true;
          let alreadyChecked = false;
          try {
            alreadyChecked = localStorage.getItem('sipramuka_firestore_seeded_v1') === '1';
          } catch {}
          if (!alreadyChecked) {
            void seedFirestoreIfEmpty(INITIAL_SEED_DATA)
              .then((seeded) => {
                try {
                  localStorage.setItem('sipramuka_firestore_seeded_v1', '1');
                } catch {}
                if (seeded && !cancelled) {
                  addToast('Koleksi Firestore kosong terdeteksi. Data template awal dimuat ke cloud.', 'info');
                }
              })
              .catch(() => {
                // Ignore background seed failure
              });
          }
        }
        setFirestoreError(null);
        finishInitialLoading();
      },
      (err: any) => {
        if (cancelled) return;
        window.clearTimeout(initialTimeoutId);
        const code = err?.code || 'unknown';
        const msg = err?.message || String(err);
        console.warn('FirestoreSync: onSnapshot error on pengaturan/default', { code, message: msg });
        finishInitialLoading();
      }
    );

    return () => {
      cancelled = true;
      window.clearTimeout(initialTimeoutId);
      unsubSettings();
    };
  }, [addToast, enableFullSync]);

  // Real-time collection listeners — only attached when full sync is needed, with batched state updates
  useEffect(() => {
    if (!enableFullSync) return;

    const isPublicRoute = isPublicRegistrationRoute();
    const isDisabled =
      typeof window !== 'undefined' &&
      localStorage.getItem('sipramuka_firestore_disabled') === 'true';
    if (isPublicRoute || isDisabled) return;

    let cancelled = false;
    const unsubscribers: Array<() => void> = [];
    const pendingUpdates = new Map<DataCollectionKey, Record<string, any>[]>();
    let flushTimer: number | null = null;

    const flushPendingUpdates = () => {
      flushTimer = null;
      if (cancelled || pendingUpdates.size === 0) return;
      const entries = Array.from(pendingUpdates.entries());
      pendingUpdates.clear();
      hasHydratedRemoteRef.current = true;
      setData((prev) => {
        const next: Record<string, any> = {
          ...prev,
          lastSyncedAt: new Date().toISOString(),
        };
        for (const [key, items] of entries) {
          next[key] = items;
        }
        return next as SipramukaData;
      });
      setFirestoreError(null);
      setIsInitialLoading(false);
    };

    const scheduleFlush = (colKey: DataCollectionKey, items: Record<string, any>[]) => {
      pendingUpdates.set(colKey, items);
      if (colKey === 'anggota') {
        if (flushTimer !== null) {
          window.clearTimeout(flushTimer);
        }
        flushPendingUpdates();
        return;
      }
      if (flushTimer === null) {
        flushTimer = window.setTimeout(flushPendingUpdates, 40);
      }
    };

    for (const colKey of DATA_COLLECTION_KEYS) {
      const colName = FIRESTORE_COLLECTIONS[colKey];
      const unsub = onSnapshot(
        collection(db, colName),
        (snapshot) => {
          if (cancelled) return;
          const items = snapshot.docs
            .map((d) => d.data())
            .filter((item): item is Record<string, any> => Boolean(item && typeof item === 'object'))
            .map((item) => normalizeFirestorePrimitives(item));
          items.sort((a, b) => Number(a.id ?? 0) - Number(b.id ?? 0));
          const hydratedItems =
            colKey === 'suratMenyurat'
              ? items.map((raw) => {
                  const s = raw as SuratMenyurat;
                  if (!s.lampiranDataUrl && s.lampiranChunkCount && s.lampiranChunkCount > 0) {
                    const cachedUrl = suratPdfCacheRef.current.get(s.id);
                    if (cachedUrl) {
                      return { ...s, lampiranDataUrl: cachedUrl };
                    }
                  }
                  return raw;
                })
              : colKey === 'dokumenKegiatan'
                ? items.map((raw) => {
                    const d = raw as DokumenKegiatan;
                    if (!d.lampiranDataUrl && d.lampiranChunkCount && d.lampiranChunkCount > 0) {
                      const cachedUrl = dokumenPdfCacheRef.current.get(d.id);
                      if (cachedUrl) {
                        return { ...d, lampiranDataUrl: cachedUrl };
                      }
                    }
                    return raw;
                  })
                : items;
          scheduleFlush(colKey, hydratedItems);
        },
        (err: any) => {
          if (cancelled) return;
          const code = err?.code || 'unknown';
          const msg = err?.message || String(err);
          console.warn(`FirestoreSync: onSnapshot error on collection ${colKey}`, { code, message: msg });

          const isPermissionError =
            code === 'permission-denied' || msg.includes('permission-denied') || msg.includes('Code: 7');
          const isOfflineError =
            code === 'unavailable' || msg.includes('offline') || msg.includes('client is offline');

          if (isPermissionError || isOfflineError) {
            setFirestoreError(
              isOfflineError
                ? 'Koneksi database cloud sedang terganggu. Menampilkan cache lokal sementara.'
                : 'Akses database cloud dibatasi oleh aturan keamanan.'
            );
            setIsInitialLoading(false);
            return;
          }
          setFirestoreError(err.message);
          setIsInitialLoading(false);
        }
      );
      unsubscribers.push(unsub);
    }

    return () => {
      cancelled = true;
      if (flushTimer !== null) {
        window.clearTimeout(flushTimer);
      }
      unsubscribers.forEach((unsub) => unsub());
    };
  }, [enableFullSync]);

  const handlePersistError = useCallback(
    (actionLabel: string, err: unknown) => {
      const message = err instanceof Error ? err.message : 'Error tidak diketahui';
      addToast(`Gagal menyimpan ${actionLabel}: ${message}`, 'error');
    },
    [addToast]
  );

  const persistWithFeedback = useCallback(
    (
      task: Promise<unknown>,
      actionLabel: string,
      successMessage: string,
      successType: ToastItem['type'] = 'success'
    ) => {
      void task
        .then(() => {
          addToast(successMessage, successType);
        })
        .catch((err) => {
          handlePersistError(actionLabel, err);
        });
    },
    [addToast, handlePersistError]
  );

  // Pengurus CRUD (Pengurus = Anggota, terpisah dari Pembina)
  const addPengurus = useCallback(
    (payload: Omit<Pengurus, 'id'>) => {
      const nowId = Date.now();
      const newPengurus: Pengurus = { ...payload, id: nowId };
      const current = dataRef.current;
      const key = normalizeNtaKey(payload.nta);
      const existingAnggota = key
        ? current.anggota.find((a) => normalizeNtaKey(a.nta) === key)
        : undefined;

      const syncedAnggota: Anggota = existingAnggota
        ? {
            ...existingAnggota,
            nama: payload.nama,
            gender: payload.gender,
            ambalan:
              payload.unit && payload.unit !== '-' ? payload.unit : existingAnggota.ambalan,
            status: payload.status === 'Aktif' ? 'Aktif' : existingAnggota.status,
            kotaKelahiran: payload.kotaKelahiran ?? existingAnggota.kotaKelahiran,
            tanggalLahir: payload.tanggalLahir ?? existingAnggota.tanggalLahir,
            provinsi: payload.provinsi ?? existingAnggota.provinsi,
            kabupaten: payload.kabupaten ?? existingAnggota.kabupaten,
            kecamatan: payload.kecamatan ?? existingAnggota.kecamatan,
            kelurahan: payload.kelurahan ?? existingAnggota.kelurahan,
            alamatLengkap: payload.alamatLengkap ?? existingAnggota.alamatLengkap,
            noTelepon: payload.noTelepon ?? existingAnggota.noTelepon,
            email: payload.email ?? existingAnggota.email,
            foto: payload.foto ?? existingAnggota.foto,
            ktaFotoAdjust: payload.ktaFotoAdjust ?? existingAnggota.ktaFotoAdjust,
          }
        : buildAnggotaFromPengurus(payload, nowId + 1);

      setData((prev) => ({
        ...prev,
        pengurus: [...prev.pengurus, newPengurus],
        anggota: existingAnggota
          ? prev.anggota.map((a) => (a.id === existingAnggota.id ? syncedAnggota : a))
          : [...prev.anggota, syncedAnggota],
      }));

      persistWithFeedback(
        Promise.all([
          upsertFirestoreDoc('pengurus', newPengurus),
          upsertFirestoreDoc('anggota', syncedAnggota),
        ]),
        'data pengurus',
        'Data pengurus berhasil disimpan & disinkronkan.'
      );
    },
    [persistWithFeedback]
  );

  const registerPublicMember = useCallback(
    async (
      payload: Omit<Anggota, 'id'>
    ): Promise<{
      ok: boolean;
      accountStatus?: 'Aktif' | 'Nonaktif';
      anggota?: Anggota;
      credentials?: { username: string; password: string; loginUrl: string };
      loginUrl?: string;
      downloadUrl?: string;
      emailSent?: boolean;
      emailProvider?: 'resend' | 'smtp' | 'gas';
      emailError?: string;
      error?: string;
    }> => {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 25_000);
      try {
        let preparedFoto =
          payload.foto && payload.foto.length > 450_000
            ? await compressImageDataUrlForFirestore(payload.foto)
            : payload.foto;

        if (preparedFoto && preparedFoto.length > 850_000) {
          preparedFoto = undefined;
        }

        const cleanEmail = (payload.email || '').trim().toLowerCase();
        const appOrigin = typeof window !== 'undefined' ? window.location.origin : '';
        const res = await fetch('/api/member-access', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            action: 'register',
            ...payload,
            email: cleanEmail,
            foto: preparedFoto,
            appOrigin,
          }),
        });

        const rawText = await res.text().catch(() => '');
        let json: {
          ok?: boolean;
          accountStatus?: 'Aktif' | 'Nonaktif';
          anggota?: Anggota;
          credentials?: { username: string; password: string; loginUrl: string };
          loginUrl?: string;
          downloadUrl?: string;
          emailSent?: boolean;
          emailProvider?: 'resend' | 'smtp' | 'gas';
          emailError?: string;
          error?: string;
        } = {};
        if (rawText) {
          try {
            json = JSON.parse(rawText) as typeof json;
          } catch {
            // Non-JSON response (e.g. HTTP 413/404/500 HTML page)
          }
        }

        if (!res.ok || !json.ok || !json.anggota) {
          const fallbackDetail = rawText && !rawText.trim().startsWith('<')
            ? rawText.trim().slice(0, 180)
            : `Server merespons HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ''}.`;
          const errorMsg =
            json.error ||
            (res.status === 413
              ? 'Ukuran foto terlalu besar. Silakan gunakan foto dengan ukuran lebih kecil.'
              : res.status === 404
                ? 'Endpoint pendaftaran (/api/member-access) belum tersedia di server (HTTP 404). Pastikan aplikasi sudah di-deploy ulang.'
                : `${fallbackDetail}`);
          addToast(errorMsg, 'error');
          return {
            ok: false,
            error: errorMsg,
          };
        }

        const createdAnggota = json.anggota;
        setData((prev) => ({
          ...prev,
          anggota: prev.anggota.some((existing) => existing.id === createdAnggota.id)
            ? prev.anggota
            : [...prev.anggota, createdAnggota],
          lastSyncedAt: new Date().toISOString(),
        }));

        addToast(
          json.emailSent
            ? `Selamat! Pendaftaran ${createdAnggota.nama} berhasil & akses akun telah dikirim ke email.`
            : `Pendaftaran ${createdAnggota.nama} berhasil dan akun aktif siap digunakan.`,
          'success'
        );

        return {
          ok: true,
          accountStatus: json.accountStatus || 'Aktif',
          anggota: createdAnggota,
          credentials: json.credentials,
          loginUrl: json.loginUrl || json.credentials?.loginUrl,
          downloadUrl: json.downloadUrl,
          emailSent: json.emailSent,
          emailProvider: json.emailProvider,
          emailError: json.emailError,
        };
      } catch (err) {
        const isAbort = err instanceof Error && err.name === 'AbortError';
        const msg = isAbort
          ? 'Permintaan ke server membutuhkan waktu terlalu lama. Silakan coba kirim ulang.'
          : err instanceof Error
            ? err.message
            : 'Gagal terhubung ke server pendaftaran.';
        addToast(msg, 'error');
        return { ok: false, error: msg };
      } finally {
        window.clearTimeout(timeoutId);
      }
    },
    [addToast]
  );

  const registerPublicOrg = useCallback(
    async (payload: {
      nama: string;
      jenis: Organisasi['jenis'];
      pangkalan: string;
      pembina: string;
      ketua?: string;
      email: string;
      telepon: string;
      alamat?: string;
      kode?: string;
      username?: string;
      password?: string;
      logo?: string;
    }): Promise<{
      ok: boolean;
      organisasi?: Organisasi;
      credentials?: { username: string; password: string; loginUrl: string };
      emailSent?: boolean;
      emailError?: string;
      error?: string;
    }> => {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 25_000);
      try {
        const preparedLogo =
          payload.logo && payload.logo.length > 450_000
            ? await compressImageDataUrlForFirestore(payload.logo)
            : payload.logo;

        const appOrigin = typeof window !== 'undefined' ? window.location.origin : '';
        const res = await fetch('/api/auth/public-org-register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            ...payload,
            logo: preparedLogo,
            appOrigin,
          }),
        });

        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          organisasi?: Organisasi;
          credentials?: { username: string; password: string; loginUrl: string };
          emailSent?: boolean;
          emailError?: string;
          error?: string;
        };

        if (!res.ok || !json.ok || !json.organisasi) {
          const errorMsg = json.error || 'Terjadi kendala saat menyimpan pendaftaran organisasi.';
          addToast(errorMsg, 'error');
          return {
            ok: false,
            error: errorMsg,
          };
        }

        const createdOrg = json.organisasi;
        setData((prev) => ({
          ...prev,
          organisasi: prev.organisasi.some((existing) => existing.id === createdOrg.id)
            ? prev.organisasi
            : [...prev.organisasi, createdOrg],
          lastSyncedAt: new Date().toISOString(),
        }));

        addToast(
          json.emailSent
            ? `Pendaftaran ${createdOrg.nama} berhasil & detail akun dikirim ke email.`
            : `Pendaftaran ${createdOrg.nama} berhasil dan akun organisasi siap digunakan.`,
          'success'
        );

        return {
          ok: true,
          organisasi: createdOrg,
          credentials: json.credentials,
          emailSent: json.emailSent,
          emailError: json.emailError,
        };
      } catch (err) {
        const isAbort = err instanceof Error && err.name === 'AbortError';
        const msg = isAbort
          ? 'Sinkronisasi server membutuhkan waktu terlalu lama. Silakan coba kembali.'
          : err instanceof Error
            ? err.message
            : 'Gagal terhubung ke server pendaftaran.';
        addToast(msg, 'error');
        return { ok: false, error: msg };
      } finally {
        window.clearTimeout(timeoutId);
      }
    },
    [addToast]
  );

  const updatePengurus = useCallback(
    (id: number, updates: Partial<Pengurus>) => {
      const current = dataRef.current;
      const target = current.pengurus.find((item) => item.id === id);
      const oldKey = normalizeNtaKey(target?.nta);
      const newKey = normalizeNtaKey(updates.nta ?? target?.nta);

      const updatedPengurus = target ? { ...target, ...updates } : undefined;
      const matchingAnggota: Anggota[] = [];

      setData((prev) => {
        const nextPengurus = prev.pengurus.map((item) =>
          item.id === id ? { ...item, ...updates } : item
        );

        const nextAnggota = prev.anggota.map((ag) => {
          const agKey = normalizeNtaKey(ag.nta);
          if (!agKey || (agKey !== oldKey && agKey !== newKey)) return ag;
          const nextAg: Anggota = {
            ...ag,
            ...(updates.nta !== undefined ? { nta: updates.nta } : {}),
            ...(updates.nama !== undefined ? { nama: updates.nama } : {}),
            ...(updates.gender !== undefined ? { gender: updates.gender } : {}),
            ...(updates.unit !== undefined && updates.unit !== '-'
              ? { ambalan: updates.unit }
              : {}),
            ...(updates.status !== undefined
              ? { status: updates.status === 'Aktif' ? ('Aktif' as const) : ('Cuti' as const) }
              : {}),
            ...(updates.kotaKelahiran !== undefined
              ? { kotaKelahiran: updates.kotaKelahiran }
              : {}),
            ...(updates.tanggalLahir !== undefined ? { tanggalLahir: updates.tanggalLahir } : {}),
            ...(updates.provinsi !== undefined ? { provinsi: updates.provinsi } : {}),
            ...(updates.kabupaten !== undefined ? { kabupaten: updates.kabupaten } : {}),
            ...(updates.kecamatan !== undefined ? { kecamatan: updates.kecamatan } : {}),
            ...(updates.kelurahan !== undefined ? { kelurahan: updates.kelurahan } : {}),
            ...(updates.alamatLengkap !== undefined
              ? { alamatLengkap: updates.alamatLengkap }
              : {}),
            ...(updates.noTelepon !== undefined ? { noTelepon: updates.noTelepon } : {}),
            ...(updates.email !== undefined ? { email: updates.email } : {}),
            ...(updates.foto !== undefined ? { foto: updates.foto } : {}),
            ...(updates.ktaFotoAdjust !== undefined
              ? { ktaFotoAdjust: updates.ktaFotoAdjust }
              : {}),
          };
          matchingAnggota.push(nextAg);
          return nextAg;
        });

        return {
          ...prev,
          pengurus: nextPengurus,
          anggota: nextAnggota,
        };
      });

      const tasks: Array<Promise<void>> = [
        updatedPengurus
          ? upsertFirestoreDoc('pengurus', updatedPengurus)
          : patchFirestoreDoc('pengurus', id, updates as Record<string, unknown>),
      ];
      for (const ag of current.anggota) {
        const agKey = normalizeNtaKey(ag.nta);
        if (agKey && (agKey === oldKey || agKey === newKey)) {
          tasks.push(
            upsertFirestoreDoc('anggota', {
              ...ag,
              ...(updates.nta !== undefined ? { nta: updates.nta } : {}),
              ...(updates.nama !== undefined ? { nama: updates.nama } : {}),
              ...(updates.gender !== undefined ? { gender: updates.gender } : {}),
              ...(updates.unit !== undefined && updates.unit !== '-'
                ? { ambalan: updates.unit }
                : {}),
              ...(updates.status !== undefined
                ? { status: updates.status === 'Aktif' ? ('Aktif' as const) : ('Cuti' as const) }
                : {}),
              ...(updates.kotaKelahiran !== undefined
                ? { kotaKelahiran: updates.kotaKelahiran }
                : {}),
              ...(updates.tanggalLahir !== undefined ? { tanggalLahir: updates.tanggalLahir } : {}),
              ...(updates.provinsi !== undefined ? { provinsi: updates.provinsi } : {}),
              ...(updates.kabupaten !== undefined ? { kabupaten: updates.kabupaten } : {}),
              ...(updates.kecamatan !== undefined ? { kecamatan: updates.kecamatan } : {}),
              ...(updates.kelurahan !== undefined ? { kelurahan: updates.kelurahan } : {}),
              ...(updates.alamatLengkap !== undefined
                ? { alamatLengkap: updates.alamatLengkap }
                : {}),
              ...(updates.noTelepon !== undefined ? { noTelepon: updates.noTelepon } : {}),
              ...(updates.email !== undefined ? { email: updates.email } : {}),
              ...(updates.foto !== undefined ? { foto: updates.foto } : {}),
              ...(updates.ktaFotoAdjust !== undefined
                ? { ktaFotoAdjust: updates.ktaFotoAdjust }
                : {}),
            })
          );
        }
      }
      persistWithFeedback(
        Promise.all(tasks),
        'pembaruan pengurus',
        'Data pengurus berhasil diperbarui.'
      );
    },
    [persistWithFeedback]
  );

  const deletePengurus = useCallback(
    (id: number) => {
      setData((prev) => ({
        ...prev,
        pengurus: prev.pengurus.filter((item) => item.id !== id),
      }));
      persistWithFeedback(
        removeFirestoreDoc('pengurus', id),
        'penghapusan pengurus',
        'Data pengurus berhasil dihapus.',
        'info'
      );
    },
    [persistWithFeedback]
  );

  // Pembina CRUD (Terpisah dari Pengurus dan Anggota)
  const addPembina = useCallback(
    (payload: Omit<Pembina, 'id'>) => {
      const item: Pembina = { ...payload, id: Date.now() };
      setData((prev) => ({
        ...prev,
        pembina: [...prev.pembina, item],
      }));
      persistWithFeedback(
        upsertFirestoreDoc('pembina', item),
        'data pembina',
        'Data pembina berhasil disimpan.'
      );
    },
    [persistWithFeedback]
  );

  const updatePembina = useCallback(
    (id: number, updates: Partial<Pembina>) => {
      setData((prev) => ({
        ...prev,
        pembina: prev.pembina.map((item) => (item.id === id ? { ...item, ...updates } : item)),
      }));
      persistWithFeedback(
        patchFirestoreDoc('pembina', id, updates as Record<string, unknown>),
        'pembaruan pembina',
        'Data pembina berhasil diperbarui.'
      );
    },
    [persistWithFeedback]
  );

  const deletePembina = useCallback(
    (id: number) => {
      setData((prev) => ({
        ...prev,
        pembina: prev.pembina.filter((item) => item.id !== id),
      }));
      persistWithFeedback(
        removeFirestoreDoc('pembina', id),
        'penghapusan pembina',
        'Data pembina berhasil dihapus.',
        'info'
      );
    },
    [persistWithFeedback]
  );

  // Organisasi CRUD
  const addOrganisasi = useCallback(
    (payload: Omit<Organisasi, 'id'>) => {
      const item: Organisasi = { ...payload, id: Date.now() };
      setData((prev) => ({
        ...prev,
        organisasi: [...prev.organisasi, item],
      }));
      persistWithFeedback(
        upsertFirestoreDoc('organisasi', item),
        'data organisasi',
        'Satuan organisasi berhasil disimpan.'
      );
    },
    [persistWithFeedback]
  );

  const updateOrganisasi = useCallback(
    (id: number, updates: Partial<Organisasi>) => {
      setData((prev) => ({
        ...prev,
        organisasi: prev.organisasi.map((item) => (item.id === id ? { ...item, ...updates } : item)),
      }));
      persistWithFeedback(
        patchFirestoreDoc('organisasi', id, updates as Record<string, unknown>),
        'pembaruan organisasi',
        'Satuan organisasi berhasil diperbarui.'
      );
    },
    [persistWithFeedback]
  );

  const deleteOrganisasi = useCallback(
    (id: number) => {
      setData((prev) => ({
        ...prev,
        organisasi: prev.organisasi.filter((item) => item.id !== id),
      }));
      persistWithFeedback(
        removeFirestoreDoc('organisasi', id),
        'penghapusan organisasi',
        'Satuan organisasi berhasil dihapus.',
        'info'
      );
    },
    [persistWithFeedback]
  );

  // Pasbara 14 Angkatan & Anggota CRUD
  const addPasbaraAngkatan = useCallback(
    (payload: Omit<PasbaraAngkatan, 'id'>) => {
      const item: PasbaraAngkatan = { ...payload, id: Date.now() };
      setData((prev) => ({
        ...prev,
        pasbaraAngkatan: [...prev.pasbaraAngkatan, item],
      }));
      void upsertFirestoreDoc('pasbaraAngkatan', item).catch((err) =>
        handlePersistError('data angkatan Pasbara 14', err)
      );
      addToast('Data angkatan Pasbara 14 disimpan ke Firestore.', 'success');
    },
    [addToast, handlePersistError]
  );

  const updatePasbaraAngkatan = useCallback(
    (id: number, updates: Partial<PasbaraAngkatan>) => {
      setData((prev) => ({
        ...prev,
        pasbaraAngkatan: prev.pasbaraAngkatan.map((item) =>
          item.id === id ? { ...item, ...updates } : item
        ),
      }));
      void patchFirestoreDoc('pasbaraAngkatan', id, updates as Record<string, unknown>).catch(
        (err) => handlePersistError('pembaruan angkatan Pasbara 14', err)
      );
      addToast('Data angkatan Pasbara 14 diperbarui di Firestore.', 'success');
    },
    [addToast, handlePersistError]
  );

  const deletePasbaraAngkatan = useCallback(
    (id: number) => {
      setData((prev) => ({
        ...prev,
        pasbaraAngkatan: prev.pasbaraAngkatan.filter((item) => item.id !== id),
      }));
      void removeFirestoreDoc('pasbaraAngkatan', id).catch((err) =>
        handlePersistError('penghapusan angkatan Pasbara 14', err)
      );
      addToast('Data angkatan Pasbara 14 dihapus dari Firestore.', 'info');
    },
    [addToast, handlePersistError]
  );

  // Anggota CRUD (Tersinkronisasi dengan Pengurus)
  const addAnggota = useCallback(
    (payload: Omit<Anggota, 'id'>): Anggota => {
      const item: Anggota = { ...payload, id: Date.now() };
      setData((prev) => ({
        ...prev,
        anggota: [...prev.anggota, item],
      }));
      persistWithFeedback(
        upsertFirestoreDoc('anggota', item),
        'data anggota',
        'Anggota baru berhasil disimpan.'
      );
      logAudit('create', 'anggota', `Menambahkan anggota ${item.nama} (${item.nta})`, String(item.id));
      return item;
    },
    [persistWithFeedback, logAudit]
  );

  const submitPublicAnggota = useCallback(
    async (
      payload: Omit<Anggota, 'id'>
    ): Promise<{ ok: boolean; anggota?: Anggota; error?: string }> => {
      const yearShort = String(new Date().getFullYear()).slice(-2);
      const randomSuffix = String(Math.floor(1000 + Math.random() * 9000));
      const cleanNta = payload.nta.trim() || `CALON-DKR-${yearShort}-${randomSuffix}`;
      const item: Anggota = {
        ...payload,
        id: Date.now(),
        nta: cleanNta,
        status: payload.status || 'Aktif',
      };

      try {
        await upsertFirestoreDoc('anggota', item);
        setData((prev) => ({
          ...prev,
          anggota: prev.anggota.some((existing) => existing.id === item.id)
            ? prev.anggota
            : [...prev.anggota, item],
          lastSyncedAt: new Date().toISOString(),
        }));
        addToast(`Pendaftaran ${item.nama} berhasil dikirim!`, 'success');
        return { ok: true, anggota: item };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal menyimpan data pendaftaran';
        handlePersistError('pendaftaran anggota publik', err);
        return { ok: false, error: msg };
      }
    },
    [addToast, handlePersistError]
  );

  const updateAnggota = useCallback(
    (id: number, updates: Partial<Anggota>) => {
      const current = dataRef.current;
      const target = current.anggota.find((item) => item.id === id);
      const oldKey = normalizeNtaKey(target?.nta);
      const newKey = normalizeNtaKey(updates.nta ?? target?.nta);

      setData((prev) => {
        const nextAnggota = prev.anggota.map((item) =>
          item.id === id ? { ...item, ...updates } : item
        );

        const nextPengurus = prev.pengurus.map((pg) => {
          const pgKey = normalizeNtaKey(pg.nta);
          if (!pgKey || (pgKey !== oldKey && pgKey !== newKey)) return pg;
          return {
            ...pg,
            ...(updates.nta !== undefined ? { nta: updates.nta } : {}),
            ...(updates.nama !== undefined ? { nama: updates.nama } : {}),
            ...(updates.gender !== undefined ? { gender: updates.gender } : {}),
            ...(updates.ambalan !== undefined ? { unit: updates.ambalan } : {}),
            ...(updates.status !== undefined
              ? {
                  status:
                    updates.status === 'Aktif' ? ('Aktif' as const) : ('Nonaktif' as const),
                }
              : {}),
            ...(updates.kotaKelahiran !== undefined
              ? { kotaKelahiran: updates.kotaKelahiran }
              : {}),
            ...(updates.tanggalLahir !== undefined ? { tanggalLahir: updates.tanggalLahir } : {}),
            ...(updates.provinsi !== undefined ? { provinsi: updates.provinsi } : {}),
            ...(updates.kabupaten !== undefined ? { kabupaten: updates.kabupaten } : {}),
            ...(updates.kecamatan !== undefined ? { kecamatan: updates.kecamatan } : {}),
            ...(updates.kelurahan !== undefined ? { kelurahan: updates.kelurahan } : {}),
            ...(updates.alamatLengkap !== undefined
              ? { alamatLengkap: updates.alamatLengkap }
              : {}),
            ...(updates.noTelepon !== undefined ? { noTelepon: updates.noTelepon } : {}),
            ...(updates.email !== undefined ? { email: updates.email } : {}),
            ...(updates.foto !== undefined ? { foto: updates.foto } : {}),
            ...(updates.ktaFotoAdjust !== undefined
              ? { ktaFotoAdjust: updates.ktaFotoAdjust }
              : {}),
          };
        });

        return {
          ...prev,
          anggota: nextAnggota,
          pengurus: nextPengurus,
        };
      });

      const tasks: Array<Promise<void>> = [
        patchFirestoreDoc('anggota', id, updates as Record<string, unknown>),
      ];
      for (const pg of current.pengurus) {
        const pgKey = normalizeNtaKey(pg.nta);
        if (pgKey && (pgKey === oldKey || pgKey === newKey)) {
          tasks.push(
            patchFirestoreDoc('pengurus', pg.id, {
              ...(updates.nta !== undefined ? { nta: updates.nta } : {}),
              ...(updates.nama !== undefined ? { nama: updates.nama } : {}),
              ...(updates.gender !== undefined ? { gender: updates.gender } : {}),
              ...(updates.ambalan !== undefined ? { unit: updates.ambalan } : {}),
              ...(updates.status !== undefined
                ? {
                    status:
                      updates.status === 'Aktif' ? ('Aktif' as const) : ('Nonaktif' as const),
                  }
                : {}),
              ...(updates.kotaKelahiran !== undefined
                ? { kotaKelahiran: updates.kotaKelahiran }
                : {}),
              ...(updates.tanggalLahir !== undefined ? { tanggalLahir: updates.tanggalLahir } : {}),
              ...(updates.provinsi !== undefined ? { provinsi: updates.provinsi } : {}),
              ...(updates.kabupaten !== undefined ? { kabupaten: updates.kabupaten } : {}),
              ...(updates.kecamatan !== undefined ? { kecamatan: updates.kecamatan } : {}),
              ...(updates.kelurahan !== undefined ? { kelurahan: updates.kelurahan } : {}),
              ...(updates.alamatLengkap !== undefined
                ? { alamatLengkap: updates.alamatLengkap }
                : {}),
              ...(updates.noTelepon !== undefined ? { noTelepon: updates.noTelepon } : {}),
              ...(updates.email !== undefined ? { email: updates.email } : {}),
              ...(updates.foto !== undefined ? { foto: updates.foto } : {}),
              ...(updates.ktaFotoAdjust !== undefined
                ? { ktaFotoAdjust: updates.ktaFotoAdjust }
                : {}),
            })
          );
        }
      }
      persistWithFeedback(
        Promise.all(tasks),
        'pembaruan anggota',
        'Data anggota berhasil diperbarui.'
      );
      logAudit(
        'update',
        'anggota',
        `Memperbarui data anggota ${target?.nama || `#${id}`}`,
        String(id)
      );
    },
    [persistWithFeedback, logAudit]
  );

  const deleteAnggota = useCallback(
    (id: number) => {
      const current = dataRef.current;
      const target = current.anggota.find((item) => item.id === id);
      const key = normalizeNtaKey(target?.nta);
      const matchedPengurusIds = key
        ? current.pengurus
            .filter((pg) => normalizeNtaKey(pg.nta) === key)
            .map((pg) => pg.id)
        : [];

      setData((prev) => ({
        ...prev,
        anggota: prev.anggota.filter((item) => item.id !== id),
        pengurus: key
          ? prev.pengurus.filter((pg) => normalizeNtaKey(pg.nta) !== key)
          : prev.pengurus,
      }));

      void Promise.all([
        removeFirestoreDoc('anggota', id),
        ...matchedPengurusIds.map((pgId) => removeFirestoreDoc('pengurus', pgId)),
      ]).catch((err) => handlePersistError('penghapusan anggota', err));

      logAudit(
        'delete',
        'anggota',
        `Menghapus anggota ${target?.nama || `#${id}`} (${target?.nta || '-'})`,
        String(id)
      );
      addToast('Data anggota dihapus dari Firestore.', 'info');
    },
    [addToast, handlePersistError, logAudit]
  );

  // Karier CRUD
  const addPartisipanKarier = useCallback(
    (payload: Omit<PartisipanKarier, 'id'>) => {
      const item: PartisipanKarier = { ...payload, id: Date.now() };
      setData((prev) => ({
        ...prev,
        partisipanKarier: [...prev.partisipanKarier, item],
      }));
      void upsertFirestoreDoc('partisipanKarier', item).catch((err) =>
        handlePersistError('partisipan karier', err)
      );
      logAudit(
        'create',
        'partisipanKarier',
        `Menambahkan kandidat SKU/Karier ${item.nama} (${item.tingkatGolongan || item.program})`,
        String(item.id)
      );
      addToast('Partisipan karier disimpan ke Firestore.', 'success');
    },
    [addToast, handlePersistError, logAudit]
  );

  const updatePartisipanKarier = useCallback(
    (id: number, updates: Partial<PartisipanKarier>) => {
      const target = dataRef.current.partisipanKarier.find((item) => item.id === id);
      setData((prev) => ({
        ...prev,
        partisipanKarier: prev.partisipanKarier.map((item) =>
          item.id === id ? { ...item, ...updates } : item
        ),
      }));
      void patchFirestoreDoc('partisipanKarier', id, updates as Record<string, unknown>).catch(
        (err) => handlePersistError('progres karier', err)
      );
      logAudit(
        updates.status === 'Selesai' || updates.butirTerverifikasi ? 'verify' : 'update',
        'partisipanKarier',
        `Memperbarui progres SKU ${target?.nama || `#${id}`} (${updates.progres ?? target?.progres ?? 0}%)`,
        String(id)
      );
      addToast('Progres karier diperbarui di Firestore.', 'success');
    },
    [addToast, handlePersistError, logAudit]
  );

  const deletePartisipanKarier = useCallback(
    (id: number) => {
      setData((prev) => ({
        ...prev,
        partisipanKarier: prev.partisipanKarier.filter((item) => item.id !== id),
      }));
      void removeFirestoreDoc('partisipanKarier', id).catch((err) =>
        handlePersistError('penghapusan karier', err)
      );
      addToast('Partisipan karier dihapus dari Firestore.', 'info');
    },
    [addToast, handlePersistError]
  );

  // Diklat CRUD
  const addDiklat = useCallback(
    (payload: Omit<RiwayatDiklat, 'id'>) => {
      const item: RiwayatDiklat = { ...payload, id: Date.now() };
      setData((prev) => ({
        ...prev,
        diklat: [...prev.diklat, item],
      }));
      void upsertFirestoreDoc('diklat', item).catch((err) =>
        handlePersistError('riwayat diklat', err)
      );
      addToast('Riwayat diklat disimpan ke Firestore.', 'success');
    },
    [addToast, handlePersistError]
  );

  const updateDiklat = useCallback(
    (id: number, updates: Partial<RiwayatDiklat>) => {
      setData((prev) => ({
        ...prev,
        diklat: prev.diklat.map((item) => (item.id === id ? { ...item, ...updates } : item)),
      }));
      void patchFirestoreDoc('diklat', id, updates as Record<string, unknown>).catch((err) =>
        handlePersistError('pembaruan diklat', err)
      );
      addToast('Riwayat diklat diperbarui di Firestore.', 'success');
    },
    [addToast, handlePersistError]
  );

  const deleteDiklat = useCallback(
    (id: number) => {
      setData((prev) => ({
        ...prev,
        diklat: prev.diklat.filter((item) => item.id !== id),
      }));
      void removeFirestoreDoc('diklat', id).catch((err) =>
        handlePersistError('penghapusan diklat', err)
      );
      addToast('Riwayat diklat dihapus dari Firestore.', 'info');
    },
    [addToast, handlePersistError]
  );

  // Surat Masuk & Keluar CRUD (mendukung lampiran PDF hingga 5 MB via chunk Firestore)
  const addSurat = useCallback(
    (payload: Omit<SuratMenyurat, 'id'>) => {
      const id = Date.now();
      const item: SuratMenyurat = { ...payload, id };
      if (item.lampiranDataUrl && item.lampiranDataUrl.length > 650_000) {
        suratPdfCacheRef.current.set(id, item.lampiranDataUrl);
      }
      setData((prev) => ({
        ...prev,
        suratMenyurat: [...prev.suratMenyurat, item],
      }));
      void saveSuratWithChunksToFirestore(item).catch((err) =>
        handlePersistError('arsip surat', err)
      );
      addToast('Arsip surat disimpan ke Firestore.', 'success');
    },
    [addToast, handlePersistError]
  );

  const updateSurat = useCallback(
    (id: number, updates: Partial<SuratMenyurat>) => {
      const existing = dataRef.current.suratMenyurat.find((item) => item.id === id);
      const merged: SuratMenyurat | null = existing ? { ...existing, ...updates } : null;

      if (merged?.lampiranDataUrl && merged.lampiranDataUrl.length > 650_000) {
        suratPdfCacheRef.current.set(id, merged.lampiranDataUrl);
      } else {
        suratPdfCacheRef.current.delete(id);
      }

      setData((prev) => ({
        ...prev,
        suratMenyurat: prev.suratMenyurat.map((item) =>
          item.id === id ? { ...item, ...updates } : item
        ),
      }));

      if (merged) {
        void saveSuratWithChunksToFirestore(merged).catch((err) =>
          handlePersistError('pembaruan surat', err)
        );
      } else {
        void patchFirestoreDoc('suratMenyurat', id, updates as Record<string, unknown>).catch(
          (err) => handlePersistError('pembaruan surat', err)
        );
      }
      addToast('Arsip surat diperbarui di Firestore.', 'success');
    },
    [addToast, handlePersistError]
  );

  const deleteSurat = useCallback(
    (id: number) => {
      suratPdfCacheRef.current.delete(id);
      setData((prev) => ({
        ...prev,
        suratMenyurat: prev.suratMenyurat.filter((item) => item.id !== id),
      }));
      void Promise.all([
        removeFirestoreDoc('suratMenyurat', id),
        deleteSuratChunksFromFirestore(id),
      ]).catch((err) => handlePersistError('penghapusan surat', err));
      addToast('Arsip surat dihapus dari Firestore.', 'info');
    },
    [addToast, handlePersistError]
  );

  // E-Proposal & LPJ CRUD (mendukung lampiran PDF hingga 10 MB via chunk Firestore)
  const addDokumenKegiatan = useCallback(
    (payload: Omit<DokumenKegiatan, 'id'>) => {
      const current = dataRef.current;
      const prefix = payload.jenis === 'LPJ' ? 'LPJ' : 'PROP';
      const autoKode =
        payload.kodeDokumen?.trim() ||
        `${prefix}-${new Date().getFullYear()}-${String(current.dokumenKegiatan.length + 1).padStart(2, '0')}`;
      const id = Date.now();
      const chunkCount =
        payload.lampiranDataUrl && payload.lampiranDataUrl.length > 650_000
          ? Math.ceil(payload.lampiranDataUrl.length / 650_000)
          : undefined;
      const item: DokumenKegiatan = {
        ...payload,
        kodeDokumen: autoKode,
        id,
        lampiranChunkCount: chunkCount,
      };
      if (item.lampiranDataUrl && item.lampiranDataUrl.length > 650_000) {
        dokumenPdfCacheRef.current.set(id, item.lampiranDataUrl);
      }
      setData((prev) => ({
        ...prev,
        dokumenKegiatan: [...prev.dokumenKegiatan, item],
      }));
      void saveDokumenWithChunksToFirestore(item).catch((err) =>
        handlePersistError('e-proposal & LPJ', err)
      );
      addToast(`${payload.jenis} berhasil diajukan & disimpan ke Firestore.`, 'success');
    },
    [addToast, handlePersistError]
  );

  const updateDokumenKegiatan = useCallback(
    (id: number, updates: Partial<DokumenKegiatan>) => {
      const existing = dataRef.current.dokumenKegiatan.find((item) => item.id === id);
      const merged: DokumenKegiatan | null = existing ? { ...existing, ...updates } : null;

      if (merged) {
        if (merged.lampiranDataUrl && merged.lampiranDataUrl.length > 650_000) {
          merged.lampiranChunkCount = Math.ceil(merged.lampiranDataUrl.length / 650_000);
          dokumenPdfCacheRef.current.set(id, merged.lampiranDataUrl);
        } else {
          merged.lampiranChunkCount = undefined;
          dokumenPdfCacheRef.current.delete(id);
        }
      }

      setData((prev) => ({
        ...prev,
        dokumenKegiatan: prev.dokumenKegiatan.map((item) =>
          item.id === id ? (merged ?? { ...item, ...updates }) : item
        ),
      }));

      if (merged) {
        void saveDokumenWithChunksToFirestore(merged).catch((err) =>
          handlePersistError('pembaruan e-proposal & LPJ', err)
        );
      } else {
        void patchFirestoreDoc('dokumenKegiatan', id, updates as Record<string, unknown>).catch(
          (err) => handlePersistError('pembaruan e-proposal & LPJ', err)
        );
      }
      addToast('Dokumen kegiatan diperbarui di Firestore.', 'success');
    },
    [addToast, handlePersistError]
  );

  const deleteDokumenKegiatan = useCallback(
    (id: number) => {
      dokumenPdfCacheRef.current.delete(id);
      setData((prev) => ({
        ...prev,
        dokumenKegiatan: prev.dokumenKegiatan.filter((item) => item.id !== id),
      }));
      void Promise.all([
        removeFirestoreDoc('dokumenKegiatan', id),
        deleteDokumenChunksFromFirestore(id),
      ]).catch((err) => handlePersistError('penghapusan dokumen kegiatan', err));
      addToast('Dokumen kegiatan dihapus dari Firestore.', 'info');
    },
    [addToast, handlePersistError]
  );

  // Notulensi Rapat CRUD
  const addNotulensi = useCallback(
    (payload: Omit<NotulensiRapat, 'id'>) => {
      const item: NotulensiRapat = { ...payload, id: Date.now() };
      setData((prev) => ({
        ...prev,
        notulensiRapat: [...prev.notulensiRapat, item],
      }));
      void upsertFirestoreDoc('notulensiRapat', item).catch((err) =>
        handlePersistError('notulensi rapat', err)
      );
      addToast('Notulensi rapat disimpan ke Firestore.', 'success');
    },
    [addToast, handlePersistError]
  );

  const updateNotulensi = useCallback(
    (id: number, updates: Partial<NotulensiRapat>) => {
      setData((prev) => ({
        ...prev,
        notulensiRapat: prev.notulensiRapat.map((item) =>
          item.id === id ? { ...item, ...updates } : item
        ),
      }));
      void patchFirestoreDoc('notulensiRapat', id, updates as Record<string, unknown>).catch(
        (err) => handlePersistError('pembaruan notulensi', err)
      );
      addToast('Notulensi rapat diperbarui di Firestore.', 'success');
    },
    [addToast, handlePersistError]
  );

  const deleteNotulensi = useCallback(
    (id: number) => {
      setData((prev) => ({
        ...prev,
        notulensiRapat: prev.notulensiRapat.filter((item) => item.id !== id),
      }));
      void removeFirestoreDoc('notulensiRapat', id).catch((err) =>
        handlePersistError('penghapusan notulensi', err)
      );
      addToast('Notulensi rapat dihapus dari Firestore.', 'info');
    },
    [addToast, handlePersistError]
  );

  // Keuangan: Iuran Anggota CRUD (otomatis sinkron ke Keuangan Organisasi)
  const addIuranAnggota = useCallback(
    (payload: Omit<IuranAnggota, 'id'>) => {
      const current = dataRef.current;
      const nowId = Date.now();
      const item: IuranAnggota = { ...payload, id: nowId };

      let linkedTrx: TransaksiKeuangan | null = null;
      if (item.status === 'Lunas' && Number(item.nominal) > 0) {
        const trxTanggal = item.tanggalBayar || new Date().toISOString().slice(0, 10);
        const trxYear = trxTanggal.slice(0, 4) || String(new Date().getFullYear());
        const autoKode = `TRX-${trxYear}-${String(current.transaksiKeuangan.length + 1).padStart(2, '0')}`;
        linkedTrx = {
          id: nowId + 1,
          kodeTransaksi: autoKode,
          tanggal: trxTanggal,
          jenis: 'Pemasukan',
          kategori: 'Iuran & Kontribusi',
          organisasiTerkait:
            item.organisasi?.trim() || current.pengaturanAgenda.namaGugusDepan,
          uraian: `Iuran Anggota ${item.namaAnggota} (${item.periode})`,
          nominal: Number(item.nominal),
          metode: item.metodePembayaran,
          penanggungJawab: current.pengaturanAgenda.namaAdmin || 'Bendahara',
          buktiRef: `IURAN-${item.id}`,
          iuranId: item.id,
        };
      }

      setData((prev) => ({
        ...prev,
        iuranAnggota: [...prev.iuranAnggota, item],
        transaksiKeuangan: linkedTrx
          ? [...prev.transaksiKeuangan, linkedTrx]
          : prev.transaksiKeuangan,
      }));
      void upsertFirestoreDoc('iuranAnggota', item).catch((err) =>
        handlePersistError('catatan iuran anggota', err)
      );
      if (linkedTrx) {
        void upsertFirestoreDoc('transaksiKeuangan', linkedTrx).catch((err) =>
          handlePersistError('transaksi keuangan organisasi', err)
        );
      }
      addToast(
        linkedTrx
          ? 'Iuran anggota dan transaksi Keuangan Organisasi disimpan.'
          : 'Catatan iuran anggota disimpan ke Firestore.',
        'success'
      );
    },
    [addToast, handlePersistError]
  );

  const updateIuranAnggota = useCallback(
    (id: number, updates: Partial<IuranAnggota>) => {
      const current = dataRef.current;
      const existingIuran = current.iuranAnggota.find((item) => item.id === id);
      const updatedIuran = existingIuran ? { ...existingIuran, ...updates } : null;
      const existingLinkedTrx = current.transaksiKeuangan.find((t) => t.iuranId === id);

      let trxPatch: Partial<TransaksiKeuangan> | null = null;
      let trxToCreate: TransaksiKeuangan | null = null;
      let trxToDeleteId: number | null = null;

      if (updatedIuran) {
        const shouldHaveTrx =
          updatedIuran.status === 'Lunas' && Number(updatedIuran.nominal) > 0;
        const trxTanggal =
          updatedIuran.tanggalBayar || new Date().toISOString().slice(0, 10);
        const trxOrganisasi =
          updatedIuran.organisasi?.trim() || current.pengaturanAgenda.namaGugusDepan;
        const trxUraian = `Iuran Anggota ${updatedIuran.namaAnggota} (${updatedIuran.periode})`;

        if (shouldHaveTrx && existingLinkedTrx) {
          trxPatch = {
            tanggal: trxTanggal,
            organisasiTerkait: trxOrganisasi,
            uraian: trxUraian,
            nominal: Number(updatedIuran.nominal),
            metode: updatedIuran.metodePembayaran,
          };
        } else if (shouldHaveTrx && !existingLinkedTrx) {
          const trxYear = trxTanggal.slice(0, 4) || String(new Date().getFullYear());
          const autoKode = `TRX-${trxYear}-${String(current.transaksiKeuangan.length + 1).padStart(2, '0')}`;
          trxToCreate = {
            id: Date.now(),
            kodeTransaksi: autoKode,
            tanggal: trxTanggal,
            jenis: 'Pemasukan',
            kategori: 'Iuran & Kontribusi',
            organisasiTerkait: trxOrganisasi,
            uraian: trxUraian,
            nominal: Number(updatedIuran.nominal),
            metode: updatedIuran.metodePembayaran,
            penanggungJawab: current.pengaturanAgenda.namaAdmin || 'Bendahara',
            buktiRef: `IURAN-${id}`,
            iuranId: id,
          };
        } else if (!shouldHaveTrx && existingLinkedTrx) {
          trxToDeleteId = existingLinkedTrx.id;
        }
      }

      setData((prev) => ({
        ...prev,
        iuranAnggota: prev.iuranAnggota.map((item) =>
          item.id === id ? { ...item, ...updates } : item
        ),
        transaksiKeuangan: trxToDeleteId
          ? prev.transaksiKeuangan.filter((t) => t.id !== trxToDeleteId)
          : trxToCreate
            ? [...prev.transaksiKeuangan, trxToCreate]
            : trxPatch && existingLinkedTrx
              ? prev.transaksiKeuangan.map((t) =>
                  t.id === existingLinkedTrx.id ? { ...t, ...trxPatch } : t
                )
              : prev.transaksiKeuangan,
      }));

      void patchFirestoreDoc('iuranAnggota', id, updates as Record<string, unknown>).catch((err) =>
        handlePersistError('pembaruan iuran anggota', err)
      );
      if (trxToDeleteId) {
        void removeFirestoreDoc('transaksiKeuangan', trxToDeleteId).catch((err) =>
          handlePersistError('penghapusan transaksi keuangan', err)
        );
      } else if (trxToCreate) {
        void upsertFirestoreDoc('transaksiKeuangan', trxToCreate).catch((err) =>
          handlePersistError('transaksi keuangan organisasi', err)
        );
      } else if (trxPatch && existingLinkedTrx) {
        void patchFirestoreDoc(
          'transaksiKeuangan',
          existingLinkedTrx.id,
          trxPatch as Record<string, unknown>
        ).catch((err) => handlePersistError('pembaruan transaksi keuangan', err));
      }
      addToast('Data iuran anggota diperbarui di Firestore.', 'success');
    },
    [addToast, handlePersistError]
  );

  const deleteIuranAnggota = useCallback(
    (id: number) => {
      const linkedTrxList = dataRef.current.transaksiKeuangan.filter((t) => t.iuranId === id);
      setData((prev) => ({
        ...prev,
        iuranAnggota: prev.iuranAnggota.filter((item) => item.id !== id),
        transaksiKeuangan: prev.transaksiKeuangan.filter((t) => t.iuranId !== id),
      }));
      void removeFirestoreDoc('iuranAnggota', id).catch((err) =>
        handlePersistError('penghapusan iuran anggota', err)
      );
      linkedTrxList.forEach((t) => {
        void removeFirestoreDoc('transaksiKeuangan', t.id).catch((err) =>
          handlePersistError('penghapusan transaksi keuangan', err)
        );
      });
      addToast('Data iuran anggota dihapus dari Firestore.', 'info');
    },
    [addToast, handlePersistError]
  );

  // Keuangan: Anggaran Kegiatan CRUD
  const addAnggaranKegiatan = useCallback(
    (payload: Omit<AnggaranKegiatan, 'id'>) => {
      const current = dataRef.current;
      const autoKode =
        payload.kodeAnggaran?.trim() ||
        `RAB-${new Date().getFullYear()}-${String(current.anggaranKegiatan.length + 1).padStart(2, '0')}`;
      const item: AnggaranKegiatan = { ...payload, kodeAnggaran: autoKode, id: Date.now() };
      setData((prev) => ({
        ...prev,
        anggaranKegiatan: [...prev.anggaranKegiatan, item],
      }));
      void upsertFirestoreDoc('anggaranKegiatan', item).catch((err) =>
        handlePersistError('anggaran kegiatan', err)
      );
      addToast('Anggaran kegiatan disimpan ke Firestore.', 'success');
    },
    [addToast, handlePersistError]
  );

  const updateAnggaranKegiatan = useCallback(
    (id: number, updates: Partial<AnggaranKegiatan>) => {
      setData((prev) => ({
        ...prev,
        anggaranKegiatan: prev.anggaranKegiatan.map((item) =>
          item.id === id ? { ...item, ...updates } : item
        ),
      }));
      void patchFirestoreDoc('anggaranKegiatan', id, updates as Record<string, unknown>).catch(
        (err) => handlePersistError('pembaruan anggaran kegiatan', err)
      );
      addToast('Anggaran kegiatan diperbarui di Firestore.', 'success');
    },
    [addToast, handlePersistError]
  );

  const deleteAnggaranKegiatan = useCallback(
    (id: number) => {
      setData((prev) => ({
        ...prev,
        anggaranKegiatan: prev.anggaranKegiatan.filter((item) => item.id !== id),
      }));
      void removeFirestoreDoc('anggaranKegiatan', id).catch((err) =>
        handlePersistError('penghapusan anggaran kegiatan', err)
      );
      addToast('Anggaran kegiatan dihapus dari Firestore.', 'info');
    },
    [addToast, handlePersistError]
  );

  // Keuangan: Transaksi Kas & Keuangan Organisasi CRUD
  const addTransaksiKeuangan = useCallback(
    (payload: Omit<TransaksiKeuangan, 'id'>) => {
      const current = dataRef.current;
      const autoKode =
        payload.kodeTransaksi?.trim() ||
        `TRX-${new Date().getFullYear()}-${String(current.transaksiKeuangan.length + 1).padStart(2, '0')}`;
      const item: TransaksiKeuangan = { ...payload, kodeTransaksi: autoKode, id: Date.now() };
      setData((prev) => ({
        ...prev,
        transaksiKeuangan: [...prev.transaksiKeuangan, item],
      }));
      void upsertFirestoreDoc('transaksiKeuangan', item).catch((err) =>
        handlePersistError('transaksi keuangan organisasi', err)
      );
      logAudit(
        'create',
        'transaksiKeuangan',
        `Mencatat ${item.jenis} ${item.kodeTransaksi}: ${item.uraian} (Rp ${item.nominal.toLocaleString('id-ID')})`,
        String(item.id)
      );
      addToast('Transaksi keuangan disimpan ke Firestore.', 'success');
    },
    [addToast, handlePersistError, logAudit]
  );

  const updateTransaksiKeuangan = useCallback(
    (id: number, updates: Partial<TransaksiKeuangan>) => {
      const target = dataRef.current.transaksiKeuangan.find((item) => item.id === id);
      setData((prev) => ({
        ...prev,
        transaksiKeuangan: prev.transaksiKeuangan.map((item) =>
          item.id === id ? { ...item, ...updates } : item
        ),
      }));
      void patchFirestoreDoc('transaksiKeuangan', id, updates as Record<string, unknown>).catch(
        (err) => handlePersistError('pembaruan transaksi keuangan', err)
      );
      logAudit(
        'update',
        'transaksiKeuangan',
        `Memperbarui transaksi ${target?.kodeTransaksi || `#${id}`}`,
        String(id)
      );
      addToast('Transaksi keuangan diperbarui di Firestore.', 'success');
    },
    [addToast, handlePersistError, logAudit]
  );

  const deleteTransaksiKeuangan = useCallback(
    (id: number) => {
      setData((prev) => ({
        ...prev,
        transaksiKeuangan: prev.transaksiKeuangan.filter((item) => item.id !== id),
      }));
      void removeFirestoreDoc('transaksiKeuangan', id).catch((err) =>
        handlePersistError('penghapusan transaksi keuangan', err)
      );
      addToast('Transaksi keuangan dihapus dari Firestore.', 'info');
    },
    [addToast, handlePersistError]
  );

  // Inventaris CRUD
  const addInventaris = useCallback(
    (payload: Omit<Inventaris, 'id'>) => {
      const item: Inventaris = { ...payload, id: Date.now() };
      setData((prev) => ({
        ...prev,
        inventaris: [...prev.inventaris, item],
      }));
      void upsertFirestoreDoc('inventaris', item).catch((err) =>
        handlePersistError('data inventaris', err)
      );
      addToast('Barang inventaris disimpan ke Firestore.', 'success');
    },
    [addToast, handlePersistError]
  );

  const updateInventaris = useCallback(
    (id: number, updates: Partial<Inventaris>) => {
      setData((prev) => ({
        ...prev,
        inventaris: prev.inventaris.map((item) => (item.id === id ? { ...item, ...updates } : item)),
      }));
      void patchFirestoreDoc('inventaris', id, updates as Record<string, unknown>).catch((err) =>
        handlePersistError('pembaruan inventaris', err)
      );
      addToast('Data inventaris diperbarui di Firestore.', 'success');
    },
    [addToast, handlePersistError]
  );

  const inspectInventaris = useCallback(
    (id: number, kondisi: KondisiAset) => {
      const today = todayISODate();
      const currentItem = dataRef.current.inventaris.find((item) => item.id === id);
      const syncedUnitItems =
        currentItem && Array.isArray(currentItem.unitItems) && currentItem.unitItems.length > 0
          ? currentItem.unitItems.map((u) => ({
              ...u,
              kondisi,
              terakhirInspeksi: today,
            }))
          : undefined;

      setData((prev) => ({
        ...prev,
        inventaris: prev.inventaris.map((item) =>
          item.id === id
            ? {
                ...item,
                kondisi,
                terakhirInspeksi: today,
                ...(syncedUnitItems ? { unitItems: syncedUnitItems } : {}),
              }
            : item
        ),
      }));

      const patchPayload: Record<string, unknown> = {
        kondisi,
        terakhirInspeksi: today,
        ...(syncedUnitItems ? { unitItems: syncedUnitItems } : {}),
      };
      void patchFirestoreDoc('inventaris', id, patchPayload).catch((err) =>
        handlePersistError('inspeksi aset', err)
      );
      addToast(`Inspeksi tercatat: ${kondisi} (${today})`, 'success');
    },
    [addToast, handlePersistError]
  );

  const deleteInventaris = useCallback(
    (id: number) => {
      setData((prev) => ({
        ...prev,
        inventaris: prev.inventaris.filter((item) => item.id !== id),
      }));
      void removeFirestoreDoc('inventaris', id).catch((err) =>
        handlePersistError('penghapusan inventaris', err)
      );
      addToast('Barang inventaris dihapus dari Firestore.', 'info');
    },
    [addToast, handlePersistError]
  );

  // Kategori Inventaris CRUD
  const addKategori = useCallback(
    (payload: Omit<KategoriInventaris, 'id'>) => {
      const item: KategoriInventaris = { ...payload, id: Date.now() };
      setData((prev) => ({
        ...prev,
        kategoriInventaris: [...prev.kategoriInventaris, item],
      }));
      void upsertFirestoreDoc('kategoriInventaris', item).catch((err) =>
        handlePersistError('kategori inventaris', err)
      );
      addToast('Kategori inventaris disimpan ke Firestore.', 'success');
    },
    [addToast, handlePersistError]
  );

  const deleteKategori = useCallback(
    (id: number) => {
      setData((prev) => ({
        ...prev,
        kategoriInventaris: prev.kategoriInventaris.filter((item) => item.id !== id),
      }));
      void removeFirestoreDoc('kategoriInventaris', id).catch((err) =>
        handlePersistError('penghapusan kategori', err)
      );
      addToast('Kategori inventaris dihapus dari Firestore.', 'info');
    },
    [addToast, handlePersistError]
  );

  // Peminjaman Inventaris CRUD
  const addPeminjamanInventaris = useCallback(
    (payload: Omit<PeminjamanInventaris, 'id'>) => {
      const current = dataRef.current;
      const autoKode =
        payload.kodePeminjaman?.trim() ||
        `PJM-${new Date().getFullYear()}-${String(current.peminjamanInventaris.length + 1).padStart(2, '0')}`;
      const item: PeminjamanInventaris = {
        ...payload,
        kodePeminjaman: autoKode,
        id: Date.now(),
      };
      setData((prev) => ({
        ...prev,
        peminjamanInventaris: [...prev.peminjamanInventaris, item],
      }));
      void upsertFirestoreDoc('peminjamanInventaris', item).catch((err) =>
        handlePersistError('catatan peminjaman barang', err)
      );
      logAudit(
        'create',
        'peminjamanInventaris',
        `Peminjaman ${item.namaBarang} (${item.jumlahDipinjam} unit) oleh ${item.namaPeminjam}${item.agendaNama ? ` untuk ${item.agendaNama}` : ''}`,
        String(item.id)
      );
      addToast('Catatan peminjaman barang disimpan ke Firestore.', 'success');
    },
    [addToast, handlePersistError, logAudit]
  );

  const updatePeminjamanInventaris = useCallback(
    (id: number, updates: Partial<PeminjamanInventaris>) => {
      setData((prev) => ({
        ...prev,
        peminjamanInventaris: prev.peminjamanInventaris.map((item) =>
          item.id === id ? { ...item, ...updates } : item
        ),
      }));
      void patchFirestoreDoc('peminjamanInventaris', id, updates as Record<string, unknown>).catch(
        (err) => handlePersistError('pembaruan peminjaman barang', err)
      );
      addToast('Catatan peminjaman barang diperbarui di Firestore.', 'success');
    },
    [addToast, handlePersistError]
  );

  const deletePeminjamanInventaris = useCallback(
    (id: number) => {
      setData((prev) => ({
        ...prev,
        peminjamanInventaris: prev.peminjamanInventaris.filter((item) => item.id !== id),
      }));
      void removeFirestoreDoc('peminjamanInventaris', id).catch((err) =>
        handlePersistError('penghapusan peminjaman barang', err)
      );
      addToast('Catatan peminjaman barang dihapus dari Firestore.', 'info');
    },
    [addToast, handlePersistError]
  );

  // Agenda CRUD
  const addAgenda = useCallback(
    (payload: Omit<Agenda, 'id'>) => {
      const current = dataRef.current;
      const autoKode =
        payload.kode?.trim() ||
        `EVT-${new Date().getFullYear()}-${String(current.agenda.length + 1).padStart(2, '0')}`;
      const item: Agenda = { ...payload, kode: autoKode, id: Date.now() };
      setData((prev) => ({
        ...prev,
        agenda: [...prev.agenda, item],
      }));
      persistWithFeedback(
        upsertFirestoreDoc('agenda', item),
        'agenda kegiatan',
        'Agenda kegiatan berhasil disimpan.'
      );
      logAudit('create', 'agenda', `Menerbitkan agenda "${item.nama}" (${item.tanggal})`, String(item.id));
    },
    [persistWithFeedback, logAudit]
  );

  const updateAgenda = useCallback(
    (id: number, updates: Partial<Agenda>) => {
      const target = dataRef.current.agenda.find((item) => item.id === id);
      setData((prev) => ({
        ...prev,
        agenda: prev.agenda.map((item) => (item.id === id ? { ...item, ...updates } : item)),
      }));
      persistWithFeedback(
        patchFirestoreDoc('agenda', id, updates as Record<string, unknown>),
        'pembaruan agenda',
        'Agenda kegiatan berhasil diperbarui.'
      );
      logAudit('update', 'agenda', `Memperbarui agenda "${updates.nama || target?.nama || `#${id}`}"`, String(id));
    },
    [persistWithFeedback, logAudit]
  );

  const deleteAgenda = useCallback(
    (id: number) => {
      const target = dataRef.current.agenda.find((item) => item.id === id);
      setData((prev) => ({
        ...prev,
        agenda: prev.agenda.filter((item) => item.id !== id),
      }));
      persistWithFeedback(
        removeFirestoreDoc('agenda', id),
        'penghapusan agenda',
        'Agenda kegiatan berhasil dihapus.',
        'info'
      );
      logAudit('delete', 'agenda', `Menghapus agenda "${target?.nama || `#${id}`}"`, String(id));
    },
    [persistWithFeedback, logAudit]
  );

  // Rencana Kegiatan Organisasi & Partisipasi CRUD (anti-farming evidence lifecycle)
  const addRencanaKegiatan = useCallback(
    (payload: Omit<RencanaKegiatan, 'id'>) => {
      const current = dataRef.current;
      const existing = Array.isArray(current.rencanaKegiatan) ? current.rencanaKegiatan : [];
      if (payload.kategori === 'partisipasi' && typeof payload.agendaId === 'number') {
        const orgKey = payload.organisasiNama.trim().toLowerCase();
        const duplicate = existing.some(
          (r) =>
            r.kategori === 'partisipasi' &&
            r.agendaId === payload.agendaId &&
            r.organisasiNama.trim().toLowerCase() === orgKey
        );
        if (duplicate) {
          addToast(
            'Organisasi ini sudah mendaftarkan rencana partisipasi pada agenda tersebut.',
            'error'
          );
          return;
        }
      }
      const item: RencanaKegiatan = {
        ...payload,
        id: Date.now(),
        status:
          payload.status === 'Terverifikasi' || payload.status === 'Ditolak'
            ? 'Direncanakan'
            : payload.status,
        poinDiberikan: 0,
        verifiedAt: undefined,
        verifiedBy: undefined,
        createdAt: payload.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        rencanaKegiatan: [item, ...(prev.rencanaKegiatan ?? [])],
      }));
      persistWithFeedback(
        upsertFirestoreDoc('rencanaKegiatan', item),
        'rencana kegiatan',
        payload.kategori === 'partisipasi'
          ? 'Rencana partisipasi berhasil disimpan dan tersinkron dengan Agenda.'
          : 'Rencana kegiatan organisasi berhasil disimpan.'
      );
      logAudit(
        'create',
        'rencanaKegiatan',
        `Membuat rencana ${item.kategori}: "${item.judul}" (${item.organisasiNama})`,
        String(item.id)
      );
    },
    [addToast, persistWithFeedback, logAudit]
  );

  const updateRencanaKegiatan = useCallback(
    (id: number, updates: Partial<RencanaKegiatan>) => {
      const target = (dataRef.current.rencanaKegiatan ?? []).find((item) => item.id === id);
      const stamped: Partial<RencanaKegiatan> = {
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        rencanaKegiatan: (prev.rencanaKegiatan ?? []).map((item) =>
          item.id === id ? { ...item, ...stamped } : item
        ),
      }));
      const toastMsg =
        stamped.status === 'Menunggu Verifikasi'
          ? 'Bukti kegiatan berhasil dikirim dan menunggu verifikasi.'
          : stamped.status === 'Terverifikasi'
            ? 'Kegiatan terverifikasi dan poin resmi ditambahkan.'
            : stamped.status === 'Ditolak'
              ? 'Bukti kegiatan ditolak. Catatan perbaikan tersimpan.'
              : 'Rencana kegiatan berhasil diperbarui.';
      persistWithFeedback(
        patchFirestoreDoc('rencanaKegiatan', id, stamped as Record<string, unknown>),
        'pembaruan rencana kegiatan',
        toastMsg
      );
      logAudit(
        stamped.status === 'Terverifikasi' || stamped.status === 'Ditolak' ? 'verify' : 'update',
        'rencanaKegiatan',
        `Memperbarui rencana "${target?.judul || `#${id}`}" -> ${stamped.status || 'Diperbarui'}`,
        String(id)
      );
    },
    [persistWithFeedback, logAudit]
  );

  const deleteRencanaKegiatan = useCallback(
    (id: number) => {
      const target = (dataRef.current.rencanaKegiatan ?? []).find((item) => item.id === id);
      setData((prev) => ({
        ...prev,
        rencanaKegiatan: (prev.rencanaKegiatan ?? []).filter((item) => item.id !== id),
      }));
      persistWithFeedback(
        removeFirestoreDoc('rencanaKegiatan', id),
        'penghapusan rencana kegiatan',
        'Rencana kegiatan berhasil dihapus.',
        'info'
      );
      logAudit(
        'delete',
        'rencanaKegiatan',
        `Menghapus rencana "${target?.judul || `#${id}`}"`,
        String(id)
      );
    },
    [persistWithFeedback, logAudit]
  );

  // Berita Anggota CRUD
  const addBerita = useCallback(
    (payload: Omit<BeritaItem, 'id'>) => {
      const item: BeritaItem = { ...payload, id: Date.now() };
      setData((prev) => ({
        ...prev,
        berita: [item, ...prev.berita],
      }));
      persistWithFeedback(
        upsertFirestoreDoc('berita', item),
        'berita anggota',
        'Berita berhasil dipublikasikan.'
      );
    },
    [persistWithFeedback]
  );

  const updateBerita = useCallback(
    (id: number, updates: Partial<BeritaItem>) => {
      setData((prev) => ({
        ...prev,
        berita: prev.berita.map((item) => (item.id === id ? { ...item, ...updates } : item)),
      }));
      persistWithFeedback(
        patchFirestoreDoc('berita', id, updates as Record<string, unknown>),
        'pembaruan berita',
        'Berita berhasil diperbarui.'
      );
    },
    [persistWithFeedback]
  );

  const deleteBerita = useCallback(
    (id: number) => {
      setData((prev) => ({
        ...prev,
        berita: prev.berita.filter((item) => item.id !== id),
      }));
      persistWithFeedback(
        removeFirestoreDoc('berita', id),
        'penghapusan berita',
        'Berita berhasil dihapus.',
        'info'
      );
    },
    [persistWithFeedback]
  );

  // Peserta Agenda & Check-In QR
  const addPesertaAgenda = useCallback(
    (
      payload: Omit<PesertaAgenda, 'id' | 'kodeTiket' | 'checkin' | 'waktuCheckin'> & {
        kodeTiket?: string;
      }
    ) => {
      const current = dataRef.current;
      const ticket =
        payload.kodeTiket?.trim() ||
        generateTicketCode(current.pesertaAgenda.map((p) => p.kodeTiket));
      const item: PesertaAgenda = {
        id: Date.now(),
        kodeTiket: ticket.toUpperCase(),
        nama: payload.nama,
        nta: payload.nta,
        acara: payload.acara,
        sangga: payload.sangga,
        checkin: false,
        waktuCheckin: '-',
      };
      setData((prev) => ({
        ...prev,
        pesertaAgenda: [...prev.pesertaAgenda, item],
      }));
      void upsertFirestoreDoc('pesertaAgenda', item).catch((err) =>
        handlePersistError('peserta agenda', err)
      );
      addToast('Peserta kegiatan disimpan ke Firestore.', 'success');
    },
    [addToast, handlePersistError]
  );

  const deletePesertaAgenda = useCallback(
    (id: number) => {
      setData((prev) => ({
        ...prev,
        pesertaAgenda: prev.pesertaAgenda.filter((item) => item.id !== id),
      }));
      void removeFirestoreDoc('pesertaAgenda', id).catch((err) =>
        handlePersistError('penghapusan peserta', err)
      );
      addToast('Peserta dihapus dari Firestore.', 'info');
    },
    [addToast, handlePersistError]
  );

  const checkInByTicketCode = useCallback(
    (kodeOrNta: string, targetAgendaName?: string, sessionName?: string): CheckInResult => {
      const parsed = parseQrCodePayload(kodeOrNta);
      const normalized = parsed.code.trim().toUpperCase();
      if (!normalized) {
        addToast('Masukkan No. NTA, kode tiket, atau URL hasil scan terlebih dahulu.', 'error');
        return { success: false };
      }

      const cleanTargetAgenda = (targetAgendaName || '').trim();
      const targetAgendaKey = cleanTargetAgenda.toLowerCase();
      const cleanSession = (sessionName || '').trim();
      const current = dataRef.current;
      const waktu = formatJakartaTimeNow();

      const target = current.pesertaAgenda.find((p) => {
        const codeMatches =
          p.kodeTiket.toUpperCase() === normalized || p.nta.toUpperCase() === normalized;
        if (!codeMatches) return false;
        if (!targetAgendaKey) return true;
        return (p.acara || '').trim().toLowerCase() === targetAgendaKey;
      });

      if (target) {
        const matchedPengurus = current.pengurus.find(
          (pg) => pg.nta.toUpperCase() === target.nta.toUpperCase()
        );
        const matchedPembina = current.pembina.find(
          (pb) => pb.nta.toUpperCase() === target.nta.toUpperCase()
        );
        const matchedAnggota = current.anggota.find(
          (ag) => ag.nta.toUpperCase() === target.nta.toUpperCase()
        );

        const existingSessionMap = target.sesiCheckin ?? {};
        const alreadyInSelectedSession = cleanSession
          ? Boolean(existingSessionMap[cleanSession])
          : Boolean(cleanTargetAgenda && target.checkin);

        if (alreadyInSelectedSession) {
          const prevTime = cleanSession ? existingSessionMap[cleanSession] : target.waktuCheckin;
          addToast(
            `${target.nama} sudah tercatat hadir${cleanSession ? ` pada sesi ${cleanSession}` : ''} (${prevTime}).`,
            'info'
          );
          return {
            success: true,
            pesertaId: target.id,
            testedCode: normalized,
            nama: target.nama,
            waktu: prevTime,
            nta: target.nta,
            organisasi: target.sangga,
            jabatan:
              matchedPengurus?.jabatan ||
              (matchedPembina ? matchedPembina.jabatan || 'Pembina' : undefined),
            acara: target.acara,
            sessionName: cleanSession || undefined,
            foto: matchedPengurus?.foto || matchedPembina?.foto || matchedAnggota?.foto,
            ktaFotoAdjust:
              matchedPengurus?.ktaFotoAdjust ||
              matchedPembina?.ktaFotoAdjust ||
              matchedAnggota?.ktaFotoAdjust,
            kodeTiket: target.kodeTiket,
          };
        }

        const nextSesiCheckin = cleanSession
          ? { ...existingSessionMap, [cleanSession]: waktu }
          : target.sesiCheckin;

        setData((prev) => ({
          ...prev,
          pesertaAgenda: prev.pesertaAgenda.map((p) =>
            p.id === target.id
              ? {
                  ...p,
                  checkin: true,
                  waktuCheckin: waktu,
                  statusKehadiran: 'Hadir',
                  ...(nextSesiCheckin ? { sesiCheckin: nextSesiCheckin } : {}),
                }
              : p
          ),
        }));

        const patchPayload: Record<string, unknown> = {
          checkin: true,
          waktuCheckin: waktu,
          statusKehadiran: 'Hadir',
          ...(nextSesiCheckin ? { sesiCheckin: nextSesiCheckin } : {}),
        };
        void patchFirestoreDoc('pesertaAgenda', target.id, patchPayload).catch((err) =>
          handlePersistError('check-in QR', err)
        );

        logAudit(
          'checkin',
          'pesertaAgenda',
          `Check-in ${target.nama} pada ${target.acara}${cleanSession ? ` [Sesi: ${cleanSession}]` : ''}`,
          String(target.id)
        );
        addToast(
          `Cek-In Berhasil: ${target.nama}${cleanSession ? ` (${cleanSession})` : ''} (${waktu})`,
          'success'
        );
        return {
          success: true,
          pesertaId: target.id,
          testedCode: normalized,
          nama: target.nama,
          waktu,
          nta: target.nta,
          organisasi: target.sangga,
          jabatan:
            matchedPengurus?.jabatan ||
            (matchedPembina ? matchedPembina.jabatan || 'Pembina' : undefined),
          acara: target.acara,
          sessionName: cleanSession || undefined,
          foto: matchedPengurus?.foto || matchedPembina?.foto || matchedAnggota?.foto,
          ktaFotoAdjust:
            matchedPengurus?.ktaFotoAdjust ||
            matchedPembina?.ktaFotoAdjust ||
            matchedAnggota?.ktaFotoAdjust,
          kodeTiket: target.kodeTiket,
        };
      }

      const matchedPengurus = current.pengurus.find((pg) => pg.nta.toUpperCase() === normalized);
      const matchedPembina = current.pembina.find((pb) => pb.nta.toUpperCase() === normalized);
      const matchedAnggota = current.anggota.find((ag) => ag.nta.toUpperCase() === normalized);
      const matchedPerson = matchedPengurus ?? matchedPembina ?? matchedAnggota;

      if (matchedPerson) {
        const acaraName =
          cleanTargetAgenda || current.agenda[0]?.nama || 'Kegiatan Gugus Depan';
        const orgName = matchedPengurus
          ? matchedPengurus.unit
          : matchedPembina
            ? matchedPembina.unit || current.pengaturanAgenda.namaGugusDepan
            : matchedAnggota!.ambalan;
        const ticket = generateTicketCode(current.pesertaAgenda.map((p) => p.kodeTiket));
        const newPesertaId = Date.now();
        const newPeserta: PesertaAgenda = {
          id: newPesertaId,
          kodeTiket: ticket,
          nama: matchedPerson.nama,
          nta: matchedPerson.nta,
          acara: acaraName,
          sangga: orgName,
          checkin: true,
          waktuCheckin: waktu,
          statusKehadiran: 'Hadir',
          kategoriPeserta: matchedPembina && !matchedPengurus && !matchedAnggota ? 'Pembina' : 'Anggota',
          ...(cleanSession ? { sesiCheckin: { [cleanSession]: waktu } } : {}),
        };

        const matchedAgenda = current.agenda.find(
          (ag) => (ag.nama || '').trim().toLowerCase() === acaraName.trim().toLowerCase()
        );

        setData((prev) => ({
          ...prev,
          pesertaAgenda: [...prev.pesertaAgenda, newPeserta],
          agenda:
            matchedAgenda && cleanTargetAgenda
              ? prev.agenda.map((ag) =>
                  ag.id === matchedAgenda.id
                    ? { ...ag, terdaftar: Number(ag.terdaftar || 0) + 1 }
                    : ag
                )
              : prev.agenda,
        }));

        void upsertFirestoreDoc('pesertaAgenda', newPeserta).catch((err) =>
          handlePersistError('check-in KTA', err)
        );
        if (matchedAgenda && cleanTargetAgenda) {
          void patchFirestoreDoc('agenda', matchedAgenda.id, {
            terdaftar: Number(matchedAgenda.terdaftar || 0) + 1,
          }).catch((err) => handlePersistError('pembaruan kuota agenda', err));
        }

        logAudit(
          'checkin',
          'pesertaAgenda',
          `Check-in KTA ${matchedPerson.nama} pada ${acaraName}${cleanSession ? ` [Sesi: ${cleanSession}]` : ''}`,
          String(newPesertaId)
        );
        addToast(
          `Absensi Berhasil: ${matchedPerson.nama}${cleanSession ? ` (${cleanSession})` : ''} (${waktu})`,
          'success'
        );
        return {
          success: true,
          pesertaId: newPesertaId,
          testedCode: normalized,
          nama: matchedPerson.nama,
          waktu,
          nta: matchedPerson.nta,
          organisasi: orgName,
          jabatan:
            matchedPengurus?.jabatan ||
            (matchedPembina ? matchedPembina.jabatan || 'Pembina' : undefined),
          acara: acaraName,
          sessionName: cleanSession || undefined,
          foto: matchedPerson.foto,
          ktaFotoAdjust: matchedPerson.ktaFotoAdjust,
          kodeTiket: ticket,
        };
      }

      addToast(`Data "${normalized}" tidak ditemukan di database peserta maupun KTA.`, 'error');
      return { success: false, testedCode: normalized, waktu };
    },
    [addToast, handlePersistError, logAudit]
  );

  const addTamuAgenda = useCallback(
    (payload: {
      nama: string;
      nta?: string;
      acara: string;
      kategoriPeserta: 'Pembina' | 'Tamu';
      jabatanTamu?: string;
      instansiTamu?: string;
      sessionName?: string;
    }): PesertaAgenda => {
      const current = dataRef.current;
      const waktu = formatJakartaTimeNow();
      const ticket = generateTicketCode(current.pesertaAgenda.map((p) => p.kodeTiket));
      const cleanSession = (payload.sessionName || '').trim();
      const item: PesertaAgenda = {
        id: Date.now(),
        kodeTiket: ticket.toUpperCase(),
        nama: payload.nama.trim(),
        nta: (payload.nta || '').trim() || `TAMU-${String(Date.now()).slice(-4)}`,
        acara: payload.acara,
        sangga: (payload.instansiTamu || '').trim() || 'Tamu Undangan / Pembina',
        checkin: true,
        waktuCheckin: waktu,
        statusKehadiran: 'Hadir',
        kategoriPeserta: payload.kategoriPeserta,
        jabatanTamu: payload.jabatanTamu?.trim() || undefined,
        instansiTamu: payload.instansiTamu?.trim() || undefined,
        ...(cleanSession ? { sesiCheckin: { [cleanSession]: waktu } } : {}),
      };
      setData((prev) => ({
        ...prev,
        pesertaAgenda: [item, ...prev.pesertaAgenda],
      }));
      persistWithFeedback(
        upsertFirestoreDoc('pesertaAgenda', item),
        'buku tamu agenda',
        `${payload.kategoriPeserta} "${item.nama}" tercatat hadir pada ${payload.acara}.`
      );
      logAudit(
        'checkin',
        'pesertaAgenda',
        `Mencatat Buku Tamu (${payload.kategoriPeserta}): ${item.nama} pada ${payload.acara}`,
        String(item.id)
      );
      return item;
    },
    [persistWithFeedback, logAudit]
  );

  const markPesertaAgendaIzin = useCallback(
    (payload: {
      acara: string;
      nama: string;
      nta: string;
      sangga?: string;
      keteranganIzin: string;
    }) => {
      const current = dataRef.current;
      const acaraKey = payload.acara.trim().toLowerCase();
      const ntaKey = normalizeNtaKey(payload.nta);
      const nameKey = payload.nama.trim().toLowerCase();

      const existing = current.pesertaAgenda.find((p) => {
        if ((p.acara || '').trim().toLowerCase() !== acaraKey) return false;
        if (ntaKey && ntaKey !== '-' && normalizeNtaKey(p.nta) === ntaKey) return true;
        return (p.nama || '').trim().toLowerCase() === nameKey;
      });

      if (existing) {
        setData((prev) => ({
          ...prev,
          pesertaAgenda: prev.pesertaAgenda.map((p) =>
            p.id === existing.id
              ? {
                  ...p,
                  checkin: false,
                  statusKehadiran: 'Izin',
                  keteranganIzin: payload.keteranganIzin,
                }
              : p
          ),
        }));
        void patchFirestoreDoc('pesertaAgenda', existing.id, {
          checkin: false,
          statusKehadiran: 'Izin',
          keteranganIzin: payload.keteranganIzin,
        }).catch((err) => handlePersistError('status izin agenda', err));
      } else {
        const ticket = generateTicketCode(current.pesertaAgenda.map((p) => p.kodeTiket));
        const item: PesertaAgenda = {
          id: Date.now(),
          kodeTiket: ticket.toUpperCase(),
          nama: payload.nama,
          nta: payload.nta || '-',
          acara: payload.acara,
          sangga: payload.sangga || '-',
          checkin: false,
          waktuCheckin: '-',
          statusKehadiran: 'Izin',
          keteranganIzin: payload.keteranganIzin,
        };
        setData((prev) => ({
          ...prev,
          pesertaAgenda: [...prev.pesertaAgenda, item],
        }));
        void upsertFirestoreDoc('pesertaAgenda', item).catch((err) =>
          handlePersistError('status izin agenda', err)
        );
      }
      addToast(`Izin untuk "${payload.acara}" berhasil dicatat.`, 'success');
    },
    [addToast, handlePersistError]
  );

  const undoCheckIn = useCallback(
    (id: number) => {
      setData((prev) => ({
        ...prev,
        pesertaAgenda: prev.pesertaAgenda.map((p) =>
          p.id === id ? { ...p, checkin: false, waktuCheckin: '-' } : p
        ),
      }));
      void patchFirestoreDoc('pesertaAgenda', id, { checkin: false, waktuCheckin: '-' }).catch(
        (err) => handlePersistError('batal cek-in', err)
      );
      addToast('Status cek-in dibatalkan.', 'info');
    },
    [addToast, handlePersistError]
  );

  // Settings & Sync
  const updatePengaturan = useCallback(
    (updates: Partial<PengaturanAgenda>) => {
      if (updates.themeMode !== undefined) {
        try {
          localStorage.setItem(THEME_CACHE_KEY, updates.themeMode);
        } catch {
          // Ignore storage restrictions
        }
      }

      setData((prev) => ({
        ...prev,
        pengaturanAgenda: { ...prev.pengaturanAgenda, ...updates },
      }));

      const { themeMode: _localThemeOnly, ...cloudUpdates } = updates;
      if (Object.keys(cloudUpdates).length === 0) {
        addToast(
          updates.themeMode === 'light'
            ? 'Tampilan diubah ke Mode Terang.'
            : 'Tampilan diubah ke Mode Gelap.',
          'success'
        );
        return;
      }

      pendingSettingsRef.current = { ...pendingSettingsRef.current, ...cloudUpdates };
      if (settingsDebounceRef.current !== null) {
        window.clearTimeout(settingsDebounceRef.current);
      }

      const isImmediateChange =
        cloudUpdates.autoGenerateQR !== undefined ||
        cloudUpdates.wajibVerifikasiNTA !== undefined ||
        cloudUpdates.templateKartu !== undefined ||
        cloudUpdates.memberAppAktif !== undefined ||
        cloudUpdates.memberAgendaSelfRegister !== undefined ||
        cloudUpdates.memberAppPengumuman !== undefined;

      settingsDebounceRef.current = window.setTimeout(
        () => {
          const payload = { ...pendingSettingsRef.current };
          pendingSettingsRef.current = {};
          if (Object.keys(payload).length === 0) return;
          persistWithFeedback(
            savePengaturanToFirestore(payload),
            'pengaturan',
            'Pengaturan berhasil disimpan & disinkronkan.'
          );
          logAudit(
            'settings',
            'pengaturan',
            `Memperbarui pengaturan sistem (${Object.keys(payload).join(', ')})`
          );
        },
        isImmediateChange ? 50 : 450
      );
    },
    [addToast, persistWithFeedback, logAudit]
  );

  const importFullBackup = useCallback(
    (jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText) as Partial<SipramukaData>;
        if (!Array.isArray(parsed.anggota) || !Array.isArray(parsed.pengurus)) {
          addToast('Format file backup JSON tidak valid.', 'error');
          return false;
        }

        const importedPembina = Array.isArray(parsed.pembina)
          ? parsed.pembina
          : parsed.pengurus.filter((p) => isPembinaJabatan(p.jabatan));
        const importedPengurus = parsed.pengurus.filter((p) => !isPembinaJabatan(p.jabatan));

        const current = dataRef.current;
        const mergedData: SipramukaData = {
          pengurus: importedPengurus,
          pembina: importedPembina,
          organisasi: Array.isArray(parsed.organisasi) ? parsed.organisasi : current.organisasi,
          pasbaraAngkatan: Array.isArray(parsed.pasbaraAngkatan)
            ? parsed.pasbaraAngkatan
            : current.pasbaraAngkatan,
          anggota: parsed.anggota,
          partisipanKarier: Array.isArray(parsed.partisipanKarier)
            ? parsed.partisipanKarier
            : current.partisipanKarier,
          diklat: Array.isArray(parsed.diklat) ? parsed.diklat : current.diklat,
          inventaris: Array.isArray(parsed.inventaris) ? parsed.inventaris : current.inventaris,
          kategoriInventaris: Array.isArray(parsed.kategoriInventaris)
            ? parsed.kategoriInventaris
            : current.kategoriInventaris,
          peminjamanInventaris: Array.isArray(parsed.peminjamanInventaris)
            ? parsed.peminjamanInventaris
            : current.peminjamanInventaris,
          agenda: Array.isArray(parsed.agenda) ? parsed.agenda : current.agenda,
          pesertaAgenda: Array.isArray(parsed.pesertaAgenda)
            ? parsed.pesertaAgenda
            : current.pesertaAgenda,
          berita: Array.isArray(parsed.berita) ? parsed.berita : current.berita,
          suratMenyurat: Array.isArray(parsed.suratMenyurat)
            ? parsed.suratMenyurat
            : current.suratMenyurat,
          dokumenKegiatan: Array.isArray(parsed.dokumenKegiatan)
            ? parsed.dokumenKegiatan
            : current.dokumenKegiatan,
          notulensiRapat: Array.isArray(parsed.notulensiRapat)
            ? parsed.notulensiRapat
            : current.notulensiRapat,
          iuranAnggota: Array.isArray(parsed.iuranAnggota)
            ? parsed.iuranAnggota
            : current.iuranAnggota,
          anggaranKegiatan: Array.isArray(parsed.anggaranKegiatan)
            ? parsed.anggaranKegiatan
            : current.anggaranKegiatan,
          transaksiKeuangan: Array.isArray(parsed.transaksiKeuangan)
            ? parsed.transaksiKeuangan
            : current.transaksiKeuangan,
          rencanaKegiatan: Array.isArray(parsed.rencanaKegiatan)
            ? parsed.rencanaKegiatan
            : (current.rencanaKegiatan ?? []),
          auditLogs: current.auditLogs ?? [],
          pengaturanAgenda: {
            ...current.pengaturanAgenda,
            ...(parsed.pengaturanAgenda ?? {}),
            themeMode: current.pengaturanAgenda.themeMode ?? readLocalThemeMode(),
          },
          lastSyncedAt: new Date().toISOString(),
        };

        setIsSyncing(true);
        setData(mergedData);

        void writeFullDatasetToFirestore(mergedData)
          .then(() => {
            logAudit('backup', 'dataset', `Memulihkan backup JSON (${mergedData.anggota.length} anggota)`);
            addToast('Backup JSON berhasil dipulihkan & disinkronkan ke Cloud Firestore.', 'success');
          })
          .catch((err) => {
            handlePersistError('pemulihan backup JSON', err);
          })
          .finally(() => {
            setIsSyncing(false);
          });

        return true;
      } catch {
        addToast('Gagal membaca file JSON.', 'error');
        return false;
      }
    },
    [addToast, handlePersistError, logAudit]
  );

  const resetToSeedData = useCallback(() => {
    const seedSnapshot: SipramukaData = {
      ...INITIAL_SEED_DATA,
      auditLogs: dataRef.current.auditLogs ?? [],
      pengaturanAgenda: {
        ...INITIAL_SEED_DATA.pengaturanAgenda,
        themeMode: dataRef.current.pengaturanAgenda.themeMode ?? 'dark',
      },
      lastSyncedAt: new Date().toISOString(),
    };

    setIsSyncing(true);
    setData(seedSnapshot);

    void writeFullDatasetToFirestore(seedSnapshot)
      .then(() => {
        logAudit('reset', 'dataset', 'Mereset seluruh database ke data template awal');
        addToast('Data template awal berhasil dimuat ke Cloud Firestore.', 'success');
      })
      .catch((err) => {
        handlePersistError('reset data template', err);
      })
      .finally(() => {
        setIsSyncing(false);
      });
  }, [addToast, handlePersistError, logAudit]);

  const syncWithGasEndpoint = useCallback(
    async (customUrl?: string) => {
      const targetUrl = (customUrl ?? dataRef.current.pengaturanAgenda.gasWebAppUrl).trim();
      setIsSyncing(true);
      try {
        if (!targetUrl) {
          const fresh = await fetchAllFromFirestoreOnce(
            dataRef.current.pengaturanAgenda,
            dataRef.current
          );
          setData(fresh);
          setFirestoreError(null);
          addToast('Data berhasil disinkronkan dengan database cloud.', 'success');
          return;
        }

        const separator = targetUrl.includes('?') ? '&' : '?';
        const res = await fetch(`${targetUrl}${separator}action=getAllAppData`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as Partial<SipramukaData>;
        const current = dataRef.current;

        const nextData: SipramukaData = {
          ...current,
          pengurus: Array.isArray(json.pengurus)
            ? json.pengurus.filter((p) => !isPembinaJabatan(p.jabatan))
            : current.pengurus,
          pembina: Array.isArray(json.pembina) ? json.pembina : current.pembina,
          organisasi: Array.isArray(json.organisasi) ? json.organisasi : current.organisasi,
          pasbaraAngkatan: Array.isArray(json.pasbaraAngkatan)
            ? json.pasbaraAngkatan
            : current.pasbaraAngkatan,
          anggota: Array.isArray(json.anggota) ? json.anggota : current.anggota,
          partisipanKarier: Array.isArray(json.partisipanKarier)
            ? json.partisipanKarier
            : current.partisipanKarier,
          diklat: Array.isArray(json.diklat) ? json.diklat : current.diklat,
          inventaris: Array.isArray(json.inventaris) ? json.inventaris : current.inventaris,
          peminjamanInventaris: Array.isArray(json.peminjamanInventaris)
            ? json.peminjamanInventaris
            : current.peminjamanInventaris,
          agenda: Array.isArray(json.agenda) ? json.agenda : current.agenda,
          pesertaAgenda: Array.isArray(json.pesertaAgenda)
            ? json.pesertaAgenda
            : current.pesertaAgenda,
          berita: Array.isArray(json.berita) ? json.berita : current.berita,
          suratMenyurat: Array.isArray(json.suratMenyurat)
            ? json.suratMenyurat
            : current.suratMenyurat,
          dokumenKegiatan: Array.isArray(json.dokumenKegiatan)
            ? json.dokumenKegiatan
            : current.dokumenKegiatan,
          notulensiRapat: Array.isArray(json.notulensiRapat)
            ? json.notulensiRapat
            : current.notulensiRapat,
          iuranAnggota: Array.isArray(json.iuranAnggota)
            ? json.iuranAnggota
            : current.iuranAnggota,
          anggaranKegiatan: Array.isArray(json.anggaranKegiatan)
            ? json.anggaranKegiatan
            : current.anggaranKegiatan,
          transaksiKeuangan: Array.isArray(json.transaksiKeuangan)
            ? json.transaksiKeuangan
            : current.transaksiKeuangan,
          rencanaKegiatan: Array.isArray(json.rencanaKegiatan)
            ? json.rencanaKegiatan
            : (current.rencanaKegiatan ?? []),
          lastSyncedAt: new Date().toISOString(),
        };

        setData(nextData);
        await writeFullDatasetToFirestore(nextData);
        addToast('Berhasil menarik data dari Google Apps Script & menyimpan ke Firestore.', 'success');
      } catch (err) {
        addToast(
          `Sinkronisasi gagal (${err instanceof Error ? err.message : 'Network error'}).`,
          'error'
        );
      } finally {
        setIsSyncing(false);
      }
    },
    [addToast]
  );

  return {
    data,
    toasts,
    isSyncing,
    isInitialLoading,
    firestoreError,
    addToast,
    dismissToast,
    addPengurus,
    updatePengurus,
    deletePengurus,
    addPembina,
    updatePembina,
    deletePembina,
    addOrganisasi,
    updateOrganisasi,
    deleteOrganisasi,
    addPasbaraAngkatan,
    updatePasbaraAngkatan,
    deletePasbaraAngkatan,
    addAnggota,
    submitPublicAnggota,
    registerPublicMember,
    registerPublicOrg,
    updateAnggota,
    deleteAnggota,
    addPartisipanKarier,
    updatePartisipanKarier,
    deletePartisipanKarier,
    addDiklat,
    updateDiklat,
    deleteDiklat,
    addInventaris,
    updateInventaris,
    inspectInventaris,
    deleteInventaris,
    addKategori,
    deleteKategori,
    addPeminjamanInventaris,
    updatePeminjamanInventaris,
    deletePeminjamanInventaris,
    addAgenda,
    updateAgenda,
    deleteAgenda,
    addRencanaKegiatan,
    updateRencanaKegiatan,
    deleteRencanaKegiatan,
    addBerita,
    updateBerita,
    deleteBerita,
    addPesertaAgenda,
    deletePesertaAgenda,
    addTamuAgenda,
    addSurat,
    updateSurat,
    deleteSurat,
    addDokumenKegiatan,
    updateDokumenKegiatan,
    deleteDokumenKegiatan,
    addNotulensi,
    updateNotulensi,
    deleteNotulensi,
    addIuranAnggota,
    updateIuranAnggota,
    deleteIuranAnggota,
    addAnggaranKegiatan,
    updateAnggaranKegiatan,
    deleteAnggaranKegiatan,
    addTransaksiKeuangan,
    updateTransaksiKeuangan,
    deleteTransaksiKeuangan,
    checkInByTicketCode,
    markPesertaAgendaIzin,
    undoCheckIn,
    updatePengaturan,
    importFullBackup,
    resetToSeedData,
    syncWithGasEndpoint,
    setAuditActor,
  };
}
