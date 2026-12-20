import React, { useState } from 'react';
import {
  Award,
  Box,
  CalendarDays,
  ChevronRight,
  GraduationCap,
  IdCard,
  Info,
  LogOut,
  MessageSquarePlus,
  Pencil,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  User as UserIcon,
  Users,
  Wallet,
} from 'lucide-react';
import { getInitials } from '../shared/EditorialChrome';

interface MemberProfileViewProps {
  name: string;
  roleBadgeLabel: string;
  subtitle: string;
  photoURL?: string;
  totalPoints: number;
  rank: number | string;
  kegiatanCount: number;
  isGuestPreview: boolean;
  previewPickerSlot?: React.ReactNode;
  headerRight?: React.ReactNode;
  subView:
    | 'menu'
    | 'data-anggota'
    | 'kta'
    | 'direktori'
    | 'pencapaian'
    | 'karier'
    | 'iuran'
    | 'inventaris'
    | 'aspirasi'
    | 'pengaturan';
  subViewContent?: React.ReactNode;
  previewViewport?: 'desktop' | 'tablet' | 'mobile';
  unpaidIuranCount?: number;
  karierCount?: number;
  totalMembersCount?: number;
  unlockedBadgesCount?: number;
  profileCompletionPct?: number;
  offlineSavedLabel?: string;
  onEditAvatar: () => void;
  onOpenDataDiri: () => void;
  onOpenKta: () => void;
  onOpenDirektori: () => void;
  onOpenPencapaian: () => void;
  onOpenKarier: () => void;
  onOpenIuran: () => void;
  onOpenInventaris: () => void;
  onOpenAspirasi: () => void;
  onOpenLeaderboard: () => void;
  onOpenRiwayatKegiatan: () => void;
  onOpenPengaturan: () => void;
  onOpenTentang: () => void;
  onSignOutOrBack: () => void;
}

const ProfileAvatarHero: React.FC<{
  photoURL?: string;
  name: string;
  onEdit: () => void;
}> = ({ photoURL, name, onEdit }) => {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative inline-flex items-center justify-center">
      <div className="w-36 h-36 sm:w-40 sm:h-40 rounded-full p-2.5 mref-avatar-ring border-[4px] flex items-center justify-center">
        {photoURL && !failed ? (
          <div className="w-full h-full rounded-full overflow-hidden mref-avatar-crimson-bg">
            <img
              src={photoURL}
              alt={name}
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
              className="w-full h-full object-cover object-top"
            />
          </div>
        ) : (
          <div className="w-full h-full rounded-full mref-avatar-crimson-bg flex items-center justify-center text-4xl font-extrabold">
            {getInitials(name)}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onEdit}
        aria-label="Ubah foto atau profil"
        title="Ubah foto atau profil"
        className="w-10 h-10 rounded-full mref-crimson-btn flex items-center justify-center absolute bottom-1 right-1 border-[2.5px] border-white cursor-pointer"
      >
        <Pencil className="w-4 h-4" />
      </button>
    </div>
  );
};

