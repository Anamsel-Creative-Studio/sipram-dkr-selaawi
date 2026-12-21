import { doc, runTransaction } from 'firebase/firestore';
import { auth, db, FIRESTORE_COLLECTIONS } from '../lib/firebase';
import {
  Agenda,
  Anggota,
  BeritaItem,
  MemberAccountProfile,
  MemberActivityBreakdown,
  MemberActivityCategory,
  MemberActivityLogEntry,
  MemberActivityType,
  PesertaAgenda,
  PartisipanKarier,
  RiwayatDiklat,
  SipramukaData,
} from '../types/sipramuka';
import { sanitizeFirestoreValue } from './firestoreSync';

export const ACTIVITY_POINT_RULES = {
  DAILY_LOGIN: 10,
  STREAK_BONUS: 5,
  READ_BERITA: 5,
  SHARE_BERITA: 5,
  PUBLISH_BERITA_AMBALAN: 25,
  REGISTER_AGENDA: 20,
  AGENDA_AMBALAN_JOIN: 20,
  AGENDA_AMBALAN_CHECKIN: 35,
  AGENDA_KWARTIR_JOIN: 25,
  AGENDA_KWARTIR_CHECKIN: 45,
  COMPLETE_PROFILE: 15,
  CHECKIN_AGENDA: 30,
  KARIER_BASE: 15,
  KARIER_COMPLETED_BONUS: 15,
  DIKLAT_BASE: 20,
  DIKLAT_LULUS_BONUS: 10,
  RENCANA_ORGANISASI_VERIFIED: 30,
  RENCANA_PARTISIPASI_VERIFIED: 40,
} as const;

export function resolveAgendaLevel(agenda?: Pick<Agenda, 'tingkatKegiatan'> | null): 'Ambalan' | 'Kwartir' {
  return agenda?.tingkatKegiatan === 'Ambalan' ? 'Ambalan' : 'Kwartir';
}

export function resolveBeritaSumber(item?: Pick<BeritaItem, 'sumber'> | null): 'Ambalan' | 'Kwartir' {
  return item?.sumber === 'Ambalan' ? 'Ambalan' : 'Kwartir';
}

