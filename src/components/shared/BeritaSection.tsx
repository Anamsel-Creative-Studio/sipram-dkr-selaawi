import React from 'react';
import { Newspaper, Star } from 'lucide-react';
import { BeritaItem, BeritaKategori } from '../../types/sipramuka';
import { EditorialCoverImage, EditorialSearchInput } from './EditorialChrome';

const KATEGORI_LIST: Array<'Semua' | BeritaKategori> = [
  'Semua',
  'Kegiatan',
  'Pengumuman',
  'Prestasi',
  'Bakti Sosial',
];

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
  const clickableCard = Boolean(onOpenArticle);

  return (
    <div className="space-y-6">
      {/* Interactive Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto news-no-scrollbar pb-1 -mx-1 px-1">
        {KATEGORI_LIST.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onSelectCategory(cat)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 min-h-[38px] ${
                active ? 'news-pill-filter-active' : 'news-pill-filter'
              }`}
            >
              <span>{cat}</span>
              {cat !== 'Semua' && (
                <span className="opacity-65 tabular-nums text-[11px]">{kategoriCounts[cat]}</span>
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

      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight news-accent">
            Berita Utama
          </h2>
          <p className="text-xs news-muted mt-0.5 tabular-nums">{subtitle}</p>
        </div>
        {headerActions}
      </div>

      {/* News Content */}
      {!heroBerita ? (
        <div className="news-card rounded-3xl p-10 text-center space-y-2.5">
          <Newspaper className="w-9 h-9 mx-auto news-muted opacity-70" />
          <div className="text-sm font-bold news-ink">Tidak ada berita yang sesuai</div>
          <p className="text-xs news-muted max-w-sm mx-auto">{emptyDescription}</p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* HERO FEATURED STORY CARD */}
          <article
            onClick={onOpenArticle ? () => onOpenArticle(heroBerita) : undefined}
            className={`group news-card news-card-interactive rounded-3xl overflow-hidden flex flex-col ${
              clickableCard ? 'cursor-pointer' : ''
            }`}
          >
            <div className="relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-[21/10] overflow-hidden bg-slate-900/10">
              <EditorialCoverImage
                src={heroBerita.gambar}
                alt={heroBerita.judul}
                fallbackLabel={heroBerita.judul}
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
              />
            </div>

            <div className="p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-extrabold news-ink tracking-tight truncate">
                    {heroBerita.penulis}
                  </span>
                  <span className="news-muted" aria-hidden="true">
                    ·
                  </span>
                  <span className="news-accent font-bold whitespace-nowrap">
                    {heroBerita.kategori}
                  </span>
                  <span className="news-muted" aria-hidden="true">
                    ·
                  </span>
                  <span className="news-muted tabular-nums whitespace-nowrap">
                    {heroBerita.tanggal}
                  </span>
                </div>
                {heroBerita.unggulan && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold news-accent whitespace-nowrap">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <span>Utama</span>
                  </span>
                )}
              </div>

              <h3 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold tracking-tight news-ink leading-snug [text-wrap:balance]">
                {heroBerita.judul}
              </h3>

              <p className="text-sm news-ink-secondary leading-relaxed line-clamp-2 max-w-3xl">
                {heroBerita.ringkasan}
              </p>

              <div className="pt-3 border-t news-hairline flex flex-wrap items-center justify-between gap-3">
                {renderHeroFooter(heroBerita)}
              </div>
            </div>
          </article>

          {/* SECONDARY COMPACT HORIZONTAL STORY CARDS */}
          {secondaryBerita.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {secondaryBerita.map((item) => (
                <article
                  key={item.id}
                  onClick={onOpenArticle ? () => onOpenArticle(item) : undefined}
                  className={`group news-card news-card-interactive rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-4 ${
                    clickableCard ? 'cursor-pointer' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3.5">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                        <span className="news-ink font-bold truncate">{item.penulis}</span>
                        <span className="news-muted" aria-hidden="true">
                          ·
                        </span>
                        <span className="news-accent shrink-0">{item.kategori}</span>
                      </div>
                      <h3 className="text-[15px] sm:text-base font-extrabold news-ink leading-snug line-clamp-3">
                        {item.judul}
                      </h3>
                      <p className="text-xs news-muted line-clamp-2 leading-relaxed">
                        {item.ringkasan}
                      </p>
                    </div>

                    <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden shrink-0 bg-slate-900/10">
                      <EditorialCoverImage
                        src={item.gambar}
                        alt={item.judul}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                  </div>

                  <div className="pt-3 border-t news-hairline flex items-center justify-between gap-2 text-[11px]">
                    {renderSecondaryFooter(item)}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
