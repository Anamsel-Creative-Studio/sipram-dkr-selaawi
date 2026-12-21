import React, { useState } from 'react';
import {
  Box,
  CalendarDays,
  ChevronRight,
  GraduationCap,
  IdCard,
  Info,
  LogOut,
  MessageSquarePlus,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  User as UserIcon,
  Users,
  Wallet,
} from 'lucide-react';
import { getInitials } from '../shared/EditorialChrome';
import { MemberBrandHeading } from './MemberBrandHeading';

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
  appName?: string;
  appLogoUrl?: string;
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

interface ProfileMenuItem {
  id: string;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  trailingText?: string;
  badgeCount?: number;
  onClick: () => void;
}

interface ProfileMenuGroup {
  id: string;
  title: string;
  items: ProfileMenuItem[];
}

const GROUP_CARD_CLASS =
  'rounded-[20px] overflow-hidden border-0 bg-[var(--mref-surface)] [backdrop-filter:var(--mref-glass-blur)] [-webkit-backdrop-filter:var(--mref-glass-blur)] shadow-[var(--mref-shadow-card)]';

const ProfileAvatarHero: React.FC<{
  photoURL?: string;
  name: string;
}> = ({ photoURL, name }) => {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative inline-flex items-center justify-center">
      <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden shadow-[0_10px_28px_-10px_rgba(155,9,35,0.34)] ring-2 ring-[var(--mref-ring-color)]">
        {photoURL && !failed ? (
          <div className="w-full h-full mref-avatar-crimson-bg">
            <img
              src={photoURL}
              alt={name}
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
              className="w-full h-full object-cover object-top"
            />
          </div>
        ) : (
          <div className="w-full h-full mref-avatar-crimson-bg flex items-center justify-center text-3xl sm:text-4xl font-extrabold tracking-tight">
            {getInitials(name)}
          </div>
        )}
      </div>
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
  appName,
  appLogoUrl,
  subView,
  subViewContent,
  previewViewport = 'desktop',
  unpaidIuranCount = 0,
  karierCount = 0,
  totalMembersCount = 0,
  unlockedBadgesCount = 0,
  profileCompletionPct = 100,
  offlineSavedLabel,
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
  const menuGroups: ProfileMenuGroup[] = [
    {
      id: 'identitas',
      title: 'Identitas & Keanggotaan',
      items: [
        {
          id: 'data-diri',
          title: 'Data Diri',
          desc: 'Lihat dan ubah data profil Anda',
          icon: UserIcon,
          iconBg: 'bg-gradient-to-b from-[#0A84FF] to-[#0066CC] shadow-[0_2px_8px_-2px_rgba(0,122,255,0.42)]',
          trailingText: profileCompletionPct < 100 ? `${profileCompletionPct}%` : undefined,
          onClick: onOpenDataDiri,
        },
        {
          id: 'kta',
          title: 'Kartu Tanda Anggota',
          desc: offlineSavedLabel
            ? 'KTA Digital & QR · Tersimpan offline'
            : 'Lihat & unduh KTA Digital serta QR',
          icon: IdCard,
          iconBg: 'bg-gradient-to-b from-[#5E5CE6] to-[#4341C7] shadow-[0_2px_8px_-2px_rgba(88,86,214,0.42)]',
          onClick: onOpenKta,
        },
        {
          id: 'direktori',
          title: 'Direktori Anggota',
          desc: 'Jelajahi & lihat profil sesama anggota',
          icon: Users,
          iconBg: 'bg-gradient-to-b from-[#32ADE6] to-[#0A84C1] shadow-[0_2px_8px_-2px_rgba(50,173,230,0.42)]',
          trailingText: totalMembersCount > 0 ? String(totalMembersCount) : undefined,
          onClick: onOpenDirektori,
        },
      ],
    },
    {
      id: 'aktivitas',
      title: 'Aktivitas & Layanan',
      items: [
        {
          id: 'pencapaian',
          title: 'Pencapaian & Misi',
          desc: 'Progres misi harian, lencana & rincian poin',
          icon: Sparkles,
          iconBg: 'bg-gradient-to-b from-[#FF9F0A] to-[#E07C00] shadow-[0_2px_8px_-2px_rgba(255,149,0,0.42)]',
          trailingText: unlockedBadgesCount > 0 ? String(unlockedBadgesCount) : undefined,
          onClick: onOpenPencapaian,
        },
        {
          id: 'karier',
          title: 'SKU, TKK & Diklat',
          desc: 'Pantau kemajuan SKU, TKK & ajukan ujian',
          icon: GraduationCap,
          iconBg: 'bg-gradient-to-b from-[#BF5AF2] to-[#9A33D4] shadow-[0_2px_8px_-2px_rgba(175,82,222,0.42)]',
          trailingText: karierCount > 0 ? String(karierCount) : undefined,
          onClick: onOpenKarier,
        },
        {
          id: 'aspirasi',
          title: 'Izin, Surat & Aspirasi',
          desc: 'Ajukan izin kegiatan, surat, atau masukan',
          icon: MessageSquarePlus,
          iconBg: 'bg-gradient-to-b from-[#30D158] to-[#1FA845] shadow-[0_2px_8px_-2px_rgba(52,199,89,0.42)]',
          onClick: onOpenAspirasi,
        },
        {
          id: 'iuran',
          title: 'Iuran & Kas Anggota',
          desc:
            unpaidIuranCount > 0
              ? 'Ada tagihan belum lunas · Ketuk untuk konfirmasi'
              : 'Cek riwayat & status pembayaran iuran',
          icon: Wallet,
          iconBg: 'bg-gradient-to-b from-[#FF453A] to-[#D70015] shadow-[0_2px_8px_-2px_rgba(255,59,48,0.42)]',
          badgeCount: unpaidIuranCount,
          onClick: onOpenIuran,
        },
        {
          id: 'inventaris',
          title: 'Inventaris Sanggar',
          desc: 'Katalog perlengkapan & peminjaman alat',
          icon: Box,
          iconBg: 'bg-gradient-to-b from-[#AC8E68] to-[#8C6D46] shadow-[0_2px_8px_-2px_rgba(140,109,70,0.42)]',
          onClick: onOpenInventaris,
        },
      ],
    },
    {
      id: 'aplikasi',
      title: 'Aplikasi & Akun',
      items: [
        {
          id: 'pengaturan',
          title: 'Pengaturan Akun',
          desc: 'Preferensi tampilan & keamanan akun',
          icon: Settings,
          iconBg: 'bg-gradient-to-b from-[#8E8E93] to-[#636366] shadow-[0_2px_8px_-2px_rgba(99,99,102,0.42)]',
          onClick: onOpenPengaturan,
        },
        {
          id: 'tentang',
          title: 'Tentang Aplikasi',
          desc: 'Informasi aplikasi SIPRAM Digital',
          icon: Info,
          iconBg: 'bg-gradient-to-b from-[#64D2FF] to-[#0A84C1] shadow-[0_2px_8px_-2px_rgba(50,173,230,0.42)]',
          onClick: onOpenTentang,
        },
      ],
    },
  ];

  const profileIdentityCard = (
    <div className="flex flex-col items-center text-center space-y-4">
      <div className="flex flex-col items-center gap-3 pt-1">
        <ProfileAvatarHero photoURL={photoURL} name={name} />

        <div className="space-y-1 max-w-full px-1">
          <h2 className="text-[22px] sm:text-[24px] font-bold tracking-tight mref-ink leading-tight break-words">
            {name}
          </h2>
          <p className="text-[12.5px] font-semibold mref-accent leading-snug">
            {roleBadgeLabel}
          </p>
          <p className="text-[12px] font-medium mref-muted leading-snug">
            {subtitle}
          </p>
        </div>
      </div>

      {/* Borderless AppleOS 3-Column KPI Strip */}
      <div className={`w-full ${GROUP_CARD_CLASS} px-1.5 py-3 grid grid-cols-3 divide-x divide-[var(--mref-border-outer)] tabular-nums`}>
        <button
          type="button"
          onClick={onOpenLeaderboard}
          className="flex flex-col items-center justify-center gap-0.5 px-1 cursor-pointer hover:opacity-80 transition-opacity min-w-0"
        >
          <Users className="w-4 h-4 mref-accent mb-0.5" strokeWidth={2.2} />
          <span className="text-[17px] @md:text-[20px] font-bold mref-ink leading-tight truncate max-w-full">
            {totalPoints.toLocaleString('id-ID')}
          </span>
          <span className="text-[10px] @md:text-[11px] font-medium mref-muted truncate">Poin</span>
        </button>

        <button
          type="button"
          onClick={onOpenLeaderboard}
          className="flex flex-col items-center justify-center gap-0.5 px-1 cursor-pointer hover:opacity-80 transition-opacity min-w-0"
        >
          <Trophy className="w-4 h-4 mref-accent mb-0.5" strokeWidth={2.2} />
          <span className="text-[17px] @md:text-[20px] font-bold mref-ink leading-tight truncate max-w-full">
            {rank}
          </span>
          <span className="text-[10px] @md:text-[11px] font-medium mref-muted truncate">Peringkat</span>
        </button>

        <button
          type="button"
          onClick={onOpenRiwayatKegiatan}
          className="flex flex-col items-center justify-center gap-0.5 px-1 cursor-pointer hover:opacity-80 transition-opacity min-w-0"
        >
          <CalendarDays className="w-4 h-4 mref-accent mb-0.5" strokeWidth={2.2} />
          <span className="text-[17px] @md:text-[20px] font-bold mref-ink leading-tight truncate max-w-full">
            {kegiatanCount}
          </span>
          <span className="text-[10px] @md:text-[11px] font-medium mref-muted truncate">Kegiatan</span>
        </button>
      </div>

      {/* Kelengkapan Profil Bar when below 100% */}
      {profileCompletionPct < 100 && (
        <button
          type="button"
          onClick={onOpenDataDiri}
          className={`w-full ${GROUP_CARD_CLASS} px-4 py-3.5 text-left space-y-2 hover:bg-[#9b0923]/[0.04] transition-colors cursor-pointer`}
        >
          <div className="flex items-center justify-between gap-2 text-[12.5px]">
            <span className="font-semibold mref-ink">Kelengkapan Profil</span>
            <span className="font-bold mref-accent tabular-nums">{profileCompletionPct}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[var(--mref-border-outer)] overflow-hidden">
            <div
              style={{
                width: `${profileCompletionPct}%`,
                background: 'var(--mref-accent-gradient)',
              }}
              className="h-full rounded-full transition-all duration-500"
            />
          </div>
          <p className="text-[11px] mref-muted leading-snug">
            Ketuk untuk melengkapi data diri &amp; raih bonus poin profil lengkap.
          </p>
        </button>
      )}

      {/* Optional Guest Preview Member Picker */}
      {previewPickerSlot && <div className="w-full">{previewPickerSlot}</div>}

      {/* Desktop / Tablet Scout Motto Footer */}
      <div
        className={`w-full pt-1 space-y-1.5 ${
          previewViewport === 'mobile' ? 'hidden' : 'hidden @2xl:block'
        }`}
      >
        <div className="h-px bg-[var(--mref-border-outer)] mx-6" />
        <p className="text-[11px] font-medium mref-muted tracking-tight">
          Satyaku Kudarmakan, Darmaku Kubaktikan
        </p>
      </div>
    </div>
  );

  const menuStack = (
    <div className="space-y-5">
      {menuGroups.map((group) => (
        <div key={group.id}>
          <h3 className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider mref-muted">
            {group.title}
          </h3>
          <div className={GROUP_CARD_CLASS}>
            {group.items.map((item, idx) => {
              const Icon = item.icon;
              return (
                <React.Fragment key={item.id}>
                  {idx > 0 && (
                    <div className="ml-[54px] h-px bg-[var(--mref-border-outer)]" />
                  )}
                  <button
                    type="button"
                    onClick={item.onClick}
                    className="w-full text-left px-3.5 py-2.5 sm:py-3 flex items-center gap-3 transition-colors hover:bg-[#9b0923]/[0.05] active:bg-[#9b0923]/[0.08] cursor-pointer"
                  >
                    <div className="w-7 h-7 flex items-center justify-center shrink-0 mref-ink">
                      <Icon className="w-[19px] h-[19px]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-semibold mref-ink leading-snug truncate">
                        {item.title}
                      </div>
                      <p className="text-[11.5px] mref-muted truncate mt-0.5 leading-snug">
                        {item.desc}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {(item.badgeCount ?? 0) > 0 && (
                        <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-[#9b0923] text-white text-[10.5px] font-bold inline-flex items-center justify-center tabular-nums">
                          {item.badgeCount}
                        </span>
                      )}
                      {item.trailingText && (
                        <span className="text-[12.5px] font-medium mref-muted tabular-nums">
                          {item.trailingText}
                        </span>
                      )}
                      <ChevronRight
                        className="w-4 h-4 mref-muted opacity-55 shrink-0"
                        strokeWidth={2.2}
                      />
                    </div>
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </div>
      ))}

      {/* Standalone AppleOS Sign Out / Preview Back Group */}
      <div>
        <div className={GROUP_CARD_CLASS}>
          <button
            type="button"
            onClick={onSignOutOrBack}
            className="w-full text-left px-3.5 py-3 flex items-center gap-3 transition-colors hover:bg-[#9b0923]/[0.06] active:bg-[#9b0923]/[0.10] cursor-pointer"
          >
            <div className="w-7 h-7 flex items-center justify-center shrink-0 mref-ink">
              {isGuestPreview ? (
                <Shield className="w-[19px] h-[19px]" />
              ) : (
                <LogOut className="w-[19px] h-[19px]" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-semibold mref-accent leading-snug truncate">
                {isGuestPreview ? 'Kembali ke Dashboard' : 'Keluar Akun'}
              </div>
              <p className="text-[11.5px] mref-muted truncate mt-0.5 leading-snug">
                {isGuestPreview ? 'Tutup mode pratinjau tanpa login' : 'Keluar dari sesi akun ini'}
              </p>
            </div>
            <ChevronRight
              className="w-4 h-4 mref-muted opacity-55 shrink-0"
              strokeWidth={2.2}
            />
          </button>
        </div>
      </div>

      {/* Mobile / Narrow Viewport Scout Motto Footer */}
      <div
        className={`pt-1 pb-2 space-y-1.5 text-center ${
          previewViewport === 'mobile' ? 'block' : '@2xl:hidden'
        }`}
      >
        <div className="h-px bg-[var(--mref-border-outer)] mx-10" />
        <p className="text-[11px] font-medium mref-muted tracking-tight">
          Satyaku Kudarmakan, Darmaku Kubaktikan
        </p>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2.5">
        <MemberBrandHeading appName={appName} appLogoUrl={appLogoUrl} />
        {headerRight && <div className="flex items-center gap-1.5 @md:gap-2 shrink-0">{headerRight}</div>}
      </div>

      {/* Responsive Layout: 1-col Mobile, 2-col Tablet & Desktop */}
      <div
        className={`grid grid-cols-1 ${
          previewViewport === 'mobile' ? '' : '@2xl:grid-cols-12 @2xl:gap-5 @4xl:gap-6'
        } gap-5 items-start`}
      >
        <div
          className={`${
            previewViewport === 'mobile'
              ? subView !== 'menu'
                ? 'hidden'
                : ''
              : `@2xl:col-span-5 @4xl:col-span-4 ${
                  subView !== 'menu' ? 'hidden @2xl:block' : ''
                } @2xl:sticky @2xl:top-6`
          }`}
        >
          {profileIdentityCard}
        </div>

        <div className={`${previewViewport === 'mobile' ? '' : '@2xl:col-span-7 @4xl:col-span-8'} min-w-0`}>
          {subView === 'menu' ? menuStack : subViewContent}
        </div>
      </div>
    </div>
  );
};
