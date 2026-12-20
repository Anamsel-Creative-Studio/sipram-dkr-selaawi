import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Building2,
  CalendarDays,
  ChevronRight,
  Clock,
  Flame,
  MapPin,
  Megaphone,
  MessageSquarePlus,
  Newspaper,
  PenSquare,
  Plus,
  Search,
  Sparkles,
  Star,
  Trophy,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { Agenda, BeritaItem, BeritaKategori } from '../../types/sipramuka';
import { ACTIVITY_POINT_RULES, resolveBeritaSumber } from '../../utils/activityPoints';
import { compressImageDataUrlForFirestore } from '../../utils/firestoreSync';
import { todayISODate } from '../../utils/exportUtils';
import { Modal } from '../Modal';
import { EditorialCoverImage } from '../shared/EditorialChrome';

const AMBALAN_COVER_PRESETS = [
  {
    label: 'Perkemahan & Tenda',
    url: '/src/assets/images/berita_perkemahan_pramuka_1797616443205.jpg',
  },
  {
    label: 'Musyawarah & Rapat',
    url: '/src/assets/images/berita_musyawarah_dkr_1797616444402.jpg',
  },
  {
    label: 'Bakti Sosial',
    url: '/src/assets/images/berita_bakti_sosial_1797616444746.jpg',
  },
];

interface MemberBeritaViewProps {
  newsItems: BeritaItem[];
  filteredNews: BeritaItem[];
  selectedCategory: 'Semua' | BeritaKategori;
  onSelectCategory: (cat: 'Semua' | BeritaKategori) => void;
  search: string;
  onChangeSearch: (value: string) => void;
  announcementText?: string;
  upcomingAgendas: Agenda[];
  gugusDepanName: string;
  isAmbalanAccount?: boolean;
  ambalanName?: string;
  pangkalanName?: string;
  memberName?: string;
  dailyStreak?: number;
  readBeritaCount?: number;
  userTotalPoints?: number;
  onPublishAmbalanBerita?: (payload: Omit<BeritaItem, 'id'>) => Promise<void> | void;
  onOpenArticle: (article: BeritaItem) => void;
  onShareArticle: (article: BeritaItem) => void;
  onFocusAgenda: (agendaId: number) => void;
  onOpenAgendaTab: () => void;
  onOpenLeaderboardTab?: () => void;
  onOpenAchievements?: () => void;
  onOpenDirectory?: () => void;
  onOpenAspirasi?: () => void;
  onNotify?: (msg: string, type: 'success' | 'error' | 'info') => void;
  headerRight?: React.ReactNode;
  previewViewport?: 'desktop' | 'tablet' | 'mobile';
}

const CATEGORY_TABS: Array<{
  id: 'Semua' | BeritaKategori;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'Semua', label: 'Semua', icon: Flame },
  { id: 'Kegiatan', label: 'Kegiatan', icon: Megaphone },
  { id: 'Prestasi', label: 'Prestasi', icon: Trophy },
  { id: 'Pengumuman', label: 'Pengumuman', icon: Bookmark },
  { id: 'Bakti Sosial', label: 'Bakti Sosial', icon: Users },
];

function formatShortDate(isoDate?: unknown): string {
  if (!isoDate) return '-';
  let str = '';
  if (typeof isoDate === 'string') {
    str = isoDate.trim();
  } else if (isoDate instanceof Date) {
    str = Number.isNaN(isoDate.getTime()) ? '' : isoDate.toISOString();
  } else if (typeof isoDate === 'object' && isoDate !== null) {
    const ts = isoDate as { toDate?: () => Date; seconds?: number };
    if (typeof ts.toDate === 'function') {
      try {
        str = ts.toDate().toISOString();
      } catch {
        str = '';
      }
    } else if (typeof ts.seconds === 'number') {
      str = new Date(ts.seconds * 1000).toISOString();
    }
  }
  if (!str) return '-';
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return str;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return str;
  }
}

function estimateReadMinutes(item: BeritaItem): number {
  const words = `${item.judul || ''} ${item.ringkasan || ''} ${item.isi || ''}`
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 180));
}

