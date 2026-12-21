import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Building2,
  CalendarDays,
  ChevronRight,
  Clock,
  Flame,
  Mail,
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
import type { InstallPlatform } from '../../hooks/usePWAInstall';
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
  onOpenDownloadApp?: (platform: InstallPlatform) => void;
  contactEmail?: string;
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
  onOpenDownloadApp,
  contactEmail,
  onNotify,
  headerRight,
  previewViewport = 'desktop',
}) => {
  const [slideIndex, setSlideIndex] = useState(0);
  const slideIndexRef = useRef(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLElement | null>>([]);
  const rafTransformRef = useRef<number | null>(null);
  const scrollSettleTimerRef = useRef<number | null>(null);
  const isJumpingRef = useRef(false);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScrollLeft: 0, moved: false });
  const suppressClickRef = useRef(false);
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
  const slideCount = featuredSlides.length;
  const hasLoop = slideCount > 1;
  // Cloned edge slides so both previous & next cards peek seamlessly even on the first/last story
  const carouselSlides = hasLoop
    ? [featuredSlides[slideCount - 1], ...featuredSlides, featuredSlides[0]]
    : featuredSlides;

  const safeSlideIndex = slideCount > 0 ? slideIndex % slideCount : 0;
  const activeHero = featuredSlides[safeSlideIndex] ?? null;

  // Remaining news cards below hero
  const listItems =
    visibleNews.length > 1
      ? visibleNews.filter((item) => !activeHero || item.id !== activeHero.id)
      : [];

  const getCenteredScrollLeft = (container: HTMLDivElement, el: HTMLElement) =>
    el.offsetLeft + el.offsetWidth / 2 - container.clientWidth / 2;

  const applyCardTransforms = () => {
    const container = carouselRef.current;
    if (!container) return;
    if (!hasLoop) {
      const only = slideRefs.current[0];
      if (only) {
        only.style.transform = 'scale(1)';
        only.style.opacity = '1';
        only.style.zIndex = '20';
      }
      return;
    }

    const containerCenter = container.scrollLeft + container.clientWidth / 2;
    let closestDomIdx = 1;
    let minDiff = Number.POSITIVE_INFINITY;

    slideRefs.current.forEach((el, domIdx) => {
      if (!el) return;
      const elCenter = el.offsetLeft + el.offsetWidth / 2;
      const diff = Math.abs(elCenter - containerCenter);
      if (diff < minDiff) {
        minDiff = diff;
        closestDomIdx = domIdx;
      }

      const step = Math.max(1, el.offsetWidth * 0.92);
      const t = Math.min(1, diff / step);
      // Smoothstep easing for buttery organic zoom transition
      const eased = t * t * (3 - 2 * t);
      const scale = 1 - eased * 0.12; // center 1.00 -> peek 0.88
      const opacity = 1 - eased * 0.3; // center 1.00 -> peek 0.70
      const translateY = eased * 2; // subtle vertical settle for side cards
      // Compensate for the empty margin created by scale-down so side cards sit snug (~10-14px visual gap)
      const directionToCenter = elCenter < containerCenter ? 1 : -1;
      const pullX = directionToCenter * eased * el.offsetWidth * 0.046;

      el.style.transform = `translate3d(${pullX.toFixed(2)}px, ${translateY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      el.style.opacity = opacity.toFixed(3);
      el.style.zIndex = t < 0.35 ? '20' : '10';
    });

    const mappedRealIdx =
      closestDomIdx === 0
        ? slideCount - 1
        : closestDomIdx === slideCount + 1
          ? 0
          : closestDomIdx - 1;

    if (mappedRealIdx !== slideIndexRef.current && mappedRealIdx >= 0 && mappedRealIdx < slideCount) {
      slideIndexRef.current = mappedRealIdx;
      setSlideIndex(mappedRealIdx);
    }

    return closestDomIdx;
  };

  const scheduleTransformUpdate = () => {
    if (rafTransformRef.current !== null) return;
    rafTransformRef.current = window.requestAnimationFrame(() => {
      rafTransformRef.current = null;
      applyCardTransforms();
    });
  };

  const jumpSilentlyToDomIndex = (domIdx: number) => {
    const container = carouselRef.current;
    const el = slideRefs.current[domIdx];
    if (!container || !el) return;
    isJumpingRef.current = true;
    const prevSnap = container.style.scrollSnapType;
    const prevBehavior = container.style.scrollBehavior;
    container.style.scrollSnapType = 'none';
    container.style.scrollBehavior = 'auto';
    container.scrollLeft = getCenteredScrollLeft(container, el);
    applyCardTransforms();
    window.requestAnimationFrame(() => {
      container.style.scrollSnapType = prevSnap;
      container.style.scrollBehavior = prevBehavior;
      isJumpingRef.current = false;
    });
  };

  const scrollToDomIndex = (domIdx: number, behavior: ScrollBehavior = 'smooth') => {
    const container = carouselRef.current;
    const el = slideRefs.current[domIdx];
    if (!container || !el) return;
    container.scrollTo({
      left: getCenteredScrollLeft(container, el),
      behavior,
    });
  };

  const scrollToSlide = (targetIdx: number, behavior: ScrollBehavior = 'smooth') => {
    if (slideCount === 0) return;
    const normalized = (targetIdx + slideCount) % slideCount;
    slideIndexRef.current = normalized;
    setSlideIndex(normalized);
    if (!hasLoop) return;
    scrollToDomIndex(normalized + 1, behavior);
  };

  // Initial centering on real slide 0 (DOM index 1) and whenever filters/list change
  useEffect(() => {
    slideRefs.current = slideRefs.current.slice(0, carouselSlides.length);
    slideIndexRef.current = 0;
    setSlideIndex(0);
    if (!hasLoop) {
      applyCardTransforms();
      return;
    }
    const id = window.requestAnimationFrame(() => {
      jumpSilentlyToDomIndex(1);
    });
    return () => window.cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory, search, sumberFilter, slideCount, previewViewport]);

  // Keep transforms centered on container resize
  useEffect(() => {
    const container = carouselRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (hasLoop && !dragStateRef.current.active) {
        jumpSilentlyToDomIndex(slideIndexRef.current + 1);
      } else {
        applyCardTransforms();
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasLoop, slideCount]);

  // Cleanup animation frames & timers
  useEffect(() => {
    return () => {
      if (rafTransformRef.current !== null) window.cancelAnimationFrame(rafTransformRef.current);
      if (scrollSettleTimerRef.current !== null) window.clearTimeout(scrollSettleTimerRef.current);
    };
  }, []);

  // Gentle auto-advance across real slides (loops smoothly through right clone)
  useEffect(() => {
    if (heroPaused || !hasLoop) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      if (dragStateRef.current.active) return;
      const nextDomIdx = slideIndexRef.current + 2; // +1 for clone offset, +1 for next
      scrollToDomIndex(nextDomIdx, 'smooth');
    }, 6500);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroPaused, hasLoop, slideCount]);

  const handleNextSlide = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!hasLoop) {
      if (activeHero) onOpenArticle(activeHero);
      return;
    }
    scrollToDomIndex(slideIndexRef.current + 2, 'smooth');
  };

  const handleCarouselScroll = () => {
    if (isJumpingRef.current || !hasLoop) return;
    scheduleTransformUpdate();

    if (scrollSettleTimerRef.current !== null) {
      window.clearTimeout(scrollSettleTimerRef.current);
    }
    scrollSettleTimerRef.current = window.setTimeout(() => {
      if (dragStateRef.current.active || isJumpingRef.current) return;
      const closestDomIdx = applyCardTransforms();
      if (closestDomIdx === 0) {
        jumpSilentlyToDomIndex(slideCount);
      } else if (closestDomIdx === slideCount + 1) {
        jumpSilentlyToDomIndex(1);
      }
    }, 150);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hasLoop || e.pointerType === 'touch') return; // let touch use native momentum scroll
    const container = carouselRef.current;
    if (!container) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: container.scrollLeft,
      moved: false,
    };
    setHeroPaused(true);
    container.style.scrollSnapType = 'none';
    container.style.cursor = 'grabbing';
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const container = carouselRef.current;
    if (!container) return;
    const dx = e.clientX - dragStateRef.current.startX;
    if (Math.abs(dx) > 6) {
      dragStateRef.current.moved = true;
    }
    container.scrollLeft = dragStateRef.current.startScrollLeft - dx;
    scheduleTransformUpdate();
  };

  const finishPointerDrag = () => {
    if (!dragStateRef.current.active) return;
    const container = carouselRef.current;
    const didMove = dragStateRef.current.moved;
    dragStateRef.current.active = false;
    setHeroPaused(false);
    if (didMove) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
    }
    if (!container) return;
    container.style.cursor = '';

    // Snap smoothly to nearest card center
    const containerCenter = container.scrollLeft + container.clientWidth / 2;
    let closestDomIdx = 1;
    let minDiff = Number.POSITIVE_INFINITY;
    slideRefs.current.forEach((el, domIdx) => {
      if (!el) return;
      const diff = Math.abs(el.offsetLeft + el.offsetWidth / 2 - containerCenter);
      if (diff < minDiff) {
        minDiff = diff;
        closestDomIdx = domIdx;
      }
    });
    container.style.scrollSnapType = '';
    scrollToDomIndex(closestDomIdx, 'smooth');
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
            {/* Hero Featured Story Centered Peek Carousel (previous & next cards peek & scale smoothly) */}
            <div className="space-y-2">
              <div
                ref={carouselRef}
                onScroll={handleCarouselScroll}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishPointerDrag}
                onPointerCancel={finishPointerDrag}
                onPointerLeave={finishPointerDrag}
                onMouseEnter={() => setHeroPaused(true)}
                onMouseLeave={() => setHeroPaused(false)}
                onTouchStart={() => setHeroPaused(true)}
                onTouchEnd={() => setHeroPaused(false)}
                className={`relative flex items-center overflow-x-auto snap-x snap-mandatory news-no-scrollbar py-2 select-none ${
                  hasLoop ? 'gap-0 px-[7%] sm:px-[9%] lg:px-[11%] cursor-grab' : 'px-0'
                }`}
                style={{ WebkitOverflowScrolling: 'touch' }}
              >
                {carouselSlides.map((slide, domIdx) => {
                  const isClone = hasLoop && (domIdx === 0 || domIdx === slideCount + 1);
                  const realIdx = hasLoop
                    ? domIdx === 0
                      ? slideCount - 1
                      : domIdx === slideCount + 1
                        ? 0
                        : domIdx - 1
                    : 0;
                  const isActive = realIdx === safeSlideIndex && !isClone;

                  return (
                    <article
                      key={`${slide.id}-${domIdx}`}
                      ref={(el) => {
                        slideRefs.current[domIdx] = el;
                      }}
                      aria-hidden={isClone || undefined}
                      onClick={() => {
                        if (suppressClickRef.current) return;
                        if (isActive || !hasLoop) {
                          onOpenArticle(slide);
                        } else {
                          scrollToDomIndex(domIdx, 'smooth');
                        }
                      }}
                      className={`group relative rounded-[20px] overflow-hidden shrink-0 snap-center aspect-[16/11] sm:aspect-[16/9] lg:aspect-[16/8.6] cursor-pointer will-change-transform origin-center ${
                        hasLoop ? 'w-[86%] sm:w-[82%] lg:w-[78%]' : 'w-full'
                      } ${
                        isActive
                          ? 'shadow-[0_18px_36px_-14px_rgba(0,0,0,0.42),0_4px_12px_-4px_rgba(0,0,0,0.18)]'
                          : 'shadow-[0_10px_24px_-14px_rgba(0,0,0,0.28)]'
                      }`}
                    >
                      <EditorialCoverImage
                        src={slide.gambar}
                        alt={slide.judul}
                        fallbackLabel={slide.judul}
                        className="w-full h-full object-cover select-none pointer-events-none group-hover:scale-[1.03] transition-transform duration-500"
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
                              aria-label={hasLoop ? 'Berita utama berikutnya' : 'Baca berita'}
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

      {/* Compact Full-Bleed Footer */}
      <footer
        className={`mt-10 pt-5 relative left-1/2 -translate-x-1/2 w-[100cqw] border-t border-[var(--mref-hairline)] bg-[var(--mref-surface)] [backdrop-filter:var(--mref-glass-blur)] [-webkit-backdrop-filter:var(--mref-glass-blur)] text-xs mref-muted no-print ${
          previewViewport === 'desktop'
            ? '-mb-[calc(7rem+env(safe-area-inset-bottom,0px))] lg:-mb-10 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] lg:pb-4'
            : '-mb-[calc(7rem+env(safe-area-inset-bottom,0px))] pb-[calc(6rem+env(safe-area-inset-bottom,0px))]'
        }`}
      >
        <div className="w-full max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 space-y-3.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Brand & Quick Links */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#800020] to-[#4C0519] text-white flex items-center justify-center font-extrabold text-[11px] shadow-sm shrink-0">
                  SP
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="font-bold text-[12.5px] mref-ink truncate">
                    SIPRAM {gugusDepanName || 'DKR Selaawi'}
                  </div>
                  <div className="text-[10.5px] mref-muted truncate">
                    DKR Selaawi · Kwarcab Garut, Jawa Barat
                  </div>
                </div>
              </div>

              <nav
                aria-label="Navigasi footer"
                className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11.5px] sm:pl-4 sm:border-l sm:border-[var(--mref-hairline)]"
              >
                <button
                  type="button"
                  onClick={() => onOpenAgendaTab()}
                  className="hover:mref-ink transition-colors cursor-pointer"
                >
                  Agenda
                </button>
                {onOpenLeaderboardTab && (
                  <button
                    type="button"
                    onClick={() => onOpenLeaderboardTab()}
                    className="hover:mref-ink transition-colors cursor-pointer"
                  >
                    Leaderboard
                  </button>
                )}
                {onOpenDirectory && (
                  <button
                    type="button"
                    onClick={() => onOpenDirectory()}
                    className="hover:mref-ink transition-colors cursor-pointer"
                  >
                    Direktori
                  </button>
                )}
              </nav>
            </div>

            {/* OS Download Icons & Social Media Icons */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              {/* Unduh Aplikasi (OS Icons) */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider mref-muted mr-0.5">
                  Unduh
                </span>
                {(
                  [
                    {
                      id: 'android' as InstallPlatform,
                      label: 'Unduh untuk Android',
                      icon: (
                        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
                          <path d="M16.6 5.6l1.4-2.4a.5.5 0 00-.86-.5l-1.43 2.46a8.6 8.6 0 00-7.42 0L6.86 2.7a.5.5 0 00-.86.5l1.4 2.4A7.63 7.63 0 004 12h16a7.63 7.63 0 00-3.4-6.4zM9.2 9.8a.9.9 0 110-1.8.9.9 0 010 1.8zm5.6 0a.9.9 0 110-1.8.9.9 0 010 1.8zM5 13.2v5.3A1.5 1.5 0 006.5 20H8v2.2a1.3 1.3 0 002.6 0V20h2.8v2.2a1.3 1.3 0 002.6 0V20h1.5a1.5 1.5 0 001.5-1.5v-5.3H5zm-2.3 0A1.3 1.3 0 001.4 14.5v4a1.3 1.3 0 002.6 0v-4a1.3 1.3 0 00-1.3-1.3zm18.6 0A1.3 1.3 0 0020 14.5v4a1.3 1.3 0 002.6 0v-4a1.3 1.3 0 00-1.3-1.3z" />
                        </svg>
                      ),
                    },
                    {
                      id: 'ios' as InstallPlatform,
                      label: 'Unduh untuk iOS',
                      icon: (
                        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
                          <path d="M16.36 12.82c-.02-2.25 1.84-3.34 1.92-3.39-1.05-1.53-2.68-1.74-3.25-1.76-1.37-.14-2.69.81-3.39.81-.7 0-1.78-.79-2.93-.77-1.5.02-2.89.88-3.66 2.23-1.57 2.72-.4 6.74 1.12 8.94.75 1.08 1.63 2.29 2.79 2.25 1.13-.05 1.56-.73 2.92-.73 1.36 0 1.75.73 2.93.71 1.22-.02 1.98-1.1 2.72-2.18.86-1.26 1.21-2.48 1.23-2.54-.03-.01-2.38-.92-2.4-3.57zM14.12 6.23c.62-.76 1.04-1.81.92-2.86-.89.04-1.97.59-2.61 1.35-.57.66-1.07 1.73-.94 2.75.99.08 2.01-.49 2.63-1.24z" />
                        </svg>
                      ),
                    },
                    {
                      id: 'windows' as InstallPlatform,
                      label: 'Unduh untuk Windows',
                      icon: (
                        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
                          <path d="M3 4.5L11.2 3.3V11.3H3V4.5ZM12.3 3.1L21 1.8V11.3H12.3V3.1ZM3 12.4H11.2V20.5L3 19.3V12.4ZM12.3 12.4H21V22L12.3 20.7V12.4Z" />
                        </svg>
                      ),
                    },
                    {
                      id: 'macos' as InstallPlatform,
                      label: 'Unduh untuk macOS',
                      icon: (
                        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" aria-hidden="true">
                          <rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" strokeWidth="1.9" />
                          <path d="M12.6 3.2c-1.3 3.4-1.7 6.5-1.4 9.8h2.1c-.1 2.7.3 5.2 1.1 7.8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                          <circle cx="8" cy="9.2" r="1.2" fill="currentColor" />
                          <circle cx="16.2" cy="9.2" r="1.2" fill="currentColor" />
                          <path d="M7.3 14.7c1.4 1.7 3.1 2.4 4.8 2.4s3.4-.7 4.8-2.4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                        </svg>
                      ),
                    },
                  ]
                ).map((os) => (
                  <button
                    key={os.id}
                    type="button"
                    aria-label={os.label}
                    title={os.label}
                    onClick={() => {
                      if (onOpenDownloadApp) {
                        onOpenDownloadApp(os.id);
                      } else {
                        onNotify?.(`Pilih menu Unduh Aplikasi untuk memasang versi ${os.id.toUpperCase()}.`, 'info');
                      }
                    }}
                    className="w-8 h-8 rounded-lg border border-[var(--mref-hairline)] flex items-center justify-center mref-muted hover:mref-ink hover:border-[#9b0923]/50 hover:bg-[#9b0923]/10 transition-colors cursor-pointer"
                  >
                    {os.icon}
                  </button>
                ))}
              </div>

              <span className="hidden sm:block h-4 w-px bg-[var(--mref-hairline)]" aria-hidden="true" />

              {/* Media Sosial Icons */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Instagram"
                  title="Instagram"
                  onClick={() => onNotify?.('Tautan Instagram resmi DKR Selaawi belum diatur oleh admin.', 'info')}
                  className="w-8 h-8 rounded-lg border border-[var(--mref-hairline)] flex items-center justify-center mref-muted hover:mref-ink hover:border-[#9b0923]/50 hover:bg-[#9b0923]/10 transition-colors cursor-pointer"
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
                  onClick={() => onNotify?.('Tautan YouTube resmi DKR Selaawi belum diatur oleh admin.', 'info')}
                  className="w-8 h-8 rounded-lg border border-[var(--mref-hairline)] flex items-center justify-center mref-muted hover:mref-ink hover:border-[#9b0923]/50 hover:bg-[#9b0923]/10 transition-colors cursor-pointer"
                >
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
                    <path d="M21.58 7.19a2.75 2.75 0 00-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46a2.75 2.75 0 00-1.94 1.95A28.9 28.9 0 002 12a28.9 28.9 0 00.42 4.81 2.75 2.75 0 001.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 001.94-1.95A28.9 28.9 0 0022 12a28.9 28.9 0 00-.42-4.81zM10 15.1V8.9l5.2 3.1-5.2 3.1z" />
                  </svg>
                </button>

                <button
                  type="button"
                  aria-label="TikTok"
                  title="TikTok"
                  onClick={() => onNotify?.('Tautan TikTok resmi DKR Selaawi belum diatur oleh admin.', 'info')}
                  className="w-8 h-8 rounded-lg border border-[var(--mref-hairline)] flex items-center justify-center mref-muted hover:mref-ink hover:border-[#9b0923]/50 hover:bg-[#9b0923]/10 transition-colors cursor-pointer"
                >
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
                    <path d="M16.6 5.82A4.28 4.28 0 0115.54 3h-3.09v12.4a2.59 2.59 0 01-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 004.3 1.38V7.3s-1.88.09-3.24-1.48z" />
                  </svg>
                </button>

                <button
                  type="button"
                  aria-label="Facebook"
                  title="Facebook"
                  onClick={() => onNotify?.('Tautan Facebook resmi DKR Selaawi belum diatur oleh admin.', 'info')}
                  className="w-8 h-8 rounded-lg border border-[var(--mref-hairline)] flex items-center justify-center mref-muted hover:mref-ink hover:border-[#9b0923]/50 hover:bg-[#9b0923]/10 transition-colors cursor-pointer"
                >
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
                    <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
                  </svg>
                </button>

                <a
                  href={`mailto:${(contactEmail || 'admin.dkrselaawi@gmail.com').trim()}`}
                  aria-label="Email"
                  title={`Email: ${(contactEmail || 'admin.dkrselaawi@gmail.com').trim()}`}
                  className="w-8 h-8 rounded-lg border border-[var(--mref-hairline)] flex items-center justify-center mref-muted hover:mref-ink hover:border-[#9b0923]/50 hover:bg-[#9b0923]/10 transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--mref-hairline)] flex flex-col sm:flex-row items-center justify-between gap-2 text-[10.5px] mref-muted">
            <div>
              &copy; {new Date().getFullYear()} SIPRAM &middot; Hak Cipta Dilindungi Undang-Undang.
            </div>
            <div className="flex items-center gap-3.5">
              <span className="hover:mref-ink transition-colors cursor-pointer">Privasi</span>
              <span className="hover:mref-ink transition-colors cursor-pointer">Ketentuan</span>
              <span className="hover:mref-ink transition-colors cursor-pointer">Bantuan</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
