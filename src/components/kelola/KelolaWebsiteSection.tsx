import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  Maximize2,
  Menu,
  Minimize2,
  Monitor,
  Newspaper,
  Phone,
  Search,
  ShieldCheck,
  Smartphone,
  Tablet,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  Agenda,
  BeritaItem,
  BeritaKategori,
  Organisasi,
  SipramukaData,
} from '../../types/sipramuka';
import { canViewAgenda } from '../../utils/agendaVisibility';
import { copyJSONToClipboard } from '../../utils/exportUtils';
import { buildPublicWebsiteUrl } from '../../utils/publicRouteUtils';
import { RamyaLogo } from '../RamyaLogo';

export type WebsitePageId = 'berita' | 'profil' | 'organisasi' | 'agenda' | 'publikasi';

interface KelolaWebsiteSectionProps {
  data: SipramukaData;
  themeMode?: 'dark' | 'light';
  publicMode?: boolean;
  initialPage?: WebsitePageId;
  onOpenBeritaManager: () => void;
  onOpenMemberApp: (tab?: 'beranda' | 'agenda' | 'profil') => void;
  onOpenRegisterAnggota?: () => void;
  onOpenLogin?: () => void;
  onOpenVerifyDoc?: () => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const FALLBACK_COVERS = [
  '/src/assets/images/berita_perkemahan_pramuka_1797616443205.jpg',
  '/src/assets/images/berita_musyawarah_dkr_1797616444402.jpg',
  '/src/assets/images/berita_bakti_sosial_1797616444746.jpg',
];

const WEBSITE_NAV_ITEMS: Array<{ id: WebsitePageId; label: string }> = [
  { id: 'berita', label: 'Berita' },
  { id: 'profil', label: 'Profil' },
  { id: 'organisasi', label: 'Organisasi' },
  { id: 'agenda', label: 'Agenda' },
  { id: 'publikasi', label: 'Publikasi' },
];

const BERITA_CATEGORIES: Array<'Semua' | BeritaKategori> = [
  'Semua',
  'Kegiatan',
  'Prestasi',
  'Pengumuman',
  'Bakti Sosial',
];

type OrgGroupFilter = 'Semua' | 'Ambalan & Racana' | 'Ambacana' | 'Saka & Sako' | 'Unit & DKR';

type PublikasiKind = 'Semua' | 'Dokumen' | 'Notulensi' | 'Surat Resmi';

interface PublikasiEntry {
  id: string;
  kode: string;
  judul: string;
  jenis: Exclude<PublikasiKind, 'Semua'>;
  subjenis: string;
  tanggal: string;
  pihak: string;
  status: string;
  ringkasan?: string;
  lampiranNama?: string;
  lampiranDataUrl?: string;
}

function formatEditorialDate(raw?: string): string {
  if (!raw) return '-';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return raw;
  }
}

function parseDateParts(raw?: string): { day: string; month: string; year: string } {
  if (!raw) return { day: '--', month: '---', year: '----' };
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return { day: '--', month: '---', year: raw.slice(0, 4) };
  try {
    const day = new Intl.DateTimeFormat('id-ID', { day: '2-digit' }).format(parsed);
    const month = new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(parsed);
    const year = String(parsed.getFullYear());
    return { day, month, year };
  } catch {
    return { day: '--', month: '---', year: '----' };
  }
}

function getInitials(name?: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'SP';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function resolveCoverImage(url: string | undefined, seedIndex: number): string {
  const trimmed = (url || '').trim();
  if (trimmed) return trimmed;
  return FALLBACK_COVERS[seedIndex % FALLBACK_COVERS.length];
}

function matchesOrgGroup(org: Organisasi, group: OrgGroupFilter): boolean {
  if (group === 'Semua') return true;
  if (group === 'Ambalan & Racana') {
    return org.jenis.startsWith('Ambalan') || org.jenis.startsWith('Racana');
  }
  if (group === 'Ambacana') return org.jenis === 'Ambacana';
  if (group === 'Saka & Sako') {
    return org.jenis.includes('Saka') || org.jenis.includes('Sako');
  }
  return (
    org.jenis === 'Dewan Kerja Ranting' ||
    org.jenis === 'Unit Kegiatan' ||
    org.jenis === 'Unit Protokol' ||
    org.jenis === 'Unit Media Informasi'
  );
}

function estimateReadingMinutes(text: string): number {
  const words = (text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 180));
}

function safeDownloadDataUrl(dataUrl: string, fileName: string): boolean {
  if (!dataUrl || !dataUrl.startsWith('data:')) return false;
  try {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = fileName || 'publikasi-sipram';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } catch {
    return false;
  }
}

interface ResilientImageProps {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

const ResilientEditorialImage: React.FC<ResilientImageProps> = ({
  src,
  fallbackSrc,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel = 'SIPRAM',
}) => {
  const [stage, setStage] = useState<'primary' | 'fallback' | 'empty'>(
    src ? 'primary' : fallbackSrc ? 'fallback' : 'empty'
  );

  const activeSrc = stage === 'primary' ? src : stage === 'fallback' ? fallbackSrc : undefined;

  if (!activeSrc || stage === 'empty') {
    return (
      <div
        className="w-full h-full bg-gradient-to-br from-[#2B0E18] via-[#4C0519] to-[#1A090F] flex flex-col items-center justify-center p-4 text-center text-white/85"
        role="img"
        aria-label={alt}
      >
        <Newspaper className="w-7 h-7 mb-2 opacity-75" />
        <span className="text-xs font-medium tracking-wide opacity-90 line-clamp-2 max-w-[200px]">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        if (stage === 'primary' && fallbackSrc && fallbackSrc !== src) {
          setStage('fallback');
        } else {
          setStage('empty');
        }
      }}
      className={className}
    />
  );
};

