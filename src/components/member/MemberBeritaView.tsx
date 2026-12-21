import React, { useEffect, useRef, useState } from 'react';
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
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLElement | null>>([]);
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

  const scrollToSlide = (targetIdx: number, behavior: ScrollBehavior = 'smooth') => {
    if (featuredSlides.length === 0) return;
    const normalized = (targetIdx + featuredSlides.length) % featuredSlides.length;
    setSlideIndex(normalized);
    const container = carouselRef.current;
    const el = slideRefs.current[normalized];
    if (!container || !el) return;
    container.scrollTo({
      left: el.offsetLeft,
      behavior,
    });
  };

  useEffect(() => {
    setSlideIndex(0);
    if (carouselRef.current) {
      carouselRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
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
      setSlideIndex((curr) => {
        const next = (curr + 1) % featuredSlides.length;
        const container = carouselRef.current;
        const el = slideRefs.current[next];
        if (container && el) {
          container.scrollTo({ left: el.offsetLeft, behavior: 'smooth' });
        }
        return next;
      });
    }, 6000);
    return () => window.clearInterval(timer);
  }, [heroPaused, featuredSlides.length]);

  const handleNextSlide = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (featuredSlides.length <= 1) {
      if (activeHero) onOpenArticle(activeHero);
      return;
    }
    scrollToSlide(safeSlideIndex + 1);
  };

  const handleCarouselScroll = () => {
    const container = carouselRef.current;
    if (!container || featuredSlides.length <= 1) return;
    const scrollLeft = container.scrollLeft;
    let closestIdx = 0;
    let minDiff = Number.POSITIVE_INFINITY;
    slideRefs.current.forEach((el, idx) => {
      if (!el) return;
      const diff = Math.abs(el.offsetLeft - scrollLeft);
      if (diff < minDiff) {
        minDiff = diff;
        closestIdx = idx;
      }
    });
    if (closestIdx !== slideIndex) {
      setSlideIndex(closestIdx);
    }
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

  const cardClass =
    'rounded-[20px] overflow-hidden border-0 bg-[var(--mref-surface)] [backdrop-filter:var(--mref-glass-blur)] [-webkit-backdrop-filter:var(--mref-glass-blur)] shadow-[var(--mref-shadow-card)]';

  return (
    <div className="space-y-3 sm:space-y-3.5">
      {/* Top Page Header (clean minimalist AppleOS) */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight mref-ink leading-none">
            Berita
          </h1>
          <p className="text-[11.5px] mref-muted mt-1 hidden sm:block">
            Kabar terbaru &amp; informasi kegiatan {gugusDepanName}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Desktop / Tablet inline search */}
          <div className="relative hidden md:block w-52 lg:w-60">
            <Search className="w-3.5 h-3.5 mref-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder="Cari berita..."
              className="mref-input w-full pl-8 pr-7 py-1.5 rounded-full text-xs font-medium"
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

      {/* Category Filter Pills (compact AppleOS horizontal row) */}
      <div className="flex items-center gap-1.5 overflow-x-auto news-no-scrollbar pb-0.5 -mx-1 px-1">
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
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap shrink-0 min-h-[34px] transition-colors cursor-pointer ${
                active
                  ? 'bg-[#9b0923] text-white shadow-[0_2px_10px_-2px_rgba(155,9,35,0.34)]'
                  : 'bg-[var(--mref-surface)] [backdrop-filter:var(--mref-glass-blur)] [-webkit-backdrop-filter:var(--mref-glass-blur)] mref-ink hover:bg-[var(--mref-surface-elevated)] shadow-[var(--mref-shadow-card)]'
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
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap shrink-0 min-h-[34px] transition-colors cursor-pointer ${
            sumberFilter === 'Ambalan'
              ? 'bg-[#9b0923] text-white shadow-[0_2px_10px_-2px_rgba(155,9,35,0.34)]'
              : 'bg-[var(--mref-surface)] [backdrop-filter:var(--mref-glass-blur)] [-webkit-backdrop-filter:var(--mref-glass-blur)] mref-ink hover:bg-[var(--mref-surface-elevated)] shadow-[var(--mref-shadow-card)]'
          }`}
        >
          <Building2 className="w-3.5 h-3.5 shrink-0" />
          <span>Berita Ambalan</span>
        </button>
      </div>

      {/* Expandable Mobile Search */}
      {(mobileSearchOpen || search) && (
        <div className="relative md:hidden">
          <Search className="w-3.5 h-3.5 mref-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Cari judul berita atau penulis..."
            autoFocus={mobileSearchOpen && !search}
            className="mref-input w-full pl-9 pr-8 py-2 rounded-full text-xs font-medium"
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

      {/* Compact Utility Cards (Grouped tightly without outer border lines) */}
      {(Boolean(isAmbalanAccount && onPublishAmbalanBerita) || Boolean(announcementText)) && (
        <div className={`${cardClass} divide-y divide-[var(--mref-border-outer)]`}>
          {/* Akun Ambalan Quick Publish Row */}
          {isAmbalanAccount && onPublishAmbalanBerita && (
            <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-[9px] bg-[#9b0923] text-white flex items-center justify-center shrink-0 shadow-[0_2px_8px_-2px_rgba(155,9,35,0.34)]">
                  <PenSquare className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold mref-ink truncate">
                    Akun Ambalan · {ambalanName || gugusDepanName}
                  </div>
                  <p className="text-[11px] mref-muted truncate">
                    Bagikan berita kegiatan &amp; raih{' '}
                    <strong className="mref-accent">+{ACTIVITY_POINT_RULES.PUBLISH_BERITA_AMBALAN} Poin</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                className="bg-[#9b0923] hover:bg-[#800020] text-white inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap cursor-pointer shrink-0 transition-colors shadow-[0_2px_8px_-2px_rgba(155,9,35,0.34)]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tulis Berita</span>
              </button>
            </div>
          )}

          {/* Optional Announcement Row */}
          {announcementText && (
            <div className="px-3.5 py-2.5 flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-[9px] bg-[#9b0923] text-white flex items-center justify-center shrink-0 shadow-[0_2px_8px_-2px_rgba(155,9,35,0.34)]">
                <Megaphone className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold uppercase tracking-wide mref-accent">
                  Pengumuman Pengurus
                </div>
                <p className="text-[12px] sm:text-[12.5px] mref-ink-secondary mt-0.5 leading-snug">
                  {announcementText}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Content Layout: Tight AppleOS Grid */}
      {!activeHero ? (
        <div className={`${cardClass} p-8 text-center space-y-2`}>
          <Newspaper className="w-8 h-8 mx-auto mref-muted opacity-65" />
          <div className="text-[13.5px] font-semibold mref-ink">Tidak ada berita ditemukan</div>
          <p className="text-[12px] mref-muted max-w-sm mx-auto">
            Coba ubah kata kunci pencarian atau pilih kategori Semua.
          </p>
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 ${
            previewViewport === 'desktop' ? 'xl:grid-cols-12 xl:gap-4' : ''
          } gap-3.5 items-start`}
        >
          {/* Primary Feed Column */}
          <div className={`${previewViewport === 'desktop' ? 'xl:col-span-8' : ''} space-y-3 min-w-0`}>
            {/* Hero Featured Story Horizontal Card Carousel (next cards sit side-by-side to the right) */}
            <div className="space-y-2">
              <div
                ref={carouselRef}
                onScroll={handleCarouselScroll}
                onMouseEnter={() => setHeroPaused(true)}
                onMouseLeave={() => setHeroPaused(false)}
                onTouchStart={() => setHeroPaused(true)}
                onTouchEnd={() => setHeroPaused(false)}
                className="relative flex items-stretch gap-3 overflow-x-auto snap-x snap-mandatory news-no-scrollbar pb-1"
              >
                {featuredSlides.map((slide, idx) => {
                  const total = featuredSlides.length;
                  const isActive = idx === safeSlideIndex;

                  return (
                    <article
                      key={slide.id}
                      ref={(el) => {
                        slideRefs.current[idx] = el;
                      }}
                      onClick={() => {
                        if (isActive || total === 1) {
                          onOpenArticle(slide);
                        } else {
                          scrollToSlide(idx);
                        }
                      }}
                      className={`group relative rounded-[20px] overflow-hidden shrink-0 snap-start aspect-[16/11] sm:aspect-[16/9] lg:aspect-[16/8.6] cursor-pointer transition-all duration-300 ${
                        total > 1 ? 'w-[86%] sm:w-[82%] lg:w-[78%]' : 'w-full'
                      } ${
                        isActive
                          ? 'opacity-100 shadow-[0_14px_30px_-12px_rgba(0,0,0,0.34),0_4px_10px_-4px_rgba(0,0,0,0.14)]'
                          : 'opacity-85 hover:opacity-100 shadow-[0_10px_22px_-12px_rgba(0,0,0,0.24)]'
                      }`}
                    >
                      <EditorialCoverImage
                        src={slide.gambar}
                        alt={slide.judul}
                        fallbackLabel={slide.judul}
                        className="w-full h-full object-cover select-none group-hover:scale-[1.03] transition-transform duration-500"
                      />

                      {/* Smooth contrast scrim */}
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(0,0,0,0.04) 24%, rgba(0,0,0,0.44) 60%, rgba(0,0,0,0.88) 100%)',
                        }}
                      />

                      {/* Overlay Content */}
                      <div className="mref-hero-overlay absolute inset-0 p-4 sm:p-5 flex flex-col justify-end">
                        <div className="flex items-end justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="mref-hero-chip inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold">
                                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                <span>{slide.unggulan ? 'Berita Utama' : slide.kategori}</span>
                              </span>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/35 backdrop-blur-sm text-white/90 text-[10px] font-medium">
                                <Clock className="w-2.5 h-2.5" />
                                {estimateReadMinutes(slide)} mnt baca
                              </span>
                            </div>

                            <h2 className="text-[17px] sm:text-[21px] font-bold leading-[1.2] tracking-tight line-clamp-2 [text-wrap:balance]">
                              {slide.judul}
                            </h2>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium opacity-92 tabular-nums">
                              <span className="inline-flex items-center gap-1">
                                <CalendarDays className="w-3 h-3 shrink-0" />
                                <span>{formatShortDate(slide.tanggal)}</span>
                              </span>
                              <span aria-hidden="true" className="opacity-50">
                                ·
                              </span>
                              <span className="inline-flex items-center gap-1 truncate max-w-[170px] sm:max-w-[240px]">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span className="truncate">{slide.penulis || gugusDepanName}</span>
                              </span>
                            </div>
                          </div>

                          {/* Circular translucent chevron button on active card */}
                          {isActive && (
                            <button
                              type="button"
                              onClick={handleNextSlide}
                              aria-label={total > 1 ? 'Berita utama berikutnya' : 'Baca berita'}
                              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/30 hover:bg-white/45 backdrop-blur-md flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                            >
                              <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-white" strokeWidth={2.5} />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Carousel Pagination Dots */}
              {featuredSlides.length > 1 && (
                <div
                  className="flex items-center justify-center gap-1.5"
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
                        onClick={() => scrollToSlide(idx)}
                        className={`rounded-full transition-all cursor-pointer ${
                          isActive
                            ? 'w-4 h-1.5 bg-[#9b0923]'
                            : 'w-1.5 h-1.5 bg-slate-400/45 hover:bg-slate-400/75'
                        }`}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {/* Mobile/Tablet Upcoming Agendas Horizontal Strip */}
            {safeUpcomingAgendas.length > 0 && (
              <div className="xl:hidden space-y-1.5">
                <div className="flex items-center justify-between px-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider mref-muted">
                    Agenda Terdekat
                  </span>
                  <button
                    type="button"
                    onClick={onOpenAgendaTab}
                    className="text-[11px] font-semibold mref-accent cursor-pointer"
                  >
                    Semua Agenda →
                  </button>
                </div>
                <div className="flex items-stretch gap-2 overflow-x-auto news-no-scrollbar pb-0.5 -mx-1 px-1">
                  {safeUpcomingAgendas.slice(0, 4).map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => onFocusAgenda(ev.id)}
                      className={`${cardClass} px-3 py-2.5 flex items-center gap-2.5 shrink-0 w-[224px] text-left cursor-pointer hover:bg-[#9b0923]/[0.05] transition-colors`}
                    >
                      <div className="w-8 h-8 rounded-[9px] bg-[#9b0923] text-white flex items-center justify-center shrink-0 shadow-[0_2px_8px_-2px_rgba(155,9,35,0.34)]">
                        <CalendarDays className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[12.5px] font-semibold mref-ink truncate">{ev.nama}</div>
                        <div className="text-[10.5px] mref-muted truncate tabular-nums">
                          {formatShortDate(ev.tanggal)}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Secondary News Grouped Inset List (AppleOS / Apple News style) */}
            {listItems.length > 0 && (
              <div>
                <h3 className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider mref-muted">
                  Berita Terbaru
                </h3>
                <div className={cardClass}>
                  {listItems.map((item, idx) => {
                    const CatIcon =
                      CATEGORY_TABS.find((c) => c.id === item.kategori)?.icon ?? Newspaper;
                    return (
                      <React.Fragment key={item.id}>
                        {idx > 0 && (
                          <div className="ml-[108px] sm:ml-[124px] h-px bg-[var(--mref-border-outer)]" />
                        )}
                        <article
                          onClick={() => onOpenArticle(item)}
                          className="group px-3 py-2.5 sm:px-3.5 sm:py-3 flex items-center gap-3 transition-colors hover:bg-[#9b0923]/[0.05] active:bg-[#9b0923]/[0.08] cursor-pointer"
                        >
                          {/* Compact Thumbnail */}
                          <div className="w-[84px] h-[72px] sm:w-[98px] sm:h-[78px] rounded-[12px] overflow-hidden shrink-0 bg-slate-900/10">
                            <EditorialCoverImage
                              src={item.gambar}
                              alt={item.judul}
                              className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                            />
                          </div>

                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center justify-between gap-2 text-[10.5px]">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="inline-flex items-center gap-1 font-semibold mref-accent truncate">
                                  <CatIcon className="w-2.5 h-2.5 shrink-0" />
                                  <span>{item.kategori}</span>
                                </span>
                                {resolveBeritaSumber(item) === 'Ambalan' && (
                                  <span className="text-[10px] font-medium mref-muted truncate">
                                    · {item.ambalan || 'Ambalan'}
                                  </span>
                                )}
                              </div>
                              <span className="mref-muted tabular-nums whitespace-nowrap shrink-0">
                                {formatShortDate(item.tanggal)}
                              </span>
                            </div>

                            <h3 className="text-[13.5px] sm:text-[14px] font-semibold mref-ink leading-[1.28] line-clamp-2 group-hover:mref-accent transition-colors">
                              {item.judul}
                            </h3>

                            <p className="text-[11px] sm:text-[11.5px] mref-muted leading-[1.35] line-clamp-1 sm:line-clamp-2">
                              {item.ringkasan}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenArticle(item);
                            }}
                            aria-label={`Baca ${item.judul}`}
                            className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5 cursor-pointer"
                          >
                            <ArrowRight className="w-4 h-4 mref-muted opacity-60 group-hover:mref-accent group-hover:opacity-100" strokeWidth={2.2} />
                          </button>
                        </article>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Desktop Right Rail: Borderless AppleOS Grouped Sections */}
          <div
            className={`${
              previewViewport === 'desktop' ? 'hidden xl:block xl:col-span-4' : 'hidden'
            } space-y-4 sticky top-6`}
          >
            {/* Agenda Terdekat */}
            <div>
              <div className="px-3 mb-1.5 flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider mref-muted">
                  Agenda Terdekat
                </h3>
                <button
                  type="button"
                  onClick={onOpenAgendaTab}
                  className="text-[11px] font-semibold mref-accent hover:opacity-80 cursor-pointer"
                >
                  Lihat Semua →
                </button>
              </div>
              <section className={cardClass}>
                {safeUpcomingAgendas.length === 0 ? (
                  <p className="px-4 py-4 text-xs mref-muted">Belum ada agenda aktif saat ini.</p>
                ) : (
                  <div>
                    {safeUpcomingAgendas.slice(0, 4).map((ev, idx) => (
                      <React.Fragment key={ev.id}>
                        {idx > 0 && (
                          <div className="ml-[58px] h-px bg-[var(--mref-border-outer)]" />
                        )}
                        <button
                          type="button"
                          onClick={() => onFocusAgenda(ev.id)}
                          className="w-full text-left flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-[#9b0923]/[0.05] active:bg-[#9b0923]/[0.08] cursor-pointer"
                        >
                          <div className="w-8 h-8 rounded-[9px] bg-[#9b0923] text-white flex items-center justify-center shrink-0 shadow-[0_2px_8px_-2px_rgba(155,9,35,0.34)]">
                            <CalendarDays className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-semibold mref-ink truncate">
                              {ev.nama}
                            </div>
                            <div className="text-[11px] mref-muted truncate tabular-nums">
                              {formatShortDate(ev.tanggal)} · {ev.terdaftar ?? 0}/{ev.kuota ?? 0}
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 mref-muted opacity-55 shrink-0" strokeWidth={2.2} />
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Misi Poin Aktif */}
            <div>
              <div className="px-3 mb-1.5 flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider mref-muted">
                  Misi Poin Aktif
                </h3>
                {onOpenLeaderboardTab && (
                  <button
                    type="button"
                    onClick={onOpenLeaderboardTab}
                    className="text-[11px] font-semibold mref-accent hover:opacity-80 cursor-pointer"
                  >
                    Peringkat →
                  </button>
                )}
              </div>
              <section className={cardClass}>
                <div className="grid grid-cols-2 divide-x divide-[var(--mref-border-outer)] tabular-nums">
                  <div className="px-3.5 py-3">
                    <div className="text-[11px] mref-muted">Total Poin</div>
                    <div className="text-[20px] font-bold mref-accent mt-0.5 leading-tight">
                      {userTotalPoints.toLocaleString('id-ID')}
                    </div>
                  </div>
                  <div className="px-3.5 py-3">
                    <div className="text-[11px] mref-muted">Streak Harian</div>
                    <div className="text-[20px] font-bold mref-ink mt-0.5 leading-tight inline-flex items-center gap-1">
                      <Flame className="w-4 h-4 text-amber-500" />
                      <span>{dailyStreak}h</span>
                    </div>
                  </div>
                </div>
                <div className="h-px bg-[var(--mref-border-outer)]" />
                <div className="divide-y divide-[var(--mref-border-outer)] text-[11.5px] mref-muted">
                  <div className="px-3.5 py-2 flex items-center justify-between">
                    <span>Berita dibaca</span>
                    <span className="font-semibold mref-ink tabular-nums">
                      {readBeritaCount} (+{ACTIVITY_POINT_RULES.READ_BERITA}/berita)
                    </span>
                  </div>
                  <div className="px-3.5 py-2 flex items-center justify-between">
                    <span>Total berita tayang</span>
                    <span className="font-semibold mref-ink tabular-nums">{safeNewsItems.length} artikel</span>
                  </div>
                </div>
              </section>
            </div>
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

      {/* Professional Website Footer */}
      <footer className="mt-16 pt-8 pb-10 border-t border-[var(--mref-hairline)] bg-[var(--mref-surface)] [backdrop-filter:var(--mref-glass-blur)] rounded-t-[24px] px-6 sm:px-10 text-xs mref-muted space-y-6 no-print">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3 md:col-span-1.5">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#800020] to-[#4C0519] text-white flex items-center justify-center font-extrabold text-sm shadow-sm">
                SP
              </span>
              <span className="font-extrabold text-sm mref-ink tracking-tight">
                SIPRAM {gugusDepanName || 'DKR Selaawi'}
              </span>
            </div>
            <p className="text-[11.5px] leading-relaxed mref-muted">
              Platform resmi manajemen kepramukaan terpadu untuk Kwartir Ranting dan Ambalan binaan.
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="font-bold text-[12px] mref-ink uppercase tracking-wider">Navigasi Cepat</div>
            <ul className="space-y-1.5 text-[11.5px]">
              <li>
                <button type="button" onClick={() => onOpenAgendaTab()} className="hover:mref-ink transition-colors cursor-pointer">
                  Agenda Kegiatan
                </button>
              </li>
              {onOpenLeaderboardTab && (
                <li>
                  <button type="button" onClick={() => onOpenLeaderboardTab()} className="hover:mref-ink transition-colors cursor-pointer">
                    Leaderboard &amp; Poin
                  </button>
                </li>
              )}
              {onOpenDirectory && (
                <li>
                  <button type="button" onClick={() => onOpenDirectory()} className="hover:mref-ink transition-colors cursor-pointer">
                    Direktori Anggota
                  </button>
                </li>
              )}
            </ul>
          </div>

          <div className="space-y-2.5">
            <div className="font-bold text-[12px] mref-ink uppercase tracking-wider">Layanan Satuan</div>
            <ul className="space-y-1.5 text-[11.5px]">
              <li>
                <span className="mref-muted">Penerbitan Berita Ambalan</span>
              </li>
              <li>
                <span className="mref-muted">Absensi &amp; Cek-In QR</span>
              </li>
              <li>
                <span className="mref-muted">KTA Digital &amp; SKK/SKG</span>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <div className="font-bold text-[12px] mref-ink uppercase tracking-wider">Wilayah Binaan</div>
            <p className="text-[11.5px] leading-relaxed mref-muted">
              Dewan Kerja Ranting (DKR) Selaawi · Kwartir Cabang Garut, Jawa Barat.
            </p>
          </div>
        </div>

        <div className="pt-6 border-t border-[var(--mref-hairline)] flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] mref-muted">
          <div>
            &copy; {new Date().getFullYear()} SIPRAM &middot; Hak Cipta Dilindungi Undang-Undang.
          </div>
          <div className="flex items-center gap-4">
            <span className="hover:mref-ink transition-colors cursor-pointer">Privasi</span>
            <span className="hover:mref-ink transition-colors cursor-pointer">Ketentuan Layanan</span>
            <span className="hover:mref-ink transition-colors cursor-pointer">Bantuan</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