export const MAX_RECENT_ACTIVITIES = 15;
const MAX_TRACKED_BERITA_IDS = 250;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getLocalTodayDateStr(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateStr(todayStr: string): string {
  const [y, m, d] = todayStr.split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getLocalTodayDateStr(dt);
}

export function isMemberProfileComplete(profile: Partial<MemberAccountProfile>): boolean {
  return Boolean(
    profile.nama?.trim() &&
      profile.nta?.trim() &&
      profile.nta.trim() !== '-' &&
      profile.ambalan?.trim() &&
      profile.pangkalan?.trim() &&
      profile.noTelepon?.trim() &&
      profile.alamatLengkap?.trim()
  );
}

export type ActivityTierTone = 'amber' | 'emerald' | 'burgundy' | 'neutral';

export interface ActivityTierInfo {
  id: 'pelopor' | 'teladan' | 'aktif' | 'pemula';
  label: string;
  tone: ActivityTierTone;
  minPoints: number;
  nextTierLabel: string | null;
  nextTierPoints: number | null;
}

export function getActivityTier(points: number): ActivityTierInfo {
  if (points >= 300) {
    return {
      id: 'pelopor',
      label: 'Pelopor',
      tone: 'amber',
      minPoints: 300,
      nextTierLabel: null,
      nextTierPoints: null,
    };
  }
  if (points >= 150) {
    return {
      id: 'teladan',
      label: 'Teladan',
      tone: 'emerald',
      minPoints: 150,
      nextTierLabel: 'Pelopor',
      nextTierPoints: 300,
    };
  }
  if (points >= 50) {
    return {
      id: 'aktif',
      label: 'Aktif',
      tone: 'burgundy',
      minPoints: 50,
      nextTierLabel: 'Teladan',
      nextTierPoints: 150,
    };
  }
  return {
    id: 'pemula',
    label: 'Pemula',
    tone: 'neutral',
    minPoints: 0,
    nextTierLabel: 'Aktif',
    nextTierPoints: 50,
  };
}

export interface MemberLeaderboardEntry {
  uid: string;
  rank: number;
  account: MemberAccountProfile;
  anggotaRecord: Anggota | null;
  totalPoints: number;
  ambalanLevelPoints: number;
  kwartirLevelPoints: number;
  appPoints: number;
  bonusPoints: number;
  checkInPoints: number;
  karierPoints: number;
  checkInCount: number;
  ambalanCheckInCount: number;
  kwartirCheckInCount: number;
  karierCount: number;
  diklatCount: number;
  dailyVisits: number;
  beritaReadCount: number;
  beritaShareCount: number;
  beritaPublishedCount: number;
  agendaJoinCount: number;
  streak: number;
  tier: ActivityTierInfo;
  recentActivities: MemberActivityLogEntry[];
  matchedCheckIns: PesertaAgenda[];
  matchedKarier: PartisipanKarier[];
  matchedDiklat: RiwayatDiklat[];
}

export interface AmbalanLeaderboardEntry {
  rank: number;
  nama: string;
  pangkalan?: string;
  totalPoints: number;
  beritaCount: number;
  beritaPoints: number;
  bonusUnitPoints: number;
  memberCount: number;
  memberPoints: number;
  ambalanAccountCount: number;
  hasAmbalanAccount: boolean;
  rencanaVerifiedCount?: number;
  rencanaPoints?: number;
}

function normalizeText(value?: unknown): string {
  return typeof value === 'string'
    ? value.trim().toLowerCase()
    : String(value ?? '').trim().toLowerCase();
}

export function computeMemberLeaderboardEntry(
  account: MemberAccountProfile,
  data: SipramukaData
): Omit<MemberLeaderboardEntry, 'rank'> {
  const anggotaList = Array.isArray(data?.anggota) ? data.anggota.filter(Boolean) : [];
  const pesertaAgendaList = Array.isArray(data?.pesertaAgenda)
    ? data.pesertaAgenda.filter(Boolean)
    : [];
  const partisipanKarierList = Array.isArray(data?.partisipanKarier)
    ? data.partisipanKarier.filter(Boolean)
    : [];
  const diklatList = Array.isArray(data?.diklat) ? data.diklat.filter(Boolean) : [];
  const agendaList = Array.isArray(data?.agenda) ? data.agenda.filter(Boolean) : [];

  const accNtaLower = normalizeText(account?.nta);
  const accEmailLower = normalizeText(account?.email);
  const accNamaLower = normalizeText(account?.nama);

  const anggotaRecord =
    (account?.anggotaId !== undefined
      ? anggotaList.find((a) => a.id === account.anggotaId)
      : undefined) ||
    (accNtaLower && accNtaLower !== '-'
      ? anggotaList.find((a) => normalizeText(a.nta) === accNtaLower)
      : undefined) ||
    (accEmailLower
      ? anggotaList.find((a) => normalizeText(a.email) === accEmailLower)
      : undefined) ||
    (accNamaLower
      ? anggotaList.find((a) => normalizeText(a.nama) === accNamaLower)
      : undefined) ||
    null;

  const resolvedNtaLower =
    accNtaLower && accNtaLower !== '-' ? accNtaLower : normalizeText(anggotaRecord?.nta);
  const resolvedNamaLower = accNamaLower || normalizeText(anggotaRecord?.nama);

  const matchesMember = (nta?: string, nama?: string): boolean => {
    const targetNta = normalizeText(nta);
    if (resolvedNtaLower && resolvedNtaLower !== '-' && targetNta && targetNta === resolvedNtaLower) {
      return true;
    }
    const targetNama = normalizeText(nama);
    return Boolean(resolvedNamaLower && targetNama && targetNama === resolvedNamaLower);
  };

  const matchedCheckIns = pesertaAgendaList.filter(
    (p) => p.checkin && matchesMember(p.nta, p.nama)
  );
  const matchedKarier = partisipanKarierList.filter((k) => matchesMember(k.nta, k.nama));
  const matchedDiklat = diklatList.filter((d) => matchesMember(d.nta, d.namaPeserta));

  // Classify each check-in against the matching agenda's tingkatKegiatan
  let ambalanCheckInCount = 0;
  let kwartirCheckInCount = 0;
  for (const ci of matchedCheckIns) {
    const ciAcara = normalizeText(ci.acara);
    const matchedAgenda = agendaList.find((ag) => {
      const agNama = normalizeText(ag.nama);
      return Boolean(
        agNama &&
          ciAcara &&
          (agNama === ciAcara || agNama.includes(ciAcara) || ciAcara.includes(agNama))
      );
    });
    if (resolveAgendaLevel(matchedAgenda) === 'Ambalan') {
      ambalanCheckInCount += 1;
    } else {
      kwartirCheckInCount += 1;
    }
  }

  const appPoints = Math.max(0, Number(account.activityPoints ?? 0));
  const breakdown: MemberActivityBreakdown = account.activityBreakdown ?? {};
  const bonusPoints = Number(breakdown.bonusPoints ?? 0);
  const ambalanBonusPoints = Number(breakdown.ambalanBonusPoints ?? 0);
  const kwartirBonusPoints = Number(breakdown.kwartirBonusPoints ?? 0);
  const ambalanActivityPoints = Number(breakdown.ambalanActivityPoints ?? 0);
  const kwartirActivityPoints = Number(breakdown.kwartirActivityPoints ?? 0);

  const checkInPoints =
    ambalanCheckInCount * ACTIVITY_POINT_RULES.AGENDA_AMBALAN_CHECKIN +
    kwartirCheckInCount * ACTIVITY_POINT_RULES.AGENDA_KWARTIR_CHECKIN;

  const karierOnlyPoints = matchedKarier.reduce((sum, item) => {
    const done = item.status === 'Selesai' || item.status === 'Lolos Verifikasi';
    return (
      sum +
      ACTIVITY_POINT_RULES.KARIER_BASE +
      (done ? ACTIVITY_POINT_RULES.KARIER_COMPLETED_BONUS : 0)
    );
  }, 0);
  const diklatOnlyPoints = matchedDiklat.reduce((sum, item) => {
    const done = item.status === 'Lulus';
    return (
      sum +
      ACTIVITY_POINT_RULES.DIKLAT_BASE +
      (done ? ACTIVITY_POINT_RULES.DIKLAT_LULUS_BONUS : 0)
    );
  }, 0);

  const karierPoints = karierOnlyPoints + diklatOnlyPoints;
  const totalPoints = Math.max(0, appPoints + checkInPoints + karierPoints);

  // Split points for individual rankings:
  // 1) Tingkat Ambalan: Ambalan check-ins, Ambalan agenda/activity points, targeted Ambalan bonus, Karier (SKU/TKK), & profile bonus
  const ambalanLevelPoints = Math.max(
    0,
    ambalanCheckInCount * ACTIVITY_POINT_RULES.AGENDA_AMBALAN_CHECKIN +
      ambalanActivityPoints +
      ambalanBonusPoints +
      karierOnlyPoints +
      (account.profileCompletedRewarded ? ACTIVITY_POINT_RULES.COMPLETE_PROFILE : 0)
  );

  // 2) Tingkat Kwartir: Kwartir check-ins, Kwartir agenda/activity points, targeted Kwartir bonus, Diklat, & general app engagement
  const accountedForAmbalanAndNews =
    ambalanActivityPoints +
    ambalanBonusPoints +
    Number(breakdown.ambalanUnitBonusPoints ?? 0) +
    Number(breakdown.beritaPublishedCount ?? account.beritaPublishedCount ?? 0) *
      ACTIVITY_POINT_RULES.PUBLISH_BERITA_AMBALAN +
    (account.profileCompletedRewarded ? ACTIVITY_POINT_RULES.COMPLETE_PROFILE : 0);
  const generalKwartirAppPoints = Math.max(
    0,
    appPoints - accountedForAmbalanAndNews - kwartirActivityPoints - kwartirBonusPoints
  );
  const kwartirLevelPoints = Math.max(
    0,
    kwartirCheckInCount * ACTIVITY_POINT_RULES.AGENDA_KWARTIR_CHECKIN +
      kwartirActivityPoints +
      kwartirBonusPoints +
      diklatOnlyPoints +
      generalKwartirAppPoints
  );

  return {
    uid: account.uid || '',
    account,
    anggotaRecord,
    totalPoints,
    ambalanLevelPoints,
    kwartirLevelPoints,
    appPoints,
    bonusPoints,
    checkInPoints,
    karierPoints,
    checkInCount: matchedCheckIns.length,
    ambalanCheckInCount,
    kwartirCheckInCount,
    karierCount: matchedKarier.length,
    diklatCount: matchedDiklat.length,
    dailyVisits: Number(breakdown.dailyVisits ?? 0),
    beritaReadCount: Number(breakdown.beritaReadCount ?? account.readBeritaIds?.length ?? 0),
    beritaShareCount: Number(breakdown.beritaShareCount ?? account.sharedBeritaIds?.length ?? 0),
    beritaPublishedCount: Number(
      breakdown.beritaPublishedCount ?? account.beritaPublishedCount ?? 0
    ),
    agendaJoinCount: Number(breakdown.agendaJoinCount ?? 0),
    streak: Number(account.activityStreak ?? 0),
    tier: getActivityTier(totalPoints),
    recentActivities: Array.isArray(account.recentActivities) ? account.recentActivities : [],
    matchedCheckIns,
    matchedKarier,
    matchedDiklat,
  };
}

export function buildMemberLeaderboard(
  accounts: MemberAccountProfile[],
  data: SipramukaData
): MemberLeaderboardEntry[] {
  const safeAccounts = Array.isArray(accounts) ? accounts : [];
  const computed = safeAccounts
    .filter((acc) => Boolean(acc && typeof acc === 'object' && acc.uid))
    .map((acc) => computeMemberLeaderboardEntry(acc, data));
  computed.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.appPoints !== a.appPoints) return b.appPoints - a.appPoints;
    if (b.streak !== a.streak) return b.streak - a.streak;
    if (b.checkInCount !== a.checkInCount) return b.checkInCount - a.checkInCount;
    return String(a.account?.nama || '').localeCompare(String(b.account?.nama || ''), 'id');
  });
  return computed.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}

