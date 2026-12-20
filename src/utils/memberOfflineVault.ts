import {
  Agenda,
  Anggota,
  PesertaAgenda,
} from '../types/sipramuka';
import { MemberLeaderboardEntry } from './activityPoints';

const OFFLINE_VAULT_KEY = 'sipramuka_member_offline_vault_v1';

export interface MemberOfflineVault {
  savedAt: string;
  uid: string;
  gugusDepan: string;
  templateKartu: 'Cokelat Klasik Pramuka' | 'Putih Minimalis' | 'Krem Eksekutif';
  anggota: Pick<
    Anggota,
    'id' | 'nta' | 'nama' | 'gender' | 'golongan' | 'tingkatan' | 'ambalan' | 'pangkalan' | 'status' | 'foto' | 'ktaFotoAdjust'
  >;
  tickets: Array<{
    agenda: Agenda;
    peserta: PesertaAgenda;
  }>;
}

export function saveMemberOfflineVault(vault: MemberOfflineVault): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(OFFLINE_VAULT_KEY, JSON.stringify(vault));
    return true;
  } catch {
    return false;
  }
}

export function loadMemberOfflineVault(uid?: string): MemberOfflineVault | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(OFFLINE_VAULT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MemberOfflineVault;
    if (!parsed || !parsed.anggota) return null;
    if (uid && parsed.uid && parsed.uid !== uid) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface MemberAchievementBadge {
  id: string;
  title: string;
  desc: string;
  unlocked: boolean;
  tone: 'amber' | 'emerald' | 'crimson' | 'neutral';
}

export function computeMemberBadges(params: {
  entry: MemberLeaderboardEntry;
  karierCount: number;
  diklatCount: number;
}): MemberAchievementBadge[] {
  const { entry, karierCount, diklatCount } = params;
  const beritaRead = entry.account.activityBreakdown?.beritaReadCount ?? 0;
  const beritaPublished = entry.account.beritaPublishedCount ?? 0;

  return [
    {
      id: 'pelopor',
      title: 'Pramuka Pelopor',
      desc: 'Capai 300+ total poin keaktifan',
      unlocked: entry.totalPoints >= 300,
      tone: 'amber',
    },
    {
      id: 'hadir-giat',
      title: 'Peserta Aktif',
      desc: 'Check-in minimal 2 agenda kegiatan',
      unlocked: entry.checkInCount >= 2,
      tone: 'emerald',
    },
    {
      id: 'streak-7',
      title: 'Disiplin Harian',
      desc: 'Streak buka aplikasi 5+ hari berturut',
      unlocked: entry.streak >= 5,
      tone: 'crimson',
    },
    {
      id: 'jurnalis',
      title: 'Pewarta Ambalan',
      desc: 'Terbitkan atau baca 5+ berita kepramukaan',
      unlocked: beritaPublished >= 1 || beritaRead >= 5,
      tone: 'crimson',
    },
    {
      id: 'sku-diklat',
      title: 'Kader Berprestasi',
      desc: 'Memiliki catatan SKU/TKK atau Diklat aktif',
      unlocked: karierCount >= 1 || diklatCount >= 1,
      tone: 'amber',
    },
  ];
}
