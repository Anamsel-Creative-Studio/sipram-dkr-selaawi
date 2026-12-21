import React from 'react';
import { ArrowLeft, ArrowRight, Share2, User as UserIcon } from 'lucide-react';
import { BeritaItem } from '../../types/sipramuka';
import { resolveBeritaSumber } from '../../utils/activityPoints';
import { EditorialCoverImage } from '../shared/EditorialChrome';
import { MemberPortalFooter, MemberPortalFooterProps } from './MemberPortalFooter';

interface MemberBeritaDetailPageProps {
  article: BeritaItem;
  relatedArticles: BeritaItem[];
  gugusDepanName: string;
  backLabel?: string;
  onBack: () => void;
  onSelectArticle: (article: BeritaItem) => void;
  onShareArticle: (article: BeritaItem) => void;
  headerRight?: React.ReactNode;
  previewViewport?: 'desktop' | 'tablet' | 'mobile';
  footerProps?: Omit<MemberPortalFooterProps, 'gugusDepanName' | 'previewViewport'>;
}

function coerceDateString(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  if (typeof value === 'object' && value !== null) {
    const maybeTs = value as { toDate?: () => Date; seconds?: number };
    if (typeof maybeTs.toDate === 'function') {
      try {
        const dt = maybeTs.toDate();
        return Number.isNaN(dt.getTime()) ? '' : dt.toISOString();
      } catch {
        return '';
      }
    }
    if (typeof maybeTs.seconds === 'number') {
      const dt = new Date(maybeTs.seconds * 1000);
      return Number.isNaN(dt.getTime()) ? '' : dt.toISOString();
    }
  }
  return String(value);
}

function formatLongBeritaDate(isoDate?: unknown): string {
  const str = coerceDateString(isoDate).trim();
  if (!str) return '-';
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return str;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return str;
  }
}