/**
 * Builds the collective "Peringkat Poin Ambalan" ranking.
 * Every Ambalan/Pangkalan earns points from:
 * - News articles published by its Akun Ambalan (+25 pts per article)
 * - Unit bonus points awarded by Kwartir/Admin
 * - Collective participation points from its registered members
 */
export function buildAmbalanLeaderboard(
  accounts: MemberAccountProfile[],
  data: SipramukaData
): AmbalanLeaderboardEntry[] {
  const fallbackName = String(
    data?.pengaturanAgenda?.namaGugusDepan || 'Kwartir Ranting Selaawi'
  ).trim();
  const organisasiList = Array.isArray(data?.organisasi) ? data.organisasi.filter(Boolean) : [];
  const beritaList = Array.isArray(data?.berita) ? data.berita.filter(Boolean) : [];
  const map = new Map<
    string,
    {
      nama: string;
      pangkalan?: string;
      beritaCount: number;
      bonusUnitPoints: number;
      memberCount: number;
      memberPoints: number;
      ambalanAccountCount: number;
      rencanaVerifiedCount: number;
      rencanaPoints: number;
    }
  >();

  const ensureBucket = (rawName?: string, pangkalan?: string) => {
    const cleanRaw = typeof rawName === 'string' ? rawName : String(rawName ?? '');
    const clean = (cleanRaw || fallbackName).trim() || fallbackName;
    const key = normalizeText(clean);
    const cleanPangkalan = typeof pangkalan === 'string' ? pangkalan.trim() : '';
    let bucket = map.get(key);
    if (!bucket) {
      bucket = {
        nama: clean,
        pangkalan: cleanPangkalan || undefined,
        beritaCount: 0,
        bonusUnitPoints: 0,
        memberCount: 0,
        memberPoints: 0,
        ambalanAccountCount: 0,
        rencanaVerifiedCount: 0,
        rencanaPoints: 0,
      };
      map.set(key, bucket);
    } else if (!bucket.pangkalan && cleanPangkalan) {
      bucket.pangkalan = cleanPangkalan;
    }
    return bucket;
  };

  // Seed buckets from registered organisations (Ambalan)
  for (const org of organisasiList) {
    if (typeof org.nama === 'string' && org.nama.trim()) {
      ensureBucket(org.nama, org.pangkalan);
    }
  }

  // Count published Ambalan news articles directly from data.berita
  const newsAuthorCounts = new Map<string, number>();
  for (const item of beritaList) {
    if (resolveBeritaSumber(item) === 'Ambalan') {
      const targetName =
        String(item.ambalan || '').trim() || String(item.penulis || '').trim() || fallbackName;
      const bucket = ensureBucket(targetName, item.pangkalan);
      bucket.beritaCount += 1;
      if (item.authorUid) {
        newsAuthorCounts.set(item.authorUid, (newsAuthorCounts.get(item.authorUid) ?? 0) + 1);
      }
    }
  }

  // Aggregate member points & Ambalan unit bonuses from accounts
  const computedEntries = buildMemberLeaderboard(accounts, data);
  for (const entry of computedEntries) {
    const bucket = ensureBucket(entry.account?.ambalan, entry.account?.pangkalan);
    if (entry.account?.accountRole === 'ambalan') {
      bucket.ambalanAccountCount += 1;
      bucket.bonusUnitPoints += Number(entry.account.activityBreakdown?.ambalanUnitBonusPoints ?? 0);
      // Avoid double-counting news already in data.berita; take max with recorded count
      const recordedNews = Number(
        entry.account.activityBreakdown?.beritaPublishedCount ??
          entry.account.beritaPublishedCount ??
          0
      );
      const countedFromFeed = newsAuthorCounts.get(entry.uid) ?? 0;
      if (recordedNews > countedFromFeed) {
        bucket.beritaCount += recordedNews - countedFromFeed;
      }
    } else {
      bucket.memberCount += 1;
      bucket.memberPoints += entry.totalPoints;
      bucket.bonusUnitPoints += Number(entry.account?.activityBreakdown?.ambalanUnitBonusPoints ?? 0);
    }
  }

  // Count ONLY verified Rencana Kegiatan that include real proof link/photo & verification timestamp (anti-farming)
  const rencanaList = Array.isArray(data?.rencanaKegiatan) ? data.rencanaKegiatan.filter(Boolean) : [];
  for (const rk of rencanaList) {
    if (
      rk.status === 'Terverifikasi' &&
      Boolean(rk.verifiedAt) &&
      Boolean(rk.buktiTautan || rk.buktiFotoUrl) &&
      typeof rk.organisasiNama === 'string' &&
      rk.organisasiNama.trim()
    ) {
      const bucket = ensureBucket(rk.organisasiNama);
      const pts = Math.max(0, Number(rk.poinDiberikan ?? 0));
      bucket.rencanaVerifiedCount += 1;
      bucket.rencanaPoints += pts;
    }
  }

  const rows = Array.from(map.values())
    .map((b) => {
      const beritaPoints = b.beritaCount * ACTIVITY_POINT_RULES.PUBLISH_BERITA_AMBALAN;
      const totalPoints = Math.max(
        0,
        beritaPoints + b.bonusUnitPoints + b.memberPoints + b.rencanaPoints
      );
      return {
        nama: b.nama,
        pangkalan: b.pangkalan,
        totalPoints,
        beritaCount: b.beritaCount,
        beritaPoints,
        bonusUnitPoints: b.bonusUnitPoints,
        memberCount: b.memberCount,
        memberPoints: b.memberPoints,
        ambalanAccountCount: b.ambalanAccountCount,
        hasAmbalanAccount: b.ambalanAccountCount > 0,
        rencanaVerifiedCount: b.rencanaVerifiedCount,
        rencanaPoints: b.rencanaPoints,
      };
    })
    .filter(
      (row) =>
        row.totalPoints > 0 ||
        row.memberCount > 0 ||
        row.beritaCount > 0 ||
        row.hasAmbalanAccount ||
        organisasiList.length > 0
    );

  rows.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.beritaCount !== a.beritaCount) return b.beritaCount - a.beritaCount;
    if (b.memberCount !== a.memberCount) return b.memberCount - a.memberCount;
    return String(a.nama || '').localeCompare(String(b.nama || ''), 'id');
  });

  return rows.map((row, idx) => ({
    ...row,
    rank: idx + 1,
  }));
}

