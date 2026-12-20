import React, { useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  CalendarDays,
  ChevronRight,
  Flame,
  MapPin,
  Megaphone,
  Newspaper,
  Trophy,
  Users,
} from 'lucide-react';
import { BeritaItem, BeritaKategori } from '../../types/sipramuka';
import { EditorialCoverImage, EditorialSearchInput } from './EditorialChrome';

const CATEGORY_ITEMS: Array<{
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

interface BeritaSectionProps {
  selectedCategory: 'Semua' | BeritaKategori;
  onSelectCategory: (cat: 'Semua' | BeritaKategori) => void;
  kategoriCounts: Record<BeritaKategori, number>;
  heroBerita: BeritaItem | null;
  secondaryBerita: BeritaItem[];
  subtitle: string;
  headerActions?: React.ReactNode;
  topBanner?: React.ReactNode;
  mobileSearch?: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
  };
  emptyDescription: string;
  onOpenArticle?: (article: BeritaItem) => void;
  renderHeroFooter: (article: BeritaItem) => React.ReactNode;
  renderSecondaryFooter: (article: BeritaItem) => React.ReactNode;
}

export const BeritaSection: React.FC<BeritaSectionProps> = ({
  selectedCategory,
  onSelectCategory,
  kategoriCounts,
  heroBerita,
  secondaryBerita,
  subtitle,
  headerActions,
  topBanner,
  mobileSearch,
  emptyDescription,
  onOpenArticle,
  renderHeroFooter,
  renderSecondaryFooter,
}) => {
  const [slideIndex, setSlideIndex] = useState(0);
  const allSlides = heroBerita
    ? [heroBerita, ...secondaryBerita].slice(0, 3)
    : [];
  const safeSlide = allSlides.length > 0 ? slideIndex % allSlides.length : 0;
  const activeHero = allSlides[safeSlide] ?? heroBerita;
  const listItems = activeHero
    ? [heroBerita, ...secondaryBerita].filter(
        (item): item is BeritaItem => Boolean(item && item.id !== activeHero.id)
      )
    : secondaryBerita;
  const clickableCard = Boolean(onOpenArticle);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header matching reference Screen 1 */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-0.5">
        <div className="min-w-0">
          <h2 className="text-[28px] sm:text-3xl font-extrabold tracking-tight mref-ink leading-none">
            Berita
          </h2>
          <p className="text-xs mref-muted mt-1 tabular-nums">{subtitle}</p>
        </div>
        {headerActions}
      </div>

      {/* Category Filter Pills with icons (reference Screen 1) */}
      <div className="flex items-center gap-2 overflow-x-auto news-no-scrollbar pb-1 -mx-1 px-1">
        {CATEGORY_ITEMS.map((cat) => {
          const Icon = cat.icon;
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                onSelectCategory(cat.id);
                setSlideIndex(0);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer ${
                active ? 'mref-pill-active' : 'mref-pill'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{cat.label}</span>
              {cat.id !== 'Semua' && (
                <span className="opacity-65 tabular-nums text-[10.5px]">
                  {kategoriCounts[cat.id]}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Optional Mobile Search */}
      {mobileSearch && (
        <EditorialSearchInput
          value={mobileSearch.value}
          onChange={mobileSearch.onChange}
          placeholder={mobileSearch.placeholder || 'Cari judul berita atau penulis...'}
          className="md:hidden"
        />
      )}

      {/* Optional Live Banner */}
      {topBanner}

      {/* News Content */}
      {!activeHero ? (
        <div className="mref-card rounded-[20px] p-10 text-center space-y-2.5">
          <Newspaper className="w-9 h-9 mx-auto mref-muted opacity-70" />
          <div className="text-sm font-extrabold mref-ink">Tidak ada berita yang sesuai</div>
          <p className="text-xs mref-muted max-w-sm mx-auto">{emptyDescription}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* HERO FEATURED STORY CARD (matches reference Screen 1) */}
          <div className="space-y-2.5">
            <article
              onClick={onOpenArticle ? () => onOpenArticle(activeHero) : undefined}
              className={`group mref-card rounded-[20px] overflow-hidden flex flex-col ${
                clickableCard ? 'cursor-pointer' : ''
              }`}
            >
              <div className="relative aspect-[16/11] sm:aspect-[16/9] lg:aspect-[21/10] overflow-hidden bg-slate-900/10">
                <EditorialCoverImage
                  src={activeHero.gambar}
                  alt={activeHero.judul}
                  fallbackLabel={activeHero.judul}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(16,6,10,0.04) 24%, rgba(16,6,10,0.44) 60%, rgba(12,4,8,0.88) 100%)',
                  }}
                />
                <div className="mref-hero-overlay absolute inset-0 p-4 sm:p-6 flex flex-col justify-end">
                  <div className="flex items-end justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-2">
                      <span className="mref-hero-chip inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-white" />
                        <span>{activeHero.unggulan ? 'Berita Utama' : activeHero.kategori}</span>
                      </span>
                      <h3 className="text-[19px] sm:text-2xl lg:text-[26px] font-extrabold tracking-tight leading-[1.2] line-clamp-2 [text-wrap:balance]">
                        {activeHero.judul}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs font-medium opacity-92 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                          <span>{formatShortDate(activeHero.tanggal)}</span>
                        </span>
                        <span aria-hidden="true" className="opacity-55">|</span>
                        <span className="inline-flex items-center gap-1 truncate max-w-[200px]">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{activeHero.penulis}</span>
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (allSlides.length > 1) {
                          setSlideIndex((prev) => (prev + 1) % allSlides.length);
                        } else if (onOpenArticle) {
                          onOpenArticle(activeHero);
                        }
                      }}
                      aria-label={allSlides.length > 1 ? 'Berita utama berikutnya' : 'Baca berita'}
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/30 hover:bg-white/45 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5 text-white" strokeWidth={2.5} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="px-4 sm:px-5 py-3 border-t mref-hairline flex flex-wrap items-center justify-between gap-2">
                {renderHeroFooter(activeHero)}
              </div>
            </article>

            {allSlides.length > 1 && (
              <div className="flex items-center justify-center gap-2 pt-0.5">
                {allSlides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => setSlideIndex(idx)}
                    className={`rounded-full transition-all cursor-pointer ${
                      idx === safeSlide
                        ? 'w-2.5 h-2.5 bg-[#9b0923] shadow-sm'
                        : 'w-2 h-2 bg-[#cbbdc2] hover:bg-[#a9949b]'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* SECONDARY NEWS CARDS (matches reference Screen 1) */}
          {listItems.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-1 gap-3">
              {listItems.map((item) => {
                const CatIcon =
                  CATEGORY_ITEMS.find((c) => c.id === item.kategori)?.icon ?? Newspaper;
                return (
                  <article
                    key={item.id}
                    onClick={onOpenArticle ? () => onOpenArticle(item) : undefined}
                    className={`group mref-card-interactive rounded-[20px] p-2.5 sm:p-3 flex flex-col gap-2.5 ${
                      clickableCard ? 'cursor-pointer' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 sm:gap-3.5">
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
                            {item.sumber === 'Ambalan' && (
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

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenArticle?.(item);
                        }}
                        aria-label={`Baca ${item.judul}`}
                        className="w-8 h-8 sm:w-9 sm:h-9 rounded-full mref-accent-soft flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5 cursor-pointer"
                      >
                        <ArrowRight className="w-4 h-4 mref-accent" strokeWidth={2.5} />
                      </button>
                    </div>

                    <div className="pt-2 border-t mref-hairline flex items-center justify-between gap-2 text-[11px]">
                      {renderSecondaryFooter(item)}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
