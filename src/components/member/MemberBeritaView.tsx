import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  CalendarDays,
  ChevronRight,
  Flame,
  MapPin,
  Megaphone,
  Newspaper,
  Search,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { Agenda, BeritaItem, BeritaKategori } from '../../types/sipramuka';
import { EditorialCoverImage } from '../shared/EditorialChrome';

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
  onOpenArticle: (article: BeritaItem) => void;
  onShareArticle: (article: BeritaItem) => void;
  onFocusAgenda: (agendaId: number) => void;
  onOpenAgendaTab: () => void;
  headerRight?: React.ReactNode;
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

function formatShortDate(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return isoDate;
  }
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
  onOpenArticle,
  onFocusAgenda,
  onOpenAgendaTab,
  headerRight,
}) => {
  const [slideIndex, setSlideIndex] = useState(0);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  // Featured carousel slides (up to 3 top stories from filtered list)
  const featuredSlides = filteredNews.slice(0, Math.min(3, filteredNews.length));
  const safeSlideIndex =
    featuredSlides.length > 0 ? slideIndex % featuredSlides.length : 0;
  const activeHero = featuredSlides[safeSlideIndex] ?? null;

  // Remaining news cards below hero
  const listItems =
    filteredNews.length > 1
      ? filteredNews.filter((item) => !activeHero || item.id !== activeHero.id)
      : [];

  useEffect(() => {
    setSlideIndex(0);
  }, [selectedCategory, search]);

  const handleNextSlide = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (featuredSlides.length <= 1) {
      if (activeHero) onOpenArticle(activeHero);
      return;
    }
    setSlideIndex((curr) => (curr + 1) % featuredSlides.length);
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
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer ${
                active ? 'mref-pill-active' : 'mref-pill'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{cat.label}</span>
            </button>
          );
        })}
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
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 xl:gap-6 items-start">
          {/* Primary Feed Column */}
          <div className="xl:col-span-8 space-y-4 min-w-0">
            {/* Hero Featured Story Card (matches reference Screen 1) */}
            <div className="space-y-3">
              <article
                onClick={() => onOpenArticle(activeHero)}
                className="group relative rounded-[24px] overflow-hidden aspect-[16/11.5] sm:aspect-[16/9] lg:aspect-[16/8.6] cursor-pointer"
                style={{
                  boxShadow:
                    '0 14px 30px -12px rgba(24, 8, 14, 0.28), 0 4px 10px -4px rgba(24, 8, 14, 0.12)',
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
                      'linear-gradient(180deg, rgba(16,6,10,0.04) 24%, rgba(16,6,10,0.44) 60%, rgba(12,4,8,0.88) 100%)',
                  }}
                />

                {/* Overlay Content */}
                <div className="mref-hero-overlay absolute inset-0 p-4 sm:p-6 flex flex-col justify-end">
                  <div className="flex items-end justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-2">
                      <span className="mref-hero-chip inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-white" />
                        <span>{activeHero.unggulan ? 'Berita Utama' : activeHero.kategori}</span>
                      </span>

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
                            : 'w-2 h-2 bg-[#cbbdc2] hover:bg-[#a9949b]'
                        }`}
                      />
                    );
                  })}
                </div>
              )}
            </div>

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

                      {/* Text content */}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[10.5px]">
                          <span className="mref-cat-chip inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold truncate">
                            <CatIcon className="w-2.5 h-2.5 shrink-0" />
                            <span>{item.kategori}</span>
                          </span>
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
          <div className="hidden xl:block xl:col-span-4 space-y-4 sticky top-6">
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

              {upcomingAgendas.length === 0 ? (
                <p className="text-xs mref-muted">Belum ada agenda aktif saat ini.</p>
              ) : (
                <div className="space-y-2.5">
                  {upcomingAgendas.slice(0, 4).map((ev) => (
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
                          {ev.tanggal} · {ev.terdaftar}/{ev.kuota}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 mref-accent shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="mref-card rounded-3xl p-5 space-y-3">
              <div className="text-sm font-extrabold mref-ink">Statistik Berita</div>
              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="rounded-2xl mref-surface-muted p-3">
                  <div className="text-[11px] mref-muted">Total Tayang</div>
                  <div className="text-xl font-extrabold mref-ink mt-0.5">{newsItems.length}</div>
                </div>
                <div className="rounded-2xl mref-surface-muted p-3">
                  <div className="text-[11px] mref-muted">Berita Utama</div>
                  <div className="text-xl font-extrabold mref-accent mt-0.5">
                    {newsItems.filter((n) => n.unggulan).length}
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