function createActivityId(type: MemberActivityType, refId?: string): string {
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${type}-${refId || Date.now()}-${suffix}`;
}

export interface ActivityEventInput {
  type: MemberActivityType;
  label: string;
  points: number;
  refId?: string;
  beritaId?: number;
  category?: MemberActivityCategory;
  markProfileCompleted?: boolean;
}

/**
 * Atomically records an activity event on `memberAccounts/{uid}` in Firestore.
 * Enforces idempotency per article/profile/agenda so points cannot be double-counted.
 */
export async function recordMemberActivity(
  profile: MemberAccountProfile,
  event: ActivityEventInput
): Promise<{ updated: MemberAccountProfile; awardedPoints: number }> {
  if (!profile.uid || profile.uid.startsWith('preview-')) {
    return { updated: profile, awardedPoints: 0 };
  }

  const colPath = `${FIRESTORE_COLLECTIONS.memberAccounts}/${profile.uid}`;
  const docRef = doc(db, FIRESTORE_COLLECTIONS.memberAccounts, profile.uid);

  try {
    let awardedPoints = 0;
    let finalProfile: MemberAccountProfile = profile;

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(docRef);
      const current: MemberAccountProfile = snap.exists()
        ? ({ ...profile, ...(snap.data() as Partial<MemberAccountProfile>) } as MemberAccountProfile)
        : profile;

      const nowIso = new Date().toISOString();
      const todayStr = getLocalTodayDateStr();
      const currentPoints = Math.max(0, Number(current.activityPoints ?? 0));
      const breakdown: MemberActivityBreakdown = { ...(current.activityBreakdown ?? {}) };
      const recent = Array.isArray(current.recentActivities) ? [...current.recentActivities] : [];
      let readIds = Array.isArray(current.readBeritaIds) ? [...current.readBeritaIds] : [];
      let sharedIds = Array.isArray(current.sharedBeritaIds) ? [...current.sharedBeritaIds] : [];
      let profileCompletedRewarded = Boolean(current.profileCompletedRewarded);

      // Idempotency guards
      if (event.type === 'read_berita' && typeof event.beritaId === 'number') {
        if (readIds.includes(event.beritaId)) {
          finalProfile = current;
          awardedPoints = 0;
          return;
        }
        readIds = [...readIds, event.beritaId].slice(-MAX_TRACKED_BERITA_IDS);
        breakdown.beritaReadCount = Number(breakdown.beritaReadCount ?? 0) + 1;
      } else if (event.type === 'share_berita' && typeof event.beritaId === 'number') {
        if (sharedIds.includes(event.beritaId)) {
          finalProfile = current;
          awardedPoints = 0;
          return;
        }
        sharedIds = [...sharedIds, event.beritaId].slice(-MAX_TRACKED_BERITA_IDS);
        breakdown.beritaShareCount = Number(breakdown.beritaShareCount ?? 0) + 1;
      } else if (event.type === 'complete_profile') {
        if (profileCompletedRewarded) {
          finalProfile = current;
          awardedPoints = 0;
          return;
        }
        profileCompletedRewarded = true;
      } else if (event.type === 'register_agenda' || event.type === 'kegiatan_ambalan' || event.type === 'kegiatan_kwartir') {
        if (event.refId && recent.some((item) => (item.type === 'register_agenda' || item.type === 'kegiatan_ambalan' || item.type === 'kegiatan_kwartir') && item.refId === event.refId)) {
          finalProfile = current;
          awardedPoints = 0;
          return;
        }
        breakdown.agendaJoinCount = Number(breakdown.agendaJoinCount ?? 0) + 1;
        if (event.category === 'ambalan' || event.type === 'kegiatan_ambalan') {
          breakdown.ambalanActivityPoints = Number(breakdown.ambalanActivityPoints ?? 0) + Math.round(event.points);
        } else if (event.category === 'kwartir' || event.type === 'kegiatan_kwartir') {
          breakdown.kwartirActivityPoints = Number(breakdown.kwartirActivityPoints ?? 0) + Math.round(event.points);
        }
      } else if (event.type === 'publish_berita_ambalan') {
        breakdown.beritaPublishedCount = Number(breakdown.beritaPublishedCount ?? 0) + 1;
      } else if (event.type === 'daily_login') {
        if (current.lastActiveDate === todayStr) {
          finalProfile = current;
          awardedPoints = 0;
          return;
        }
      }

      const delta = Math.round(event.points);
      awardedPoints = delta;
      const nextPoints = Math.max(0, currentPoints + delta);

      const logEntry: MemberActivityLogEntry = {
        id: createActivityId(event.type, event.refId),
        type: event.type,
        label: event.label,
        points: delta,
        timestamp: nowIso,
        ...(event.refId ? { refId: event.refId } : {}),
        ...(event.category ? { category: event.category } : {}),
      };

      const nextProfile: MemberAccountProfile = {
        ...current,
        activityPoints: nextPoints,
        activityBreakdown: breakdown,
        beritaPublishedCount:
          event.type === 'publish_berita_ambalan'
            ? Number(current.beritaPublishedCount ?? 0) + 1
            : current.beritaPublishedCount,
        readBeritaIds: readIds,
        sharedBeritaIds: sharedIds,
        profileCompletedRewarded: event.markProfileCompleted ? true : profileCompletedRewarded,
        lastActiveAt: nowIso,
        recentActivities: [logEntry, ...recent].slice(0, MAX_RECENT_ACTIVITIES),
        updatedAt: nowIso,
      };

      tx.set(
        docRef,
        sanitizeFirestoreValue(nextProfile as unknown as Record<string, unknown>),
        { merge: true }
      );
      finalProfile = nextProfile;
    });

    return { updated: finalProfile, awardedPoints };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, colPath);
  }
}

/**
 * Awards daily login points (+10, plus +5 streak bonus for >= 3 consecutive days).
 * Skips Firestore entirely if today's visit is already recorded on the profile.
 */
export async function recordDailyMemberVisit(
  profile: MemberAccountProfile
): Promise<{ updated: MemberAccountProfile; awardedPoints: number; nextStreak: number }> {
  const todayStr = getLocalTodayDateStr();
  if (!profile.uid || profile.uid.startsWith('preview-') || profile.lastActiveDate === todayStr) {
    return {
      updated: profile,
      awardedPoints: 0,
      nextStreak: Number(profile.activityStreak ?? 0),
    };
  }

  const colPath = `${FIRESTORE_COLLECTIONS.memberAccounts}/${profile.uid}`;
  const docRef = doc(db, FIRESTORE_COLLECTIONS.memberAccounts, profile.uid);

  try {
    let awardedPoints = 0;
    let nextStreak = Number(profile.activityStreak ?? 0);
    let finalProfile = profile;

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(docRef);
      const current: MemberAccountProfile = snap.exists()
        ? ({ ...profile, ...(snap.data() as Partial<MemberAccountProfile>) } as MemberAccountProfile)
        : profile;

      if (current.lastActiveDate === todayStr) {
        finalProfile = current;
        awardedPoints = 0;
        nextStreak = Number(current.activityStreak ?? 1);
        return;
      }

      const yesterdayStr = getYesterdayDateStr(todayStr);
      const prevStreak = Number(current.activityStreak ?? 0);
      nextStreak = current.lastActiveDate === yesterdayStr ? prevStreak + 1 : 1;

      const hasStreakBonus = nextStreak >= 3;
      const earned =
        ACTIVITY_POINT_RULES.DAILY_LOGIN + (hasStreakBonus ? ACTIVITY_POINT_RULES.STREAK_BONUS : 0);
      awardedPoints = earned;

      const nowIso = new Date().toISOString();
      const currentPoints = Math.max(0, Number(current.activityPoints ?? 0));
      const breakdown: MemberActivityBreakdown = {
        ...(current.activityBreakdown ?? {}),
        dailyVisits: Number(current.activityBreakdown?.dailyVisits ?? 0) + 1,
      };
      const recent = Array.isArray(current.recentActivities) ? [...current.recentActivities] : [];

      const logEntry: MemberActivityLogEntry = {
        id: createActivityId('daily_login', todayStr),
        type: 'daily_login',
        label: hasStreakBonus
          ? `Aktif harian (${nextStreak} hari berturut-turut)`
          : 'Aktif harian membuka aplikasi',
        points: earned,
        timestamp: nowIso,
        refId: todayStr,
      };

      const nextProfile: MemberAccountProfile = {
        ...current,
        activityPoints: Math.max(0, currentPoints + earned),
        activityBreakdown: breakdown,
        activityStreak: nextStreak,
        lastActiveDate: todayStr,
        lastActiveAt: nowIso,
        recentActivities: [logEntry, ...recent].slice(0, MAX_RECENT_ACTIVITIES),
        updatedAt: nowIso,
      };

      tx.set(
        docRef,
        sanitizeFirestoreValue(nextProfile as unknown as Record<string, unknown>),
        { merge: true }
      );
      finalProfile = nextProfile;
    });

    return { updated: finalProfile, awardedPoints, nextStreak };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, colPath);
  }
}

/**
 * Records an Akun Ambalan news publication and awards collective Poin Ambalan (+25 pts).
 */
export async function recordAmbalanBeritaPublish(
  profile: MemberAccountProfile,
  beritaTitle: string,
  beritaId?: number
): Promise<{ updated: MemberAccountProfile; awardedPoints: number }> {
  return recordMemberActivity(profile, {
    type: 'publish_berita_ambalan',
    category: 'ambalan_unit',
    label: `Publikasi berita Ambalan: ${beritaTitle}`,
    points: ACTIVITY_POINT_RULES.PUBLISH_BERITA_AMBALAN,
    refId: beritaId ? String(beritaId) : undefined,
  });
}

/**
 * Allows admins/pembina in Kelola Aplikasi -> Leaderboard to award or adjust
 * member or Ambalan activity points with a targeted category.
 */
export async function awardAdminMemberBonus(
  account: MemberAccountProfile,
  deltaPoints: number,
  reason: string,
  adminName?: string,
  category: MemberActivityCategory = 'umum'
): Promise<MemberAccountProfile> {
  if (!account.uid) {
    throw new Error('UID akun anggota tidak ditemukan.');
  }
  const cleanDelta = Math.round(deltaPoints);
  if (!Number.isFinite(cleanDelta) || cleanDelta === 0) {
    throw new Error('Jumlah poin penyesuaian tidak boleh 0.');
  }

  const colPath = `${FIRESTORE_COLLECTIONS.memberAccounts}/${account.uid}`;
  const docRef = doc(db, FIRESTORE_COLLECTIONS.memberAccounts, account.uid);

  try {
    let finalProfile = account;
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(docRef);
      const current: MemberAccountProfile = snap.exists()
        ? ({ ...account, ...(snap.data() as Partial<MemberAccountProfile>) } as MemberAccountProfile)
        : account;

      const nowIso = new Date().toISOString();
      const currentPoints = Math.max(0, Number(current.activityPoints ?? 0));
      const nextPoints = Math.max(0, currentPoints + cleanDelta);
      const breakdown: MemberActivityBreakdown = {
        ...(current.activityBreakdown ?? {}),
        bonusPoints: Number(current.activityBreakdown?.bonusPoints ?? 0) + cleanDelta,
      };
      if (category === 'ambalan') {
        breakdown.ambalanBonusPoints = Number(breakdown.ambalanBonusPoints ?? 0) + cleanDelta;
      } else if (category === 'kwartir') {
        breakdown.kwartirBonusPoints = Number(breakdown.kwartirBonusPoints ?? 0) + cleanDelta;
      } else if (category === 'ambalan_unit') {
        breakdown.ambalanUnitBonusPoints = Number(breakdown.ambalanUnitBonusPoints ?? 0) + cleanDelta;
      }

      const recent = Array.isArray(current.recentActivities) ? [...current.recentActivities] : [];
      const catTag =
        category === 'ambalan'
          ? ' [Tk. Ambalan]'
          : category === 'kwartir'
            ? ' [Tk. Kwartir]'
            : category === 'ambalan_unit'
              ? ' [Poin Ambalan]'
              : '';
      const cleanReason = reason.trim() || 'Apresiasi keaktifan anggota';
      const bySuffix = adminName?.trim() ? ` (${adminName.trim()})` : '';

      const logEntry: MemberActivityLogEntry = {
        id: createActivityId('admin_bonus'),
        type: 'admin_bonus',
        label: `${cleanReason}${catTag}${bySuffix}`,
        points: cleanDelta,
        timestamp: nowIso,
        category,
      };

      const nextProfile: MemberAccountProfile = {
        ...current,
        activityPoints: nextPoints,
        activityBreakdown: breakdown,
        recentActivities: [logEntry, ...recent].slice(0, MAX_RECENT_ACTIVITIES),
        updatedAt: nowIso,
      };

      tx.set(
        docRef,
        sanitizeFirestoreValue(nextProfile as unknown as Record<string, unknown>),
        { merge: true }
      );
      finalProfile = nextProfile;
    });

    return finalProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, colPath);
  }
}