function formatShortBeritaDate(isoDate?: unknown): string {
  const str = coerceDateString(isoDate).trim();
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

function estimateReadingMinutes(text: string): number {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

export const MemberBeritaDetailPage: React.FC<MemberBeritaDetailPageProps> = ({
  article,
  relatedArticles,
  gugusDepanName,
  backLabel = 'Kembali ke Berita',
  onBack,
  onSelectArticle,
  onShareArticle,
  headerRight,
  previewViewport = 'desktop',
  footerProps,
}) => {
  const isDesktopLayout = previewViewport === 'desktop';
  const safeRelatedArticles = Array.isArray(relatedArticles) ? relatedArticles.filter(Boolean) : [];
  const sumber = resolveBeritaSumber(article);
  const fullBody = String(article?.isi || '').trim();
  const safeJudul = String(article?.judul || 'Berita Pramuka');
  const safeRingkasan = String(article?.ringkasan || '');
  const safeKategori = String(article?.kategori || 'Kegiatan');
  const paragraphs = fullBody
    ? fullBody
        .split(/\n{2,}|\r?\n/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];
  const readMinutes = estimateReadingMinutes(`${safeJudul} ${safeRingkasan} ${fullBody}`);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Top Article Navigation Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="mref-pill inline-flex items-center gap-1.5 @md:gap-2 px-3 @md:px-4 py-2 min-h-[40px] @md:min-h-[44px] rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 mref-accent shrink-0" />
          <span>{backLabel}</span>
        </button>

        <div className="flex items-center gap-1.5 @md:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onShareArticle(article)}
            className="mref-icon-btn inline-flex items-center gap-1.5 px-3 @md:px-3.5 py-2 min-h-[40px] @md:min-h-[44px] rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Bagikan berita"
          >
            <Share2 className="w-3.5 h-3.5 mref-accent shrink-0" />
            <span className={previewViewport === 'mobile' ? 'hidden' : 'hidden @md:inline'}>
              Bagikan
            </span>
          </button>
          {headerRight}
        </div>
      </div>

      {/* Main 2-Column Editorial Page Grid */}
      <div
        className={`grid grid-cols-1 ${
          isDesktopLayout ? '@5xl:grid-cols-12 @5xl:gap-7' : ''
        } gap-6 items-start`}
      >
        {/* Primary Article Column */}
        <article
          className={`${
            isDesktopLayout ? '@5xl:col-span-8' : ''
          } mref-card rounded-[20px] overflow-hidden min-w-0`}
        >
          {/* Article Cover Image */}
          <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-slate-900/15">
            <EditorialCoverImage
              src={article?.gambar}
              alt={safeJudul}
              fallbackLabel={safeJudul}
              className="w-full h-full object-cover"
            />
          </div>

          {/* Article Content Body */}
          <div className="p-5 sm:p-7 lg:p-8 space-y-5">
            {/* Clean Unboxed Metadata Line */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold mref-muted tabular-nums">
              <span className="mref-accent font-bold">
                {article?.unggulan ? 'Berita Utama' : safeKategori}
              </span>
              {sumber === 'Ambalan' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="mref-ink-secondary">{article?.ambalan || 'Tingkat Ambalan'}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{formatLongBeritaDate(article?.tanggal)}</span>
              <span aria-hidden="true">·</span>
              <span>{readMinutes} menit baca</span>
            </div>

            {/* Balanced Headline */}
            <h1 className="text-2xl sm:text-3xl lg:text-[32px] font-extrabold mref-ink leading-[1.2] tracking-tight [text-wrap:balance]">
              {safeJudul}
            </h1>

            {/* Author Attribution */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b mref-hairline">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full mref-crimson-icon flex items-center justify-center shrink-0">
                  <UserIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-extrabold mref-ink truncate">
                    {article.penulis || gugusDepanName}
                  </div>
                  <div className="text-[11px] mref-muted truncate">
                    {article.pangkalan || article.ambalan || gugusDepanName}
                  </div>
                </div>
              </div>
            </div>

            {/* Lead Summary */}
            {article.ringkasan && (
              <p className="text-sm sm:text-base font-semibold mref-ink leading-[1.68]">
                {article.ringkasan}
              </p>
            )}

            {/* Full Article Body */}
            <div className="space-y-4 text-[15px] sm:text-base mref-ink-secondary leading-[1.78] max-w-[70ch]">
              {paragraphs.length > 0 ? (
                paragraphs.map((para, idx) => <p key={idx}>{para}</p>)
              ) : (
                <p>{article.ringkasan}</p>
              )}
            </div>

            {/* Bottom Article Footer Actions */}
            <div className="pt-5 border-t mref-hairline flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={onBack}
                className="mref-pill inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-full text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 mref-accent" />
                <span>{backLabel}</span>
              </button>

              <button
                type="button"
                onClick={() => onShareArticle(article)}
                className="mref-crimson-btn inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Bagikan Berita</span>
              </button>
            </div>
          </div>
        </article>

        {/* Related News Rail */}
        {safeRelatedArticles.length > 0 && (
          <aside
            className={`${
              isDesktopLayout ? '@5xl:col-span-4 @5xl:sticky @5xl:top-6' : ''
            } space-y-3 min-w-0`}
          >
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-extrabold mref-ink">Berita Lainnya</h2>
              <button
                type="button"
                onClick={onBack}
                className="text-xs font-bold mref-accent hover:opacity-80 whitespace-nowrap cursor-pointer"
              >
                Semua Berita
              </button>
            </div>

            <div
              className={`grid grid-cols-1 ${
                isDesktopLayout
                  ? '@2xl:grid-cols-2 @5xl:grid-cols-1'
                  : previewViewport === 'tablet'
                    ? 'grid-cols-2'
                    : ''
              } gap-3`}
            >
              {safeRelatedArticles.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectArticle(item)}
                  className="group w-full text-left mref-card-interactive rounded-[20px] p-3 flex items-center gap-3 cursor-pointer"
                >
                  <div className="w-20 h-[72px] rounded-[14px] overflow-hidden shrink-0 bg-slate-900/10">
                    <EditorialCoverImage
                      src={item.gambar}
                      alt={item.judul}
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] mref-muted tabular-nums truncate">
                      <span className="mref-accent font-bold">{item.kategori}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatShortBeritaDate(item.tanggal)}</span>
                    </div>
                    <h3 className="text-xs sm:text-[13px] font-extrabold mref-ink leading-[1.3] line-clamp-2 group-hover:mref-accent transition-colors">
                      {item.judul}
                    </h3>
                  </div>
                  <ArrowRight className="w-4 h-4 mref-accent shrink-0 transition-transform group-hover:translate-x-0.5" />
                </button>
              ))}
            </div>
          </aside>
        )}
      </div>

      <MemberPortalFooter
        {...footerProps}
        gugusDepanName={gugusDepanName}
        previewViewport={previewViewport}
        onOpenHome={footerProps?.onOpenHome ?? onBack}
      />
    </div>
  );
};