export const MemberProfileView: React.FC<MemberProfileViewProps> = ({
  name,
  roleBadgeLabel,
  subtitle,
  photoURL,
  totalPoints,
  rank,
  kegiatanCount,
  isGuestPreview,
  previewPickerSlot,
  headerRight,
  subView,
  subViewContent,
  previewViewport = 'desktop',
  unpaidIuranCount = 0,
  karierCount = 0,
  totalMembersCount = 0,
  unlockedBadgesCount = 0,
  profileCompletionPct = 100,
  offlineSavedLabel,
  onEditAvatar,
  onOpenDataDiri,
  onOpenKta,
  onOpenDirektori,
  onOpenPencapaian,
  onOpenKarier,
  onOpenIuran,
  onOpenInventaris,
  onOpenAspirasi,
  onOpenLeaderboard,
  onOpenRiwayatKegiatan,
  onOpenPengaturan,
  onOpenTentang,
  onSignOutOrBack,
}) => {
  const menuItems = [
    {
      id: 'data-diri',
      title: 'Data Diri',
      desc: 'Lihat dan ubah data profil Anda',
      icon: UserIcon,
      onClick: onOpenDataDiri,
    },
    {
      id: 'kta',
      title: 'Kartu Tanda Anggota',
      desc: offlineSavedLabel
        ? `KTA Digital & QR · Tersimpan offline`
        : 'Lihat & unduh KTA Digital serta QR',
      icon: IdCard,
      onClick: onOpenKta,
    },
    {
      id: 'direktori',
      title: 'Direktori Anggota',
      desc:
        totalMembersCount > 0
          ? `Lihat profil ${totalMembersCount} anggota Pramuka lainnya`
          : 'Jelajahi & lihat profil sesama anggota',
      icon: Users,
      onClick: onOpenDirektori,
    },
    {
      id: 'pencapaian',
      title: 'Pencapaian & Misi',
      desc:
        unlockedBadgesCount > 0
          ? `${unlockedBadgesCount} lencana diraih · Misi & target poin`
          : 'Progres misi harian, lencana & rincian poin',
      icon: Sparkles,
      onClick: onOpenPencapaian,
    },
    {
      id: 'karier',
      title: 'SKU, TKK & Diklat',
      desc:
        karierCount > 0
          ? `${karierCount} catatan progres SKU, TKK & Diklat`
          : 'Pantau kemajuan SKU, TKK & ajukan ujian',
      icon: GraduationCap,
      onClick: onOpenKarier,
    },
    {
      id: 'aspirasi',
      title: 'Izin, Surat & Aspirasi',
      desc: 'Ajukan izin kegiatan, surat, atau masukan',
      icon: MessageSquarePlus,
      onClick: onOpenAspirasi,
    },
    {
      id: 'iuran',
      title: 'Iuran & Kas Anggota',
      desc:
        unpaidIuranCount > 0
          ? `${unpaidIuranCount} tagihan belum lunas · Klik untuk konfirmasi`
          : 'Cek riwayat & status pembayaran iuran',
      icon: Wallet,
      badgeCount: unpaidIuranCount,
      onClick: onOpenIuran,
    },
    {
      id: 'inventaris',
      title: 'Inventaris Sanggar',
      desc: 'Katalog perlengkapan & peminjaman alat',
      icon: Box,
      onClick: onOpenInventaris,
    },
    {
      id: 'prestasi',
      title: 'Papan Peringkat',
      desc: 'Lihat leaderboard & posisi keaktifan Anda',
      icon: Award,
      onClick: onOpenLeaderboard,
    },
    {
      id: 'kegiatan',
      title: 'Riwayat Kegiatan',
      desc: 'Agenda, tiket QR & unduh E-Sertifikat',
      icon: CalendarDays,
      onClick: onOpenRiwayatKegiatan,
    },
    {
      id: 'pengaturan',
      title: 'Pengaturan Akun',
      desc: 'Atur preferensi dan keamanan akun',
      icon: Settings,
      onClick: onOpenPengaturan,
    },
    {
      id: 'tentang',
      title: 'Tentang Aplikasi',
      desc: 'Informasi aplikasi SIPRAM Digital',
      icon: Info,
      onClick: onOpenTentang,
    },
    {
      id: 'keluar',
      title: isGuestPreview ? 'Kembali ke Dashboard' : 'Keluar Akun',
      desc: isGuestPreview ? 'Tutup mode pratinjau tanpa login' : 'Keluar dari akun ini',
      icon: isGuestPreview ? Shield : LogOut,
      onClick: onSignOutOrBack,
    },
  ];

  const profileIdentityCard = (
    <div className="flex flex-col items-center text-center space-y-3.5">
      <ProfileAvatarHero photoURL={photoURL} name={name} onEdit={onEditAvatar} />

      <div className="space-y-2 max-w-full">
        <h2 className="text-[22px] sm:text-2xl font-extrabold tracking-tight mref-ink leading-tight break-words">
          {name}
        </h2>

        <div>
          <span className="mref-crimson-badge inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold">
            <Award className="w-3.5 h-3.5 shrink-0" />
            <span>{roleBadgeLabel}</span>
          </span>
        </div>

        <p className="text-xs sm:text-[13px] font-medium mref-muted">{subtitle}</p>
      </div>

      {/* 3-Column KPI Stat Card (exact Screen 3 proportions) */}
      <div className="w-full mref-card rounded-[22px] px-2 py-4 grid grid-cols-3 divide-x mref-hairline tabular-nums">
        <button
          type="button"
          onClick={onOpenLeaderboard}
          className="flex flex-col items-center justify-center gap-0.5 px-2 cursor-pointer hover:opacity-80 transition-opacity"
        >
          <Users className="w-5 h-5 mref-accent mb-0.5" strokeWidth={2.2} />
          <span className="text-[21px] sm:text-2xl font-extrabold mref-ink leading-tight">
            {totalPoints.toLocaleString('id-ID')}
          </span>
          <span className="text-[11px] font-medium mref-muted">Poin</span>
        </button>

        <button
          type="button"
          onClick={onOpenLeaderboard}
          className="flex flex-col items-center justify-center gap-0.5 px-2 cursor-pointer hover:opacity-80 transition-opacity"
        >
          <Trophy className="w-5 h-5 mref-accent mb-0.5" strokeWidth={2.2} />
          <span className="text-[21px] sm:text-2xl font-extrabold mref-ink leading-tight">
            {rank}
          </span>
          <span className="text-[11px] font-medium mref-muted">Peringkat</span>
        </button>

        <button
          type="button"
          onClick={onOpenRiwayatKegiatan}
          className="flex flex-col items-center justify-center gap-0.5 px-2 cursor-pointer hover:opacity-80 transition-opacity"
        >
          <CalendarDays className="w-5 h-5 mref-accent mb-0.5" strokeWidth={2.2} />
          <span className="text-[21px] sm:text-2xl font-extrabold mref-ink leading-tight">
            {kegiatanCount}
          </span>
          <span className="text-[11px] font-medium mref-muted">Kegiatan</span>
        </button>
      </div>

      {/* Kelengkapan Profil Bar when below 100% */}
      {profileCompletionPct < 100 && (
        <button
          type="button"
          onClick={onOpenDataDiri}
          className="w-full mref-card rounded-2xl p-3.5 text-left space-y-2 hover:opacity-95 transition-opacity cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-extrabold mref-ink">Kelengkapan Profil</span>
            <span className="font-extrabold mref-accent tabular-nums">{profileCompletionPct}%</span>
          </div>
          <div className="w-full h-2 rounded-full mref-surface-muted overflow-hidden">
            <div
              style={{
                width: `${profileCompletionPct}%`,
                background: 'var(--mref-accent-gradient)',
              }}
              className="h-full rounded-full transition-all duration-500"
            />
          </div>
          <p className="text-[11px] mref-muted">
            Ketuk untuk melengkapi data diri &amp; raih bonus poin profil lengkap.
          </p>
        </button>
      )}

      {/* Optional Guest Preview Member Picker */}
      {previewPickerSlot && <div className="w-full">{previewPickerSlot}</div>}

      {/* Desktop Scout Motto Footer */}
      <div className="w-full pt-2 space-y-2 hidden lg:block">
        <div className="flex items-center gap-3">
          <div className="flex-1 h-px bg-[#9b0923]/30" />
          <div className="w-6 h-6 rounded-full mref-crimson-icon flex items-center justify-center shrink-0">
            <Award className="w-3.5 h-3.5" />
          </div>
          <div className="flex-1 h-px bg-[#9b0923]/30" />
        </div>
        <p className="text-[11px] font-bold mref-accent tracking-tight">
          Satyaku Kudarmakan, Darmaku Kubaktikan
        </p>
      </div>
    </div>
  );

  const menuStack = (
    <div className="space-y-2.5">
      {menuItems.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className="w-full text-left mref-card-interactive rounded-[18px] px-3.5 py-2.5 flex items-center justify-between gap-3.5 cursor-pointer"
          >
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <div className="w-11 h-11 rounded-[14px] mref-crimson-icon flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[14px] sm:text-[15px] font-extrabold mref-ink leading-tight truncate">
                    {item.title}
                  </span>
                  {'badgeCount' in item && (item.badgeCount ?? 0) > 0 && (
                    <span className="mref-notif-badge min-w-[18px] h-[18px] px-1.5 rounded-full text-[10px] font-extrabold inline-flex items-center justify-center tabular-nums">
                      {item.badgeCount}
                    </span>
                  )}
                </div>
                <p className="text-[11.5px] mref-muted truncate mt-0.5">{item.desc}</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 mref-accent shrink-0" strokeWidth={2.6} />
          </button>
        );
      })}

      {/* Mobile / Tablet Scout Motto Footer (exact Screen 3 bottom divider) */}
      <div className="pt-3 pb-1 space-y-1.5 text-center lg:hidden">
        <div className="flex items-center gap-3 px-6">
          <div className="flex-1 h-px bg-[#9b0923]/35" />
          <div className="w-6 h-6 rounded-full mref-crimson-icon flex items-center justify-center shrink-0">
            <Award className="w-3.5 h-3.5" />
          </div>
          <div className="flex-1 h-px bg-[#9b0923]/35" />
        </div>
        <p className="text-[11px] font-bold mref-accent tracking-tight">
          Satyaku Kudarmakan, Darmaku Kubaktikan
        </p>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {headerRight && (
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-[26px] sm:text-3xl font-extrabold tracking-tight mref-ink leading-tight">
            Profil
          </h1>
          <div className="flex items-center gap-2 shrink-0">{headerRight}</div>
        </div>
      )}

      {/* Responsive Layout: 1-col Mobile, 2-col Tablet & Desktop */}
      <div
        className={`grid grid-cols-1 ${
          previewViewport === 'mobile' ? '' : 'md:grid-cols-12 md:gap-6'
        } gap-5 items-start`}
      >
        <div
          className={`${
            previewViewport === 'mobile'
              ? subView !== 'menu'
                ? 'hidden'
                : ''
              : `md:col-span-5 lg:col-span-4 ${
                  subView !== 'menu' ? 'hidden md:block' : ''
                } md:sticky md:top-6`
          }`}
        >
          {profileIdentityCard}
        </div>

        <div className={`${previewViewport === 'mobile' ? '' : 'md:col-span-7 lg:col-span-8'} min-w-0`}>
          {subView === 'menu' ? menuStack : subViewContent}
        </div>
      </div>
    </div>
  );
};