export const KelolaWebsiteSection: React.FC<KelolaWebsiteSectionProps> = ({
  data,
  themeMode = 'light',
  publicMode = false,
  initialPage = 'berita',
  onOpenBeritaManager,
  onOpenMemberApp,
  onOpenRegisterAnggota,
  onOpenLogin,
  onOpenVerifyDoc,
  onNotify,
}) => {
  const isLight = themeMode === 'light';
  const [activePage, setActivePage] = useState<WebsitePageId>(initialPage);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>(
    'desktop'
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedWebsiteUrl, setCopiedWebsiteUrl] = useState(false);

  // Berita states
  const [beritaCategory, setBeritaCategory] = useState<'Semua' | BeritaKategori>('Semua');
  const [beritaSearch, setBeritaSearch] = useState('');
  const [selectedArticle, setSelectedArticle] = useState<BeritaItem | null>(null);

  // Organisasi states
  const [orgFilter, setOrgFilter] = useState<OrgGroupFilter>('Semua');
  const [orgSearch, setOrgSearch] = useState('');
  const [selectedOrg, setSelectedOrg] = useState<Organisasi | null>(null);

  // Agenda states
  const [agendaStatusFilter, setAgendaStatusFilter] = useState<'Semua' | Agenda['status']>('Semua');
  const [selectedAgenda, setSelectedAgenda] = useState<Agenda | null>(null);

  // Publikasi states
  const [pubFilter, setPubFilter] = useState<PublikasiKind>('Semua');
  const [pubSearch, setPubSearch] = useState('');
  const [selectedPub, setSelectedPub] = useState<PublikasiEntry | null>(null);

  const gugusDepan = data.pengaturanAgenda.namaGugusDepan || 'DKR Selaawi';
  const appName = data.pengaturanAgenda.memberAppName || 'SIPRAM';
  const adminEmail = (data.pengaturanAgenda.emailAdmin || 'admin.dkrselaawi@gmail.com').trim();

  // Seamless dual-theme palette tokens (borderless tonal surfaces + delicate hairlines)
  const canvasCls = isLight
    ? 'bg-[#FFFFFF] text-[#181615]'
    : 'bg-[#0E0C0C] text-[#F5F2EE]';
  const tonalCardCls = isLight
    ? 'bg-[#F7F5F2] hover:bg-[#F1EEE9]'
    : 'bg-[#171414] hover:bg-[#1E1A1A]';
  const subtleSurfaceCls = isLight ? 'bg-[#F7F5F2]' : 'bg-[#171414]';
  const toolbarCls = isLight
    ? 'bg-[#FFFFFF]/85 backdrop-blur-md text-[#181615] shadow-[0_6px_24px_-12px_rgba(24,22,21,0.08)]'
    : 'bg-[#181515]/85 backdrop-blur-md text-[#F5F2EE] shadow-[0_6px_24px_-12px_rgba(0,0,0,0.45)]';
  const dividerCls = isLight ? 'border-[#ECE8E2]' : 'border-[#252120]';
  const mutedCls = isLight ? 'text-[#57534E]' : 'text-[#A8A29E]';
  const quietMetaCls = isLight ? 'text-[#78716C]' : 'text-[#96908B]';
  const inputCls = isLight
    ? 'bg-[#F7F5F2] text-[#181615] placeholder:text-[#78716C] focus:bg-[#EFECE7]'
    : 'bg-[#1A1717] text-[#F5F2EE] placeholder:text-[#8E8883] focus:bg-[#231F1E]';
  const primaryBtnCls =
    'bg-[#800020] hover:bg-[#9B1234] text-white transition-colors cursor-pointer';
  const secondaryBtnCls = isLight
    ? 'bg-[#F3F0EB] hover:bg-[#E8E4DD] text-[#181615] transition-colors cursor-pointer'
    : 'bg-[#211D1C] hover:bg-[#2B2625] text-[#F5F2EE] transition-colors cursor-pointer';
  const activeTabTextCls = isLight
    ? 'text-[#800020] border-[#800020] font-semibold'
    : 'text-[#FFFFFF] border-[#E1667E] font-semibold';
  const inactiveTabTextCls = isLight
    ? 'text-[#57534E] border-transparent hover:text-[#181615]'
    : 'text-[#A8A29E] border-transparent hover:text-[#FFFFFF]';

  // Sorted real data collections
  const sortedBerita = useMemo(() => {
    return [...(data.berita ?? [])].sort((a, b) => {
      if (Boolean(a.unggulan) !== Boolean(b.unggulan)) return a.unggulan ? -1 : 1;
      const ta = new Date(a.tanggal || 0).getTime() || 0;
      const tb = new Date(b.tanggal || 0).getTime() || 0;
      return tb - ta || b.id - a.id;
    });
  }, [data.berita]);

  const filteredBerita = useMemo(() => {
    const q = beritaSearch.trim().toLowerCase();
    return sortedBerita.filter((item) => {
      if (beritaCategory !== 'Semua' && item.kategori !== beritaCategory) return false;
      if (!q) return true;
      return (
        item.judul.toLowerCase().includes(q) ||
        item.ringkasan.toLowerCase().includes(q) ||
        item.penulis.toLowerCase().includes(q) ||
        item.kategori.toLowerCase().includes(q)
      );
    });
  }, [sortedBerita, beritaCategory, beritaSearch]);

  const leadArticle = filteredBerita[0] ?? null;
  const secondaryArticles = filteredBerita.slice(1, 4);
  const archiveArticles = filteredBerita.slice(4);

  const allOrgs = useMemo(() => data.organisasi ?? [], [data.organisasi]);

  const filteredOrgs = useMemo(() => {
    const q = orgSearch.trim().toLowerCase();
    return [...allOrgs]
      .filter((org) => {
        if (!matchesOrgGroup(org, orgFilter)) return false;
        if (!q) return true;
        return (
          org.nama.toLowerCase().includes(q) ||
          org.pangkalan.toLowerCase().includes(q) ||
          org.jenis.toLowerCase().includes(q) ||
          (org.pembina || '').toLowerCase().includes(q) ||
          (org.ketua || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.jumlahAnggota - a.jumlahAnggota || a.nama.localeCompare(b.nama));
  }, [allOrgs, orgFilter, orgSearch]);

  const totalOrgMembers = useMemo(
    () => allOrgs.reduce((sum, o) => sum + (Number(o.jumlahAnggota) || 0), 0),
    [allOrgs]
  );

  const sortedAllAgendas = useMemo(() => {
    const order: Record<Agenda['status'], number> = {
      'Pendaftaran Dibuka': 0,
      Berlangsung: 1,
      'Akan Datang': 2,
      Selesai: 3,
    };
    return [...(data.agenda ?? [])]
      .filter((ag) => Boolean(ag) && canViewAgenda(ag, { role: 'public', isMember: false }))
      .sort((a, b) => {
        const diff = (order[a.status] ?? 9) - (order[b.status] ?? 9);
        if (diff !== 0) return diff;
        return (new Date(a.tanggal || 0).getTime() || 0) - (new Date(b.tanggal || 0).getTime() || 0);
      });
  }, [data.agenda]);

  const featuredAgenda = useMemo(
    () => sortedAllAgendas.find((a) => a.status !== 'Selesai') ?? sortedAllAgendas[0] ?? null,
    [sortedAllAgendas]
  );

  const filteredAgendas = useMemo(
    () =>
      sortedAllAgendas.filter(
        (ag) => agendaStatusFilter === 'Semua' || ag.status === agendaStatusFilter
      ),
    [sortedAllAgendas, agendaStatusFilter]
  );

  const publikasiEntries = useMemo<PublikasiEntry[]>(() => {
    const docs: PublikasiEntry[] = (data.dokumenKegiatan ?? []).map((d) => ({
      id: `dok-${d.id}`,
      kode: d.kodeDokumen || `DOK-${String(d.id).slice(-4)}`,
      judul: d.judul,
      jenis: 'Dokumen',
      subjenis: d.jenis,
      tanggal: d.tanggalPengajuan,
      pihak: d.pengaju,
      status: d.status,
      ringkasan: d.kegiatanTerkait ? `Kegiatan terkait: ${d.kegiatanTerkait}` : d.catatanReview,
      lampiranNama: d.lampiranNama,
      lampiranDataUrl: d.lampiranDataUrl,
    }));

    const notes: PublikasiEntry[] = (data.notulensiRapat ?? []).map((n) => ({
      id: `not-${n.id}`,
      kode: `NOT-${String(n.id).slice(-4)}`,
      judul: n.judulRapat,
      jenis: 'Notulensi',
      subjenis: n.tempat || 'Rapat Koordinasi',
      tanggal: n.tanggal,
      pihak: n.pimpinanRapat || n.notulis || gugusDepan,
      status: 'Terpublikasi',
      ringkasan: n.hasilKeputusan || n.agendaPembahasan,
    }));

    const letters: PublikasiEntry[] = (data.suratMenyurat ?? [])
      .filter((s) => s.sifat !== 'Rahasia')
      .map((s) => ({
        id: `srt-${s.id}`,
        kode: s.nomorSurat || `SRT-${String(s.id).slice(-4)}`,
        judul: s.perihal,
        jenis: 'Surat Resmi',
        subjenis: s.jenis,
        tanggal: s.tanggal,
        pihak: s.pengirimTujuan || gugusDepan,
        status: s.sifat || 'Tercatat',
        ringkasan: s.ringkasan,
        lampiranNama: s.lampiranNama,
        lampiranDataUrl: s.lampiranDataUrl,
      }));

    return [...docs, ...notes, ...letters].sort(
      (a, b) => (new Date(b.tanggal || 0).getTime() || 0) - (new Date(a.tanggal || 0).getTime() || 0)
    );
  }, [data.dokumenKegiatan, data.notulensiRapat, data.suratMenyurat, gugusDepan]);

  const pubCounts = useMemo(
    () => ({
      dokumen: publikasiEntries.filter((e) => e.jenis === 'Dokumen').length,
      notulensi: publikasiEntries.filter((e) => e.jenis === 'Notulensi').length,
      surat: publikasiEntries.filter((e) => e.jenis === 'Surat Resmi').length,
    }),
    [publikasiEntries]
  );

  const filteredPublikasi = useMemo(() => {
    const q = pubSearch.trim().toLowerCase();
    return publikasiEntries.filter((entry) => {
      if (pubFilter !== 'Semua' && entry.jenis !== pubFilter) return false;
      if (!q) return true;
      return (
        entry.judul.toLowerCase().includes(q) ||
        entry.kode.toLowerCase().includes(q) ||
        entry.subjenis.toLowerCase().includes(q) ||
        entry.pihak.toLowerCase().includes(q)
      );
    });
  }, [publikasiEntries, pubFilter, pubSearch]);

  const activeAnggotaCount = useMemo(
    () => (data.anggota ?? []).filter((a) => a.status === 'Aktif').length,
    [data.anggota]
  );
  const activeAgendaCount = useMemo(
    () => sortedAllAgendas.filter((a) => a.status !== 'Selesai').length,
    [sortedAllAgendas]
  );
  const activePengurus = useMemo(
    () => (data.pengurus ?? []).filter((p) => p.status === 'Aktif'),
    [data.pengurus]
  );
  const activePembina = useMemo(
    () => (data.pembina ?? []).filter((p) => p.status === 'Aktif'),
    [data.pembina]
  );

  const navigateWebsite = (page: WebsitePageId) => {
    setActivePage(page);
    setSelectedArticle(null);
    setMobileMenuOpen(false);
  };

  const handleCopyArticleLink = async (article: BeritaItem) => {
    const ok = await copyJSONToClipboard(`${article.judul} — ${appName} ${gugusDepan}`);
    if (ok) {
      onNotify('Judul & referensi berita berhasil disalin.', 'success');
    }
  };

  const handleCopyOfficialEmail = async () => {
    const ok = await copyJSONToClipboard(adminEmail);
    if (ok) {
      setCopiedEmail(true);
      onNotify('Email resmi berhasil disalin.', 'success');
      window.setTimeout(() => setCopiedEmail(false), 1800);
    }
  };

  const isCompactFrame = previewViewport === 'mobile' && !isFullscreen;
  const frameWidthClass = isFullscreen
    ? 'w-full'
    : previewViewport === 'mobile'
      ? 'max-w-[390px] mx-auto rounded-[28px] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.28)]'
      : previewViewport === 'tablet'
        ? 'max-w-[820px] mx-auto rounded-[20px] shadow-[0_20px_50px_-20px_rgba(0,0,0,0.2)]'
        : 'w-full rounded-[16px]';

  const websiteContent = (
    <div
      className={`${frameWidthClass} ${canvasCls} ${
        isFullscreen ? 'min-h-screen' : 'overflow-hidden'
      } transition-all duration-200 flex flex-col`}
    >
      {/* Top Navigation Bar — strict 3-zone contract, zero outer border */}
      <header
        className={`sticky top-0 z-30 border-b ${dividerCls} ${
          isLight ? 'bg-white/95' : 'bg-[#0E0C0C]/95'
        } backdrop-blur-md`}
      >
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6 lg:gap-8">
          {/* Zone 1: Clean single-line brand wordmark */}
          <button
            type="button"
            onClick={() => navigateWebsite('berita')}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] rounded"
          >
            <RamyaLogo
              alt={appName}
              className="h-7 w-auto object-contain shrink-0"
            />
            <span className="font-sipram-brand text-[17px] font-bold tracking-tight">
              {appName}
            </span>
          </button>

          {/* Zone 2: All 5 menus clearly displayed inside the website */}
          {!isCompactFrame && (
            <nav
              aria-label="Menu utama website"
              className="hidden sm:flex items-center gap-5 lg:gap-8 overflow-x-auto no-scrollbar"
            >
              {WEBSITE_NAV_ITEMS.map((item) => {
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateWebsite(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`py-5 text-sm border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive ? activeTabTextCls : inactiveTabTextCls
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Zone 3: Primary CTA (+ Verify Doc & Register in public mode) */}
          <div className="flex items-center gap-2 shrink-0">
            {onOpenVerifyDoc && (
              <button
                type="button"
                onClick={onOpenVerifyDoc}
                className={`${secondaryBtnCls} hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#800020]" />
                <span>Cek Dokumen</span>
              </button>
            )}
            {onOpenRegisterAnggota && (
              <button
                type="button"
                onClick={onOpenRegisterAnggota}
                className={`${secondaryBtnCls} hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0`}
              >
                <UserPlus className="w-3.5 h-3.5 text-[#800020]" />
                <span>Daftar Anggota</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => (onOpenLogin ? onOpenLogin() : onOpenMemberApp('beranda'))}
              className={`${primaryBtnCls} px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0`}
            >
              {publicMode ? 'Masuk Portal' : 'Portal Anggota'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              className={`${
                isCompactFrame ? 'inline-flex' : 'sm:hidden inline-flex'
              } items-center justify-center w-9 h-9 rounded-lg ${secondaryBtnCls}`}
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile menu drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Menu mobile website"
            className={`${isCompactFrame ? 'block' : 'sm:hidden'} border-t ${dividerCls} px-5 py-3 space-y-1`}
          >
            {WEBSITE_NAV_ITEMS.map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateWebsite(item.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#800020] text-white'
                      : `${mutedCls} hover:bg-stone-500/10`
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            {onOpenRegisterAnggota && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenRegisterAnggota();
                }}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-semibold text-[#800020] hover:bg-stone-500/10 cursor-pointer`}
              >
                Daftar Anggota Baru
              </button>
            )}
            {onOpenVerifyDoc && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenVerifyDoc();
                }}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium ${mutedCls} hover:bg-stone-500/10 cursor-pointer`}
              >
                Cek Keaslian Dokumen / Sertifikat
              </button>
            )}
          </nav>
        )}
      </header>

      {/* Main Website Body */}
      <div className="flex-1 w-full">
        {/* =======================================================
            MENU 1: BERITA
           ======================================================= */}
        {activePage === 'berita' && (
          <div>
            {selectedArticle ? (
              /* Editorial Article Reader */
              <article className="max-w-[1240px] mx-auto px-5 sm:px-8 py-8 sm:py-12 space-y-8">
                <button
                  type="button"
                  onClick={() => setSelectedArticle(null)}
                  className={`inline-flex items-center gap-2 text-xs font-semibold ${mutedCls} hover:text-[#800020] transition-colors cursor-pointer`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Daftar Berita</span>
                </button>

                <div className={`grid grid-cols-1 ${isCompactFrame ? '' : 'lg:grid-cols-12'} gap-10 lg:gap-12`}>
                  {/* Primary Reading Column */}
                  <div className={`${isCompactFrame ? '' : 'lg:col-span-8'} space-y-6`}>
                    <div className="space-y-3.5">
                      <div className={`flex flex-wrap items-center gap-2 text-xs ${quietMetaCls}`}>
                        <span className="font-semibold text-[#800020]">{selectedArticle.kategori}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatEditorialDate(selectedArticle.tanggal)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{selectedArticle.penulis || `Redaksi ${gugusDepan}`}</span>
                        <span aria-hidden="true">·</span>
                        <span>{estimateReadingMinutes(selectedArticle.isi)} menit baca</span>
                      </div>

                      <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.12] [text-wrap:balance]">
                        {selectedArticle.judul}
                      </h1>

                      <p className={`text-base sm:text-lg leading-relaxed ${mutedCls} max-w-2xl`}>
                        {selectedArticle.ringkasan}
                      </p>
                    </div>

                    <figure className="space-y-2.5">
                      <div className="aspect-[16/9] w-full overflow-hidden rounded-2xl">
                        <ResilientEditorialImage
                          src={resolveCoverImage(selectedArticle.gambar, selectedArticle.id)}
                          fallbackSrc={FALLBACK_COVERS[0]}
                          alt={selectedArticle.judul}
                          fallbackLabel={selectedArticle.judul}
                        />
                      </div>
                      <figcaption className={`text-xs italic ${quietMetaCls}`}>
                        Dokumentasi resmi — {selectedArticle.ambalan || gugusDepan} ·{' '}
                        {formatEditorialDate(selectedArticle.tanggal)}
                      </figcaption>
                    </figure>

                    <div className={`border-t ${dividerCls} pt-7 max-w-[65ch] space-y-4 text-[15.5px] leading-[1.82]`}>
                      {(selectedArticle.isi || selectedArticle.ringkasan)
                        .split(/\n+/)
                        .map((para) => para.trim())
                        .filter(Boolean)
                        .map((para, idx) => (
                          <p
                            key={idx}
                            className={
                              idx === 0
                                ? 'first-letter:text-5xl first-letter:font-bold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-[0.84] first-letter:text-[#800020]'
                                : ''
                            }
                          >
                            {para}
                          </p>
                        ))}
                    </div>

                    <div className={`border-t ${dividerCls} pt-5 flex flex-wrap items-center justify-between gap-3`}>
                      <button
                        type="button"
                        onClick={() => void handleCopyArticleLink(selectedArticle)}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold ${secondaryBtnCls}`}
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin Referensi</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedArticle(null)}
                        className={`text-xs font-semibold ${mutedCls} hover:text-[#800020] transition-colors cursor-pointer`}
                      >
                        Lihat Semua Berita
                      </button>
                    </div>
                  </div>

                  {/* Related Stories Rail */}
                  <aside className={`${isCompactFrame ? '' : 'lg:col-span-4'} space-y-5`}>
                    <div className={`border-b ${dividerCls} pb-2.5`}>
                      <h2 className="text-sm font-bold tracking-tight">Berita Lainnya</h2>
                    </div>

                    <div className={`divide-y ${dividerCls}`}>
                      {sortedBerita
                        .filter((item) => item.id !== selectedArticle.id)
                        .slice(0, 4)
                        .map((rel, idx) => (
                          <button
                            key={rel.id}
                            type="button"
                            onClick={() => setSelectedArticle(rel)}
                            className="w-full py-3.5 text-left flex items-start gap-3.5 group cursor-pointer"
                          >
                            <div className="w-20 h-14 rounded-lg overflow-hidden shrink-0">
                              <ResilientEditorialImage
                                src={resolveCoverImage(rel.gambar, idx)}
                                fallbackSrc={FALLBACK_COVERS[idx % FALLBACK_COVERS.length]}
                                alt={rel.judul}
                                fallbackLabel={rel.kategori}
                              />
                            </div>
                            <div className="min-w-0 space-y-1">
                              <div className={`text-[11px] ${quietMetaCls}`}>
                                {rel.kategori} · {formatEditorialDate(rel.tanggal)}
                              </div>
                              <div className="text-xs font-semibold leading-snug line-clamp-2 group-hover:text-[#800020] transition-colors">
                                {rel.judul}
                              </div>
                            </div>
                          </button>
                        ))}
                    </div>
                  </aside>
                </div>
              </article>
            ) : (
              <>
                {/* Lead Story Hero */}
                <section className="max-w-[1240px] mx-auto px-5 sm:px-8 pt-8 sm:pt-12 pb-10 sm:pb-12">
                  {leadArticle ? (
                    <div
                      className={`grid grid-cols-1 ${
                        isCompactFrame ? '' : 'lg:grid-cols-12'
                      } gap-8 lg:gap-12 items-stretch`}
                    >
                      <div
                        className={`${
                          isCompactFrame ? '' : 'lg:col-span-7'
                        } relative aspect-[16/10] lg:aspect-auto lg:min-h-[400px] overflow-hidden rounded-2xl cursor-pointer group`}
                        onClick={() => setSelectedArticle(leadArticle)}
                      >
                        <ResilientEditorialImage
                          src={resolveCoverImage(leadArticle.gambar, 0)}
                          fallbackSrc={FALLBACK_COVERS[0]}
                          alt={leadArticle.judul}
                          fallbackLabel={leadArticle.judul}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/75 via-black/30 to-transparent pointer-events-none flex items-end p-5">
                          <span className="text-xs font-medium text-white/90">
                            {leadArticle.ambalan || gugusDepan} · {formatEditorialDate(leadArticle.tanggal)}
                          </span>
                        </div>
                      </div>

                      <div
                        className={`${
                          isCompactFrame ? '' : 'lg:col-span-5'
                        } flex flex-col justify-between gap-6 py-1`}
                      >
                        <div className="space-y-4">
                          <div className={`flex flex-wrap items-center gap-2 text-xs ${quietMetaCls}`}>
                            <span className="font-semibold text-[#800020]">{leadArticle.kategori}</span>
                            <span aria-hidden="true">·</span>
                            <span>{leadArticle.penulis || `Redaksi ${gugusDepan}`}</span>
                            <span aria-hidden="true">·</span>
                            <span>{estimateReadingMinutes(leadArticle.isi)} menit baca</span>
                          </div>

                          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-[-0.03em] leading-[1.08] [text-wrap:balance]">
                            {leadArticle.judul}
                          </h1>

                          <p className={`text-[15.5px] leading-[1.7] ${mutedCls} line-clamp-4`}>
                            {leadArticle.ringkasan}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 pt-2">
                          <button
                            type="button"
                            onClick={() => setSelectedArticle(leadArticle)}
                            className={`${primaryBtnCls} inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold`}
                          >
                            <span>Baca Selengkapnya</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => navigateWebsite('agenda')}
                            className={`${secondaryBtnCls} px-4 py-2.5 rounded-lg text-sm font-medium`}
                          >
                            Lihat Agenda
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className={`py-16 px-6 rounded-2xl ${subtleSurfaceCls} text-center space-y-3`}>
                      <Newspaper className={`w-8 h-8 mx-auto ${quietMetaCls}`} />
                      <h1 className="text-2xl font-bold tracking-tight">Belum Ada Berita Dipublikasikan</h1>
                      <p className={`text-sm max-w-md mx-auto ${mutedCls}`}>
                        Tambahkan berita kegiatan atau pengumuman melalui Kelola Berita agar langsung tampil pada halaman depan website resmi.
                      </p>
                    </div>
                  )}
                </section>

                {/* Seamless Full-Width Impact Strip */}
                <section className={`${subtleSurfaceCls} w-full`}>
                  <div
                    className={`max-w-[1240px] mx-auto px-5 sm:px-8 grid grid-cols-2 ${
                      isCompactFrame ? '' : 'md:grid-cols-4'
                    } divide-y md:divide-y-0 md:divide-x ${dividerCls}`}
                  >
                    {[
                      { label: 'Anggota Aktif', value: activeAnggotaCount, target: 'profil' as WebsitePageId },
                      { label: 'Organisasi Binaan', value: allOrgs.length, target: 'organisasi' as WebsitePageId },
                      { label: 'Agenda Aktif', value: activeAgendaCount, target: 'agenda' as WebsitePageId },
                      { label: 'Arsip Publikasi', value: publikasiEntries.length, target: 'publikasi' as WebsitePageId },
                    ].map((stat) => (
                      <button
                        key={stat.label}
                        type="button"
                        onClick={() => navigateWebsite(stat.target)}
                        className="py-6 px-4 sm:px-6 text-left hover:bg-stone-500/[0.04] transition-colors cursor-pointer group"
                      >
                        <div className="text-2xl sm:text-3xl font-bold tabular-nums tracking-tight group-hover:text-[#800020] transition-colors">
                          {stat.value}
                        </div>
                        <div className={`text-xs mt-1 ${mutedCls} flex items-center justify-between gap-2`}>
                          <span>{stat.label}</span>
                          <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                        </div>
                      </button>
                    ))}
                  </div>
                </section>

                {/* Filter + News Grid + Archive */}
                <section className="max-w-[1240px] mx-auto px-5 sm:px-8 py-12 sm:py-14 space-y-10">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div
                      role="tablist"
                      aria-label="Filter kategori berita"
                      className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-xl ${subtleSurfaceCls}`}
                    >
                      {BERITA_CATEGORIES.map((cat) => {
                        const active = beritaCategory === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setBeritaCategory(cat)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                              active
                                ? isLight
                                  ? 'bg-white text-[#181615] shadow-sm'
                                  : 'bg-[#2A2524] text-white shadow-sm'
                                : `${mutedCls} hover:text-[#800020]`
                            }`}
                          >
                            {cat}
                          </button>
                        );
                      })}
                    </div>

                    <div className="relative w-full md:w-72">
                      <Search className={`w-3.5 h-3.5 ${quietMetaCls} absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none`} />
                      <input
                        type="text"
                        value={beritaSearch}
                        onChange={(e) => setBeritaSearch(e.target.value)}
                        placeholder="Cari judul atau penulis..."
                        className={`w-full pl-9 pr-3.5 py-2.5 rounded-xl text-xs outline-none transition-colors ${inputCls}`}
                      />
                    </div>
                  </div>

                  {/* Secondary Feature Grid */}
                  {secondaryArticles.length > 0 && (
                    <div className={`grid grid-cols-1 ${isCompactFrame ? '' : 'md:grid-cols-3'} gap-8`}>
                      {secondaryArticles.map((item, idx) => (
                        <article
                          key={item.id}
                          onClick={() => setSelectedArticle(item)}
                          className="group cursor-pointer space-y-3.5"
                        >
                          <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl">
                            <ResilientEditorialImage
                              src={resolveCoverImage(item.gambar, idx + 1)}
                              fallbackSrc={FALLBACK_COVERS[(idx + 1) % FALLBACK_COVERS.length]}
                              alt={item.judul}
                              fallbackLabel={item.kategori}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <div className={`flex items-center gap-2 text-xs ${quietMetaCls}`}>
                              <span className="font-semibold text-[#800020]">{item.kategori}</span>
                              <span aria-hidden="true">·</span>
                              <span>{formatEditorialDate(item.tanggal)}</span>
                            </div>
                            <h3 className="text-[17px] font-bold leading-snug tracking-tight group-hover:text-[#800020] transition-colors line-clamp-2">
                              {item.judul}
                            </h3>
                            <p className={`text-xs leading-relaxed ${mutedCls} line-clamp-2`}>
                              {item.ringkasan}
                            </p>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}

                  {/* Archive Editorial List */}
                  {archiveArticles.length > 0 && (
                    <div className="pt-2 space-y-3">
                      <h2 className={`text-sm font-bold pb-3 border-b ${dividerCls}`}>
                        Arsip Berita Terbaru
                      </h2>
                      <div className={`divide-y ${dividerCls}`}>
                        {archiveArticles.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedArticle(item)}
                            className="w-full py-4 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 group cursor-pointer"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className={`text-xs ${quietMetaCls}`}>
                                {item.kategori} · {formatEditorialDate(item.tanggal)} · {item.penulis}
                              </div>
                              <div className="text-sm font-semibold group-hover:text-[#800020] transition-colors truncate">
                                {item.judul}
                              </div>
                            </div>
                            <span className={`text-xs font-medium inline-flex items-center gap-1 shrink-0 ${mutedCls} group-hover:text-[#800020]`}>
                              <span>Baca</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        )}

        {/* =======================================================
            MENU 2: PROFIL
           ======================================================= */}
        {activePage === 'profil' && (
          <div>
            <section className="max-w-[1240px] mx-auto px-5 sm:px-8 py-10 sm:py-14">
              <div className={`grid grid-cols-1 ${isCompactFrame ? '' : 'lg:grid-cols-12'} gap-10 lg:gap-12 items-center`}>
                <div className={`${isCompactFrame ? '' : 'lg:col-span-7'} space-y-4`}>
                  <div className="text-xs font-semibold text-[#800020]">
                    Profil Resmi · {gugusDepan}
                  </div>
                  <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-[-0.03em] leading-[1.1] [text-wrap:balance]">
                    Dewan Kerja Ranting Selaawi &amp; Jaringan Pembinaan Pramuka Penegak-Pandega
                  </h1>
                  <p className={`text-[15.5px] leading-[1.78] ${mutedCls} max-w-2xl`}>
                    Wadah pembinaan, koordinasi, dan pengabdian generasi muda Pramuka di wilayah Kwartir Ranting Selaawi, Kwartir Cabang Garut, Jawa Barat. Melalui platform {appName}, seluruh informasi kelembagaan, kegiatan, publikasi resmi, dan administrasi anggota terkelola secara transparan dan terpadu.
                  </p>
                </div>

                <div className={`${isCompactFrame ? '' : 'lg:col-span-5'} aspect-[4/3] overflow-hidden rounded-2xl`}>
                  <ResilientEditorialImage
                    src="/src/assets/images/berita_musyawarah_dkr_1797616444402.jpg"
                    alt="Musyawarah Dewan Kerja Ranting Selaawi"
                    fallbackLabel={gugusDepan}
                  />
                </div>
              </div>
            </section>

            {/* Visi, Misi & Pilar */}
            <section className={`${subtleSurfaceCls} w-full py-12 sm:py-14`}>
              <div className="max-w-[1240px] mx-auto px-5 sm:px-8 space-y-12">
                <div className={`grid grid-cols-1 ${isCompactFrame ? '' : 'md:grid-cols-2'} gap-10 lg:gap-14`}>
                  <div className="space-y-3">
                    <h2 className="text-xl font-bold tracking-tight">Visi</h2>
                    <p className={`text-[15.5px] leading-[1.75] ${mutedCls}`}>
                      Terwujudnya Pramuka Penegak dan Pandega Kwartir Ranting Selaawi yang berkarakter, berintegritas, adaptif terhadap teknologi, serta memberi dampak nyata bagi masyarakat.
                    </p>
                  </div>
                  <div className="space-y-3">
                    <h2 className="text-xl font-bold tracking-tight">Misi</h2>
                    <ul className={`space-y-2.5 text-sm leading-relaxed ${mutedCls}`}>
                      <li>01. Memperkuat koordinasi antar-ambalan, racana, dan satuan karya di wilayah binaan.</li>
                      <li>02. Menyelenggarakan kegiatan kepramukaan, pelatihan kepemimpinan, dan bakti sosial secara berkala.</li>
                      <li>03. Membangun tata kelola data anggota, dokumentasi, dan publikasi organisasi yang akuntabel.</li>
                    </ul>
                  </div>
                </div>

                <div className={`border-t ${dividerCls} pt-10 grid grid-cols-1 ${isCompactFrame ? '' : 'md:grid-cols-3'} gap-8`}>
                  {[
                    {
                      idx: '01',
                      title: 'Kepemimpinan',
                      desc: 'Membentuk generasi muda yang tangguh, disiplin, dan siap mengambil peran strategis di organisasi maupun masyarakat.',
                    },
                    {
                      idx: '02',
                      title: 'Pengabdian',
                      desc: 'Menghadirkan program bakti sosial, tanggap lingkungan, dan kegiatan kemasyarakatan yang berkelanjutan.',
                    },
                    {
                      idx: '03',
                      title: 'Transparansi',
                      desc: 'Mengelola data anggota, kalender kegiatan, dan arsip publikasi resmi secara rapi dan mudah diakses.',
                    },
                  ].map((pillar) => (
                    <div key={pillar.idx} className="space-y-2">
                      <div className="text-xs font-mono font-semibold text-[#800020]">{pillar.idx}</div>
                      <h3 className="text-base font-bold">{pillar.title}</h3>
                      <p className={`text-xs leading-relaxed ${mutedCls}`}>{pillar.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Struktur Pengurus & Pembina */}
            <section className="max-w-[1240px] mx-auto px-5 sm:px-8 py-12 sm:py-14 space-y-12">
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">Struktur Pengurus Aktif</h2>
                  <p className={`text-xs mt-1 ${mutedCls}`}>
                    Disinkronkan langsung dari data kepengurusan ({activePengurus.length} pengurus aktif).
                  </p>
                </div>

                {activePengurus.length > 0 ? (
                  <div className={`grid grid-cols-1 ${isCompactFrame ? '' : 'sm:grid-cols-2 lg:grid-cols-3'} gap-5`}>
                    {activePengurus.slice(0, 9).map((person) => (
                      <div
                        key={person.id}
                        className={`p-4 rounded-2xl ${subtleSurfaceCls} flex items-center gap-4`}
                      >
                        <div className={`w-14 h-14 rounded-xl overflow-hidden shrink-0 ${isLight ? 'bg-white' : 'bg-[#241F1E]'} flex items-center justify-center font-bold text-sm`}>
                          {person.foto ? (
                            <img
                              src={person.foto}
                              alt={person.nama}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[#800020]">{getInitials(person.nama)}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold truncate">{person.nama}</div>
                          <div className="text-xs font-medium text-[#800020] truncate">
                            {person.jabatan}
                          </div>
                          <div className={`text-xs mt-0.5 truncate ${quietMetaCls}`}>
                            {person.unit || gugusDepan} · {person.masaBakti}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className={`text-sm ${mutedCls}`}>Data pengurus belum tersedia.</p>
                )}
              </div>

              {activePembina.length > 0 && (
                <div className="space-y-5">
                  <h2 className="text-xl font-bold tracking-tight">Pembina &amp; Pendamping</h2>
                  <div className={`grid grid-cols-1 ${isCompactFrame ? '' : 'sm:grid-cols-2 lg:grid-cols-3'} gap-5`}>
                    {activePembina.slice(0, 6).map((person) => (
                      <div
                        key={person.id}
                        className={`p-4 rounded-2xl ${subtleSurfaceCls} flex items-center gap-3.5`}
                      >
                        <div className={`w-12 h-12 rounded-xl overflow-hidden shrink-0 ${isLight ? 'bg-white' : 'bg-[#241F1E]'} flex items-center justify-center font-bold text-xs`}>
                          {person.foto ? (
                            <img
                              src={person.foto}
                              alt={person.nama}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[#800020]">{getInitials(person.nama)}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{person.nama}</div>
                          <div className={`text-xs truncate ${quietMetaCls}`}>
                            {person.jabatan || 'Pembina'} · {person.unit || gugusDepan}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Identitas & Sekretariat */}
              <div className={`border-t ${dividerCls} pt-10 grid grid-cols-1 ${isCompactFrame ? '' : 'md:grid-cols-2'} gap-10`}>
                <div className="space-y-3">
                  <h2 className="text-lg font-bold tracking-tight">Identitas &amp; Sekretariat</h2>
                  <p className={`text-sm leading-relaxed ${mutedCls}`}>
                    Informasi resmi kontak organisasi, wilayah kerja binaan, dan akses layanan anggota.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCopyOfficialEmail()}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold ${secondaryBtnCls}`}
                  >
                    {copiedEmail ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedEmail ? 'Email Disalin' : 'Salin Email Resmi'}</span>
                  </button>
                </div>

                <dl className={`divide-y ${dividerCls} text-sm`}>
                  <div className="py-3 flex items-start justify-between gap-4">
                    <dt className={quietMetaCls}>Nama Satuan</dt>
                    <dd className="font-medium text-right">{gugusDepan}</dd>
                  </div>
                  <div className="py-3 flex items-start justify-between gap-4">
                    <dt className={quietMetaCls}>Wilayah</dt>
                    <dd className="font-medium text-right">Kwartir Cabang Garut, Jawa Barat</dd>
                  </div>
                  <div className="py-3 flex items-start justify-between gap-4">
                    <dt className={quietMetaCls}>Email Resmi</dt>
                    <dd className="font-medium text-right break-all">{adminEmail}</dd>
                  </div>
                  <div className="py-3 flex items-start justify-between gap-4">
                    <dt className={quietMetaCls}>Anggota Aktif</dt>
                    <dd className="font-medium tabular-nums text-right">{activeAnggotaCount} anggota</dd>
                  </div>
                </dl>
              </div>
            </section>
          </div>
        )}

        {/* =======================================================
            MENU 3: ORGANISASI
           ======================================================= */}
        {activePage === 'organisasi' && (
          <div className="max-w-[1240px] mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="text-xs font-semibold text-[#800020]">Direktori Satuan</div>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em]">
                  Organisasi &amp; Satuan Binaan
                </h1>
                <p className={`text-sm leading-relaxed ${mutedCls}`}>
                  Daftar Ambalan, Racana, Ambacana, Saka/Sako, serta unit kegiatan yang tergabung dalam jaringan {gugusDepan}.
                </p>
              </div>

              <div className="flex items-center gap-8 shrink-0">
                <div>
                  <div className="text-2xl font-bold tabular-nums">{allOrgs.length}</div>
                  <div className={`text-xs ${quietMetaCls}`}>Total Satuan</div>
                </div>
                <div>
                  <div className="text-2xl font-bold tabular-nums">{totalOrgMembers}</div>
                  <div className={`text-xs ${quietMetaCls}`}>Anggota Tercatat</div>
                </div>
              </div>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div
                role="tablist"
                aria-label="Filter jenis organisasi"
                className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-xl ${subtleSurfaceCls}`}
              >
                {(['Semua', 'Ambalan & Racana', 'Ambacana', 'Saka & Sako', 'Unit & DKR'] as const).map(
                  (grp) => {
                    const active = orgFilter === grp;
                    return (
                      <button
                        key={grp}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setOrgFilter(grp)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? isLight
                              ? 'bg-white text-[#181615] shadow-sm'
                              : 'bg-[#2A2524] text-white shadow-sm'
                            : `${mutedCls} hover:text-[#800020]`
                        }`}
                      >
                        {grp}
                      </button>
                    );
                  }
                )}
              </div>

              <div className="relative w-full md:w-72">
                <Search className={`w-3.5 h-3.5 ${quietMetaCls} absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none`} />
                <input
                  type="text"
                  value={orgSearch}
                  onChange={(e) => setOrgSearch(e.target.value)}
                  placeholder="Cari nama satuan atau pangkalan..."
                  className={`w-full pl-9 pr-3.5 py-2.5 rounded-xl text-xs outline-none transition-colors ${inputCls}`}
                />
              </div>
            </div>

            {filteredOrgs.length > 0 ? (
              <div className={`grid grid-cols-1 ${isCompactFrame ? '' : 'sm:grid-cols-2 lg:grid-cols-3'} gap-5`}>
                {filteredOrgs.map((org) => (
                  <button
                    key={org.id}
                    type="button"
                    onClick={() => setSelectedOrg(org)}
                    className={`text-left p-5 rounded-2xl ${tonalCardCls} transition-colors flex flex-col justify-between gap-5 cursor-pointer group`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div className={`w-12 h-12 rounded-xl overflow-hidden shrink-0 ${isLight ? 'bg-white' : 'bg-[#241F1E]'} flex items-center justify-center font-bold text-xs`}>
                        {org.logo ? (
                          <img
                            src={org.logo}
                            alt={org.nama}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain p-1.5"
                          />
                        ) : (
                          <Building2 className="w-5 h-5 text-[#800020]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className={`text-[11px] ${quietMetaCls}`}>{org.jenis}</div>
                        <h3 className="text-sm font-bold leading-snug group-hover:text-[#800020] transition-colors mt-0.5">
                          {org.nama}
                        </h3>
                        <div className={`text-xs mt-0.5 truncate ${mutedCls}`}>{org.pangkalan}</div>
                      </div>
                    </div>

                    <div className={`pt-3.5 border-t ${dividerCls} flex items-center justify-between text-xs ${quietMetaCls}`}>
                      <span className="tabular-nums font-medium">{org.jumlahAnggota} anggota</span>
                      <span className="truncate max-w-[60%] text-right">
                        {org.pembina || org.ketua || '-'}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className={`py-16 text-center rounded-2xl ${subtleSurfaceCls} space-y-2`}>
                <Building2 className={`w-7 h-7 mx-auto ${quietMetaCls}`} />
                <div className="text-sm font-semibold">Tidak ada organisasi yang sesuai</div>
                <p className={`text-xs ${mutedCls}`}>Ubah filter jenis atau kata kunci pencarian.</p>
              </div>
            )}
          </div>
        )}

        {/* =======================================================
            MENU 4: AGENDA
           ======================================================= */}
        {activePage === 'agenda' && (
          <div className="max-w-[1240px] mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="text-xs font-semibold text-[#800020]">Kalender Kegiatan</div>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em]">
                  Agenda &amp; Program Kerja
                </h1>
                <p className={`text-sm leading-relaxed ${mutedCls}`}>
                  Jadwal resmi kegiatan, rapat koordinasi, pelatihan, dan acara kepramukaan {gugusDepan}.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onOpenMemberApp('agenda')}
                className={`${primaryBtnCls} px-4 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap self-start sm:self-auto`}
              >
                Pendaftaran via Portal
              </button>
            </div>

            {/* Featured Upcoming Agenda Spotlight */}
            {featuredAgenda && agendaStatusFilter === 'Semua' && (
              <div
                className={`p-6 sm:p-8 rounded-2xl ${subtleSurfaceCls} flex flex-col md:flex-row md:items-center justify-between gap-6`}
              >
                <div className="space-y-2 max-w-2xl">
                  <div className="text-xs font-semibold text-[#800020]">
                    Agenda Utama · {featuredAgenda.status}
                  </div>
                  <h2 className="text-2xl font-bold tracking-tight">{featuredAgenda.nama}</h2>
                  <div className={`flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs ${mutedCls}`}>
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="w-3.5 h-3.5" />
                      <span>{formatEditorialDate(featuredAgenda.tanggal)}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{featuredAgenda.lokasi || '-'}</span>
                    </span>
                    {featuredAgenda.waktu && (
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{featuredAgenda.waktu}</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedAgenda(featuredAgenda)}
                    className={`${primaryBtnCls} px-4 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap`}
                  >
                    Lihat Detail
                  </button>
                </div>
              </div>
            )}

            <div
              role="tablist"
              aria-label="Filter status agenda"
              className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-xl ${subtleSurfaceCls}`}
            >
              {(['Semua', 'Pendaftaran Dibuka', 'Berlangsung', 'Akan Datang', 'Selesai'] as const).map(
                (st) => {
                  const active = agendaStatusFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setAgendaStatusFilter(st)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? isLight
                            ? 'bg-white text-[#181615] shadow-sm'
                            : 'bg-[#2A2524] text-white shadow-sm'
                          : `${mutedCls} hover:text-[#800020]`
                      }`}
                    >
                      {st}
                    </button>
                  );
                }
              )}
            </div>

            {filteredAgendas.length > 0 ? (
              <div className={`divide-y ${dividerCls} border-y ${dividerCls}`}>
                {filteredAgendas.map((ag) => {
                  const parts = parseDateParts(ag.tanggal);
                  const ratio = ag.kuota > 0 ? Math.min(100, Math.round((ag.terdaftar / ag.kuota) * 100)) : 0;
                  return (
                    <button
                      key={ag.id}
                      type="button"
                      onClick={() => setSelectedAgenda(ag)}
                      className="w-full py-5 text-left flex flex-col sm:flex-row sm:items-center gap-5 group cursor-pointer hover:bg-stone-500/[0.03] px-2 rounded-lg transition-colors"
                    >
                      <div className="w-20 shrink-0 tabular-nums">
                        <div className="text-2xl font-bold leading-none text-[#800020]">
                          {parts.day}
                        </div>
                        <div className={`text-xs mt-1 ${mutedCls}`}>
                          {parts.month} {parts.year}
                        </div>
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className={`flex flex-wrap items-center gap-2 text-xs ${quietMetaCls}`}>
                          <span className="font-semibold text-[#800020]">{ag.status}</span>
                          {ag.tingkatKegiatan && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{ag.tingkatKegiatan}</span>
                            </>
                          )}
                          {ag.ambalanPenyelenggara && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{ag.ambalanPenyelenggara}</span>
                            </>
                          )}
                        </div>
                        <h3 className="text-base font-bold group-hover:text-[#800020] transition-colors">
                          {ag.nama}
                        </h3>
                        <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-xs ${mutedCls}`}>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span>{ag.lokasi || '-'}</span>
                          </span>
                          {ag.waktu && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              <span>{ag.waktu}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="w-full sm:w-40 shrink-0 space-y-1.5">
                        <div className="flex items-center justify-between text-xs tabular-nums">
                          <span className={quietMetaCls}>Peserta</span>
                          <span className="font-semibold">
                            {ag.terdaftar}/{ag.kuota || '-'}
                          </span>
                        </div>
                        <div className={`h-1.5 w-full rounded-full overflow-hidden ${isLight ? 'bg-stone-200' : 'bg-stone-800'}`}>
                          <div
                            className="h-full bg-[#800020] rounded-full transition-all"
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className={`py-16 text-center rounded-2xl ${subtleSurfaceCls} space-y-2`}>
                <CalendarDays className={`w-7 h-7 mx-auto ${quietMetaCls}`} />
                <div className="text-sm font-semibold">Belum ada agenda pada kategori ini</div>
                <p className={`text-xs ${mutedCls}`}>Pilih status lain untuk melihat jadwal lengkap.</p>
              </div>
            )}
          </div>
        )}

        {/* =======================================================
            MENU 5: PUBLIKASI
           ======================================================= */}
        {activePage === 'publikasi' && (
          <div className="max-w-[1240px] mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="text-xs font-semibold text-[#800020]">Arsip Resmi</div>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em]">
                  Publikasi &amp; Dokumentasi
                </h1>
                <p className={`text-sm leading-relaxed ${mutedCls}`}>
                  Kumpulan dokumen kegiatan, notulensi rapat, serta arsip surat resmi yang dikelola oleh {gugusDepan}.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-7 shrink-0">
                <div>
                  <div className="text-xl font-bold tabular-nums">{pubCounts.dokumen}</div>
                  <div className={`text-xs ${quietMetaCls}`}>Dokumen</div>
                </div>
                <div>
                  <div className="text-xl font-bold tabular-nums">{pubCounts.notulensi}</div>
                  <div className={`text-xs ${quietMetaCls}`}>Notulensi</div>
                </div>
                <div>
                  <div className="text-xl font-bold tabular-nums">{pubCounts.surat}</div>
                  <div className={`text-xs ${quietMetaCls}`}>Surat Resmi</div>
                </div>
              </div>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div
                role="tablist"
                aria-label="Filter jenis publikasi"
                className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-xl ${subtleSurfaceCls}`}
              >
                {(['Semua', 'Dokumen', 'Notulensi', 'Surat Resmi'] as const).map((kind) => {
                  const active = pubFilter === kind;
                  return (
                    <button
                      key={kind}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setPubFilter(kind)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? isLight
                            ? 'bg-white text-[#181615] shadow-sm'
                            : 'bg-[#2A2524] text-white shadow-sm'
                          : `${mutedCls} hover:text-[#800020]`
                      }`}
                    >
                      {kind}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full md:w-72">
                <Search className={`w-3.5 h-3.5 ${quietMetaCls} absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none`} />
                <input
                  type="text"
                  value={pubSearch}
                  onChange={(e) => setPubSearch(e.target.value)}
                  placeholder="Cari judul atau nomor arsip..."
                  className={`w-full pl-9 pr-3.5 py-2.5 rounded-xl text-xs outline-none transition-colors ${inputCls}`}
                />
              </div>
            </div>

            {filteredPublikasi.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className={`border-y ${dividerCls} text-xs ${quietMetaCls}`}>
                      <th className="py-3.5 pr-4 font-medium whitespace-nowrap">Nomor / Kode</th>
                      <th className="py-3.5 pr-4 font-medium">Judul Publikasi</th>
                      <th className="py-3.5 pr-4 font-medium whitespace-nowrap">Jenis</th>
                      <th className="py-3.5 pr-4 font-medium whitespace-nowrap">Tanggal</th>
                      <th className="py-3.5 pr-4 font-medium whitespace-nowrap">Status</th>
                      <th className="py-3.5 font-medium text-right whitespace-nowrap">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${dividerCls}`}>
                    {filteredPublikasi.map((entry) => (
                      <tr
                        key={entry.id}
                        className="hover:bg-stone-500/[0.03] transition-colors"
                      >
                        <td className={`py-4 pr-4 font-mono text-xs tabular-nums whitespace-nowrap ${quietMetaCls}`}>
                          {entry.kode}
                        </td>
                        <td className="py-4 pr-4">
                          <button
                            type="button"
                            onClick={() => setSelectedPub(entry)}
                            className="font-semibold text-left hover:text-[#800020] transition-colors cursor-pointer"
                          >
                            {entry.judul}
                          </button>
                          <div className={`text-xs mt-0.5 ${quietMetaCls}`}>
                            {entry.subjenis} · {entry.pihak}
                          </div>
                        </td>
                        <td className={`py-4 pr-4 text-xs whitespace-nowrap ${mutedCls}`}>
                          {entry.jenis}
                        </td>
                        <td className={`py-4 pr-4 text-xs tabular-nums whitespace-nowrap ${mutedCls}`}>
                          {formatEditorialDate(entry.tanggal)}
                        </td>
                        <td className="py-4 pr-4 text-xs font-medium whitespace-nowrap">
                          {entry.status}
                        </td>
                        <td className="py-4 text-right whitespace-nowrap">
                          {entry.lampiranDataUrl ? (
                            <button
                              type="button"
                              onClick={() => {
                                const ok = safeDownloadDataUrl(
                                  entry.lampiranDataUrl!,
                                  entry.lampiranNama || `${entry.kode}.pdf`
                                );
                                if (!ok) {
                                  onNotify('Lampiran tidak tersedia untuk diunduh.', 'info');
                                }
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#800020] hover:underline cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Unduh</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setSelectedPub(entry)}
                              className={`text-xs font-medium ${mutedCls} hover:text-[#800020] cursor-pointer`}
                            >
                              Detail
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className={`py-16 text-center rounded-2xl ${subtleSurfaceCls} space-y-2`}>
                <FileText className={`w-7 h-7 mx-auto ${quietMetaCls}`} />
                <div className="text-sm font-semibold">Belum ada arsip publikasi yang sesuai</div>
                <p className={`text-xs ${mutedCls}`}>Coba ubah filter jenis dokumen atau kata kunci.</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Seamless Compact Institutional Footer */}
      <footer className={`w-full ${subtleSurfaceCls} py-7 px-5 sm:px-8`}>
        <div className="max-w-[1240px] mx-auto space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-[#800020] text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                  SP
                </span>
                <div className="leading-tight">
                  <div className="text-xs font-bold">
                    <span className="font-sipram-brand">{appName}</span> · {gugusDepan}
                  </div>
                  <div className={`text-[11px] ${quietMetaCls}`}>
                    Kwartir Cabang Garut, Jawa Barat
                  </div>
                </div>
              </div>

              <div className={`flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs ${mutedCls} sm:pl-5 sm:border-l ${dividerCls}`}>
                {WEBSITE_NAV_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateWebsite(item.id)}
                    className="hover:text-[#800020] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={`mailto:${adminEmail}`}
                aria-label="Email resmi"
                title={adminEmail}
                className={`w-8 h-8 rounded-lg flex items-center justify-center ${secondaryBtnCls}`}
              >
                <Mail className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                aria-label="Instagram"
                title="Instagram"
                onClick={() => onNotify('Tautan Instagram resmi belum diatur oleh admin.', 'info')}
                className={`w-8 h-8 rounded-lg flex items-center justify-center ${secondaryBtnCls}`}
              >
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                </svg>
              </button>
              <button
                type="button"
                aria-label="YouTube"
                title="YouTube"
                onClick={() => onNotify('Tautan YouTube resmi belum diatur oleh admin.', 'info')}
                className={`w-8 h-8 rounded-lg flex items-center justify-center ${secondaryBtnCls}`}
              >
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
                  <path d="M21.58 7.19a2.75 2.75 0 00-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46a2.75 2.75 0 00-1.94 1.95A28.9 28.9 0 002 12a28.9 28.9 0 00.42 4.81 2.75 2.75 0 001.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 001.94-1.95A28.9 28.9 0 0022 12a28.9 28.9 0 00-.42-4.81zM10 15.1V8.9l5.2 3.1-5.2 3.1z" />
                </svg>
              </button>
            </div>
          </div>

          <div className={`pt-3.5 border-t ${dividerCls} flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] ${quietMetaCls}`}>
            <div className="text-center sm:text-left space-y-0.5">
              <div>©2026 <span className="font-sipram-brand">SIPRAM</span> DKR Selaawi, All Right Reserved</div>
              <div className="text-[10.5px] opacity-85">Developed by Anamsel Creative Studio</div>
            </div>
            <span>Privasi · Ketentuan · Bantuan</span>
          </div>
        </div>
      </footer>

      {/* Organization Detail Dialog (borderless shadow elevation) */}
      {selectedOrg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
          onClick={() => setSelectedOrg(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className={`w-full max-w-md rounded-2xl ${canvasCls} p-6 space-y-5 shadow-2xl`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className={`text-xs ${quietMetaCls}`}>{selectedOrg.jenis}</div>
                <h3 className="text-lg font-bold mt-0.5">{selectedOrg.nama}</h3>
                <p className={`text-xs ${mutedCls}`}>{selectedOrg.pangkalan}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrg(null)}
                aria-label="Tutup detail organisasi"
                className={`p-1.5 rounded-lg ${secondaryBtnCls}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <dl className={`divide-y ${dividerCls} text-xs`}>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className={quietMetaCls}>Jumlah Anggota</dt>
                <dd className="font-semibold tabular-nums">{selectedOrg.jumlahAnggota} anggota</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className={quietMetaCls}>Pembina</dt>
                <dd className="font-medium text-right">{selectedOrg.pembina || '-'}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className={quietMetaCls}>Ketua / Pradana</dt>
                <dd className="font-medium text-right">{selectedOrg.ketua || '-'}</dd>
              </div>
              {selectedOrg.email && (
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className={quietMetaCls}>Email</dt>
                  <dd className="font-medium text-right break-all">{selectedOrg.email}</dd>
                </div>
              )}
              {selectedOrg.telepon && (
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className={quietMetaCls}>Kontak</dt>
                  <dd className="font-medium text-right inline-flex items-center gap-1">
                    <Phone className="w-3 h-3" />
                    <span>{selectedOrg.telepon}</span>
                  </dd>
                </div>
              )}
              {selectedOrg.alamat && (
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className={quietMetaCls}>Alamat</dt>
                  <dd className="font-medium text-right">{selectedOrg.alamat}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      )}

      {/* Agenda Detail Dialog */}
      {selectedAgenda && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
          onClick={() => setSelectedAgenda(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className={`w-full max-w-md rounded-2xl ${canvasCls} p-6 space-y-5 shadow-2xl`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-[#800020]">{selectedAgenda.status}</div>
                <h3 className="text-lg font-bold mt-0.5">{selectedAgenda.nama}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAgenda(null)}
                aria-label="Tutup detail agenda"
                className={`p-1.5 rounded-lg ${secondaryBtnCls}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <dl className={`divide-y ${dividerCls} text-xs`}>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className={quietMetaCls}>Tanggal</dt>
                <dd className="font-medium">{formatEditorialDate(selectedAgenda.tanggal)}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className={quietMetaCls}>Waktu</dt>
                <dd className="font-medium">{selectedAgenda.waktu || '-'}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className={quietMetaCls}>Lokasi</dt>
                <dd className="font-medium text-right">{selectedAgenda.lokasi || '-'}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className={quietMetaCls}>Peserta</dt>
                <dd className="font-medium tabular-nums">
                  <Users className="w-3 h-3 inline mr-1" />
                  {selectedAgenda.terdaftar} / {selectedAgenda.kuota || '-'}
                </dd>
              </div>
            </dl>

            {(selectedAgenda.catatan || selectedAgenda.notulensiSingkat) && (
              <p className={`text-xs leading-relaxed ${mutedCls}`}>
                {selectedAgenda.catatan || selectedAgenda.notulensiSingkat}
              </p>
            )}

            <button
              type="button"
              onClick={() => {
                setSelectedAgenda(null);
                onOpenMemberApp('agenda');
              }}
              className={`${primaryBtnCls} w-full py-2.5 rounded-lg text-xs font-semibold`}
            >
              Buka Agenda di Portal Anggota
            </button>
          </div>
        </div>
      )}

      {/* Publikasi Detail Dialog */}
      {selectedPub && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
          onClick={() => setSelectedPub(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className={`w-full max-w-md rounded-2xl ${canvasCls} p-6 space-y-5 shadow-2xl`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className={`text-xs font-mono ${quietMetaCls}`}>{selectedPub.kode}</div>
                <h3 className="text-lg font-bold mt-0.5">{selectedPub.judul}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPub(null)}
                aria-label="Tutup detail publikasi"
                className={`p-1.5 rounded-lg ${secondaryBtnCls}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <dl className={`divide-y ${dividerCls} text-xs`}>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className={quietMetaCls}>Jenis</dt>
                <dd className="font-medium">{selectedPub.jenis} · {selectedPub.subjenis}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className={quietMetaCls}>Tanggal</dt>
                <dd className="font-medium">{formatEditorialDate(selectedPub.tanggal)}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className={quietMetaCls}>Pihak Terkait</dt>
                <dd className="font-medium text-right">{selectedPub.pihak}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className={quietMetaCls}>Status</dt>
                <dd className="font-semibold">{selectedPub.status}</dd>
              </div>
            </dl>

            {selectedPub.ringkasan && (
              <p className={`text-xs leading-relaxed ${mutedCls}`}>{selectedPub.ringkasan}</p>
            )}

            {selectedPub.lampiranDataUrl && (
              <button
                type="button"
                onClick={() =>
                  safeDownloadDataUrl(
                    selectedPub.lampiranDataUrl!,
                    selectedPub.lampiranNama || `${selectedPub.kode}.pdf`
                  )
                }
                className={`${primaryBtnCls} w-full py-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh Lampiran</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

  if (publicMode) {
    return <div className="min-h-screen w-full">{websiteContent}</div>;
  }

  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85">
        <div className="sticky top-0 z-50 flex items-center justify-between px-4 sm:px-6 py-2.5 bg-[#120A0D] text-white text-xs">
          <span className="font-semibold truncate">
            Pratinjau Penuh — Website {appName} {gugusDepan}
          </span>
          <button
            type="button"
            onClick={() => setIsFullscreen(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 font-semibold transition-colors cursor-pointer shrink-0"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>Tutup Layar Penuh</span>
          </button>
        </div>
        {websiteContent}
      </div>
    );
  }

  const publicWebsiteUrl = buildPublicWebsiteUrl(data.pengaturanAgenda.publicFormBaseUrl);

  return (
    <div className="space-y-4">
      {/* Borderless Compact Admin Preview Toolbar */}
      <div className={`rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${toolbarCls}`}>
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-extrabold truncate">
            Website Resmi ({gugusDepan})
          </h2>
          <p className={`text-[11px] truncate ${quietMetaCls}`}>
            Pratinjau langsung website dengan menu Berita, Profil, Organisasi, Agenda, dan Publikasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={async () => {
              const ok = await copyJSONToClipboard(publicWebsiteUrl);
              if (ok) {
                setCopiedWebsiteUrl(true);
                onNotify('Tautan website publik berhasil disalin.', 'success');
                window.setTimeout(() => setCopiedWebsiteUrl(false), 1800);
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${secondaryBtnCls}`}
          >
            {copiedWebsiteUrl ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#800020]" />
            )}
            <span>{copiedWebsiteUrl ? 'Tersalin' : 'Salin Link Publik'}</span>
          </button>

          <a
            href={publicWebsiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${secondaryBtnCls}`}
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Buka Publik</span>
          </a>

          <button
            type="button"
            onClick={onOpenBeritaManager}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${secondaryBtnCls}`}
          >
            <Newspaper className="w-3.5 h-3.5 text-[#800020]" />
            <span>Kelola Berita ({data.berita.length})</span>
          </button>

          <div
            role="group"
            aria-label="Pilih ukuran pratinjau website"
            className={`inline-flex items-center p-0.5 rounded-xl ${subtleSurfaceCls}`}
          >
            {(
              [
                { id: 'desktop', label: 'Desktop', icon: Monitor },
                { id: 'tablet', label: 'Tablet', icon: Tablet },
                { id: 'mobile', label: 'Mobile', icon: Smartphone },
              ] as const
            ).map((mode) => {
              const Icon = mode.icon;
              const active = previewViewport === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setPreviewViewport(mode.id)}
                  title={`Pratinjau ${mode.label}`}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#800020] text-white shadow-sm'
                      : `${mutedCls} hover:text-[#800020]`
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden md:inline">{mode.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${secondaryBtnCls}`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Layar Penuh</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenMemberApp('beranda')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#800020] hover:bg-[#9B1234] text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Portal</span>
          </button>
        </div>
      </div>

      {/* Seamless Borderless Live Website Canvas */}
      {websiteContent}
    </div>
  );
};