export const MemberBeritaView: React.FC<MemberBeritaViewProps> = ({
  newsItems,
  filteredNews,
  selectedCategory,
  onSelectCategory,
  search,
  onChangeSearch,
  announcementText,
  upcomingAgendas,
  gugusDepanName,
  isAmbalanAccount = false,
  ambalanName,
  pangkalanName,
  memberName,
  dailyStreak = 0,
  readBeritaCount = 0,
  userTotalPoints = 0,
  onPublishAmbalanBerita,
  onOpenArticle,
  onFocusAgenda,
  onOpenAgendaTab,
  onOpenLeaderboardTab,
  onOpenAchievements,
  onOpenDirectory,
  onOpenAspirasi,
  onNotify,
  headerRight,
  previewViewport = 'desktop',
}) => {
  const [slideIndex, setSlideIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [sumberFilter, setSumberFilter] = useState<'Semua' | 'Kwartir' | 'Ambalan'>('Semua');
  const [composerOpen, setComposerOpen] = useState(false);
  const [compJudul, setCompJudul] = useState('');
  const [compKategori, setCompKategori] = useState<BeritaKategori>('Kegiatan');
  const [compRingkasan, setCompRingkasan] = useState('');
  const [compIsi, setCompIsi] = useState('');
  const [compGambar, setCompGambar] = useState(AMBALAN_COVER_PRESETS[0].url);
  const [compUploading, setCompUploading] = useState(false);
  const [compSubmitting, setCompSubmitting] = useState(false);

  const safeNewsItems = Array.isArray(newsItems) ? newsItems.filter(Boolean) : [];
  const safeFilteredNews = Array.isArray(filteredNews) ? filteredNews.filter(Boolean) : [];
  const safeUpcomingAgendas = Array.isArray(upcomingAgendas) ? upcomingAgendas.filter(Boolean) : [];
  const visibleNews =
    sumberFilter === 'Semua'
      ? safeFilteredNews
      : safeFilteredNews.filter((item) => resolveBeritaSumber(item) === sumberFilter);

  // Featured carousel slides (up to 3 top stories from visible list)
  const featuredSlides = visibleNews.slice(0, Math.min(3, visibleNews.length));
  const safeSlideIndex =
    featuredSlides.length > 0 ? slideIndex % featuredSlides.length : 0;
  const activeHero = featuredSlides[safeSlideIndex] ?? null;

  // Remaining news cards below hero
  const listItems =
    visibleNews.length > 1
      ? visibleNews.filter((item) => !activeHero || item.id !== activeHero.id)
      : [];

  useEffect(() => {
    setSlideIndex(0);
  }, [selectedCategory, search, sumberFilter]);

  useEffect(() => {
    if (heroPaused || featuredSlides.length <= 1) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setSlideIndex((curr) => (curr + 1) % featuredSlides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [heroPaused, featuredSlides.length]);

  const handleNextSlide = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (featuredSlides.length <= 1) {
      if (activeHero) onOpenArticle(activeHero);
      return;
    }
    setSlideIndex((curr) => (curr + 1) % featuredSlides.length);
  };

  const handleComposerImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify?.('Pilih file gambar (JPG/PNG/WebP).', 'error');
      return;
    }
    setCompUploading(true);
    try {
      const reader = new FileReader();
      const rawDataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file'));
        reader.readAsDataURL(file);
      });
      const compressed = await compressImageDataUrlForFirestore(rawDataUrl);
      setCompGambar(compressed);
      onNotify?.('Foto kegiatan siap dilampirkan.', 'success');
    } catch {
      onNotify?.('Gagal memproses foto kegiatan.', 'error');
    } finally {
      setCompUploading(false);
      e.target.value = '';
    }
  };

  const handleComposerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compJudul.trim() || !compRingkasan.trim() || !compIsi.trim()) {
      onNotify?.('Judul, ringkasan, dan isi berita wajib diisi.', 'error');
      return;
    }
    if (!onPublishAmbalanBerita) return;
    setCompSubmitting(true);
    try {
      const cleanAmbalan = (ambalanName || gugusDepanName).trim();
      await onPublishAmbalanBerita({
        judul: compJudul.trim(),
        kategori: compKategori,
        ringkasan: compRingkasan.trim(),
        isi: compIsi.trim(),
        tanggal: todayISODate(),
        penulis: cleanAmbalan,
        gambar: compGambar || AMBALAN_COVER_PRESETS[0].url,
        unggulan: false,
        sumber: 'Ambalan',
        ambalan: cleanAmbalan,
        pangkalan: pangkalanName?.trim() || undefined,
      });
      setCompJudul('');
      setCompRingkasan('');
      setCompIsi('');
      setCompGambar(AMBALAN_COVER_PRESETS[0].url);
      setComposerOpen(false);
    } finally {
      setCompSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Top Page Header (clean minimalist like Screen 1) */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[28px] sm:text-[32px] font-extrabold tracking-tight mref-ink leading-none">
            Berita
          </h1>
          <p className="text-xs mref-muted mt-1 hidden sm:block">
            Kabar terbaru &amp; informasi kegiatan {gugusDepanName}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Desktop / Tablet inline search */}
          <div className="relative hidden md:block w-56 lg:w-64">
            <Search className="w-4 h-4 mref-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder="Cari berita..."
              className="mref-input w-full pl-9 pr-8 py-2 rounded-full text-xs font-medium"
            />
            {search && (
              <button
                type="button"
                onClick={() => onChangeSearch('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 mref-muted hover:mref-ink cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Mobile compact search toggle so hero stays right under category pills */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            aria-label={mobileSearchOpen ? 'Tutup pencarian' : 'Cari berita'}
            className={`md:hidden w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer ${
              mobileSearchOpen || search ? 'mref-pill-active' : 'mref-icon-btn'
            }`}
          >
            {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>

          {headerRight}
        </div>
      </div>

      {/* Category Filter Pills (exact Screen 1 row with icon pills) */}
      <div className="flex items-center gap-2 overflow-x-auto news-no-scrollbar pb-1 -mx-1 px-1">
        {CATEGORY_TABS.map((cat) => {
          const Icon = cat.icon;
          const active = selectedCategory === cat.id && sumberFilter === 'Semua';
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                onSelectCategory(cat.id);
                setSumberFilter('Semua');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer ${
                active ? 'mref-pill-active' : 'mref-pill'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{cat.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() =>
            setSumberFilter((prev) => (prev === 'Ambalan' ? 'Semua' : 'Ambalan'))
          }
          className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer ${
            sumberFilter === 'Ambalan' ? 'mref-pill-active' : 'mref-pill'
          }`}
        >
          <Building2 className="w-3.5 h-3.5 shrink-0" />
          <span>Berita Ambalan</span>
        </button>
      </div>

      {/* Expandable Mobile Search (hidden by default to mirror reference Screen 1) */}
      {(mobileSearchOpen || search) && (
        <div className="relative md:hidden">
          <Search className="w-4 h-4 mref-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Cari judul berita atau penulis..."
            autoFocus={mobileSearchOpen && !search}
            className="mref-input w-full pl-10 pr-9 py-2.5 rounded-full text-xs font-medium"
          />
          {search && (
            <button
              type="button"
              onClick={() => onChangeSearch('')}
              aria-label="Hapus pencarian"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 mref-muted hover:mref-ink cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Akun Ambalan Quick Publish CTA (+25 Poin Ambalan) */}
      {isAmbalanAccount && onPublishAmbalanBerita && (
        <div className="mref-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
              <PenSquare className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold mref-ink truncate">
                Akun Ambalan · {ambalanName || gugusDepanName}
              </div>
              <p className="text-[11px] mref-muted">
                Bagikan berita kegiatan pangkalanmu &amp; raih{' '}
                <strong className="mref-accent">+{ACTIVITY_POINT_RULES.PUBLISH_BERITA_AMBALAN} Poin Ambalan</strong>!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="mref-crimson-btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tulis Berita</span>
          </button>
        </div>
      )}

      {/* Optional Announcement Banner */}
      {announcementText && (
        <div className="mref-card rounded-2xl p-3.5 flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
            <Megaphone className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-extrabold mref-accent">Pengumuman Pengurus</div>
            <p className="text-xs sm:text-sm mref-ink-secondary mt-0.5 leading-relaxed">
              {announcementText}
            </p>
          </div>
        </div>
      )}

      {/* Compact Member Summary & Quick Shortcuts */}
      {(onOpenAchievements || onOpenDirectory || onOpenAspirasi) && (
        <div className="mref-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-2 text-xs font-extrabold mref-ink tabular-nums">
              <span className="inline-flex items-center gap-1 text-amber-600">
                <Flame className="w-3.5 h-3.5" />
                {dailyStreak}h
              </span>
              <span className="opacity-30">|</span>
              <span className="inline-flex items-center gap-1 mref-accent">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                {userTotalPoints.toLocaleString('id-ID')}
              </span>
            </div>
            {memberName && (
              <span className="text-xs mref-muted truncate hidden sm:inline">
                Halo, <strong className="mref-ink">{memberName.split(' ')[0]}</strong>
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto news-no-scrollbar">
            {onOpenAchievements && (
              <button
                type="button"
                onClick={onOpenAchievements}
                className="mref-pill inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3 h-3 mref-accent" />
                Misi
              </button>
            )}
            {onOpenAspirasi && (
              <button
                type="button"
                onClick={onOpenAspirasi}
                className="mref-pill inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer"
              >
                <MessageSquarePlus className="w-3 h-3 mref-accent" />
                Izin/Aspirasi
              </button>
            )}
            {onOpenDirectory && (
              <button
                type="button"
                onClick={onOpenDirectory}
                className="mref-pill inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer"
              >
                <Users className="w-3 h-3 mref-accent" />
                Anggota
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Content Layout: 1-col Mobile, Full Hero + 2-col Tablet, Hero + Right Rail Desktop */}
      {!activeHero ? (
        <div className="mref-card rounded-3xl p-10 text-center space-y-2.5">
          <Newspaper className="w-9 h-9 mx-auto mref-muted opacity-70" />
          <div className="text-sm font-extrabold mref-ink">Tidak ada berita ditemukan</div>
          <p className="text-xs mref-muted max-w-sm mx-auto">
            Coba ubah kata kunci pencarian atau pilih kategori Semua.
          </p>
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 ${
            previewViewport === 'desktop' ? 'xl:grid-cols-12 xl:gap-6' : ''
          } gap-5 items-start`}
        >
          {/* Primary Feed Column */}
          <div className={`${previewViewport === 'desktop' ? 'xl:col-span-8' : ''} space-y-4 min-w-0`}>
            {/* Hero Featured Story Card (matches reference Screen 1) */}
            <div className="space-y-3">
              <article
                onClick={() => onOpenArticle(activeHero)}
                onMouseEnter={() => setHeroPaused(true)}
                onMouseLeave={() => setHeroPaused(false)}
                className="group relative rounded-[24px] overflow-hidden aspect-[16/11.5] sm:aspect-[16/9] lg:aspect-[16/8.6] cursor-pointer"
                style={{
                  boxShadow:
                    '0 14px 30px -12px rgba(0, 0, 0, 0.34), 0 4px 10px -4px rgba(0, 0, 0, 0.14)',
                }}
              >
                <EditorialCoverImage
                  src={activeHero.gambar}
                  alt={activeHero.judul}
                  fallbackLabel={activeHero.judul}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                />

                {/* Smooth contrast scrim */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(0,0,0,0.04) 24%, rgba(0,0,0,0.44) 60%, rgba(0,0,0,0.88) 100%)',
                  }}
                />

                {/* Overlay Content */}
                <div className="mref-hero-overlay absolute inset-0 p-4 sm:p-6 flex flex-col justify-end">
                  <div className="flex items-end justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mref-hero-chip inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-white" />
                          <span>{activeHero.unggulan ? 'Berita Utama' : activeHero.kategori}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-black/35 backdrop-blur-sm text-white/90 text-[10.5px] font-semibold">
                          <Clock className="w-3 h-3" />
                          {estimateReadMinutes(activeHero)} mnt baca
                        </span>
                      </div>

                      <h2 className="text-[19px] sm:text-2xl font-extrabold leading-[1.22] tracking-tight line-clamp-2 [text-wrap:balance]">
                        {activeHero.judul}
                      </h2>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs font-medium opacity-92 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                          <span>{formatShortDate(activeHero.tanggal)}</span>
                        </span>
                        <span aria-hidden="true" className="opacity-55">
                          |
                        </span>
                        <span className="inline-flex items-center gap-1 truncate max-w-[190px] sm:max-w-[260px]">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{activeHero.penulis || gugusDepanName}</span>
                        </span>
                      </div>
                    </div>

                    {/* Circular translucent chevron button like reference */}
                    <button
                      type="button"
                      onClick={handleNextSlide}
                      aria-label={featuredSlides.length > 1 ? 'Berita utama berikutnya' : 'Baca berita'}
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/30 hover:bg-white/45 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5 text-white" strokeWidth={2.5} />
                    </button>
                  </div>
                </div>
              </article>

              {/* Carousel Pagination Dots (circular dots matching reference) */}
              {featuredSlides.length > 1 && (
                <div
                  className="flex items-center justify-center gap-2 pt-0.5"
                  role="tablist"
                  aria-label="Slide berita utama"
                >
                  {featuredSlides.map((slide, idx) => {
                    const isActive = idx === safeSlideIndex;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`Tampilkan berita utama ${idx + 1}`}
                        onClick={() => setSlideIndex(idx)}
                        className={`rounded-full transition-all cursor-pointer ${
                          isActive
                            ? 'w-2.5 h-2.5 bg-[#9b0923] shadow-sm'
                            : 'w-2 h-2 bg-slate-400/50 hover:bg-slate-400/80'
                        }`}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {/* Mobile/Tablet Upcoming Agendas Horizontal Strip */}
            {safeUpcomingAgendas.length > 0 && (
              <div className="xl:hidden space-y-2">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-xs font-extrabold mref-ink">Agenda Terdekat</span>
                  <button
                    type="button"
                    onClick={onOpenAgendaTab}
                    className="text-[11px] font-bold mref-accent cursor-pointer"
                  >
                    Semua Agenda →
                  </button>
                </div>
                <div className="flex items-stretch gap-2.5 overflow-x-auto news-no-scrollbar pb-1 -mx-1 px-1">
                  {safeUpcomingAgendas.slice(0, 4).map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => onFocusAgenda(ev.id)}
                      className="mref-card rounded-2xl p-3 flex items-center gap-2.5 shrink-0 w-[235px] text-left cursor-pointer hover:opacity-90 transition-opacity"
                    >
                      <div className="w-9 h-9 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
                        <CalendarDays className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-extrabold mref-ink truncate">{ev.nama}</div>
                        <div className="text-[10.5px] mref-muted truncate tabular-nums">
                          {formatShortDate(ev.tanggal)}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Secondary News Card List */}
            {listItems.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-1 gap-3">
                {listItems.map((item) => {
                  const CatIcon =
                    CATEGORY_TABS.find((c) => c.id === item.kategori)?.icon ?? Newspaper;
                  return (
                    <article
                      key={item.id}
                      onClick={() => onOpenArticle(item)}
                      className="group mref-card-interactive rounded-[22px] p-2.5 sm:p-3 flex items-center gap-3 sm:gap-3.5 cursor-pointer"
                    >
                      {/* Thumbnail */}
                      <div className="w-[92px] h-[86px] sm:w-[108px] sm:h-[92px] rounded-[16px] overflow-hidden shrink-0 bg-slate-900/10">
                        <EditorialCoverImage
                          src={item.gambar}
                          alt={item.judul}
                          className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[10.5px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="mref-cat-chip inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold truncate">
                              <CatIcon className="w-2.5 h-2.5 shrink-0" />
                              <span>{item.kategori}</span>
                            </span>
                            {resolveBeritaSumber(item) === 'Ambalan' && (
                              <span className="text-[10px] font-bold mref-accent truncate">
                                · {item.ambalan || 'Ambalan'}
                              </span>
                            )}
                          </div>
                          <span className="inline-flex items-center gap-1 mref-muted tabular-nums whitespace-nowrap shrink-0">
                            <CalendarDays className="w-2.5 h-2.5 shrink-0" />
                            <span>{formatShortDate(item.tanggal)}</span>
                          </span>
                        </div>

                        <h3 className="text-[13.5px] sm:text-[14.5px] font-extrabold mref-ink leading-[1.28] line-clamp-2 group-hover:mref-accent transition-colors">
                          {item.judul}
                        </h3>

                        <p className="text-[11px] sm:text-[11.5px] mref-muted leading-[1.38] line-clamp-2">
                          {item.ringkasan}
                        </p>
                      </div>

                      {/* Single clean right crimson arrow button (matches reference) */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenArticle(item);
                        }}
                        aria-label={`Baca ${item.judul}`}
                        className="w-8 h-8 sm:w-9 sm:h-9 rounded-full mref-accent-soft flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5 cursor-pointer"
                      >
                        <ArrowRight className="w-4 h-4 mref-accent" strokeWidth={2.5} />
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Desktop Right Rail: Upcoming Agendas & Stats */}
          <div
            className={`${
              previewViewport === 'desktop' ? 'hidden xl:block xl:col-span-4' : 'hidden'
            } space-y-4 sticky top-6`}
          >
            <section className="mref-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold mref-ink">Agenda Terdekat</h3>
                <button
                  type="button"
                  onClick={onOpenAgendaTab}
                  className="text-xs font-bold mref-accent hover:opacity-80 cursor-pointer"
                >
                  Lihat Semua →
                </button>
              </div>

              {safeUpcomingAgendas.length === 0 ? (
                <p className="text-xs mref-muted">Belum ada agenda aktif saat ini.</p>
              ) : (
                <div className="space-y-2.5">
                  {safeUpcomingAgendas.slice(0, 4).map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => onFocusAgenda(ev.id)}
                      className="w-full text-left flex items-center gap-3 p-2.5 rounded-2xl mref-surface-muted hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
                        <CalendarDays className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-extrabold mref-ink truncate">{ev.nama}</div>
                        <div className="text-[11px] mref-muted truncate tabular-nums">
                          {formatShortDate(ev.tanggal)} · {ev.terdaftar ?? 0}/{ev.kuota ?? 0}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 mref-accent shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="mref-card rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-extrabold mref-ink flex items-center gap-1.5">
                  <Star className="w-4 h-4 text-amber-500 fill-amber-500 shrink-0" />
                  <span>Misi Poin Aktif</span>
                </div>
                {onOpenLeaderboardTab && (
                  <button
                    type="button"
                    onClick={onOpenLeaderboardTab}
                    className="text-xs font-bold mref-accent hover:opacity-80 cursor-pointer"
                  >
                    Peringkat →
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5 tabular-nums">
                <div className="rounded-2xl mref-surface-muted p-3">
                  <div className="text-[11px] mref-muted">Total Poin</div>
                  <div className="text-xl font-extrabold mref-accent mt-0.5">
                    {userTotalPoints.toLocaleString('id-ID')}
                  </div>
                </div>
                <div className="rounded-2xl mref-surface-muted p-3">
                  <div className="text-[11px] mref-muted">Streak Harian</div>
                  <div className="text-xl font-extrabold mref-ink mt-0.5 inline-flex items-center gap-1">
                    <Flame className="w-4 h-4 text-amber-500" />
                    <span>{dailyStreak}h</span>
                  </div>
                </div>
              </div>
              <div className="space-y-1.5 text-[11px] mref-muted">
                <div className="flex items-center justify-between">
                  <span>Berita dibaca</span>
                  <span className="font-bold mref-ink tabular-nums">
                    {readBeritaCount} (+{ACTIVITY_POINT_RULES.READ_BERITA}/berita)
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Total berita tayang</span>
                  <span className="font-bold mref-ink tabular-nums">{safeNewsItems.length} artikel</span>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Modal Tulis Berita Ambalan (+25 Poin Ambalan) */}
      <Modal
        isOpen={composerOpen}
        onClose={() => setComposerOpen(false)}
        title="Tulis Berita Kegiatan Ambalan"
        subtitle={`Publikasikan kabar pangkalan & raih +${ACTIVITY_POINT_RULES.PUBLISH_BERITA_AMBALAN} Poin Ambalan`}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleComposerSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#E5E5EA] mb-1">
              Judul Berita <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              value={compJudul}
              onChange={(e) => setCompJudul(e.target.value)}
              placeholder="Contoh: Latihan Gabungan Pramuka Penegak Selaawi"
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#2C2C2E] text-white placeholder:text-[#8E8E93] text-sm focus:outline-none focus:border-white/30"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#E5E5EA] mb-1">Kategori</label>
              <select
                value={compKategori}
                onChange={(e) => setCompKategori(e.target.value as BeritaKategori)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#2C2C2E] text-white text-sm focus:outline-none focus:border-white/30"
              >
                <option value="Kegiatan">Kegiatan</option>
                <option value="Prestasi">Prestasi</option>
                <option value="Bakti Sosial">Bakti Sosial</option>
                <option value="Pengumuman">Pengumuman</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#E5E5EA] mb-1">Foto Sampul</label>
              <div className="flex items-center gap-2">
                <select
                  value={
                    AMBALAN_COVER_PRESETS.some((o) => o.url === compGambar)
                      ? compGambar
                      : '__custom__'
                  }
                  onChange={(e) => {
                    if (e.target.value !== '__custom__') setCompGambar(e.target.value);
                  }}
                  className="flex-1 px-3 py-2.5 rounded-xl border border-white/15 bg-[#2C2C2E] text-white text-xs focus:outline-none focus:border-white/30"
                >
                  {AMBALAN_COVER_PRESETS.map((opt) => (
                    <option key={opt.url} value={opt.url}>
                      {opt.label}
                    </option>
                  ))}
                  {!AMBALAN_COVER_PRESETS.some((o) => o.url === compGambar) && (
                    <option value="__custom__">Foto Unggahan</option>
                  )}
                </select>
                <label className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-[#2C2C2E] border border-white/15 text-xs font-semibold text-white cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{compUploading ? '...' : 'Foto'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleComposerImageUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#E5E5EA] mb-1">
              Ringkasan Singkat <span className="text-rose-400">*</span>
            </label>
            <textarea
              rows={2}
              required
              value={compRingkasan}
              onChange={(e) => setCompRingkasan(e.target.value)}
              placeholder="Ringkasan 1-2 kalimat untuk pratinjau kartu berita..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#2C2C2E] text-white placeholder:text-[#8E8E93] text-sm focus:outline-none focus:border-white/30"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#E5E5EA] mb-1">
              Isi Berita Lengkap <span className="text-rose-400">*</span>
            </label>
            <textarea
              rows={5}
              required
              value={compIsi}
              onChange={(e) => setCompIsi(e.target.value)}
              placeholder="Ceritakan kegiatan di pangkalanmu..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#2C2C2E] text-white placeholder:text-[#8E8E93] text-sm focus:outline-none focus:border-white/30"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="px-4 py-2 rounded-xl bg-[#2C2C2E] border border-white/15 text-xs font-semibold text-[#E5E5EA] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={compSubmitting}
              className="px-5 py-2 rounded-xl bg-[#9b0923] hover:bg-[#b4102e] transition-colors text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
            >
              {compSubmitting
                ? 'Mempublikasikan...'
                : `Terbitkan (+${ACTIVITY_POINT_RULES.PUBLISH_BERITA_AMBALAN} Poin)`}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
