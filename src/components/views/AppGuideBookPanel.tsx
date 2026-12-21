import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Layers,
  LayoutDashboard,
  Lock,
  Maximize2,
  Medal,
  Minimize2,
  Pause,
  Play,
  Printer,
  QrCode,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tent,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import beritaBaktiImg from '../../assets/images/berita_bakti_sosial_1797616444746.jpg';
import beritaMusyawarahImg from '../../assets/images/berita_musyawarah_dkr_1797616444402.jpg';
import beritaPerkemahanImg from '../../assets/images/berita_perkemahan_pramuka_1797616443205.jpg';
import { MenuId, SipramukaData, SubmenuId } from '../../types/sipramuka';
import {
  buildAppGuideBook,
  GuideChapter,
  GuideIconKey,
  GuidePhotoSnapshot,
} from '../../utils/appGuideRegistry';
import { RamyaLogo } from '../RamyaLogo';

interface AppGuideBookPanelProps {
  data: SipramukaData;
  isLightMode: boolean;
  onNavigate: (menuId: MenuId, submenuId: SubmenuId) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const BUNDLED_IMAGE_MAP: Record<string, string> = {
  '/src/assets/images/berita_perkemahan_pramuka_1797616443205.jpg': beritaPerkemahanImg,
  '/src/assets/images/berita_musyawarah_dkr_1797616444402.jpg': beritaMusyawarahImg,
  '/src/assets/images/berita_bakti_sosial_1797616444746.jpg': beritaBaktiImg,
};

function resolveGuideImageSrc(rawSrc: string): string {
  const trimmed = (rawSrc || '').trim();
  return BUNDLED_IMAGE_MAP[trimmed] || trimmed;
}

const FALLBACK_GALLERY_PHOTOS: GuidePhotoSnapshot[] = [
  {
    id: 'default-perkemahan',
    src: beritaPerkemahanImg,
    title: 'Perkemahan & Pelantikan Penegak',
    caption: 'Dokumentasi kegiatan lapangan terintegrasi dengan presensi QR KTA.',
    sourceLabel: 'Galeri Kegiatan',
  },
  {
    id: 'default-musyawarah',
    src: beritaMusyawarahImg,
    title: 'Musyawarah & Koordinasi Pengurus',
    caption: 'Penyusunan program kerja tahunan dan notulensi rapat digital.',
    sourceLabel: 'Galeri Rapat',
  },
  {
    id: 'default-bakti',
    src: beritaBaktiImg,
    title: 'Aksi Bakti Sosial & Pengabdian',
    caption: 'Pencatatan dokumentasi, laporan nyata, dan poin organisasi.',
    sourceLabel: 'Galeri Bakti',
  },
];

const ICON_COMPONENTS: Record<GuideIconKey, React.ComponentType<{ className?: string }>> = {
  'book-open': BookOpen,
  globe: Globe,
  'layout-dashboard': LayoutDashboard,
  'file-text': FileText,
  'building-2': Building2,
  medal: Medal,
  tent: Tent,
  'calendar-days': CalendarDays,
  wallet: Wallet,
  smartphone: Smartphone,
  layers: Layers,
  'shield-check': ShieldCheck,
  'qr-code': QrCode,
  users: Users,
  'check-circle': CheckCircle2,
  'clipboard-check': ClipboardCheck,
  bell: Bell,
  lock: Lock,
  printer: Printer,
  camera: Camera,
  sparkles: Sparkles,
};

const GuideIcon: React.FC<{ iconKey: GuideIconKey; className?: string }> = ({
  iconKey,
  className = 'w-4 h-4',
}) => {
  const Icon = ICON_COMPONENTS[iconKey] || Layers;
  return <Icon className={className} />;
};

const slideVariants = {
  enter: (direction: number) => ({
    x: direction >= 0 ? 36 : -36,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction >= 0 ? -36 : 36,
    opacity: 0,
  }),
};

const formatRupiahCompact = (amount: number): string => {
  try {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `Rp ${amount.toLocaleString('id-ID')}`;
  }
};

export const AppGuideBookPanel: React.FC<AppGuideBookPanelProps> = ({
  data,
  isLightMode,
  onNavigate,
  onNotify,
}) => {
  const book = useMemo(() => buildAppGuideBook(data), [data]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    book.chapters[0]?.id || 'sampul'
  );
  const [navDirection, setNavDirection] = useState<number>(1);
  const [isPresentationOpen, setIsPresentationOpen] = useState(false);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<GuidePhotoSnapshot | null>(null);
  const [brokenPhotoIds, setBrokenPhotoIds] = useState<Record<string, boolean>>({});

  const filteredChapters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return book.chapters;
    return book.chapters.filter((ch) => {
      const haystacks = [
        ch.title,
        ch.subtitle,
        ch.summary,
        ch.howItWorksIntro,
        ch.category,
        ch.audience,
        ...(ch.keyHighlights ?? []),
        ...(ch.subFeatures?.map((s) => `${s.label} ${s.description} ${s.howItWorks}`) ?? []),
        ...(ch.workflows?.map((w) => `${w.title} ${w.detail}`) ?? []),
        ...(ch.portalLinks?.map((p) => `${p.label} ${p.audience} ${p.summary}`) ?? []),
        ...(ch.roleMatrix?.map((r) => `${r.role} ${r.scope} ${r.capabilities}`) ?? []),
      ];
      return haystacks.some((text) => text.toLowerCase().includes(q));
    });
  }, [book.chapters, searchQuery]);

  const displayedList = filteredChapters.length > 0 ? filteredChapters : book.chapters;

  const activeIndex = useMemo(() => {
    const found = displayedList.findIndex((c) => c.id === selectedChapterId);
    return found >= 0 ? found : 0;
  }, [displayedList, selectedChapterId]);

  const activeChapter: GuideChapter = displayedList[activeIndex] ?? book.chapters[0];

  const selectChapter = useCallback(
    (targetId: string) => {
      const targetIdx = displayedList.findIndex((c) => c.id === targetId);
      setNavDirection(targetIdx >= activeIndex ? 1 : -1);
      setSelectedChapterId(targetId);
    },
    [displayedList, activeIndex]
  );

  const handleStep = useCallback(
    (delta: number) => {
      const nextIdx = activeIndex + delta;
      if (nextIdx >= 0 && nextIdx < displayedList.length) {
        setNavDirection(delta >= 0 ? 1 : -1);
        setSelectedChapterId(displayedList[nextIdx].id);
      }
    },
    [activeIndex, displayedList]
  );

  // Auto-play presentation slide rotation
  useEffect(() => {
    if (!isPresentationOpen || !isAutoPlaying) return;
    const timer = window.setInterval(() => {
      setNavDirection(1);
      setSelectedChapterId((curr) => {
        const idx = displayedList.findIndex((c) => c.id === curr);
        const nextIdx = idx >= 0 && idx + 1 < displayedList.length ? idx + 1 : 0;
        return displayedList[nextIdx]?.id || curr;
      });
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isPresentationOpen, isAutoPlaying, displayedList]);

  // Keyboard shortcuts inside fullscreen presentation
  useEffect(() => {
    if (!isPresentationOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (lightboxPhoto) {
        if (e.key === 'Escape') {
          e.stopPropagation();
          setLightboxPhoto(null);
        }
        return;
      }
      if (e.key === 'Escape') {
        setIsAutoPlaying(false);
        setIsPresentationOpen(false);
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        setIsAutoPlaying(false);
        handleStep(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setIsAutoPlaying(false);
        handleStep(-1);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsAutoPlaying((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPresentationOpen, lightboxPhoto, handleStep]);

  const handleCopyUrl = async (url: string, label: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedUrl(url);
      onNotify(`Tautan ${label} berhasil disalin.`, 'success');
      window.setTimeout(() => setCopiedUrl((c) => (c === url ? null : c)), 1800);
    } catch {
      onNotify('Gagal menyalin tautan ke clipboard.', 'error');
    }
  };

  const handlePrintBook = () => {
    window.print();
  };

  const markPhotoBroken = (id: string) => {
    setBrokenPhotoIds((prev) => ({ ...prev, [id]: true }));
  };

  // Theme-matched surfaces
  const surfaceCls = isLightMode
    ? 'bg-white/80 backdrop-blur-xl shadow-[0_1px_2px_rgba(15,23,42,0.03),0_12px_32px_-16px_rgba(128,0,32,0.12)] border border-black/[0.06]'
    : 'bg-white/[0.06] backdrop-blur-xl shadow-[0_8px_28px_-12px_rgba(0,0,0,0.5)] border border-white/[0.08]';
  const subtleSurfaceCls = isLightMode
    ? 'bg-black/[0.03] border border-black/[0.06]'
    : 'bg-white/[0.04] border border-white/[0.07]';
  const iconBoxCls = isLightMode
    ? 'bg-[#9b0923]/[0.09] text-[#9b0923]'
    : 'bg-[#9b0923]/30 text-white';
  const dividerCls = isLightMode ? 'divide-black/[0.07]' : 'divide-white/[0.08]';
  const secondaryBtnCls = isLightMode
    ? 'bg-black/[0.05] hover:bg-[#800020]/[0.09] text-slate-800'
    : 'bg-white/[0.08] hover:bg-[#9b0923]/25 text-white/90';
  const searchCls = isLightMode
    ? 'bg-black/[0.045] text-slate-900 placeholder:text-slate-500 focus:bg-white'
    : 'bg-white/[0.07] text-white placeholder:text-white/40 focus:bg-white/[0.11]';

  // Derive live visual stats from WebApp data for chapter preview cards
  const liveVisualStats = useMemo(() => {
    const totalPa = data.anggota.filter((a) => a.gender === 'Pa').length;
    const totalPi = data.anggota.filter((a) => a.gender === 'Pi').length;
    const totalAnggota = Math.max(1, totalPa + totalPi);
    const paPct = Math.round((totalPa / totalAnggota) * 100);
    const piPct = 100 - paPct;

    const totalMasuk = data.transaksiKeuangan
      .filter((t) => t.jenis === 'Pemasukan')
      .reduce((sum, t) => sum + (t.nominal || 0), 0);
    const totalKeluar = data.transaksiKeuangan
      .filter((t) => t.jenis === 'Pengeluaran')
      .reduce((sum, t) => sum + (t.nominal || 0), 0);

    const sampleAnggota = data.anggota[0];
    const sampleSurat = data.suratMenyurat[0];
    const sampleKarier = data.partisipanKarier[0];
    const sampleInventaris = data.inventaris.slice(0, 3);
    const sampleAgenda = data.agenda[0];

    return {
      totalPa,
      totalPi,
      paPct,
      piPct,
      totalMasuk,
      totalKeluar,
      saldo: totalMasuk - totalKeluar,
      sampleAnggota,
      sampleSurat,
      sampleKarier,
      sampleInventaris,
      sampleAgenda,
    };
  }, [data]);

  const renderChapterVisualPreview = (chapter: GuideChapter, presentationMode: boolean) => {
    const rawPhotos =
      chapter.photos && chapter.photos.length > 0 ? chapter.photos : FALLBACK_GALLERY_PHOTOS;
    const galleryItems = rawPhotos.map((p, idx) => ({
      ...p,
      resolvedSrc: brokenPhotoIds[p.id]
        ? FALLBACK_GALLERY_PHOTOS[idx % FALLBACK_GALLERY_PHOTOS.length].src
        : resolveGuideImageSrc(p.src),
    }));

    return (
      <div className={`rounded-[20px] p-4 sm:p-5 space-y-4 ${subtleSurfaceCls}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconBoxCls}`}>
              <Camera className="w-3.5 h-3.5" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider news-muted truncate">
              Sekilas Tampilan &amp; Foto WebApp
            </span>
          </div>
          <span className="text-[11px] news-muted tabular-nums shrink-0">
            {galleryItems.length} foto dokumentasi
          </span>
        </div>

        <div
          className={`grid gap-4 items-stretch ${
            presentationMode ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1 xl:grid-cols-12'
          }`}
        >
          {/* Domain-Authentic Interactive UI Preview Miniature */}
          <div
            className={`${
              presentationMode ? 'lg:col-span-5' : 'xl:col-span-5'
            } rounded-[16px] p-4 flex flex-col justify-between gap-3 ${
              isLightMode
                ? 'bg-white/90 border border-black/[0.06]'
                : 'bg-[#17090E]/85 border border-white/[0.08]'
            }`}
          >
            {chapter.visualKind === 'cover' && (
              <>
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#9b0923] to-[#4C0519] p-2 flex items-center justify-center shrink-0 shadow-sm">
                    <RamyaLogo alt="SIPRAM" className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold news-accent">Ekosistem Terpadu</div>
                    <div className="text-sm font-bold news-ink truncate">{book.gugusDepan}</div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className={`rounded-xl p-2.5 ${subtleSurfaceCls}`}>
                    <div className="text-[10.5px] news-muted">Modul Admin</div>
                    <div className="text-base font-bold news-ink tabular-nums">
                      {book.totalMenuModules} Menu
                    </div>
                  </div>
                  <div className={`rounded-xl p-2.5 ${subtleSurfaceCls}`}>
                    <div className="text-[10.5px] news-muted">Portal Aktif</div>
                    <div className="text-base font-bold news-ink tabular-nums">5 Gerbang</div>
                  </div>
                </div>
                <p className="text-[11.5px] news-muted leading-relaxed">
                  Tersinkron otomatis dengan {book.totalRecords.toLocaleString('id-ID')} entri data
                  aktif di Cloud Firestore.
                </p>
              </>
            )}

            {chapter.visualKind === 'ecosystem' && (
              <div className="space-y-2.5">
                <div className="text-[11px] font-semibold news-accent">
                  Arsitektur 1 Database · 5 Antarmuka
                </div>
                <div className="space-y-2">
                  {[
                    { icon: 'shield-check' as GuideIconKey, title: 'Portal Admin Utama', sub: 'Kendali penuh & log audit' },
                    { icon: 'building-2' as GuideIconKey, title: 'Aplikasi Organisasi', sub: 'Unit Ambalan/Saka & Rencana' },
                    { icon: 'smartphone' as GuideIconKey, title: 'Aplikasi Anggota', sub: 'KTA QR, SKU & Agenda' },
                    { icon: 'globe' as GuideIconKey, title: 'Website & Cek QR', sub: 'Berita publik & ?verif=' },
                  ].map((node, i) => (
                    <motion.div
                      key={node.title}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.25, delay: i * 0.05 }}
                      className={`px-3 py-2 rounded-xl flex items-center gap-2.5 ${subtleSurfaceCls}`}
                    >
                      <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${iconBoxCls}`}>
                        <GuideIcon iconKey={node.icon} className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold news-ink truncate">{node.title}</div>
                        <div className="text-[10.5px] news-muted truncate">{node.sub}</div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {chapter.visualKind === 'dashboard' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold news-accent">Rasio Anggota Pa / Pi</span>
                  <span className="text-[11px] font-mono tabular-nums news-muted">
                    {liveVisualStats.totalPa + liveVisualStats.totalPi} Anggota
                  </span>
                </div>
                <div className="h-3 rounded-full overflow-hidden flex bg-black/10 dark:bg-white/10">
                  <div
                    className="h-full bg-[#9b0923]"
                    style={{ width: `${liveVisualStats.paPct}%` }}
                  />
                  <div
                    className="h-full bg-rose-300 dark:bg-rose-400/60"
                    style={{ width: `${liveVisualStats.piPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs news-ink tabular-nums">
                  <span>Putra (Pa): {liveVisualStats.totalPa} ({liveVisualStats.paPct}%)</span>
                  <span>Putri (Pi): {liveVisualStats.totalPi} ({liveVisualStats.piPct}%)</span>
                </div>
                <p className="text-[11.5px] news-muted leading-relaxed">
                  Grafik dan kartu statistik di Dashboard langsung menyesuaikan isi database serta
                  siap dicetak menjadi Laporan Resmi A4.
                </p>
              </div>
            )}

            {(chapter.visualKind === 'administrasi' || chapter.visualKind === 'organisasi') && (
              <div className="flex items-center gap-3.5">
                <div className="p-2 rounded-xl bg-white border border-black/10 shrink-0 shadow-xs">
                  <QRCodeSVG
                    value={
                      chapter.visualKind === 'administrasi'
                        ? `SIPRAM-SURAT:${liveVisualStats.sampleSurat?.nomorSurat || '018/GD.01.045/XII/2026'}`
                        : `SIPRAM-KTA:${liveVisualStats.sampleAnggota?.nta || '09.01.045.202401'}`
                    }
                    size={72}
                    level="M"
                    fgColor="#4C0519"
                    bgColor="#FFFFFF"
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="text-[11px] font-semibold news-accent">
                    {chapter.visualKind === 'administrasi'
                      ? 'Pratinjau QR Verifikasi Surat'
                      : 'Pratinjau QR Kartu Tanda Anggota'}
                  </div>
                  <div className="text-xs font-bold news-ink truncate">
                    {chapter.visualKind === 'administrasi'
                      ? liveVisualStats.sampleSurat?.nomorSurat || '018/GD.01.045/XII/2026'
                      : liveVisualStats.sampleAnggota?.nama || 'Anggota Terdaftar'}
                  </div>
                  <p className="text-[11px] news-muted leading-relaxed">
                    {chapter.visualKind === 'administrasi'
                      ? 'Pindai QR untuk memvalidasi keaslian surat; surat Rahasia tetap terverifikasi tanpa membocorkan perihal.'
                      : 'Dipakai untuk presensi QR kegiatan & verifikasi keanggotaan resmi satuan.'}
                  </p>
                </div>
              </div>
            )}

            {chapter.visualKind === 'pengembangan' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold news-accent">Simulasi Pengujian SKU Digital</span>
                  <span className="font-mono tabular-nums news-muted">
                    {liveVisualStats.sampleKarier?.progres ?? 75}%
                  </span>
                </div>
                <div className="text-xs font-bold news-ink truncate">
                  {liveVisualStats.sampleKarier?.nama || 'Kandidat Penegak Bantara'}
                </div>
                <div className="h-2.5 rounded-full overflow-hidden bg-black/10 dark:bg-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-[#800020] to-[#c45673]"
                    style={{ width: `${liveVisualStats.sampleKarier?.progres ?? 75}%` }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] news-muted">
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Butir Diuji Pembina
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium news-ink">
                    <Sparkles className="w-3.5 h-3.5 news-accent" /> Lantik 1-Klik
                  </span>
                </div>
              </div>
            )}

            {chapter.visualKind === 'inventaris' && (
              <div className="space-y-2.5">
                <div className="text-[11px] font-semibold news-accent">
                  Pantauan Stok &amp; Cek Bentrok Jadwal
                </div>
                <div className="space-y-1.5">
                  {liveVisualStats.sampleInventaris.map((item) => (
                    <div
                      key={item.id}
                      className={`px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-xs ${subtleSurfaceCls}`}
                    >
                      <span className="font-medium news-ink truncate">{item.nama}</span>
                      <span className="font-mono text-[11px] news-accent tabular-nums shrink-0">
                        {item.jumlah} unit
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {chapter.visualKind === 'agenda' && (
              <div className="space-y-2.5">
                <div className="text-[11px] font-semibold news-accent">
                  Kontrol Visibilitas &amp; Multi-Sesi
                </div>
                <div className="text-xs font-bold news-ink truncate">
                  {liveVisualStats.sampleAgenda?.nama || 'Perkemahan & Pelantikan'}
                </div>
                <div className="space-y-1.5 text-[11.5px]">
                  <div className={`px-3 py-1.5 rounded-lg flex items-center gap-2 ${subtleSurfaceCls}`}>
                    <Globe className="w-3.5 h-3.5 news-accent shrink-0" />
                    <span className="news-ink">Publik · Tampil di Website &amp; Semua Portal</span>
                  </div>
                  <div className={`px-3 py-1.5 rounded-lg flex items-center gap-2 ${subtleSurfaceCls}`}>
                    <Lock className="w-3.5 h-3.5 news-accent shrink-0" />
                    <span className="news-ink">Internal · Khusus Anggota Satuan &amp; Admin</span>
                  </div>
                </div>
              </div>
            )}

            {chapter.visualKind === 'keuangan' && (
              <div className="space-y-2.5">
                <div className="text-[11px] font-semibold news-accent">
                  Ringkasan Arus Kas Live WebApp
                </div>
                <div className="space-y-1.5 text-xs tabular-nums">
                  <div className="flex justify-between">
                    <span className="news-muted">Pemasukan</span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatRupiahCompact(liveVisualStats.totalMasuk)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="news-muted">Pengeluaran</span>
                    <span className="font-semibold text-rose-600 dark:text-rose-300">
                      {formatRupiahCompact(liveVisualStats.totalKeluar)}
                    </span>
                  </div>
                  <div className="pt-1.5 border-t border-black/[0.07] dark:border-white/[0.08] flex justify-between">
                    <span className="font-semibold news-ink">Saldo Kas</span>
                    <span className="font-bold news-ink">
                      {formatRupiahCompact(liveVisualStats.saldo)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {(chapter.visualKind === 'kelola-aplikasi' ||
              chapter.visualKind === 'fitur-terpadu' ||
              chapter.visualKind === 'peran' ||
              chapter.visualKind === 'auto') && (
              <div className="space-y-2.5">
                <div className="text-[11px] font-semibold news-accent">
                  {chapter.visualKind === 'kelola-aplikasi'
                    ? 'Siaran Multi-Portal & PWA'
                    : chapter.visualKind === 'peran'
                      ? 'Hierarki Keamanan RBAC'
                      : 'Automasi & Perlindungan Data'}
                </div>
                <div className="space-y-1.5">
                  {(chapter.keyHighlights || []).slice(0, 3).map((hl, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 text-[11.5px] news-ink-secondary leading-relaxed"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 news-accent shrink-0 mt-0.5" />
                      <span>{hl}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Photo Gallery Strip from the WebApp */}
          <div
            className={`${
              presentationMode ? 'lg:col-span-7' : 'xl:col-span-7'
            } grid grid-cols-1 sm:grid-cols-3 gap-2.5`}
          >
            {galleryItems.slice(0, 3).map((photo, idx) => (
              <motion.button
                key={`${chapter.id}-${photo.id}`}
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.06 }}
                onClick={() =>
                  setLightboxPhoto({
                    ...photo,
                    src: photo.resolvedSrc,
                  })
                }
                className="group relative rounded-[16px] overflow-hidden aspect-[4/3] sm:aspect-auto sm:min-h-[156px] text-left cursor-pointer border border-black/[0.08] dark:border-white/[0.10]"
              >
                <img
                  src={photo.resolvedSrc}
                  alt={photo.title}
                  referrerPolicy="no-referrer"
                  onError={() => markPhotoBroken(photo.id)}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-2.5 space-y-0.5">
                  <div className="text-[10px] font-medium text-white/80 truncate">
                    {photo.sourceLabel}
                  </div>
                  <div className="text-[11.5px] font-semibold text-white line-clamp-2 leading-snug">
                    {photo.title}
                  </div>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderChapterBody = (chapter: GuideChapter, presentationMode = false) => (
    <div className="space-y-6">
      {/* Chapter Header */}
      <div className="space-y-3 pb-4 border-b border-black/[0.07] dark:border-white/[0.08]">
        <div className="flex flex-wrap items-center gap-2 text-xs news-muted">
          <span className="font-semibold news-accent">Bab {chapter.numberLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{chapter.category}</span>
          <span aria-hidden="true">·</span>
          <span>{chapter.audience}</span>
          {chapter.isAutoDiscovered && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-emerald-500">Terdeteksi otomatis</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 max-w-2xl">
            <span
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${iconBoxCls}`}
            >
              <GuideIcon iconKey={chapter.iconKey} className="w-5 h-5" />
            </span>
            <div className="space-y-1 min-w-0">
              <h4
                className={`font-bold tracking-tight news-ink leading-snug ${
                  presentationMode ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-xl'
                }`}
                style={{ textWrap: 'balance' }}
              >
                {chapter.title}
              </h4>
              <p
                className={`news-muted leading-relaxed ${
                  presentationMode ? 'text-sm sm:text-base' : 'text-xs sm:text-[13px]'
                }`}
              >
                {chapter.subtitle}
              </p>
            </div>
          </div>

          {chapter.menuId && chapter.defaultSubmenuId && !presentationMode && (
            <button
              type="button"
              onClick={() => onNavigate(chapter.menuId!, chapter.defaultSubmenuId!)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer shadow-sm transition-all"
            >
              <span>Buka Modul</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <p
          className={`news-ink-secondary leading-relaxed ${
            presentationMode ? 'text-sm sm:text-[15px]' : 'text-[13px]'
          }`}
        >
          {chapter.summary}
        </p>

        {/* Cara Kerja Singkat Box */}
        <div className={`rounded-[16px] p-3.5 flex items-start gap-3 ${subtleSurfaceCls}`}>
          <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${iconBoxCls}`}>
            <Sparkles className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <div className="text-[11.5px] font-bold news-ink">Cara Kerja di Sistem</div>
            <p className="text-xs news-muted leading-relaxed">{chapter.howItWorksIntro}</p>
          </div>
        </div>
      </div>

      {/* Live Metrics Strip */}
      {chapter.metrics && chapter.metrics.length > 0 && (
        <div
          className={`grid gap-3 ${
            chapter.metrics.length >= 4
              ? 'grid-cols-2 sm:grid-cols-4'
              : chapter.metrics.length === 3
                ? 'grid-cols-1 sm:grid-cols-3'
                : 'grid-cols-2'
          }`}
        >
          {chapter.metrics.map((m, idx) => (
            <motion.div
              key={m.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: idx * 0.04 }}
              className={`rounded-[16px] px-4 py-3 ${subtleSurfaceCls}`}
            >
              <div className="text-[11px] font-medium news-muted truncate">{m.label}</div>
              <div className="text-lg sm:text-xl font-bold news-ink tabular-nums mt-0.5">
                {m.value}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Visual Stage: Mini WebApp Preview + Real WebApp Photos */}
      {renderChapterVisualPreview(chapter, presentationMode)}

      {/* Workflows: Cara Kerja & Langkah Operasional */}
      {chapter.workflows && chapter.workflows.length > 0 && (
        <div className="space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider news-muted">
            Langkah &amp; Cara Kerja Utama
          </div>
          <div
            className={`grid gap-3 ${
              chapter.workflows.length >= 3
                ? 'grid-cols-1 md:grid-cols-3'
                : 'grid-cols-1 md:grid-cols-2'
            }`}
          >
            {chapter.workflows.map((wf, idx) => (
              <motion.div
                key={wf.title}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: idx * 0.05 }}
                className={`rounded-[16px] p-4 space-y-2 ${subtleSurfaceCls}`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconBoxCls}`}
                  >
                    <GuideIcon iconKey={wf.iconKey} className="w-3.5 h-3.5" />
                  </span>
                  <div className="text-[13px] font-bold news-ink leading-snug">
                    <span className="tabular-nums news-accent mr-1">
                      0{idx + 1}.
                    </span>
                    {wf.title}
                  </div>
                </div>
                <p className="text-xs news-muted leading-relaxed">{wf.detail}</p>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Portal Links Directory */}
      {chapter.portalLinks && chapter.portalLinks.length > 0 && (
        <div className="space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider news-muted">
            Gerbang Akses &amp; Tautan Aktif
          </div>
          <div className={`rounded-[18px] overflow-hidden divide-y ${subtleSurfaceCls} ${dividerCls}`}>
            {chapter.portalLinks.map((portal) => (
              <div
                key={portal.label}
                className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${iconBoxCls}`}
                  >
                    <GuideIcon iconKey={portal.iconKey} className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13.5px] font-bold news-ink">{portal.label}</span>
                      <span className="text-[11px] news-muted">· {portal.audience}</span>
                    </div>
                    <p className="text-xs news-muted leading-relaxed">{portal.summary}</p>
                    <div className="text-[11px] font-mono news-accent truncate">{portal.url}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyUrl(portal.url, portal.label)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${secondaryBtnCls}`}
                >
                  {copiedUrl === portal.url ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Tautan</span>
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sub-features Directory (Auto-Synced from MENU_STRUCTURE) */}
      {chapter.subFeatures && chapter.subFeatures.length > 0 && (
        <div className="space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider news-muted">
            Fitur &amp; Cara Kerjanya ({chapter.subFeatures.length})
          </div>
          <div className={`rounded-[18px] overflow-hidden divide-y ${subtleSurfaceCls} ${dividerCls}`}>
            {chapter.subFeatures.map((sub, idx) => (
              <div
                key={sub.id}
                className="p-3.5 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${iconBoxCls}`}
                  >
                    <GuideIcon iconKey={sub.iconKey} className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <div className="text-[13px] font-semibold news-ink">
                      <span className="tabular-nums news-accent mr-2">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      {sub.label}
                    </div>
                    <p className="text-xs news-ink-secondary leading-relaxed">{sub.description}</p>
                    <p className="text-[11.5px] news-muted leading-relaxed">
                      <span className="font-semibold news-accent">Cara kerja:</span> {sub.howItWorks}
                    </p>
                  </div>
                </div>
                {sub.menuId && sub.submenuId && !presentationMode && (
                  <button
                    type="button"
                    onClick={() => onNavigate(sub.menuId!, sub.submenuId!)}
                    className={`px-3 py-1.5 rounded-lg text-[11.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${secondaryBtnCls}`}
                  >
                    Buka
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Role Matrix */}
      {chapter.roleMatrix && chapter.roleMatrix.length > 0 && (
        <div className="space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider news-muted">
            Pembagian Peran &amp; Wewenang
          </div>
          <div className={`rounded-[18px] overflow-hidden divide-y ${subtleSurfaceCls} ${dividerCls}`}>
            {chapter.roleMatrix.map((row) => (
              <div key={row.role} className="p-3.5 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-bold news-ink">{row.role}</span>
                  <span className="text-[11px] font-medium news-accent">{row.scope}</span>
                </div>
                <p className="text-xs news-muted leading-relaxed">{row.capabilities}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const slideProgressRatio =
    displayedList.length > 0 ? (activeIndex + 1) / displayedList.length : 1;

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-5 max-w-5xl no-print">
        {/* Book Cover Banner */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className={`rounded-[24px] p-5 sm:p-6 overflow-hidden relative ${surfaceCls}`}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start gap-4 min-w-0">
              {/* Bound Book Spine Motif */}
              <div className="w-14 h-20 sm:w-16 sm:h-20 rounded-xl bg-gradient-to-br from-[#9b0923] via-[#800020] to-[#3B0614] p-2.5 flex flex-col items-center justify-between shrink-0 shadow-[0_10px_24px_-8px_rgba(128,0,32,0.6)] border border-white/15">
                <RamyaLogo alt="SIPRAM" className="w-8 h-8 object-contain" />
                <span className="text-[9px] font-bold tracking-widest uppercase text-white/85">
                  PANDUAN
                </span>
              </div>

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs news-muted">
                  <span className="font-semibold news-accent">Edisi Otomatis Tersinkron</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{book.totalChapters} Bab</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{book.totalSubmenus} Submenu Aktif</span>
                </div>
                <h3 className="text-lg sm:text-xl font-bold tracking-tight news-ink leading-snug">
                  {book.title} — {book.gugusDepan}
                </h3>
                <p className="text-xs news-muted leading-relaxed max-w-2xl">
                  Presentasi interaktif berisi penjelasan tiap fitur, cara kerja sistem, ikon modul,
                  dan galeri foto kegiatan langsung dari WebApp. Setiap modul baru otomatis masuk ke
                  daftar isi.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handlePrintBook}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${secondaryBtnCls}`}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak / PDF</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAutoPlaying(false);
                  setIsPresentationOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer shadow-sm transition-all"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Mode Presentasi</span>
              </button>
            </div>
          </div>
        </motion.div>

        {/* Two-Page Book Spread */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Page: Table of Contents & Book Index */}
          <div className={`lg:col-span-4 rounded-[22px] p-4 space-y-3.5 ${surfaceCls}`}>
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 news-accent" />
                <span className="text-xs font-bold uppercase tracking-wider news-muted">
                  Daftar Isi Buku
                </span>
              </div>
              <span className="text-[11px] font-medium news-muted tabular-nums">
                {displayedList.length} bab
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 news-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari bab, fitur, atau cara kerja..."
                className={`w-full pl-8 pr-8 py-2 rounded-xl text-xs focus:outline-none transition-colors ${searchCls}`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian panduan"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 news-muted hover:news-ink cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <nav aria-label="Daftar bab buku panduan" className="space-y-1 max-h-[540px] overflow-y-auto pr-1">
              {filteredChapters.length === 0 ? (
                <div className="py-6 text-center text-xs news-muted">
                  Topik &ldquo;{searchQuery}&rdquo; tidak ditemukan dalam buku panduan.
                </div>
              ) : (
                displayedList.map((ch) => {
                  const active = ch.id === activeChapter.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => selectChapter(ch.id)}
                      className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#9b0923] text-white shadow-[0_4px_14px_-4px_rgba(155,9,35,0.45)]'
                          : isLightMode
                            ? 'hover:bg-[#800020]/[0.06] text-slate-800'
                            : 'hover:bg-white/[0.06] text-[#F4E6EA]'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          active ? 'bg-white/20 text-white' : iconBoxCls
                        }`}
                      >
                        <GuideIcon iconKey={ch.iconKey} className="w-3.5 h-3.5" />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-[12.5px] font-semibold truncate">
                          {ch.title}
                        </span>
                        <span
                          className={`block text-[10.5px] truncate tabular-nums ${
                            active ? 'text-white/75' : 'news-muted'
                          }`}
                        >
                          Bab {ch.numberLabel} · {ch.category}
                        </span>
                      </span>
                      <ChevronRight
                        className={`w-3.5 h-3.5 shrink-0 ${
                          active ? 'text-white/85' : 'news-muted opacity-50'
                        }`}
                      />
                    </button>
                  );
                })
              )}
            </nav>
          </div>

          {/* Right Page: Animated Active Book Chapter Spread */}
          <div className={`lg:col-span-8 rounded-[22px] p-5 sm:p-6 flex flex-col justify-between min-h-[580px] overflow-hidden ${surfaceCls}`}>
            <AnimatePresence mode="wait" custom={navDirection}>
              <motion.div
                key={activeChapter.id}
                custom={navDirection}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              >
                {renderChapterBody(activeChapter, false)}
              </motion.div>
            </AnimatePresence>

            {/* Book Footer Page-Turn Controls */}
            <div className="pt-6 mt-6 border-t border-black/[0.07] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={activeIndex <= 0}
                onClick={() => handleStep(-1)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${secondaryBtnCls}`}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Halaman Sebelumnya</span>
              </button>

              <span className="text-xs font-medium news-muted tabular-nums">
                Halaman {activeIndex + 1} dari {displayedList.length}
              </span>

              <button
                type="button"
                disabled={activeIndex >= displayedList.length - 1}
                onClick={() => handleStep(1)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9b0923] hover:bg-[#800020] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span>Halaman Berikutnya</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Animated Presentation Slide Mode */}
      <AnimatePresence>
        {isPresentationOpen && (
          <motion.div
            key="presentation-overlay"
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.985 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label="Mode Presentasi Buku Panduan"
            className={`fixed inset-0 z-[95] flex flex-col no-print ${
              isLightMode ? 'bg-[#F6F2F4] text-slate-900' : 'bg-[#120408] text-[#FAF2F5]'
            }`}
          >
            {/* Top Animated Slide Progress Track */}
            <div className="h-1 w-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden shrink-0">
              <motion.div
                className="h-full origin-left bg-gradient-to-r from-[#800020] via-[#b91c4a] to-[#800020]"
                initial={false}
                animate={{ scaleX: slideProgressRatio }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>

            {/* Top Presentation Toolbar */}
            <header
              className={`px-5 sm:px-8 py-3 flex items-center justify-between gap-4 border-b ${
                isLightMode
                  ? 'bg-white/85 border-black/[0.08]'
                  : 'bg-[#1A070D]/90 border-white/[0.08]'
              } backdrop-blur-xl`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <RamyaLogo alt="SIPRAM" className="w-7 h-7 object-contain shrink-0" />
                <span className="text-sm font-bold tracking-tight truncate">
                  {book.title} · {book.gugusDepan}
                </span>
              </div>

              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                <span className="text-xs font-medium news-muted tabular-nums">
                  Slide {activeIndex + 1} / {displayedList.length}
                </span>
                <button
                  type="button"
                  onClick={() => setIsAutoPlaying((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    isAutoPlaying
                      ? 'bg-[#9b0923] text-white'
                      : secondaryBtnCls
                  }`}
                >
                  {isAutoPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Jeda Putar</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Putar Otomatis</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handlePrintBook}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${secondaryBtnCls}`}
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Cetak PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAutoPlaying(false);
                    setIsPresentationOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#9b0923] hover:bg-[#800020] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Tutup</span>
                </button>
              </div>
            </header>

            {/* Centered Animated Slide Stage */}
            <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-8">
              <AnimatePresence mode="wait" custom={navDirection}>
                <motion.div
                  key={`slide-${activeChapter.id}`}
                  custom={navDirection}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className={`max-w-5xl mx-auto rounded-[24px] p-6 sm:p-10 ${surfaceCls}`}
                >
                  {renderChapterBody(activeChapter, true)}
                </motion.div>
              </AnimatePresence>
            </main>

            {/* Slide Navigation Bar */}
            <footer
              className={`px-5 sm:px-8 py-3 border-t flex items-center justify-between gap-4 ${
                isLightMode
                  ? 'bg-white/85 border-black/[0.08]'
                  : 'bg-[#1A070D]/90 border-white/[0.08]'
              }`}
            >
              <button
                type="button"
                disabled={activeIndex <= 0}
                onClick={() => {
                  setIsAutoPlaying(false);
                  handleStep(-1);
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap ${secondaryBtnCls}`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Sebelumnya</span>
              </button>

              <div className="hidden md:flex items-center gap-1.5 overflow-x-auto max-w-2xl">
                {displayedList.map((ch, idx) => (
                  <button
                    key={ch.id}
                    type="button"
                    title={`Slide ${idx + 1}: ${ch.title}`}
                    onClick={() => {
                      setIsAutoPlaying(false);
                      selectChapter(ch.id);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold tabular-nums transition-colors cursor-pointer shrink-0 flex items-center gap-1 ${
                      idx === activeIndex ? 'bg-[#9b0923] text-white' : secondaryBtnCls
                    }`}
                  >
                    <GuideIcon iconKey={ch.iconKey} className="w-3 h-3" />
                    <span>{ch.numberLabel}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={activeIndex >= displayedList.length - 1}
                onClick={() => {
                  setIsAutoPlaying(false);
                  handleStep(1);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9b0923] hover:bg-[#800020] text-white text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <span>Berikutnya</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Photo Lightbox Preview Modal */}
      <AnimatePresence>
        {lightboxPhoto && (
          <motion.div
            key="guide-photo-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setLightboxPhoto(null)}
            className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 no-print"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="max-w-2xl w-full rounded-[24px] overflow-hidden bg-[#18080D] border border-white/15 shadow-2xl"
            >
              <div className="relative aspect-[16/10] bg-black">
                <img
                  src={lightboxPhoto.src}
                  alt={lightboxPhoto.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(null)}
                  aria-label="Tutup pratinjau foto"
                  className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/60 hover:bg-[#9b0923] text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 sm:p-5 space-y-1">
                <div className="text-[11px] font-semibold text-rose-300">
                  {lightboxPhoto.sourceLabel}
                </div>
                <h5 className="text-base font-bold text-white">{lightboxPhoto.title}</h5>
                <p className="text-xs text-slate-300 leading-relaxed">{lightboxPhoto.caption}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Print-Only Complete Handbook Layout */}
      <div className="hidden print:block bg-white text-slate-900 p-6 space-y-8">
        <header className="border-b-4 border-double border-slate-900 pb-4 flex items-center gap-4">
          <RamyaLogo alt="SIPRAM" className="w-12 h-12 object-contain shrink-0" />
          <div className="flex-1">
            <div className="text-xs font-bold uppercase tracking-widest text-[#800020]">
              BUKU PANDUAN &amp; PRESENTASI SISTEM
            </div>
            <h1 className="text-xl font-extrabold text-slate-900">
              {book.title} — {book.gugusDepan}
            </h1>
            <p className="text-xs text-slate-600">
              {book.totalChapters} Bab · {book.totalMenuModules} Modul · {book.totalSubmenus} Submenu
              · Disusun otomatis pada {book.generatedDateLabel}
            </p>
          </div>
        </header>

        {book.chapters.map((ch) => (
          <section key={ch.id} className="break-inside-avoid border-b border-slate-200 pb-6 space-y-3">
            <div className="text-xs font-bold text-[#800020]">
              Bab {ch.numberLabel} · {ch.category} · {ch.audience}
            </div>
            <h2 className="text-base font-bold text-slate-900">{ch.title}</h2>
            <p className="text-xs text-slate-700 leading-relaxed">{ch.summary}</p>
            <p className="text-xs text-slate-600 leading-relaxed">
              <strong>Cara Kerja:</strong> {ch.howItWorksIntro}
            </p>
            {ch.workflows && ch.workflows.length > 0 && (
              <ol className="list-decimal pl-4 space-y-1 text-xs text-slate-700">
                {ch.workflows.map((wf) => (
                  <li key={wf.title}>
                    <strong>{wf.title}:</strong> {wf.detail}
                  </li>
                ))}
              </ol>
            )}
            {ch.subFeatures && ch.subFeatures.length > 0 && (
              <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-slate-700 pt-1">
                {ch.subFeatures.map((sf) => (
                  <li key={sf.id}>
                    <strong>{sf.label}:</strong> {sf.description} <em>({sf.howItWorks})</em>
                  </li>
                ))}
              </ul>
            )}
            {ch.portalLinks && ch.portalLinks.length > 0 && (
              <ul className="space-y-1 text-xs text-slate-700 pt-1">
                {ch.portalLinks.map((pl) => (
                  <li key={pl.label}>
                    <strong>{pl.label}</strong> ({pl.audience}): {pl.url}
                  </li>
                ))}
              </ul>
            )}
            {ch.roleMatrix && ch.roleMatrix.length > 0 && (
              <ul className="space-y-1 text-xs text-slate-700 pt-1">
                {ch.roleMatrix.map((rm) => (
                  <li key={rm.role}>
                    <strong>{rm.role}</strong> — {rm.scope}: {rm.capabilities}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <footer className="pt-2 flex items-center justify-between text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Layers className="w-3 h-3" /> {book.gugusDepan}
          </span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" /> {book.generatedDateLabel}
          </span>
          <span className="inline-flex items-center gap-1">
            <Users className="w-3 h-3" /> {book.totalRecords} data terkelola
          </span>
        </footer>
      </div>
    </MotionConfig>
  );
};
