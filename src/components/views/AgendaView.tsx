import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  HardDrive,
  Info,
  KeyRound,
  Link2,
  Lock,
  Mail,
  MessageCircle,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { PWAInstallState } from '../../hooks/usePWAInstall';
import {
  AccountType,
  Agenda,
  CheckInResult,
  ManagedMenuId,
  ManagedUserRecord,
  MenuId,
  Organisasi,
  PengaturanAgenda,
  PesertaAgenda,
  RencanaKegiatan,
  SipramukaData,
  SubmenuId,
  UserPermissions,
  VisibilitasAgenda,
} from '../../types/sipramuka';
import {
  ACCOUNT_TYPE_LABELS,
  ALL_MANAGED_MENUS,
  MANAGED_MENU_OPTIONS,
  getDefaultMenusForRole,
  resolveAllowedMenus,
} from '../../utils/accessControl';
import {
  getAgendaTargetOrganizations,
  getAgendaVisibilityMeta,
  resolveAgendaVisibility,
} from '../../utils/agendaVisibility';
import { copyJSONToClipboard, downloadJSON } from '../../utils/exportUtils';
import {
  buildPublicMemberFormUrl,
  isDevOrPreviewOrigin,
  normalizeBaseOrigin,
  VERCEL_PRODUCTION_URL,
} from '../../utils/publicRouteUtils';
import { MENU_STRUCTURE } from '../../data/seedData';
import { Modal } from '../Modal';
import { RamyaLogo } from '../RamyaLogo';
import { SipramyaAppDownloadModal } from '../SipramyaAppDownloadModal';
import { AppGuideBookPanel } from './AppGuideBookPanel';
import { AuditLogPanel } from './AuditLogPanel';
import { CheckInQrPanel } from './CheckInQrPanel';
import { RencanaVerifikasiPanel } from './RencanaVerifikasiPanel';

export interface AuthAccountSummary {
  id?: string;
  username: string;
  email: string;
  role: string;
  accountType: AccountType;
  permissions: UserPermissions;
  allowedMenus?: ManagedMenuId[];
  isEnvAdmin?: boolean;
}

export interface UpdateAuthAccountPayload {
  currentPassword: string;
  newUsername?: string;
  newEmail?: string;
  newPassword?: string;
}

interface AgendaViewProps {
  activeSubmenu: SubmenuId;
  data: SipramukaData;
  focusedAgendaId?: number | null;
  onClearFocusedAgenda?: () => void;
  initialCheckInResult?: CheckInResult | null;
  isSyncing?: boolean;
  firestoreError?: string | null;
  authToken?: string | null;
  authUser?: AuthAccountSummary | null;
  permissions?: UserPermissions;
  onNavigate: (menuId: MenuId, submenuId: SubmenuId) => void;
  onAddAgenda: (payload: Omit<Agenda, 'id'>) => void;
  onUpdateAgenda: (id: number, updates: Partial<Agenda>) => void;
  onDeleteAgenda: (id: number) => void;
  onUpdateRencanaKegiatan?: (id: number, updates: Partial<RencanaKegiatan>) => void;
  onAddPeserta: (
    payload: Omit<PesertaAgenda, 'id' | 'kodeTiket' | 'checkin' | 'waktuCheckin'> & {
      kodeTiket?: string;
    }
  ) => void;
  onAddTamuAgenda?: (payload: {
    nama: string;
    nta?: string;
    acara: string;
    kategoriPeserta: 'Pembina' | 'Tamu';
    jabatanTamu?: string;
    instansiTamu?: string;
    sessionName?: string;
  }) => PesertaAgenda;
  onDeletePeserta: (id: number) => void;
  onCheckInByCode: (
    kodeOrNta: string,
    targetAgendaName?: string,
    sessionName?: string
  ) => CheckInResult;
  onUndoCheckIn: (id: number) => void;
  onOpenKtaPopup?: (rawCode: string, scannedAt?: string) => void;
  onOpenPublicMemberForm?: () => void;
  onUpdatePengaturan: (updates: Partial<PengaturanAgenda>) => void;
  onImportBackup: (jsonText: string) => boolean;
  onResetSeed: () => void;
  onSyncGas: (url?: string) => void;
  onUpdateAuthAccount?: (
    payload: UpdateAuthAccountPayload
  ) => Promise<{ ok: boolean; error?: string }>;
  pwaInstall?: PWAInstallState;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const inputClass =
  'w-full px-3 py-2 rounded-lg border border-[#4E2231] bg-[#16070C] text-[#FAF2F5] placeholder:text-[#9C7683] text-sm focus:outline-none focus:border-[#800020]';

const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MONTH_INDEX: Record<string, number> = {
  januari: 0,
  februari: 1,
  maret: 2,
  april: 3,
  mei: 4,
  juni: 5,
  juli: 6,
  agustus: 7,
  september: 8,
  oktober: 9,
  november: 10,
  desember: 11,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatISODatesToIndonesian(startISO: string, endISO?: string): string {
  if (!startISO) return '';
  const [y1, m1, d1] = startISO.split('-').map(Number);
  if (!y1 || !m1 || !d1) return startISO;
  const monthName1 = MONTHS_ID[m1 - 1] ?? '';

  if (endISO && endISO !== startISO) {
    const [y2, m2, d2] = endISO.split('-').map(Number);
    if (y2 && m2 && d2) {
      const monthName2 = MONTHS_ID[m2 - 1] ?? '';
      if (y1 === y2 && m1 === m2) {
        return `${d1} - ${d2} ${monthName1} ${y1}`;
      }
      if (y1 === y2) {
        return `${d1} ${monthName1} - ${d2} ${monthName2} ${y1}`;
      }
      return `${d1} ${monthName1} ${y1} - ${d2} ${monthName2} ${y2}`;
    }
  }
  return `${d1} ${monthName1} ${y1}`;
}

function parseIndonesianDateRangeToISO(tanggalStr?: string): { start: string; end: string } {
  if (!tanggalStr) return { start: '', end: '' };
  const trimmed = tanggalStr.trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { start: trimmed, end: '' };
  }

  const sameMonthRange = trimmed.match(/^(\d{1,2})\s*[-–]\s*(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})$/);
  if (sameMonthRange) {
    const mIdx = MONTH_INDEX[sameMonthRange[3].toLowerCase()];
    if (mIdx !== undefined) {
      const year = Number(sameMonthRange[4]);
      const d1 = Number(sameMonthRange[1]);
      const d2 = Number(sameMonthRange[2]);
      return {
        start: `${year}-${pad2(mIdx + 1)}-${pad2(d1)}`,
        end: `${year}-${pad2(mIdx + 1)}-${pad2(d2)}`,
      };
    }
  }

  const singleDate = trimmed.match(/^(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})$/);
  if (singleDate) {
    const mIdx = MONTH_INDEX[singleDate[2].toLowerCase()];
    if (mIdx !== undefined) {
      const year = Number(singleDate[3]);
      const d1 = Number(singleDate[1]);
      return {
        start: `${year}-${pad2(mIdx + 1)}-${pad2(d1)}`,
        end: '',
      };
    }
  }

  return { start: '', end: '' };
}

function parseTimeRange(waktuStr?: string): { start: string; end: string } {
  if (!waktuStr) return { start: '08:00', end: '16:00' };
  const matches = waktuStr.match(/\d{2}:\d{2}/g);
  if (!matches || matches.length === 0) return { start: '08:00', end: '' };
  if (matches.length === 1) return { start: matches[0], end: '' };
  return { start: matches[0], end: matches[1] };
}

function normalizeWhatsAppNumber(phone?: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return `62${digits}`;
}

function normalizeValidEmail(email?: string): string | null {
  if (!email) return null;
  const trimmed = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) return null;
  return trimmed.toLowerCase();
}

interface AgendaFormModalContentProps {
  editingAcara: Agenda | null;
  organisasiList: Organisasi[];
  onCancel: () => void;
  onSave: (payload: Omit<Agenda, 'id'>) => void;
}

const AgendaFormModalContent: React.FC<AgendaFormModalContentProps> = ({
  editingAcara,
  organisasiList,
  onCancel,
  onSave,
}) => {
  const parsedDates = parseIndonesianDateRangeToISO(editingAcara?.tanggal);
  const parsedTimes = parseTimeRange(editingAcara?.waktu);

  const [nama, setNama] = useState(editingAcara?.nama ?? '');
  const [status, setStatus] = useState<Agenda['status']>(
    editingAcara?.status ?? 'Pendaftaran Dibuka'
  );
  const [tingkatKegiatan, setTingkatKegiatan] = useState<'Kwartir' | 'Ambalan'>(
    editingAcara?.tingkatKegiatan === 'Ambalan' ? 'Ambalan' : 'Kwartir'
  );
  const [visibilitas, setVisibilitas] = useState<VisibilitasAgenda>(() =>
    editingAcara ? resolveAgendaVisibility(editingAcara) : 'semua'
  );
  const [organisasiTarget, setOrganisasiTarget] = useState<string[]>(() =>
    editingAcara ? getAgendaTargetOrganizations(editingAcara) : []
  );
  const [manualOrgInput, setManualOrgInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [tanggalMulai, setTanggalMulai] = useState(parsedDates.start);
  const [tanggalSelesai, setTanggalSelesai] = useState(parsedDates.end);
  const [jamMulai, setJamMulai] = useState(parsedTimes.start);
  const [jamSelesai, setJamSelesai] = useState(parsedTimes.end);
  const [lokasi, setLokasi] = useState(editingAcara?.lokasi ?? '');
  const [kuota, setKuota] = useState(editingAcara?.kuota ?? 100);
  const [catatan, setCatatan] = useState(editingAcara?.catatan ?? '');
  const [sesiText, setSesiText] = useState(() => (editingAcara?.sesiDaftar || []).join(', '));

  const availableOrgOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ nama: string; jenis?: string }> = [];
    for (const org of organisasiList) {
      const name = String(org?.nama || '').trim();
      const key = name.toLowerCase();
      if (!name || seen.has(key)) continue;
      seen.add(key);
      list.push({ nama: name, jenis: org.jenis });
    }
    for (const existing of organisasiTarget) {
      const name = existing.trim();
      const key = name.toLowerCase();
      if (!name || seen.has(key)) continue;
      seen.add(key);
      list.push({ nama: name });
    }
    return list;
  }, [organisasiList, organisasiTarget]);

  const toggleOrgTarget = (orgName: string) => {
    const targetKey = orgName.trim().toLowerCase();
    setFormError(null);
    setOrganisasiTarget((prev) => {
      const exists = prev.some((item) => item.trim().toLowerCase() === targetKey);
      if (exists) {
        return prev.filter((item) => item.trim().toLowerCase() !== targetKey);
      }
      return [...prev, orgName.trim()];
    });
  };

  const handleAddManualOrg = () => {
    const trimmed = manualOrgInput.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (!organisasiTarget.some((item) => item.trim().toLowerCase() === key)) {
      setOrganisasiTarget((prev) => [...prev, trimmed]);
    }
    setManualOrgInput('');
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanedTargets: string[] = [];
    const seen = new Set<string>();
    for (const item of organisasiTarget) {
      const trimmed = item.trim();
      const key = trimmed.toLowerCase();
      if (!trimmed || seen.has(key)) continue;
      seen.add(key);
      cleanedTargets.push(trimmed);
    }

    if (visibilitas === 'organisasi' && cleanedTargets.length === 0) {
      setFormError('Pilih minimal satu organisasi target untuk agenda internal organisasi.');
      return;
    }

    setFormError(null);
    const formattedDate =
      formatISODatesToIndonesian(tanggalMulai, tanggalSelesai) ||
      editingAcara?.tanggal ||
      tanggalMulai;
    const formattedTime = jamMulai
      ? jamSelesai
        ? `${jamMulai} - ${jamSelesai} WIB`
        : `${jamMulai} WIB`
      : '';

    onSave({
      nama: nama.trim(),
      tanggal: formattedDate,
      waktu: formattedTime || undefined,
      lokasi: lokasi.trim(),
      kuota: Math.max(1, Number(kuota) || 100),
      terdaftar: editingAcara?.terdaftar ?? 0,
      tingkatKegiatan,
      status,
      visibilitas,
      organisasiTarget: visibilitas === 'organisasi' ? cleanedTargets : [],
      ambalanPenyelenggara:
        visibilitas === 'organisasi'
          ? editingAcara?.ambalanPenyelenggara ||
            (tingkatKegiatan === 'Ambalan' && cleanedTargets.length === 1
              ? cleanedTargets[0]
              : '')
          : editingAcara?.ambalanPenyelenggara || '',
      catatan: catatan.trim() || undefined,
      sesiDaftar: sesiText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
  };

  const visibilityOptions: Array<{
    value: VisibilitasAgenda;
    title: string;
    desc: string;
    icon: React.ReactNode;
  }> = [
    {
      value: 'semua',
      title: 'Publik (Semua Orang)',
      desc: 'Tampil di Website, non-anggota, Anggota & semua Organisasi.',
      icon: <Globe className="w-4 h-4 shrink-0" />,
    },
    {
      value: 'anggota',
      title: 'Khusus Anggota Terdaftar',
      desc: 'Hanya anggota Pramuka terverifikasi, Organisasi & Admin.',
      icon: <Users className="w-4 h-4 shrink-0" />,
    },
    {
      value: 'organisasi',
      title: 'Khusus Organisasi Tertentu',
      desc: 'Hanya anggota organisasi terpilih & Admin yang dapat melihat.',
      icon: <Building2 className="w-4 h-4 shrink-0" />,
    },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-sm">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Nama Kegiatan</label>
          <input
            required
            type="text"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Contoh: Perkemahan Bakti & Pelantikan"
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as Agenda['status'])}
            className={inputClass}
          >
            <option value="Pendaftaran Dibuka">Pendaftaran Dibuka</option>
            <option value="Akan Datang">Akan Datang</option>
            <option value="Berlangsung">Berlangsung</option>
            <option value="Selesai">Selesai</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
            Tingkat Kegiatan (Menentukan Kategori Poin Anggota)
          </label>
          <select
            value={tingkatKegiatan}
            onChange={(e) => setTingkatKegiatan(e.target.value as 'Kwartir' | 'Ambalan')}
            className={inputClass}
          >
            <option value="Kwartir">Tingkat Kwartir (Kwarran / DKR — +25/+45 Poin)</option>
            <option value="Ambalan">Tingkat Ambalan (Pangkalan — +20/+35 Poin)</option>
          </select>
        </div>
      </div>

      {/* Pengaturan Visibilitas / Hak Akses Lihat Agenda */}
      <div className="rounded-xl border border-[#4E2231] bg-[#16070C]/80 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-white flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-rose-300 shrink-0" />
            <span>Siapa yang Bisa Melihat Agenda Ini?</span>
          </label>
          <span className="text-[10px] font-medium text-[#B894A1]">
            Admin selalu dapat melihat semua agenda
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {visibilityOptions.map((opt) => {
            const active = visibilitas === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setVisibilitas(opt.value);
                  setFormError(null);
                }}
                className={`text-left rounded-xl p-2.5 border transition-all cursor-pointer ${
                  active
                    ? 'border-rose-400 bg-rose-950/60 text-white ring-1 ring-rose-400/50'
                    : 'border-[#3D1A26] bg-[#1F0B12] text-[#DFC7CF] hover:border-[#6A3045]'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold text-xs">
                  <span className={active ? 'text-rose-300' : 'text-[#B894A1]'}>{opt.icon}</span>
                  <span className="leading-tight">{opt.title}</span>
                </div>
                <p className="mt-1 text-[10.5px] leading-snug text-[#B894A1]">{opt.desc}</p>
              </button>
            );
          })}
        </div>

        {visibilitas === 'organisasi' && (
          <div className="pt-2 border-t border-[#331520] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#E5CDD5]">
                Pilih Organisasi / Ambalan yang Diizinkan ({organisasiTarget.length} dipilih)
              </span>
              {availableOrgOptions.length > 1 && (
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setOrganisasiTarget(availableOrgOptions.map((o) => o.nama));
                      setFormError(null);
                    }}
                    className="text-rose-300 hover:underline font-medium cursor-pointer"
                  >
                    Pilih Semua
                  </button>
                  {organisasiTarget.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setOrganisasiTarget([])}
                      className="text-[#B894A1] hover:text-white cursor-pointer"
                    >
                      Kosongkan
                    </button>
                  )}
                </div>
              )}
            </div>

            {availableOrgOptions.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
                {availableOrgOptions.map((org) => {
                  const checked = organisasiTarget.some(
                    (item) => item.trim().toLowerCase() === org.nama.toLowerCase()
                  );
                  return (
                    <label
                      key={org.nama}
                      className={`flex items-center gap-2 rounded-lg px-2.5 py-2 border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'border-rose-400/70 bg-rose-950/50 text-white'
                          : 'border-[#3D1A26] bg-[#1F0B12] text-[#DFC7CF] hover:bg-[#2A1019]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleOrgTarget(org.nama)}
                        className="rounded accent-rose-500 shrink-0"
                      />
                      <span className="truncate font-medium">{org.nama}</span>
                      {org.jenis && (
                        <span className="ml-auto text-[10px] text-[#B894A1] shrink-0">
                          {org.jenis}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={manualOrgInput}
                onChange={(e) => setManualOrgInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddManualOrg();
                  }
                }}
                placeholder="Tambah nama organisasi manual (opsional)..."
                className={`${inputClass} text-xs py-1.5`}
              />
              <button
                type="button"
                onClick={handleAddManualOrg}
                className="px-3 py-1.5 rounded-lg border border-[#4E2231] bg-[#2C101A] hover:bg-[#3A1623] text-xs font-semibold text-white shrink-0 cursor-pointer"
              >
                Tambah
              </button>
            </div>
          </div>
        )}

        {formError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
            {formError}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
            Tanggal Pelaksanaan (Mulai)
          </label>
          <input
            required
            type="date"
            value={tanggalMulai}
            onChange={(e) => setTanggalMulai(e.target.value)}
            className={`${inputClass} [color-scheme:dark]`}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
            Tanggal Selesai (Opsional)
          </label>
          <input
            type="date"
            value={tanggalSelesai}
            min={tanggalMulai || undefined}
            onChange={(e) => setTanggalSelesai(e.target.value)}
            className={`${inputClass} [color-scheme:dark]`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
            Waktu & Jam Mulai
          </label>
          <input
            required
            type="time"
            value={jamMulai}
            onChange={(e) => setJamMulai(e.target.value)}
            className={`${inputClass} [color-scheme:dark]`}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
            Jam Selesai (Opsional)
          </label>
          <input
            type="time"
            value={jamSelesai}
            onChange={(e) => setJamSelesai(e.target.value)}
            className={`${inputClass} [color-scheme:dark]`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Lokasi</label>
          <input
            required
            type="text"
            value={lokasi}
            onChange={(e) => setLokasi(e.target.value)}
            placeholder="Bumi Perkemahan Cibubur"
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Kuota Peserta</label>
          <input
            required
            type="number"
            min={1}
            value={kuota}
            onChange={(e) => setKuota(Number(e.target.value))}
            className={`${inputClass} tabular-nums`}
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
          Sesi Presensi Multi-Sesi / Perkemahan (Opsional, pisahkan dengan koma)
        </label>
        <input
          type="text"
          value={sesiText}
          onChange={(e) => setSesiText(e.target.value)}
          placeholder="Contoh: Registrasi Awal, Upacara Pembukaan, Api Unggun, Kepulangan"
          className={inputClass}
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Catatan</label>
        <textarea
          rows={3}
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          placeholder="Perlengkapan wajib, dresscode seragam pramuka, atau informasi tambahan..."
          className={`${inputClass} resize-y`}
        />
      </div>

      <div className="pt-2 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-lg border border-[#4E2231] text-[#DFC7CF] hover:bg-[#2C101A] font-medium"
        >
          Batal
        </button>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white font-semibold"
        >
          {editingAcara ? 'Simpan Perubahan' : 'Terbitkan Agenda'}
        </button>
      </div>
    </form>
  );
};

interface UndanganRecipient {
  key: string;
  nama: string;
  peran: string;
  kategori: 'Anggota' | 'Pembina';
  noTelepon?: string;
  email?: string;
}

export const AgendaView: React.FC<AgendaViewProps> = ({
  activeSubmenu,
  data,
  focusedAgendaId = null,
  onClearFocusedAgenda,
  initialCheckInResult,
  isSyncing = false,
  firestoreError = null,
  authToken = null,
  authUser = null,
  permissions = { canCreate: true, canEdit: true, canDelete: true },
  onNavigate,
  onAddAgenda,
  onUpdateAgenda,
  onDeleteAgenda,
  onUpdateRencanaKegiatan,
  onAddPeserta,
  onAddTamuAgenda,
  onDeletePeserta,
  onCheckInByCode,
  onUndoCheckIn,
  onOpenKtaPopup,
  onOpenPublicMemberForm,
  onUpdatePengaturan,
  onImportBackup,
  onResetSeed,
  onSyncGas,
  onUpdateAuthAccount,
  pwaInstall,
  onNotify,
}) => {
  const isAdminUtama = !authUser || authUser.accountType === 'admin_utama';
  const canCreate = isAdminUtama || Boolean(permissions.canCreate);
  const canEdit = isAdminUtama || Boolean(permissions.canEdit);
  const canDelete = isAdminUtama || Boolean(permissions.canDelete);

  const [search, setSearch] = useState('');
  const [kegiatanFilter, setKegiatanFilter] = useState<string>('Semua');
  const [highlightedAgendaId, setHighlightedAgendaId] = useState<number | null>(null);
  const agendaCardRefs = useRef<Record<number, HTMLDivElement | null>>({});

  useEffect(() => {
    if (activeSubmenu !== 'daftar-acara' || !focusedAgendaId) return;
    setHighlightedAgendaId(focusedAgendaId);
    const scrollTimer = window.setTimeout(() => {
      const target = agendaCardRefs.current[focusedAgendaId];
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);
    const clearTimer = window.setTimeout(() => {
      setHighlightedAgendaId((curr) => (curr === focusedAgendaId ? null : curr));
      onClearFocusedAgenda?.();
    }, 3600);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [activeSubmenu, focusedAgendaId, onClearFocusedAgenda]);

  const [acaraModalOpen, setAcaraModalOpen] = useState(false);
  const [editingAcara, setEditingAcara] = useState<Agenda | null>(null);
  const [pesertaModalOpen, setPesertaModalOpen] = useState(false);
  const [tamuModalOpen, setTamuModalOpen] = useState(false);
  const [confirmResetSeed, setConfirmResetSeed] = useState(false);
  const [copiedPublicFormUrl, setCopiedPublicFormUrl] = useState(false);
  const [isEditingPublicFormDomain, setIsEditingPublicFormDomain] = useState(false);
  const [publicFormDomainDraft, setPublicFormDomainDraft] = useState('');
  const [settingsTab, setSettingsTab] = useState<
    'akun' | 'umum' | 'tampilan' | 'formulir' | 'akses' | 'data' | 'panduan' | 'tentang'
  >('umum');
  const [settingsSearch, setSettingsSearch] = useState('');
  const [mobileSettingsDetailOpen, setMobileSettingsDetailOpen] = useState(false);
  const [managedUserSearch, setManagedUserSearch] = useState('');
  const [isAppDownloadModalOpen, setIsAppDownloadModalOpen] = useState(false);

  // Account credentials form state
  const [accountUsername, setAccountUsername] = useState(authUser?.username ?? '');
  const [accountEmail, setAccountEmail] = useState(authUser?.email ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingAccount, setSavingAccount] = useState(false);

  // Admin Utama: Manajemen Akses & Akun Pengguna state
  const [managedUsers, setManagedUsers] = useState<ManagedUserRecord[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [createUserModalOpen, setCreateUserModalOpen] = useState(false);
  const [newUserUsername, setNewUserUsername] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [showNewUserPass, setShowNewUserPass] = useState(false);
  const [newUserRole, setNewUserRole] = useState('Pengelola Data Administrasi');
  const [newUserType, setNewUserType] = useState<AccountType>('pengelola_administrasi');
  const [newUserMenus, setNewUserMenus] = useState<ManagedMenuId[]>(
    getDefaultMenusForRole('pengelola_administrasi')
  );
  const [newUserPerms, setNewUserPerms] = useState<UserPermissions>({
    canCreate: true,
    canEdit: true,
    canDelete: false,
  });
  const [savingManagedUser, setSavingManagedUser] = useState(false);

  const [editingManagedUser, setEditingManagedUser] = useState<ManagedUserRecord | null>(null);
  const [editUserRole, setEditUserRole] = useState('');
  const [editUserEmail, setEditUserEmail] = useState('');
  const [editUserNewPassword, setEditUserNewPassword] = useState('');
  const [editUserType, setEditUserType] = useState<AccountType>('pengelola_administrasi');
  const [editUserMenus, setEditUserMenus] = useState<ManagedMenuId[]>(
    getDefaultMenusForRole('pengelola_administrasi')
  );
  const [editUserPerms, setEditUserPerms] = useState<UserPermissions>({
    canCreate: true,
    canEdit: true,
    canDelete: false,
  });
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  const fetchManagedUsers = useCallback(async () => {
    if (!authToken || !isAdminUtama) return;
    setLoadingUsers(true);
    setUsersError(null);
    try {
      const res = await fetch('/api/auth/users', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        users?: ManagedUserRecord[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(json.users)) {
        setUsersError(json.error || 'Gagal memuat daftar akun pengguna.');
        return;
      }
      setManagedUsers(json.users);
    } catch {
      setUsersError('Koneksi ke server terputus saat memuat daftar akun.');
    } finally {
      setLoadingUsers(false);
    }
  }, [authToken, isAdminUtama]);

  useEffect(() => {
    if (activeSubmenu === 'pengaturan' && isAdminUtama && authToken) {
      void fetchManagedUsers();
    }
  }, [activeSubmenu, isAdminUtama, authToken, fetchManagedUsers]);

  // Undangan WhatsApp Modal state
  const [undanganModalOpen, setUndanganModalOpen] = useState(false);
  const [undanganAgendaName, setUndanganAgendaName] = useState(data.agenda[0]?.nama ?? '');
  const [undanganCatatan, setUndanganCatatan] = useState('');
  const [recipientSearch, setRecipientSearch] = useState('');
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [waGatewayConfigured, setWaGatewayConfigured] = useState(false);
  const [waGatewayProvider, setWaGatewayProvider] = useState<string | null>(null);
  const [waGatewayChecked, setWaGatewayChecked] = useState(false);
  const [waBroadcastNotice, setWaBroadcastNotice] = useState<string | null>(null);
  const [isSendingWa, setIsSendingWa] = useState(false);
  const [isEditingMessage, setIsEditingMessage] = useState(false);
  const [customMessageTemplate, setCustomMessageTemplate] = useState('');
  const [waDeliveryStatus, setWaDeliveryStatus] = useState<
    Record<string, { status: 'sent' | 'opened' | 'failed'; detail?: string }>
  >({});
  const [emailGatewayConfigured, setEmailGatewayConfigured] = useState(false);
  const [emailGatewayProvider, setEmailGatewayProvider] = useState<string | null>(null);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailDeliveryStatus, setEmailDeliveryStatus] = useState<
    Record<string, { status: 'sent' | 'opened' | 'failed'; detail?: string }>
  >({});

  useEffect(() => {
    if (!undanganModalOpen || !authToken) return;
    let active = true;
    fetch('/api/whatsapp/status', {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { configured?: boolean; provider?: string | null } | null) => {
        if (!active || !json) return;
        setWaGatewayConfigured(Boolean(json.configured));
        setWaGatewayProvider(json.provider ?? null);
        setWaGatewayChecked(true);
      })
      .catch(() => {
        if (active) setWaGatewayChecked(true);
      });

    fetch('/api/email/status', {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { configured?: boolean; provider?: string | null } | null) => {
        if (!active || !json) return;
        setEmailGatewayConfigured(Boolean(json.configured));
        setEmailGatewayProvider(json.provider ?? null);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [undanganModalOpen, authToken]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const publicFormQrRef = useRef<HTMLDivElement | null>(null);

  const handleDownloadPublicFormQr = useCallback(
    (encodedUrl: string) => {
      const svgEl = publicFormQrRef.current?.querySelector('svg');
      if (!svgEl) {
        onNotify('QR Code belum siap untuk diunduh.', 'error');
        return;
      }

      const cloned = svgEl.cloneNode(true) as SVGSVGElement;
      const rawWidth = cloned.getAttribute('width') || String(svgEl.clientWidth || 140);
      const rawHeight = cloned.getAttribute('height') || String(svgEl.clientHeight || 140);
      const vbW = Number.parseFloat(rawWidth) || 140;
      const vbH = Number.parseFloat(rawHeight) || 140;
      if (!cloned.getAttribute('viewBox')) {
        cloned.setAttribute('viewBox', `0 0 ${vbW} ${vbH}`);
      }
      cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      cloned.setAttribute('width', '720');
      cloned.setAttribute('height', '720');
      cloned.setAttribute('shape-rendering', 'crispEdges');

      const svgMarkup = new XMLSerializer().serializeToString(cloned);
      const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
      const blobUrl = URL.createObjectURL(svgBlob);

      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 840;
          canvas.height = 980;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(blobUrl);
            onNotify('Browser tidak mendukung pembuatan gambar QR.', 'error');
            return;
          }

          // Pure white background with generous quiet zone for reliable phone scanning
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(img, 60, 50, 720, 720);

          ctx.fillStyle = '#0F172A';
          ctx.font = '700 32px "One UI Sans", "One UI Sans App VF", "OneUI Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('Formulir Pendaftaran Anggota', canvas.width / 2, 825);

          ctx.fillStyle = '#475569';
          ctx.font = '500 20px "One UI Sans", "One UI Sans App VF", "OneUI Sans", sans-serif';
          ctx.fillText(
            `${data.pengaturanAgenda.namaGugusDepan || 'SIPRAM'} · Scan tanpa login`,
            canvas.width / 2,
            862
          );

          // Show the encoded URL cleanly underneath for verification
          const displayUrl =
            encodedUrl.length > 56 ? `${encodedUrl.slice(0, 53)}...` : encodedUrl;
          ctx.fillStyle = '#64748B';
          ctx.font = '500 16px "One UI Sans", "One UI Sans App VF", "OneUI Sans", sans-serif';
          ctx.fillText(displayUrl, canvas.width / 2, 912);

          const pngUrl = canvas.toDataURL('image/png');
          const link = document.createElement('a');
          link.href = pngUrl;
          link.download = 'qr-formulir-anggota-dkr-selaawi.png';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          onNotify('Gambar QR Code formulir berhasil diunduh.', 'success');
        } finally {
          URL.revokeObjectURL(blobUrl);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(blobUrl);
        onNotify('Gagal memproses gambar QR Code.', 'error');
      };
      img.src = blobUrl;
    },
    [data.pengaturanAgenda.namaGugusDepan, onNotify]
  );

  // Hanya tampilkan data Anggota dan Pembina (tanpa data Pengurus)
  const allRecipients = useMemo<UndanganRecipient[]>(() => {
    const list: UndanganRecipient[] = [];
    data.anggota.forEach((a) => {
      list.push({
        key: `anggota-${a.id}`,
        nama: a.nama,
        peran: `${a.golongan} ${a.tingkatan} · ${a.ambalan}`,
        kategori: 'Anggota',
        noTelepon: a.noTelepon,
        email: a.email,
      });
    });
    data.pembina.forEach((pb) => {
      const unitInfo = pb.unit && pb.unit !== '-' ? pb.unit : null;
      list.push({
        key: `pembina-${pb.id}`,
        nama: pb.nama,
        peran: [pb.jabatan || 'Pembina', unitInfo].filter(Boolean).join(' · '),
        kategori: 'Pembina',
        noTelepon: pb.noTelepon,
        email: pb.email,
      });
    });
    return list;
  }, [data.anggota, data.pembina]);

  const filteredRecipients = useMemo(() => {
    const q = recipientSearch.trim().toLowerCase();
    return allRecipients.filter(
      (r) =>
        !q ||
        r.nama.toLowerCase().includes(q) ||
        r.peran.toLowerCase().includes(q) ||
        (r.noTelepon ?? '').includes(q) ||
        (r.email ?? '').toLowerCase().includes(q)
    );
  }, [allRecipients, recipientSearch]);

  const selectedAgendaObj = useMemo(
    () => data.agenda.find((a) => a.nama === undanganAgendaName) ?? data.agenda[0] ?? null,
    [data.agenda, undanganAgendaName]
  );

  const authAccountEmail =
    authUser?.email && !authUser.email.toLowerCase().endsWith('.local')
      ? normalizeValidEmail(authUser.email) || ''
      : '';
  const adminSenderName =
    data.pengaturanAgenda.namaAdmin?.trim() || authUser?.username || 'Admin SIPRAM';
  const adminSenderEmail =
    normalizeValidEmail(data.pengaturanAgenda.emailAdmin) || authAccountEmail;

  const buildUndanganMessage = (recipientName?: string) => {
    if (customMessageTemplate.trim()) {
      const base = customMessageTemplate;
      if (recipientName) {
        return base.replace(/^Salam Pramuka\.?/i, `Salam Pramuka, ${recipientName}.`);
      }
      return base;
    }
    const sapaan = recipientName ? `Salam Pramuka, ${recipientName}.` : 'Salam Pramuka.';
    const detailJadwal = selectedAgendaObj
      ? [
          `Kegiatan: *${selectedAgendaObj.nama}*`,
          `Tanggal: ${selectedAgendaObj.tanggal}`,
          selectedAgendaObj.waktu ? `Waktu: ${selectedAgendaObj.waktu}` : null,
          `Lokasi: ${selectedAgendaObj.lokasi}`,
        ]
          .filter(Boolean)
          .join('\n')
      : `Kegiatan: *${undanganAgendaName}*`;

    const noteLine = undanganCatatan.trim()
      ? `\n\nCatatan:\n${undanganCatatan.trim()}`
      : selectedAgendaObj?.catatan
      ? `\n\nCatatan:\n${selectedAgendaObj.catatan}`
      : '';

    const senderSignature = `\n\nHormat kami,\n${adminSenderName}${
      adminSenderEmail ? ` (${adminSenderEmail})` : ''
    }\n${data.pengaturanAgenda.namaGugusDepan}`;

    return `${sapaan}\n\nDengan hormat kami mengundang Kakak/Adik untuk menghadiri agenda ${data.pengaturanAgenda.namaGugusDepan}:\n${detailJadwal}${noteLine}\n\nTerima kasih atas kehadiran dan partisipasinya.${senderSignature}`;
  };

  const filteredPeserta = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.pesertaAgenda.filter((p) => {
      const matchKegiatan = kegiatanFilter === 'Semua' || p.acara === kegiatanFilter;
      const matchQuery =
        !q ||
        p.nama.toLowerCase().includes(q) ||
        p.nta.toLowerCase().includes(q) ||
        p.sangga.toLowerCase().includes(q) ||
        p.acara.toLowerCase().includes(q);
      return matchKegiatan && matchQuery;
    });
  }, [data.pesertaAgenda, search, kegiatanFilter]);

  const organisasiList = useMemo(() => {
    const set = new Set<string>();
    data.organisasi.forEach((o) => set.add(o.nama));
    set.add('Umum / Gugus Depan');
    return Array.from(set);
  }, [data.organisasi]);

  if (activeSubmenu === 'peserta-kegiatan') {
    return (
      <div className="space-y-5">
        <div className="bg-[#1F0B12] rounded-[20px] border border-[#3D1A26] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-[#B894A1] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama peserta, NTA, atau organisasi..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#4E2231] bg-[#16070C] text-[#FAF2F5] placeholder:text-[#9C7683] text-sm focus:outline-none focus:border-[#800020]"
              />
            </div>

            <select
              value={kegiatanFilter}
              onChange={(e) => setKegiatanFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#4E2231] bg-[#16070C] text-[#F8EEF1] text-sm focus:outline-none focus:border-[#800020]"
              aria-label="Filter pilihan kegiatan"
            >
              <option value="Semua">Semua Pilihan Kegiatan</option>
              {data.agenda.map((ev) => (
                <option key={ev.id} value={ev.nama}>
                  {ev.nama}
                </option>
              ))}
            </select>
          </div>

          {canCreate && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onAddTamuAgenda && (
                <button
                  type="button"
                  onClick={() => setTamuModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Buku Tamu / Pembina</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setPesertaModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white text-xs sm:text-sm font-semibold whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Peserta</span>
              </button>
            </div>
          )}
        </div>

        <div className="bg-[#1F0B12] rounded-[20px] border border-[#3D1A26] overflow-hidden">
          {filteredPeserta.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-[#B894A1]">
                Belum ada peserta kegiatan yang sesuai filter.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#16070C] border-b border-[#3D1A26] text-xs font-semibold text-[#B894A1]">
                    <th className="py-3 px-4">Nama Peserta</th>
                    <th className="py-3 px-4">NTA</th>
                    <th className="py-3 px-4">Organisasi / Tamu</th>
                    <th className="py-3 px-4">Kegiatan &amp; Sesi</th>
                    <th className="py-3 px-4">Kehadiran</th>
                    <th className="py-3 px-4">Waktu</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#331520]">
                  {filteredPeserta.map((p) => {
                    const sesiEntries = Object.entries(p.sesiCheckin || {});
                    return (
                    <tr key={p.id} className="hover:bg-[#2A1019] transition-colors">
                      <td className="py-3 px-4 font-semibold text-white whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span>{p.nama}</span>
                          {p.kategoriPeserta && p.kategoriPeserta !== 'Anggota' && (
                            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                              {p.kategoriPeserta}
                            </span>
                          )}
                        </div>
                        {p.jabatanTamu && (
                          <div className="text-[11px] font-normal text-[#B894A1]">
                            {p.jabatanTamu}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#B894A1] tabular-nums whitespace-nowrap">
                        {p.nta}
                      </td>
                      <td className="py-3 px-4 text-[#DFC7CF] whitespace-nowrap">
                        {p.instansiTamu || p.sangga}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#B894A1]">
                        <div>{p.acara}</div>
                        {sesiEntries.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {sesiEntries.map(([sesi, jam]) => (
                              <span
                                key={sesi}
                                className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-mono tabular-nums"
                              >
                                {sesi}: {jam}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {p.checkin ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Hadir</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-[#B894A1]">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Belum</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#B894A1] tabular-nums whitespace-nowrap">
                        {p.waktuCheckin}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2 text-xs font-medium">
                          {p.checkin ? (
                            <button
                              type="button"
                              onClick={() => onUndoCheckIn(p.id)}
                              className="px-2.5 py-1 rounded-md border border-[#4E2231] bg-[#16070C] text-[#DFC7CF] hover:text-white"
                            >
                              Batal Hadir
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onCheckInByCode(p.nta || p.kodeTiket)}
                              className="px-2.5 py-1 rounded-md bg-gradient-to-r from-[#800020] to-[#4C0519] text-white font-semibold"
                            >
                              Cek In
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onDeletePeserta(p.id)}
                              title="Hapus Peserta"
                              aria-label={`Hapus ${p.nama}`}
                              className="p-1.5 rounded-lg border border-rose-900/70 bg-[#16070C] hover:bg-rose-950/60 text-rose-400 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <Modal
          isOpen={pesertaModalOpen}
          title="Daftarkan Peserta Kegiatan"
          onClose={() => setPesertaModalOpen(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              onAddPeserta({
                nama: String(fd.get('nama') || '').trim(),
                nta: String(fd.get('nta') || '').trim(),
                acara: String(fd.get('acara') || ''),
                sangga: String(fd.get('sangga') || '').trim(),
              });
              setPesertaModalOpen(false);
            }}
            className="space-y-4 text-sm"
          >
            <div>
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Nama Peserta</label>
              <input
                required
                name="nama"
                placeholder="Nama lengkap peserta"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">NTA</label>
              <input
                required
                name="nta"
                placeholder="09.01.045.202605"
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                Agenda Kegiatan
              </label>
              <select
                name="acara"
                defaultValue={data.agenda[0]?.nama ?? 'PERSAMI & Pelantikan Bantara'}
                className={inputClass}
              >
                {data.agenda.map((a) => (
                  <option key={a.id} value={a.nama}>
                    {a.nama}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Organisasi</label>
              <select
                name="sangga"
                defaultValue={organisasiList[0] ?? 'Umum / Gugus Depan'}
                className={inputClass}
              >
                {organisasiList.map((org) => (
                  <option key={org} value={org}>
                    {org}
                  </option>
                ))}
              </select>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPesertaModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#4E2231] text-[#DFC7CF] hover:bg-[#2C101A] font-medium"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white font-semibold"
              >
                Daftarkan Peserta
              </button>
            </div>
          </form>
        </Modal>

        {onAddTamuAgenda && (
          <Modal
            isOpen={tamuModalOpen}
            title="Buku Tamu Pembina / Tamu Undangan"
            subtitle="Catat kehadiran Pembina, Pelatih, atau Tamu Undangan di luar daftar anggota"
            onClose={() => setTamuModalOpen(false)}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                onAddTamuAgenda({
                  nama: String(fd.get('nama') || '').trim(),
                  nta: String(fd.get('nta') || '').trim() || undefined,
                  acara: String(fd.get('acara') || ''),
                  kategoriPeserta:
                    (fd.get('kategoriPeserta') as 'Pembina' | 'Tamu') || 'Pembina',
                  jabatanTamu: String(fd.get('jabatanTamu') || '').trim() || undefined,
                  instansiTamu: String(fd.get('instansiTamu') || '').trim() || undefined,
                  sessionName: String(fd.get('sessionName') || '').trim() || undefined,
                });
                setTamuModalOpen(false);
              }}
              className="space-y-4 text-sm"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                    Kategori Tamu
                  </label>
                  <select name="kategoriPeserta" defaultValue="Pembina" className={inputClass}>
                    <option value="Pembina">Pembina / Pelatih</option>
                    <option value="Tamu">Tamu Undangan / Kwarran</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                    NTA (Opsional)
                  </label>
                  <input
                    name="nta"
                    placeholder="Kosongkan jika tamu umum"
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                  Nama Lengkap *
                </label>
                <input
                  required
                  name="nama"
                  placeholder="Nama Pembina / Tamu"
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Jabatan</label>
                  <input
                    name="jabatanTamu"
                    placeholder="Contoh: Pembina Gudep / Ketua Kwarran"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                    Asal Pangkalan / Instansi
                  </label>
                  <input
                    name="instansiTamu"
                    placeholder="Contoh: SMAN 1 / Kwarran Selaawi"
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                    Agenda Kegiatan
                  </label>
                  <select
                    name="acara"
                    defaultValue={data.agenda[0]?.nama ?? ''}
                    className={inputClass}
                  >
                    {data.agenda.map((a) => (
                      <option key={a.id} value={a.nama}>
                        {a.nama}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                    Sesi Kehadiran (Opsional)
                  </label>
                  <input
                    name="sessionName"
                    placeholder="Contoh: Upacara Pembukaan"
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTamuModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#4E2231] text-[#DFC7CF] hover:bg-[#2C101A] font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#800020] to-[#4C0519] text-white font-semibold"
                >
                  Catat Hadir
                </button>
              </div>
            </form>
          </Modal>
        )}
      </div>
    );
  }

  if (activeSubmenu === 'cek-in-qr') {
    return (
      <CheckInQrPanel
        namaGugusDepan={data.pengaturanAgenda.namaGugusDepan}
        agendaList={data.agenda}
        initialResult={initialCheckInResult}
        onCheckInByCode={onCheckInByCode}
        onUndoCheckIn={onUndoCheckIn}
        onOpenKtaPopup={onOpenKtaPopup}
        onNotify={onNotify}
      />
    );
  }

  if (activeSubmenu === 'pengaturan') {
    if (!isAdminUtama) {
      return (
        <div className="max-w-xl rounded-[20px] bg-white/[0.06] backdrop-blur-xl shadow-[0_6px_24px_-10px_rgba(0,0,0,0.45)] p-6 space-y-2">
          <h2 className="text-base font-semibold news-ink">Akses Dibatasi</h2>
          <p className="text-xs news-muted">
            Halaman Pengaturan Sistem hanya dapat diakses oleh Admin Utama.
          </p>
        </div>
      );
    }

    const settings = data.pengaturanAgenda;
    const isLightMode = settings.themeMode === 'light';

    const toggleMenuInList = (
      current: ManagedMenuId[],
      menuId: ManagedMenuId
    ): ManagedMenuId[] => {
      const exists = current.includes(menuId);
      const next = exists ? current.filter((m) => m !== menuId) : [...current, menuId];
      return ALL_MANAGED_MENUS.filter((m) => next.includes(m));
    };

    const resetCreateUserForm = () => {
      setNewUserUsername('');
      setNewUserEmail('');
      setNewUserPassword('');
      setShowNewUserPass(false);
      setNewUserType('pengelola_administrasi');
      setNewUserRole(ACCOUNT_TYPE_LABELS.pengelola_administrasi);
      setNewUserMenus(getDefaultMenusForRole('pengelola_administrasi'));
      setNewUserPerms({ canCreate: true, canEdit: true, canDelete: false });
    };

    const handleCreateManagedUser = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!authToken || !isAdminUtama) return;
      if (newUserType !== 'admin_utama' && newUserMenus.length === 0) {
        onNotify('Pilih minimal satu menu yang dapat diakses pengguna.', 'error');
        return;
      }
      setSavingManagedUser(true);
      try {
        const res = await fetch('/api/auth/create-user', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            username: newUserUsername.trim(),
            email: newUserEmail.trim(),
            password: newUserPassword,
            role: newUserRole.trim() || ACCOUNT_TYPE_LABELS[newUserType],
            accountType: newUserType,
            allowedMenus: newUserType === 'admin_utama' ? ALL_MANAGED_MENUS : newUserMenus,
            permissions:
              newUserType === 'admin_utama'
                ? { canCreate: true, canEdit: true, canDelete: true }
                : newUserPerms,
          }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          user?: ManagedUserRecord;
          error?: string;
        };
        if (!res.ok || !json.user) {
          onNotify(json.error || 'Gagal membuat akun pengguna.', 'error');
          return;
        }
        setManagedUsers((prev) => [...prev, json.user!]);
        setCreateUserModalOpen(false);
        resetCreateUserForm();
        onNotify(`Akun ${json.user.username} berhasil dibuat.`, 'success');
      } catch {
        onNotify('Koneksi ke server terputus.', 'error');
      } finally {
        setSavingManagedUser(false);
      }
    };

    const openEditManagedUserModal = (target: ManagedUserRecord) => {
      setEditingManagedUser(target);
      setEditUserRole(target.role);
      setEditUserEmail(target.email);
      setEditUserNewPassword('');
      setEditUserType(target.accountType);
      setEditUserMenus(resolveAllowedMenus(target.accountType, target.allowedMenus));
      setEditUserPerms(target.permissions);
    };

    const handleUpdateManagedUser = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!authToken || !isAdminUtama || !editingManagedUser) return;
      if (editUserType !== 'admin_utama' && editUserMenus.length === 0) {
        onNotify('Pilih minimal satu menu yang dapat diakses pengguna.', 'error');
        return;
      }
      setSavingManagedUser(true);
      try {
        const res = await fetch('/api/auth/update-user', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            userId: editingManagedUser.id,
            role: editUserRole.trim() || ACCOUNT_TYPE_LABELS[editUserType],
            email: editUserEmail.trim(),
            newPassword: editUserNewPassword || undefined,
            accountType: editUserType,
            allowedMenus: editUserType === 'admin_utama' ? ALL_MANAGED_MENUS : editUserMenus,
            permissions:
              editUserType === 'admin_utama'
                ? { canCreate: true, canEdit: true, canDelete: true }
                : editUserPerms,
          }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          user?: ManagedUserRecord;
          error?: string;
        };
        if (!res.ok || !json.user) {
          onNotify(json.error || 'Gagal memperbarui hak akses akun.', 'error');
          return;
        }
        setManagedUsers((prev) =>
          prev.map((u) => (u.id === json.user!.id ? json.user! : u))
        );
        setEditingManagedUser(null);
        onNotify(`Hak akses ${json.user.username} berhasil diperbarui.`, 'success');
      } catch {
        onNotify('Koneksi ke server terputus.', 'error');
      } finally {
        setSavingManagedUser(false);
      }
    };

    const handleQuickTogglePermission = async (
      target: ManagedUserRecord,
      permKey: keyof UserPermissions
    ) => {
      if (!authToken || !isAdminUtama || target.accountType === 'admin_utama') return;
      const nextPerms: UserPermissions = {
        ...target.permissions,
        [permKey]: !target.permissions[permKey],
      };
      try {
        const res = await fetch('/api/auth/update-user', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            userId: target.id,
            permissions: nextPerms,
          }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          user?: ManagedUserRecord;
          error?: string;
        };
        if (!res.ok || !json.user) {
          onNotify(json.error || 'Gagal mengubah izin akses.', 'error');
          return;
        }
        setManagedUsers((prev) =>
          prev.map((u) => (u.id === json.user!.id ? json.user! : u))
        );
        onNotify(`Izin akses ${target.username} diperbarui.`, 'success');
      } catch {
        onNotify('Koneksi ke server terputus.', 'error');
      }
    };

    const handleDeleteManagedUser = async (userId: string) => {
      if (!authToken || !isAdminUtama) return;
      setSavingManagedUser(true);
      try {
        const res = await fetch('/api/auth/delete-user', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ userId }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
        };
        if (!res.ok) {
          onNotify(json.error || 'Gagal menghapus akun.', 'error');
          return;
        }
        setManagedUsers((prev) => prev.filter((u) => u.id !== userId));
        setConfirmDeleteUserId(null);
        onNotify('Akun pengguna berhasil dihapus.', 'success');
      } catch {
        onNotify('Koneksi ke server terputus.', 'error');
      } finally {
        setSavingManagedUser(false);
      }
    };

    const groupSurface = isLightMode
      ? 'bg-white/75 backdrop-blur-xl shadow-[0_1px_2px_rgba(15,23,42,0.03),0_10px_28px_-16px_rgba(128,0,32,0.12)]'
      : 'bg-white/[0.06] backdrop-blur-xl shadow-[0_6px_24px_-10px_rgba(0,0,0,0.45)]';
    const dividerCls = isLightMode ? 'divide-black/[0.06]' : 'divide-white/[0.07]';
    const rowHoverCls = isLightMode ? 'hover:bg-[#800020]/[0.05]' : 'hover:bg-white/[0.06]';
    const activeNavCls =
      'bg-[#9b0923] text-white shadow-[0_4px_14px_-4px_rgba(155,9,35,0.45)]';
    const searchInputCls = isLightMode
      ? 'bg-black/[0.045] text-slate-900 placeholder:text-slate-500 focus:bg-white/85 focus:shadow-[0_1px_4px_rgba(128,0,32,0.08)]'
      : 'bg-white/[0.07] text-white placeholder:text-white/40 focus:bg-white/[0.11]';
    const inlineInputCls = isLightMode
      ? 'bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none text-[13px]'
      : 'bg-transparent text-white placeholder:text-white/35 focus:outline-none text-[13px]';
    const filledInputCls = isLightMode
      ? 'w-full px-3.5 py-2 rounded-[12px] bg-black/[0.04] text-slate-900 placeholder:text-slate-400 text-[13px] focus:outline-none focus:bg-white/85 transition-colors'
      : 'w-full px-3.5 py-2 rounded-[12px] bg-black/25 text-white placeholder:text-white/35 text-[13px] focus:outline-none focus:bg-black/35 transition-colors';
    const secondaryBtnCls = isLightMode
      ? 'bg-black/[0.05] hover:bg-[#800020]/[0.09] text-slate-800'
      : 'bg-white/[0.08] hover:bg-[#9b0923]/25 text-white/90';
    const crimsonIconCls =
      'bg-[#9b0923] shadow-[0_2px_10px_-2px_rgba(155,9,35,0.34)] text-white';

    const renderSwitch = (
      checked: boolean,
      label: string,
      onToggle: (next: boolean) => void
    ) => (
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onToggle(!checked)}
        className={`relative inline-flex h-[26px] w-[46px] shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9b0923]/50 cursor-pointer ${
          checked
            ? 'bg-gradient-to-r from-[#9b0923] to-[#630922]'
            : isLightMode
              ? 'bg-slate-300/85'
              : 'bg-[#4E2231]/80'
        }`}
      >
        <span
          className={`inline-block h-[22px] w-[22px] transform rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.22)] transition-transform duration-200 ${
            checked ? 'translate-x-[22px]' : 'translate-x-[2px]'
          }`}
        />
      </button>
    );

    const settingsCategories = [
      {
        id: 'umum' as const,
        group: 'Umum' as const,
        label: 'Umum',
        subtitle: 'Identitas gugus depan, admin pengirim, dan pengaturan agenda.',
        icon: SlidersHorizontal,
        iconBg: 'bg-gradient-to-b from-[#8E8E93] to-[#636366] shadow-[0_2px_8px_-2px_rgba(99,99,102,0.42)] text-white',
        trailing: null,
        keywords: [
          'umum',
          'identitas',
          'gugus depan',
          'admin',
          'pembina',
          'email',
          'kartu',
          'template',
          'qr',
          'nta',
          'agenda',
        ],
      },
      {
        id: 'tampilan' as const,
        group: 'Umum' as const,
        label: 'Tampilan',
        subtitle: 'Pilih mode warna aplikasi gelap atau terang.',
        icon: Palette,
        iconBg: 'bg-gradient-to-b from-[#0A84FF] to-[#0066CC] shadow-[0_2px_8px_-2px_rgba(0,122,255,0.42)] text-white',
        trailing: isLightMode ? 'Terang' : 'Gelap',
        keywords: ['tampilan', 'tema', 'warna', 'gelap', 'terang', 'dark', 'light'],
      },
      {
        id: 'formulir' as const,
        group: 'Umum' as const,
        label: 'Formulir Publik',
        subtitle: 'Status pendaftaran anggota terbuka, domain publik, dan QR Code.',
        icon: Link2,
        iconBg: 'bg-gradient-to-b from-[#FF9F0A] to-[#E07C00] shadow-[0_2px_8px_-2px_rgba(255,149,0,0.42)] text-white',
        trailing: settings.formulirAnggotaAktif !== false ? 'Aktif' : 'Ditutup',
        keywords: ['formulir', 'publik', 'link', 'tautan', 'domain', 'qr', 'pendaftaran', 'anggota'],
      },
      {
        id: 'akses' as const,
        group: 'Keamanan & Akses' as const,
        label: 'Pengguna & Akses',
        subtitle: 'Kelola akun pengelola, izin menu, dan kata sandi akun Anda.',
        icon: ShieldCheck,
        iconBg: 'bg-gradient-to-b from-[#30D158] to-[#1FA845] shadow-[0_2px_8px_-2px_rgba(52,199,89,0.42)] text-white',
        trailing: managedUsers.length > 0 ? `${managedUsers.length}` : null,
        keywords: [
          'akses',
          'pengguna',
          'user',
          'role',
          'izin',
          'keamanan',
          'password',
          'sandi',
          'akun',
        ],
      },
      {
        id: 'data' as const,
        group: 'Data & Info' as const,
        label: 'Penyimpanan & Data',
        subtitle: 'Sinkronisasi Cloud Firestore, backup, impor JSON, dan reset.',
        icon: HardDrive,
        iconBg: 'bg-gradient-to-b from-[#5E5CE6] to-[#4341C7] shadow-[0_2px_8px_-2px_rgba(88,86,214,0.42)] text-white',
        trailing: null,
        keywords: [
          'penyimpanan',
          'data',
          'ekspor',
          'impor',
          'export',
          'import',
          'json',
          'sinkronisasi',
          'firestore',
          'cloud',
          'reset',
          'backup',
          'cadangan',
          'template',
        ],
      },
      {
        id: 'panduan' as const,
        group: 'Data & Info' as const,
        label: 'Buku Panduan',
        subtitle: 'Presentasi & panduan interaktif seluruh WebApp (otomatis update).',
        icon: BookOpen,
        iconBg: 'bg-gradient-to-b from-[#BF5AF2] to-[#9A33D4] shadow-[0_2px_8px_-2px_rgba(175,82,222,0.42)] text-white',
        trailing: `${MENU_STRUCTURE.length + 4} Bab`,
        keywords: [
          'panduan',
          'buku',
          'presentasi',
          'manual',
          'dokumentasi',
          'fitur',
          'alur',
          'bantuan',
        ],
      },
      {
        id: 'tentang' as const,
        group: 'Data & Info' as const,
        label: 'Tentang',
        subtitle: 'Informasi aplikasi, kontak pengelola, dan pemasangan perangkat.',
        icon: Info,
        iconBg: 'bg-gradient-to-b from-[#32ADE6] to-[#0A84C1] shadow-[0_2px_8px_-2px_rgba(50,173,230,0.42)] text-white',
        trailing: null,
        keywords: ['tentang', 'about', 'info', 'unduh', 'download', 'install', 'pwa', 'perangkat'],
      },
    ];

    const searchQuery = settingsSearch.trim().toLowerCase();
    const filteredCategories = searchQuery
      ? settingsCategories.filter(
          (cat) =>
            cat.label.toLowerCase().includes(searchQuery) ||
            cat.subtitle.toLowerCase().includes(searchQuery) ||
            cat.group.toLowerCase().includes(searchQuery) ||
            cat.keywords.some((kw) => kw.includes(searchQuery))
        )
      : settingsCategories;

    const categoryGroups = (['Umum', 'Keamanan & Akses', 'Data & Info'] as const)
      .map((group) => ({
        group,
        items: filteredCategories.filter((c) => c.group === group),
      }))
      .filter((g) => g.items.length > 0);

    const activeCategory =
      settingsTab === 'akun'
        ? {
            id: 'akun' as const,
            group: 'Akun' as const,
            label: 'Akun Saya',
            subtitle: 'Informasi admin pengelola dan keamanan masuk.',
            icon: ShieldCheck,
            iconBg: 'bg-gradient-to-b from-[#30D158] to-[#1FA845] shadow-[0_2px_8px_-2px_rgba(52,199,89,0.42)] text-white',
            trailing: null,
          }
        : settingsCategories.find((c) => c.id === settingsTab) || settingsCategories[0];
    const ActiveCategoryIcon = activeCategory.icon;

    const selectSettingsCategory = (
      id: 'akun' | 'umum' | 'tampilan' | 'formulir' | 'akses' | 'data' | 'panduan' | 'tentang'
    ) => {
      setSettingsTab(id);
      setMobileSettingsDetailOpen(true);
    };

    const sectionTitleCls =
      'px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider news-muted';

    const cardTemplateOptions: Array<{
      id: PengaturanAgenda['templateKartu'];
      label: string;
      desc: string;
      bg: string;
      accent: string;
      text: string;
    }> = [
      {
        id: 'Cokelat Klasik Pramuka',
        label: 'Cokelat Klasik',
        desc: 'Pramuka tradisional',
        bg: 'bg-gradient-to-br from-[#4e2a18] to-[#2c150a]',
        accent: 'bg-amber-300',
        text: 'text-amber-50',
      },
      {
        id: 'Krem Eksekutif',
        label: 'Krem Eksekutif',
        desc: 'Formal & hangat',
        bg: 'bg-gradient-to-br from-[#f6efe2] to-[#e6d5b8]',
        accent: 'bg-[#7c2d12]',
        text: 'text-[#3c2415]',
      },
      {
        id: 'Putih Minimalis',
        label: 'Putih Minimalis',
        desc: 'Bersih & modern',
        bg: 'bg-gradient-to-br from-white to-slate-100',
        accent: 'bg-[#9b0923]',
        text: 'text-slate-900',
      },
    ];

    const filteredManagedUsers = managedUserSearch.trim()
      ? managedUsers.filter((u) => {
          const q = managedUserSearch.trim().toLowerCase();
          return (
            u.username.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q) ||
            (u.role || '').toLowerCase().includes(q)
          );
        })
      : managedUsers;

    const appMemberUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/?app=anggota`
        : '/?app=anggota';

    const storageStats =
      settingsTab === 'data'
        ? (() => {
            const bytes = new TextEncoder().encode(JSON.stringify(data)).length;
            const sizeLabel =
              bytes >= 1024 * 1024
                ? `${(bytes / (1024 * 1024)).toFixed(2)} MB`
                : `${Math.max(1, Math.round(bytes / 1024))} KB`;
            const totalItems =
              data.pengurus.length +
              data.pembina.length +
              data.anggota.length +
              data.organisasi.length +
              data.inventaris.length +
              data.agenda.length +
              data.pesertaAgenda.length;
            return { sizeLabel, totalItems };
          })()
        : null;

    return (
      <div className="bg-transparent pb-8">
        <div className="flex flex-col lg:flex-row lg:gap-7 min-h-[600px]">
          {/* LEFT PANE: AppleOS Settings Category Sidebar */}
          <aside
            className={`lg:w-[272px] xl:w-[288px] shrink-0 space-y-4 ${
              mobileSettingsDetailOpen ? 'hidden lg:block' : 'block'
            }`}
          >
            <div className="px-1 pt-0.5 flex items-center justify-between">
              <h2 className="text-[20px] font-bold tracking-tight news-ink">Pengaturan</h2>
            </div>

            {/* Borderless AppleOS Search Bar */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 news-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={settingsSearch}
                onChange={(e) => setSettingsSearch(e.target.value)}
                placeholder="Cari pengaturan..."
                className={`w-full pl-8 pr-8 py-2 rounded-xl text-[13px] focus:outline-none transition-all ${searchInputCls}`}
              />
              {settingsSearch && (
                <button
                  type="button"
                  onClick={() => setSettingsSearch('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 news-muted hover:news-ink cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Account Identity Card (Apple Account Style) */}
            {(() => {
              const isAkunActive = settingsTab === 'akun';
              return (
                <button
                  type="button"
                  onClick={() => selectSettingsCategory('akun')}
                  className={`w-full rounded-[20px] p-3 flex items-center gap-3 text-left transition-all cursor-pointer ${
                    isAkunActive ? activeNavCls : `${groupSurface} ${rowHoverCls}`
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-full flex items-center justify-center p-1.5 shrink-0 overflow-hidden ${
                      isAkunActive
                        ? 'bg-white/20'
                        : isLightMode
                          ? 'bg-[#9b0923]/[0.08]'
                          : 'bg-[#9b0923]/25'
                    }`}
                  >
                    <RamyaLogo alt="SIPRAM" className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-[14px] font-bold truncate ${
                        isAkunActive ? 'text-white' : 'news-ink'
                      }`}
                    >
                      {authUser?.username || settings.namaAdmin || 'Admin Utama'}
                    </div>
                    <div
                      className={`text-[11.5px] truncate ${
                        isAkunActive ? 'text-white/80' : 'news-muted'
                      }`}
                    >
                      {settings.namaGugusDepan || 'SIPRAM'} ·{' '}
                      {isAdminUtama ? 'Admin Utama' : 'Pengelola'}
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 shrink-0 ${
                      isAkunActive ? 'text-white/80' : 'news-muted opacity-60'
                    }`}
                  />
                </button>
              );
            })()}

            {/* Grouped Navigation List */}
            {categoryGroups.length === 0 ? (
              <div className="py-6 text-center text-xs news-muted">
                Pengaturan &ldquo;{settingsSearch}&rdquo; tidak ditemukan.
              </div>
            ) : (
              <div className="space-y-4">
                {categoryGroups.map(({ group, items }) => (
                  <div key={group}>
                    <div className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider news-muted">
                      {group}
                    </div>
                    <div
                      className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}
                    >
                      {items.map((item) => {
                        const Icon = item.icon;
                        const isActive = item.id === settingsTab;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => selectSettingsCategory(item.id)}
                            className={`w-full px-3 py-2.5 flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                              isActive ? activeNavCls : rowHoverCls
                            }`}
                          >
                            <span
                              className={`w-6 h-6 flex items-center justify-center shrink-0 ${
                                isActive ? 'text-white' : 'news-ink'
                              }`}
                            >
                              <Icon className="w-[17px] h-[17px]" />
                            </span>
                            <span
                              className={`flex-1 min-w-0 text-[13px] font-medium truncate ${
                                isActive ? 'text-white' : 'news-ink'
                              }`}
                            >
                              {item.label}
                            </span>
                            {item.trailing && (
                              <span
                                className={`text-[11.5px] shrink-0 tabular-nums ${
                                  isActive ? 'text-white/80' : 'news-muted'
                                }`}
                              >
                                {item.trailing}
                              </span>
                            )}
                            <ChevronRight
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isActive ? 'text-white/75' : 'news-muted opacity-55'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>

          {/* RIGHT PANE: Detail View */}
          <div
            className={`flex-1 min-w-0 pt-0.5 space-y-5 ${
              mobileSettingsDetailOpen ? 'block' : 'hidden lg:block'
            }`}
          >
            {/* Mobile Back Button */}
            <div className="lg:hidden">
              <button
                type="button"
                onClick={() => setMobileSettingsDetailOpen(false)}
                className="inline-flex items-center gap-1 text-[13px] font-semibold news-accent cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Pengaturan</span>
              </button>
            </div>

            {/* Active Category Header */}
            <div className="flex items-center gap-3 px-1 pb-1">
              <span className="w-7 h-7 flex items-center justify-center shrink-0 news-ink">
                <ActiveCategoryIcon className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-[17px] font-bold tracking-tight news-ink">
                  {activeCategory.label}
                </h3>
                <p className="text-xs news-muted truncate">{activeCategory.subtitle}</p>
              </div>
            </div>

            {/* TAB 0: AKUN SAYA (AppleOS Account Hub) */}
            {settingsTab === 'akun' && (
              <div className="space-y-5 max-w-3xl">
                <div className={`rounded-[20px] p-5 flex flex-col sm:flex-row sm:items-center gap-4 ${groupSurface}`}>
                  <div
                    className={`w-16 h-16 rounded-full flex items-center justify-center p-2.5 shrink-0 overflow-hidden ${
                      isLightMode ? 'bg-[#9b0923]/[0.08]' : 'bg-[#9b0923]/25'
                    }`}
                  >
                    <RamyaLogo alt="SIPRAM" className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[17px] font-bold tracking-tight news-ink truncate">
                      {authUser?.username || settings.namaAdmin || 'Admin Utama'}
                    </div>
                    <div className="text-xs news-muted truncate mt-0.5">
                      {authUser?.email || settings.emailAdmin || 'Akun Pengelola SIPRAM'}
                    </div>
                    <div className="text-[11.5px] news-muted mt-1">
                      {settings.namaGugusDepan || 'SIPRAM'} ·{' '}
                      {isAdminUtama
                        ? 'Admin Utama (Akses Penuh)'
                        : `${authUser ? ACCOUNT_TYPE_LABELS[authUser.accountType] : 'Pengelola'}`}
                    </div>
                  </div>
                </div>

                <div>
                  <div className={sectionTitleCls}>Informasi &amp; Akses Cepat</div>
                  <div className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}>
                    <button
                      type="button"
                      onClick={() => selectSettingsCategory('umum')}
                      className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${rowHoverCls}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 h-6 flex items-center justify-center shrink-0 news-ink">
                          <SlidersHorizontal className="w-[17px] h-[17px]" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium news-ink">
                            Identitas Gugus Depan &amp; Admin
                          </div>
                          <div className="text-[11.5px] news-muted truncate">
                            {settings.namaGugusDepan || 'SIPRAM'} · {settings.namaAdmin || 'Pembina'}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 news-muted opacity-60 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => selectSettingsCategory('akses')}
                      className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${rowHoverCls}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 h-6 flex items-center justify-center shrink-0 news-ink">
                          <Users className="w-[17px] h-[17px]" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium news-ink">
                            Pengguna &amp; Hak Akses
                          </div>
                          <div className="text-[11.5px] news-muted truncate">
                            Kelola akun pengelola data dan izin menu
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {managedUsers.length > 0 && (
                          <span className="text-[11.5px] news-muted tabular-nums">
                            {managedUsers.length} akun
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 news-muted opacity-60" />
                      </div>
                    </button>
                  </div>
                </div>

                {authUser && onUpdateAuthAccount && (
                  <div>
                    <div className={sectionTitleCls}>Akun Masuk &amp; Keamanan Saya</div>
                    <div
                      className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}
                    >
                      <div className="px-4 py-3 flex items-center gap-3">
                        <span className="w-6 h-6 flex items-center justify-center shrink-0 news-ink">
                          <KeyRound className="w-[17px] h-[17px]" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium news-ink">
                            {authUser.username}
                          </div>
                          <div className="text-[11.5px] news-muted">
                            {isAdminUtama
                              ? 'Ubah username, email, atau kata sandi masuk dashboard SIPRAM.'
                              : 'Ubah kata sandi akun Pengelola Data Anda.'}
                          </div>
                        </div>
                      </div>

                      {authUser.isEnvAdmin ? (
                        <div className="px-4 py-3.5 text-xs news-muted leading-relaxed">
                          Anda sedang masuk menggunakan kredensial Environment Variables (
                          <code className="font-mono news-ink-secondary">ADMIN_USERNAME</code> /{' '}
                          <code className="font-mono news-ink-secondary">ADMIN_PASSCODE</code>).
                          Anda dapat membuat akun Admin Utama atau Pengelola Data pada menu Pengguna &amp; Akses.
                        </div>
                      ) : (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!currentPassword) {
                              onNotify('Masukkan kata sandi saat ini untuk konfirmasi.', 'error');
                              return;
                            }
                            if (newPassword && newPassword.length < 6) {
                              onNotify('Kata sandi baru minimal 6 karakter.', 'error');
                              return;
                            }
                            if (newPassword && newPassword !== confirmNewPassword) {
                              onNotify('Konfirmasi kata sandi baru belum cocok.', 'error');
                              return;
                            }
                            setSavingAccount(true);
                            const res = await onUpdateAuthAccount({
                              currentPassword,
                              newUsername: isAdminUtama
                                ? accountUsername.trim() || undefined
                                : undefined,
                              newEmail: isAdminUtama ? accountEmail.trim() || undefined : undefined,
                              newPassword: newPassword || undefined,
                            });
                            setSavingAccount(false);
                            if (res.ok) {
                              setCurrentPassword('');
                              setNewPassword('');
                              setConfirmNewPassword('');
                              onNotify('Kredensial akun berhasil diperbarui.', 'success');
                            } else {
                              onNotify(
                                res.error || 'Gagal memperbarui kredensial akun.',
                                'error'
                              );
                            }
                          }}
                          className={`divide-y ${dividerCls}`}
                        >
                          {isAdminUtama && (
                            <>
                              <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                                <label className="text-[13px] font-medium news-ink sm:w-44 shrink-0">
                                  Username Baru
                                </label>
                                <input
                                  type="text"
                                  value={accountUsername}
                                  onChange={(e) => setAccountUsername(e.target.value)}
                                  placeholder={authUser.username}
                                  className={`flex-1 sm:text-right py-1 ${inlineInputCls}`}
                                />
                              </div>
                              <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                                <label className="text-[13px] font-medium news-ink sm:w-44 shrink-0">
                                  Email Baru
                                </label>
                                <input
                                  type="email"
                                  value={accountEmail}
                                  onChange={(e) => setAccountEmail(e.target.value)}
                                  placeholder={authUser.email}
                                  className={`flex-1 sm:text-right py-1 ${inlineInputCls}`}
                                />
                              </div>
                            </>
                          )}
                          <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                            <label className="text-[13px] font-medium news-ink sm:w-44 shrink-0">
                              Kata Sandi Baru
                            </label>
                            <input
                              type="password"
                              required={!isAdminUtama}
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              placeholder={
                                isAdminUtama
                                  ? 'Opsional — kosongkan bila tetap'
                                  : 'Minimal 6 karakter'
                              }
                              className={`flex-1 sm:text-right py-1 ${inlineInputCls}`}
                            />
                          </div>
                          <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                            <label className="text-[13px] font-medium news-ink sm:w-44 shrink-0">
                              Konfirmasi Sandi Baru
                            </label>
                            <input
                              type="password"
                              required={!isAdminUtama}
                              value={confirmNewPassword}
                              onChange={(e) => setConfirmNewPassword(e.target.value)}
                              placeholder="Ulangi kata sandi baru"
                              className={`flex-1 sm:text-right py-1 ${inlineInputCls}`}
                            />
                          </div>
                          <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                            <label className="text-[13px] font-medium news-ink sm:w-44 shrink-0">
                              Kata Sandi Saat Ini
                            </label>
                            <input
                              required
                              type="password"
                              value={currentPassword}
                              onChange={(e) => setCurrentPassword(e.target.value)}
                              placeholder="Wajib untuk konfirmasi"
                              className={`flex-1 sm:text-right py-1 ${inlineInputCls}`}
                            />
                          </div>
                          <div className="px-4 py-3 flex justify-end">
                            <button
                              type="submit"
                              disabled={savingAccount}
                              className="px-4 py-2 rounded-full bg-gradient-to-r from-[#9b0923] to-[#630922] hover:from-[#b4102e] hover:to-[#800020] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer transition-all"
                            >
                              {savingAccount ? 'Menyimpan...' : 'Simpan Perubahan Akun'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 1: UMUM */}
            {settingsTab === 'umum' && (
              <div className="space-y-5 max-w-3xl">
                {isAdminUtama ? (
                  <>
                    <div>
                      <div className={sectionTitleCls}>Identitas Gugus Depan &amp; Admin</div>
                      <div
                        className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}
                      >
                        <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                          <label
                            htmlFor="webapp-nama-gudep"
                            className="text-[13px] font-medium news-ink sm:w-48 shrink-0"
                          >
                            Nama Gugus Depan
                          </label>
                          <input
                            id="webapp-nama-gudep"
                            type="text"
                            value={settings.namaGugusDepan}
                            onChange={(e) =>
                              onUpdatePengaturan({ namaGugusDepan: e.target.value })
                            }
                            className={`flex-1 sm:text-right py-1 ${inlineInputCls}`}
                          />
                        </div>

                        <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                          <label
                            htmlFor="webapp-nama-admin"
                            className="text-[13px] font-medium news-ink sm:w-48 shrink-0"
                          >
                            Nama Admin / Pembina
                          </label>
                          <input
                            id="webapp-nama-admin"
                            type="text"
                            value={settings.namaAdmin}
                            onChange={(e) => onUpdatePengaturan({ namaAdmin: e.target.value })}
                            className={`flex-1 sm:text-right py-1 ${inlineInputCls}`}
                          />
                        </div>

                        <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                          <label
                            htmlFor="webapp-jabatan-admin"
                            className="text-[13px] font-medium news-ink sm:w-48 shrink-0"
                          >
                            Jabatan Admin
                          </label>
                          <input
                            id="webapp-jabatan-admin"
                            type="text"
                            value={settings.jabatanAdmin}
                            onChange={(e) => onUpdatePengaturan({ jabatanAdmin: e.target.value })}
                            className={`flex-1 sm:text-right py-1 ${inlineInputCls}`}
                          />
                        </div>

                        <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                          <label
                            htmlFor="webapp-email-admin"
                            className="text-[13px] font-medium news-ink sm:w-48 shrink-0"
                          >
                            Email Admin Pengirim
                          </label>
                          <input
                            id="webapp-email-admin"
                            type="email"
                            value={settings.emailAdmin ?? authAccountEmail}
                            onChange={(e) => onUpdatePengaturan({ emailAdmin: e.target.value })}
                            placeholder={authAccountEmail || 'admin@gugusdepan.sch.id'}
                            className={`flex-1 sm:text-right py-1 ${inlineInputCls}`}
                          />
                        </div>
                      </div>
                      <p className="px-3 mt-1.5 text-[11px] news-muted leading-relaxed">
                        Perubahan disimpan dan disinkronkan otomatis ke Cloud Firestore. Email admin
                        digunakan sebagai identitas balasan (Reply-To) undangan.
                      </p>
                    </div>

                    <div>
                      <div className={sectionTitleCls}>Template Kartu Peserta</div>
                      <div className={`rounded-[20px] p-4 ${groupSurface}`}>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {cardTemplateOptions.map((tpl) => {
                            const active = settings.templateKartu === tpl.id;
                            return (
                              <button
                                key={tpl.id}
                                type="button"
                                onClick={() => onUpdatePengaturan({ templateKartu: tpl.id })}
                                className="group text-left space-y-1.5 cursor-pointer focus:outline-none"
                              >
                                <div
                                  className={`p-0.5 rounded-[14px] transition-all ${
                                    active
                                      ? 'ring-2 ring-[#9b0923] shadow-[0_4px_14px_-4px_rgba(155,9,35,0.4)]'
                                      : 'opacity-85 group-hover:opacity-100'
                                  }`}
                                >
                                  <div
                                    className={`h-16 rounded-[12px] p-2.5 flex flex-col justify-between ${tpl.bg}`}
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className={`w-4 h-1 rounded-full ${tpl.accent}`} />
                                      {active && (
                                        <CheckCircle2 className="w-3.5 h-3.5 text-[#9b0923] bg-white rounded-full" />
                                      )}
                                    </div>
                                    <div className={`text-[10.5px] font-bold leading-tight ${tpl.text}`}>
                                      {tpl.label}
                                    </div>
                                  </div>
                                </div>
                                <div className="px-0.5 text-[11px] news-muted">{tpl.desc}</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className={sectionTitleCls}>Otomatisasi Agenda</div>
                      <div
                        className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}
                      >
                        <div className="px-4 py-3 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium news-ink">
                              Otomatisasi Kode QR Peserta
                            </div>
                            <p className="text-[11.5px] news-muted mt-0.5">
                              Buat kode QR &amp; identitas peserta otomatis saat mendaftar.
                            </p>
                          </div>
                          {renderSwitch(
                            settings.autoGenerateQR,
                            'Otomatisasi Kode QR Peserta',
                            (next) => onUpdatePengaturan({ autoGenerateQR: next })
                          )}
                        </div>

                        <div className="px-4 py-3 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium news-ink">
                              Wajib Validasi NTA Aktif
                            </div>
                            <p className="text-[11.5px] news-muted mt-0.5">
                              Mengharuskan input NTA saat pendaftaran peserta kegiatan.
                            </p>
                          </div>
                          {renderSwitch(
                            settings.wajibVerifikasiNTA,
                            'Wajib Validasi NTA Aktif',
                            (next) => onUpdatePengaturan({ wajibVerifikasiNTA: next })
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className={`rounded-[20px] p-4 flex items-start gap-3 ${groupSurface}`}>
                    <span className="w-7 h-7 flex items-center justify-center shrink-0 news-ink">
                      <Lock className="w-5 h-5" />
                    </span>
                    <div className="text-xs space-y-0.5">
                      <div className="font-semibold news-ink">
                        Pengaturan Sistem Dikunci
                      </div>
                      <p className="news-muted">Hanya dapat diubah oleh Admin Utama.</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: TAMPILAN (Visual AppleOS Appearance Picker) */}
            {settingsTab === 'tampilan' && (
              <div className="space-y-5 max-w-3xl">
                <div>
                  <div className={sectionTitleCls}>Mode Warna</div>
                  <div className={`rounded-[20px] p-4 ${groupSurface}`}>
                    <div className="grid grid-cols-2 gap-4 max-w-md">
                      {(
                        [
                          {
                            id: 'light' as const,
                            label: 'Terang',
                            desc: 'Bersih & cerah untuk siang hari',
                            isDark: false,
                          },
                          {
                            id: 'dark' as const,
                            label: 'Gelap',
                            desc: 'Nyaman untuk ruangan redup',
                            isDark: true,
                          },
                        ] as const
                      ).map((opt) => {
                        const active = isLightMode ? !opt.isDark : opt.isDark;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onUpdatePengaturan({ themeMode: opt.id })}
                            className="group text-left space-y-2 cursor-pointer focus:outline-none"
                          >
                            <div
                              className={`p-1 rounded-[16px] transition-all ${
                                active
                                  ? 'ring-2 ring-[#9b0923] shadow-[0_6px_18px_-6px_rgba(155,9,35,0.45)]'
                                  : 'opacity-80 group-hover:opacity-100'
                              }`}
                            >
                              <div
                                className={`h-24 rounded-[12px] p-2.5 flex gap-2 ${
                                  opt.isDark ? 'bg-[#17080d]' : 'bg-[#f4eff0]'
                                }`}
                              >
                                <div
                                  className={`w-1/4 rounded-lg p-1.5 space-y-1.5 ${
                                    opt.isDark ? 'bg-white/[0.07]' : 'bg-white/90'
                                  }`}
                                >
                                  <div className="h-1.5 w-full rounded bg-[#9b0923]/80" />
                                  <div
                                    className={`h-1.5 w-3/4 rounded ${
                                      opt.isDark ? 'bg-white/20' : 'bg-slate-900/15'
                                    }`}
                                  />
                                  <div
                                    className={`h-1.5 w-2/3 rounded ${
                                      opt.isDark ? 'bg-white/15' : 'bg-slate-900/10'
                                    }`}
                                  />
                                </div>
                                <div
                                  className={`flex-1 rounded-lg p-2 flex flex-col justify-between ${
                                    opt.isDark ? 'bg-white/[0.05]' : 'bg-white/95'
                                  }`}
                                >
                                  <div className="space-y-1.5">
                                    <div
                                      className={`h-2 w-1/2 rounded ${
                                        opt.isDark ? 'bg-white/30' : 'bg-slate-900/25'
                                      }`}
                                    />
                                    <div
                                      className={`h-1.5 w-4/5 rounded ${
                                        opt.isDark ? 'bg-white/15' : 'bg-slate-900/10'
                                      }`}
                                    />
                                  </div>
                                  <div className="flex justify-end">
                                    <div className="h-3.5 w-10 rounded bg-[#9b0923]" />
                                  </div>
                                </div>
                              </div>
                            </div>
                            <div className="px-1 flex items-center justify-between gap-2">
                              <div>
                                <div
                                  className={`text-[13px] font-semibold ${
                                    active ? 'news-accent' : 'news-ink'
                                  }`}
                                >
                                  {opt.label}
                                </div>
                                <div className="text-[11px] news-muted">{opt.desc}</div>
                              </div>
                              {active && (
                                <CheckCircle2 className="w-4 h-4 text-[#9b0923] shrink-0" />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <p className="px-3 mt-1.5 text-[11px] news-muted leading-relaxed">
                    Preferensi mode warna disimpan lokal di perangkat ini tanpa mengubah tampilan
                    pengguna lain.
                  </p>
                </div>
              </div>
            )}

            {/* TAB 3: FORMULIR PUBLIK */}
            {settingsTab === 'formulir' &&
              (() => {
                const isFormulirAktif = settings.formulirAnggotaAktif !== false;
                const currentOrigin =
                  typeof window !== 'undefined' ? window.location.origin : '';
                const publicMemberFormUrl = buildPublicMemberFormUrl(settings.publicFormBaseUrl);

                const handleSavePublicFormDomain = () => {
                  const raw = publicFormDomainDraft.trim();
                  if (!raw) {
                    onUpdatePengaturan({ publicFormBaseUrl: '' });
                    setIsEditingPublicFormDomain(false);
                    onNotify('Domain QR dikembalikan ke deteksi otomatis.', 'info');
                    return;
                  }
                  const normalized = normalizeBaseOrigin(raw);
                  if (!normalized) {
                    onNotify(
                      'Masukkan URL domain yang valid, contoh: https://siap-garut-psi.vercel.app',
                      'error'
                    );
                    return;
                  }
                  onUpdatePengaturan({ publicFormBaseUrl: normalized });
                  setPublicFormDomainDraft(normalized);
                  setIsEditingPublicFormDomain(false);
                  onNotify('Domain QR formulir anggota berhasil diperbarui.', 'success');
                };

                return (
                  <div className="space-y-5 max-w-3xl">
                    <div>
                      <div className={sectionTitleCls}>Akses Pendaftaran</div>
                      <div className={`rounded-[20px] overflow-hidden ${groupSurface}`}>
                        <div className="px-4 py-3 flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-6 h-6 flex items-center justify-center shrink-0 news-ink">
                              <Link2 className="w-[17px] h-[17px]" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-[13px] font-medium news-ink">
                                Formulir Pendaftaran Terbuka
                              </div>
                              <div
                                className={`text-[11.5px] font-medium ${
                                  isFormulirAktif ? 'text-emerald-500' : 'news-muted'
                                }`}
                              >
                                {isFormulirAktif
                                  ? 'Aktif — menerima pendaftaran baru'
                                  : 'Ditutup sementara'}
                              </div>
                            </div>
                          </div>
                          {renderSwitch(
                            isFormulirAktif,
                            'Aktifkan Formulir Anggota Publik',
                            (next) => onUpdatePengaturan({ formulirAnggotaAktif: next })
                          )}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className={sectionTitleCls}>Tautan &amp; QR Code Formulir</div>
                      <div className={`rounded-[20px] overflow-hidden ${groupSurface}`}>
                        <div className="px-4 py-4 flex flex-col md:flex-row gap-5 items-stretch md:items-center">
                          <div className="flex-1 min-w-0 space-y-3">
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-medium news-muted">
                                  Tautan Publik
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!isEditingPublicFormDomain) {
                                      setPublicFormDomainDraft(
                                        normalizeBaseOrigin(settings.publicFormBaseUrl) ||
                                          (!isDevOrPreviewOrigin(currentOrigin)
                                            ? currentOrigin
                                            : VERCEL_PRODUCTION_URL)
                                      );
                                    }
                                    setIsEditingPublicFormDomain((prev) => !prev);
                                  }}
                                  className="text-[11.5px] font-medium news-accent hover:underline cursor-pointer"
                                >
                                  {isEditingPublicFormDomain ? 'Batal' : 'Ubah Domain'}
                                </button>
                              </div>

                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  readOnly
                                  value={publicMemberFormUrl}
                                  onFocus={(e) => e.currentTarget.select()}
                                  aria-label="Link publik formulir Menjadi Anggota DKR Selaawi"
                                  className={`${filledInputCls} font-mono text-xs flex-1 min-w-0`}
                                />
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const ok = await copyJSONToClipboard(publicMemberFormUrl);
                                    if (ok) {
                                      setCopiedPublicFormUrl(true);
                                      onNotify('Link formulir berhasil disalin.', 'success');
                                      window.setTimeout(
                                        () => setCopiedPublicFormUrl(false),
                                        2000
                                      );
                                    } else {
                                      onNotify('Gagal menyalin link ke clipboard.', 'error');
                                    }
                                  }}
                                  className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${secondaryBtnCls}`}
                                >
                                  {copiedPublicFormUrl ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5 news-muted" />
                                  )}
                                  <span>{copiedPublicFormUrl ? 'Disalin' : 'Salin'}</span>
                                </button>
                              </div>

                              {isEditingPublicFormDomain && (
                                <div className="pt-1.5 space-y-2">
                                  <div className="flex flex-col sm:flex-row gap-2">
                                    <input
                                      type="url"
                                      value={publicFormDomainDraft}
                                      onChange={(e) => setPublicFormDomainDraft(e.target.value)}
                                      placeholder="https://nama-app.vercel.app"
                                      aria-label="Domain publik aplikasi"
                                      className={`${filledInputCls} font-mono text-xs flex-1 min-w-0`}
                                    />
                                    <button
                                      type="button"
                                      onClick={handleSavePublicFormDomain}
                                      className="px-4 py-2 rounded-full bg-gradient-to-r from-[#9b0923] to-[#630922] hover:from-[#b4102e] hover:to-[#800020] text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-all cursor-pointer"
                                    >
                                      Simpan
                                    </button>
                                  </div>
                                  {settings.publicFormBaseUrl && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onUpdatePengaturan({ publicFormBaseUrl: '' });
                                        setIsEditingPublicFormDomain(false);
                                        onNotify(
                                          'Domain QR dikembalikan ke deteksi otomatis.',
                                          'info'
                                        );
                                      }}
                                      className="text-[11px] font-medium news-accent hover:underline cursor-pointer"
                                    >
                                      Reset otomatis
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {onOpenPublicMemberForm && (
                                <button
                                  type="button"
                                  onClick={onOpenPublicMemberForm}
                                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#9b0923] to-[#630922] hover:from-[#b4102e] hover:to-[#800020] text-xs font-semibold text-white whitespace-nowrap transition-all cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Pratinjau</span>
                                </button>
                              )}
                              <a
                                href={publicMemberFormUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${secondaryBtnCls}`}
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Buka</span>
                              </a>
                            </div>
                          </div>

                          <div className="shrink-0 flex flex-col items-center gap-2 self-center md:self-auto">
                            <div
                              ref={publicFormQrRef}
                              className="rounded-[16px] bg-white p-2.5 shadow-sm"
                            >
                              <QRCodeSVG
                                value={publicMemberFormUrl}
                                size={116}
                                level="M"
                                marginSize={2}
                                bgColor="#FFFFFF"
                                fgColor="#000000"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDownloadPublicFormQr(publicMemberFormUrl)}
                              className={`w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${secondaryBtnCls}`}
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Unduh QR</span>
                            </button>
                          </div>
                        </div>
                      </div>
                      <p className="px-3 mt-1.5 text-[11px] news-muted leading-relaxed">
                        Calon anggota dapat memindai QR Code atau membuka tautan di atas untuk
                        mendaftar tanpa perlu masuk ke dashboard admin.
                      </p>
                    </div>
                  </div>
                );
              })()}

            {/* TAB 4: PENGGUNA & AKSES */}
            {settingsTab === 'akses' && (
              <div className="space-y-5 max-w-3xl">
                {authUser && (
                  <div>
                    <div className={sectionTitleCls}>Akun Aktif</div>
                    <div className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}>
                      <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 flex items-center justify-center shrink-0 news-ink">
                            {isAdminUtama ? (
                              <ShieldCheck className="w-5 h-5" />
                            ) : (
                              <ShieldAlert className="w-5 h-5" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="text-[14px] font-bold news-ink truncate">
                              {authUser.username}
                            </div>
                            <div className="text-[11.5px] news-muted truncate">
                              {isAdminUtama
                                ? 'Admin Utama · Akses Penuh'
                                : `${ACCOUNT_TYPE_LABELS[authUser.accountType]} · Menu Terpilih`}
                            </div>
                          </div>
                        </div>
                        <div className="text-[11.5px] news-muted flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-12 sm:pl-0 shrink-0">
                          <span>
                            Tambah:{' '}
                            <strong className={canCreate ? 'text-emerald-500' : 'news-muted'}>
                              {canCreate ? 'Aktif' : 'Dibatasi'}
                            </strong>
                          </span>
                          <span>·</span>
                          <span>
                            Edit:{' '}
                            <strong className={canEdit ? 'text-emerald-500' : 'text-rose-500'}>
                              {canEdit ? 'Aktif' : 'Dibatasi'}
                            </strong>
                          </span>
                          <span>·</span>
                          <span>
                            Hapus:{' '}
                            <strong className={canDelete ? 'text-emerald-500' : 'text-rose-500'}>
                              {canDelete ? 'Aktif' : 'Dibatasi'}
                            </strong>
                          </span>
                        </div>
                      </div>
                      {onUpdateAuthAccount && (
                        <button
                          type="button"
                          onClick={() => selectSettingsCategory('akun')}
                          className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${rowHoverCls}`}
                        >
                          <div className="flex items-center gap-2.5">
                            <KeyRound className="w-3.5 h-3.5 news-accent shrink-0" />
                            <span className="text-[12.5px] font-medium news-ink">
                              Ubah Username, Email &amp; Kata Sandi Saya
                            </span>
                          </div>
                          <ChevronRight className="w-4 h-4 news-muted opacity-60 shrink-0" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {isAdminUtama && (
                  <div>
                    <div className="px-3 mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider news-muted">
                        Manajemen Akses &amp; Akun Pengguna
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void fetchManagedUsers()}
                          disabled={loadingUsers}
                          title="Muat ulang daftar akun"
                          aria-label="Muat ulang daftar akun"
                          className={`p-2 rounded-full transition-colors disabled:opacity-50 cursor-pointer ${secondaryBtnCls}`}
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${loadingUsers ? 'animate-spin' : ''}`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            resetCreateUserForm();
                            setCreateUserModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#9b0923] to-[#630922] hover:from-[#b4102e] hover:to-[#800020] text-white text-[11.5px] font-semibold whitespace-nowrap cursor-pointer transition-all"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Buat Akun</span>
                        </button>
                      </div>
                    </div>

                    {usersError && (
                      <div className="mb-2.5 rounded-[14px] bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-500 dark:text-rose-200">
                        {usersError}
                      </div>
                    )}

                    {managedUsers.length > 2 && (
                      <div className="relative mb-2.5">
                        <Search className="w-3.5 h-3.5 news-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={managedUserSearch}
                          onChange={(e) => setManagedUserSearch(e.target.value)}
                          placeholder="Cari username, email, atau peran..."
                          className={`w-full pl-8 pr-8 py-2 rounded-xl text-[13px] focus:outline-none transition-all ${searchInputCls}`}
                        />
                        {managedUserSearch && (
                          <button
                            type="button"
                            onClick={() => setManagedUserSearch('')}
                            aria-label="Hapus pencarian akun"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 news-muted hover:news-ink cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    <div className={`rounded-[20px] overflow-hidden ${groupSurface}`}>
                      {loadingUsers && managedUsers.length === 0 ? (
                        <div className="p-4 space-y-2.5">
                          <div className="h-12 rounded-xl bg-black/10 dark:bg-white/[0.05] animate-pulse" />
                          <div className="h-12 rounded-xl bg-black/10 dark:bg-white/[0.05] animate-pulse" />
                        </div>
                      ) : managedUsers.length === 0 ? (
                        <div className="p-6 text-center text-xs news-muted">
                          Belum ada akun pengguna terdaftar di database.
                        </div>
                      ) : filteredManagedUsers.length === 0 ? (
                        <div className="p-6 text-center text-xs news-muted">
                          Tidak ada akun yang cocok dengan &ldquo;{managedUserSearch}&rdquo;.
                        </div>
                      ) : (
                        <div className={`divide-y ${dividerCls}`}>
                          {filteredManagedUsers.map((u) => {
                            const isSelf =
                              (authUser?.id && u.id === authUser.id) ||
                              u.username.toLowerCase() === authUser?.username.toLowerCase();
                            const isTargetAdmin = u.accountType === 'admin_utama';
                            const isConfirmingDelete = confirmDeleteUserId === u.id;
                            const userMenus = resolveAllowedMenus(u.accountType, u.allowedMenus);
                            const activeMenuLabels = isTargetAdmin
                              ? 'Seluruh menu'
                              : MANAGED_MENU_OPTIONS.filter((opt) => userMenus.includes(opt.id))
                                  .map((opt) => opt.label.replace(/^Menu\s+/i, ''))
                                  .join(', ');

                            return (
                              <div
                                key={u.id}
                                className={`px-4 py-3.5 space-y-2.5 transition-colors ${rowHoverCls}`}
                              >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <span className="w-7 h-7 flex items-center justify-center shrink-0 news-ink">
                                      <Users className="w-[18px] h-[18px]" />
                                    </span>
                                    <div className="min-w-0">
                                      <div className="text-[13.5px] font-semibold news-ink truncate">
                                        {u.username}
                                        {isSelf && (
                                          <span className="ml-1.5 text-[11px] font-medium news-accent">
                                            (Anda)
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[11.5px] news-muted truncate">
                                        {u.role || ACCOUNT_TYPE_LABELS[u.accountType]} · {u.email}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0 pl-11 sm:pl-0">
                                    <button
                                      type="button"
                                      onClick={() => openEditManagedUserModal(u)}
                                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer ${secondaryBtnCls}`}
                                    >
                                      <Pencil className="w-3 h-3 news-accent" />
                                      <span>Atur Akses</span>
                                    </button>
                                    {!isSelf &&
                                      (isConfirmingDelete ? (
                                        <div className="inline-flex items-center gap-1">
                                          <button
                                            type="button"
                                            disabled={savingManagedUser}
                                            onClick={() => void handleDeleteManagedUser(u.id)}
                                            className="px-3 py-1.5 rounded-full bg-rose-700 hover:bg-rose-600 text-white text-[11.5px] font-semibold cursor-pointer"
                                          >
                                            Hapus
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteUserId(null)}
                                            className={`px-3 py-1.5 rounded-full text-[11.5px] font-medium cursor-pointer ${secondaryBtnCls}`}
                                          >
                                            Batal
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteUserId(u.id)}
                                          title={`Hapus akun ${u.username}`}
                                          aria-label={`Hapus akun ${u.username}`}
                                          className={`p-2 rounded-full transition-colors cursor-pointer ${
                                            isLightMode
                                              ? 'bg-rose-500/[0.08] text-rose-600 hover:bg-rose-500/[0.15]'
                                              : 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                                          }`}
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      ))}
                                  </div>
                                </div>

                                <div className="pl-11 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px]">
                                  <span className="news-muted">
                                    Menu:{' '}
                                    <span className="news-ink-secondary">{activeMenuLabels}</span>
                                  </span>
                                  {!isTargetAdmin && (
                                    <div className="inline-flex flex-wrap items-center gap-1.5">
                                      {(
                                        [
                                          ['canCreate', 'Tambah'],
                                          ['canEdit', 'Edit'],
                                          ['canDelete', 'Hapus'],
                                        ] as const
                                      ).map(([permKey, permLabel]) => {
                                        const granted = u.permissions[permKey];
                                        return (
                                          <button
                                            key={permKey}
                                            type="button"
                                            onClick={() =>
                                              void handleQuickTogglePermission(u, permKey)
                                            }
                                            className={`px-2 py-0.5 rounded-md font-medium transition-colors cursor-pointer ${
                                              granted
                                                ? isLightMode
                                                  ? 'bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20'
                                                  : 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                                                : isLightMode
                                                  ? 'bg-black/[0.05] text-slate-500 hover:text-slate-800'
                                                  : 'bg-white/[0.06] text-white/45 hover:text-white'
                                            }`}
                                          >
                                            {granted ? '✓' : '✕'} {permLabel}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Modal Buat Akun Pengguna Baru */}
                    <Modal
                      isOpen={createUserModalOpen}
                      title="Buat Akun Pengguna Baru"
                      onClose={() => setCreateUserModalOpen(false)}
                      maxWidthClass="max-w-lg"
                    >
                      <form onSubmit={handleCreateManagedUser} className="space-y-4 text-sm">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium news-muted mb-1">
                              Username <span className="text-rose-500">*</span>
                            </label>
                            <input
                              required
                              type="text"
                              value={newUserUsername}
                              onChange={(e) => setNewUserUsername(e.target.value)}
                              placeholder="Contoh: pengelola_admin"
                              className={filledInputCls}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium news-muted mb-1">
                              Email <span className="text-rose-500">*</span>
                            </label>
                            <input
                              required
                              type="email"
                              value={newUserEmail}
                              onChange={(e) => setNewUserEmail(e.target.value)}
                              placeholder="pengguna@gugusdepan.id"
                              className={filledInputCls}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium news-muted mb-1">
                              Tipe Akun
                            </label>
                            <select
                              value={newUserType}
                              onChange={(e) => {
                                const val = e.target.value as AccountType;
                                setNewUserType(val);
                                setNewUserRole(ACCOUNT_TYPE_LABELS[val]);
                                setNewUserMenus(getDefaultMenusForRole(val));
                              }}
                              className={filledInputCls}
                            >
                              <option value="pengelola_administrasi">
                                Pengelola Data Administrasi
                              </option>
                              <option value="pengelola_keuangan">Pengelola Data Keuangan</option>
                              <option value="admin_utama">Admin Utama (Akses Penuh)</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-medium news-muted mb-1">
                              Label Peran / Jabatan
                            </label>
                            <input
                              type="text"
                              value={newUserRole}
                              onChange={(e) => setNewUserRole(e.target.value)}
                              placeholder="Pengelola Data Administrasi"
                              className={filledInputCls}
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-medium news-muted mb-1">
                            Kata Sandi Awal <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <input
                              required
                              minLength={6}
                              type={showNewUserPass ? 'text' : 'password'}
                              value={newUserPassword}
                              onChange={(e) => setNewUserPassword(e.target.value)}
                              placeholder="Minimal 6 karakter"
                              className={`${filledInputCls} pr-10`}
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewUserPass((prev) => !prev)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 news-muted hover:news-ink cursor-pointer"
                              aria-label={showNewUserPass ? 'Sembunyikan sandi' : 'Lihat sandi'}
                            >
                              {showNewUserPass ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        {newUserType !== 'admin_utama' ? (
                          <div className="space-y-3">
                            <div className={`rounded-[20px] p-3.5 space-y-2 ${groupSurface}`}>
                              <div>
                                <div className="text-xs font-semibold news-ink">
                                  Pilihan Menu yang Ditampilkan untuk Pengguna
                                </div>
                                <p className="text-[11px] news-muted mt-0.5">
                                  Menu yang dicentang akan tampil beserta seluruh submenunya. Menu
                                  yang tidak dicentang otomatis disembunyikan.
                                </p>
                              </div>

                              <div className={`rounded-[16px] overflow-hidden divide-y ${dividerCls}`}>
                                {MANAGED_MENU_OPTIONS.map((opt) => {
                                  const checked = newUserMenus.includes(opt.id);
                                  return (
                                    <label
                                      key={opt.id}
                                      className={`flex items-center justify-between gap-3 cursor-pointer px-3 py-2.5 transition-colors ${rowHoverCls}`}
                                    >
                                      <div className="min-w-0">
                                        <div className="text-xs font-medium news-ink">
                                          {opt.label}
                                        </div>
                                        <div className="text-[11px] news-muted truncate">
                                          {opt.submenusSummary}
                                        </div>
                                      </div>
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() =>
                                          setNewUserMenus((prev) => toggleMenuInList(prev, opt.id))
                                        }
                                        className="w-4 h-4 accent-[#9b0923] shrink-0"
                                      />
                                    </label>
                                  );
                                })}
                              </div>
                            </div>

                            <div className={`rounded-[20px] p-3.5 space-y-2.5 ${groupSurface}`}>
                              <div className="text-xs font-semibold news-ink">
                                Izin Operasi Data
                              </div>
                              <label className="flex items-center justify-between gap-3 cursor-pointer">
                                <div>
                                  <div className="text-xs font-medium news-ink">
                                    Izinkan Tambah Data Baru
                                  </div>
                                  <div className="text-[11px] news-muted">
                                    Dapat menambahkan entri pada menu yang diizinkan
                                  </div>
                                </div>
                                <input
                                  type="checkbox"
                                  checked={newUserPerms.canCreate}
                                  onChange={(e) =>
                                    setNewUserPerms((p) => ({ ...p, canCreate: e.target.checked }))
                                  }
                                  className="w-4 h-4 accent-[#9b0923]"
                                />
                              </label>
                              <label className="flex items-center justify-between gap-3 cursor-pointer">
                                <div>
                                  <div className="text-xs font-medium news-ink">
                                    Izinkan Edit Data
                                  </div>
                                  <div className="text-[11px] news-muted">
                                    Dapat mengubah data pada menu yang diizinkan
                                  </div>
                                </div>
                                <input
                                  type="checkbox"
                                  checked={newUserPerms.canEdit}
                                  onChange={(e) =>
                                    setNewUserPerms((p) => ({ ...p, canEdit: e.target.checked }))
                                  }
                                  className="w-4 h-4 accent-[#9b0923]"
                                />
                              </label>
                              <label className="flex items-center justify-between gap-3 cursor-pointer">
                                <div>
                                  <div className="text-xs font-medium news-ink">
                                    Izinkan Hapus Data
                                  </div>
                                  <div className="text-[11px] news-muted">
                                    Jika nonaktif, tombol Hapus pada semua tabel data dinonaktifkan
                                  </div>
                                </div>
                                <input
                                  type="checkbox"
                                  checked={newUserPerms.canDelete}
                                  onChange={(e) =>
                                    setNewUserPerms((p) => ({ ...p, canDelete: e.target.checked }))
                                  }
                                  className="w-4 h-4 accent-[#9b0923]"
                                />
                              </label>
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-[16px] bg-emerald-500/10 p-3.5 text-xs text-emerald-600 dark:text-emerald-200">
                            Akun <strong>Admin Utama</strong> memiliki akses penuh atas seluruh
                            menu, data, pengaturan sistem, dan pengelolaan akun pengguna lainnya.
                          </div>
                        )}

                        <div className="pt-2 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setCreateUserModalOpen(false)}
                            className={`px-4 py-2 rounded-full text-xs font-medium cursor-pointer ${secondaryBtnCls}`}
                          >
                            Batal
                          </button>
                          <button
                            type="submit"
                            disabled={savingManagedUser}
                            className="px-4 py-2 rounded-full bg-gradient-to-r from-[#9b0923] to-[#630922] hover:from-[#b4102e] hover:to-[#800020] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                          >
                            {savingManagedUser ? 'Menyimpan...' : 'Buat Akun'}
                          </button>
                        </div>
                      </form>
                    </Modal>

                    {/* Modal Edit Hak Akses & Sandi Akun */}
                    <Modal
                      isOpen={Boolean(editingManagedUser)}
                      title={`Atur Hak Akses — ${editingManagedUser?.username ?? ''}`}
                      onClose={() => setEditingManagedUser(null)}
                      maxWidthClass="max-w-lg"
                    >
                      {editingManagedUser && (
                        <form onSubmit={handleUpdateManagedUser} className="space-y-4 text-sm">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium news-muted mb-1">
                                Email Akun
                              </label>
                              <input
                                required
                                type="email"
                                value={editUserEmail}
                                onChange={(e) => setEditUserEmail(e.target.value)}
                                className={filledInputCls}
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium news-muted mb-1">
                                Label Peran / Jabatan
                              </label>
                              <input
                                type="text"
                                value={editUserRole}
                                onChange={(e) => setEditUserRole(e.target.value)}
                                className={filledInputCls}
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-medium news-muted mb-1">
                              Tipe Akun
                            </label>
                            <select
                              value={editUserType}
                              disabled={
                                (authUser?.id && editingManagedUser.id === authUser.id) ||
                                editingManagedUser.username.toLowerCase() ===
                                  authUser?.username.toLowerCase()
                              }
                              onChange={(e) => {
                                const val = e.target.value as AccountType;
                                setEditUserType(val);
                                setEditUserRole(ACCOUNT_TYPE_LABELS[val]);
                                setEditUserMenus(getDefaultMenusForRole(val));
                              }}
                              className={filledInputCls}
                            >
                              <option value="pengelola_administrasi">
                                Pengelola Data Administrasi
                              </option>
                              <option value="pengelola_keuangan">Pengelola Data Keuangan</option>
                              <option value="admin_utama">Admin Utama (Akses Penuh)</option>
                              {editUserType === 'pengelola_data' && (
                                <option value="pengelola_data">Pengelola Data (Kustom)</option>
                              )}
                            </select>
                          </div>

                          {editUserType !== 'admin_utama' && (
                            <div className="space-y-3">
                              <div className={`rounded-[20px] p-3.5 space-y-2 ${groupSurface}`}>
                                <div>
                                  <div className="text-xs font-semibold news-ink">
                                    Menu yang Ditampilkan untuk Pengguna
                                  </div>
                                  <p className="text-[11px] news-muted mt-0.5">
                                    Menu yang tidak dipilih otomatis disembunyikan bagi akun ini.
                                  </p>
                                </div>

                                <div className={`rounded-[16px] overflow-hidden divide-y ${dividerCls}`}>
                                  {MANAGED_MENU_OPTIONS.map((opt) => {
                                    const checked = editUserMenus.includes(opt.id);
                                    return (
                                      <label
                                        key={opt.id}
                                        className={`flex items-center justify-between gap-3 cursor-pointer px-3 py-2.5 transition-colors ${rowHoverCls}`}
                                      >
                                        <div className="min-w-0">
                                          <div className="text-xs font-medium news-ink">
                                            {opt.label}
                                          </div>
                                          <div className="text-[11px] news-muted truncate">
                                            {opt.submenusSummary}
                                          </div>
                                        </div>
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={() =>
                                            setEditUserMenus((prev) =>
                                              toggleMenuInList(prev, opt.id)
                                            )
                                          }
                                          className="w-4 h-4 accent-[#9b0923] shrink-0"
                                        />
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>

                              <div className={`rounded-[20px] p-3.5 space-y-3 ${groupSurface}`}>
                                <div className="text-xs font-semibold news-ink">
                                  Izin Operasi Data
                                </div>
                                <label className="flex items-center justify-between gap-3 cursor-pointer">
                                  <span className="text-xs news-ink">
                                    Izinkan Tambah Data Baru
                                  </span>
                                  <input
                                    type="checkbox"
                                    checked={editUserPerms.canCreate}
                                    onChange={(e) =>
                                      setEditUserPerms((p) => ({
                                        ...p,
                                        canCreate: e.target.checked,
                                      }))
                                    }
                                    className="w-4 h-4 accent-[#9b0923]"
                                  />
                                </label>
                                <label className="flex items-center justify-between gap-3 cursor-pointer">
                                  <span className="text-xs news-ink">Izinkan Edit Data</span>
                                  <input
                                    type="checkbox"
                                    checked={editUserPerms.canEdit}
                                    onChange={(e) =>
                                      setEditUserPerms((p) => ({ ...p, canEdit: e.target.checked }))
                                    }
                                    className="w-4 h-4 accent-[#9b0923]"
                                  />
                                </label>
                                <label className="flex items-center justify-between gap-3 cursor-pointer">
                                  <span className="text-xs news-ink">Izinkan Hapus Data</span>
                                  <input
                                    type="checkbox"
                                    checked={editUserPerms.canDelete}
                                    onChange={(e) =>
                                      setEditUserPerms((p) => ({
                                        ...p,
                                        canDelete: e.target.checked,
                                      }))
                                    }
                                    className="w-4 h-4 accent-[#9b0923]"
                                  />
                                </label>
                              </div>
                            </div>
                          )}

                          <div>
                            <label className="block text-xs font-medium news-muted mb-1">
                              Atur Ulang Kata Sandi (Opsional)
                            </label>
                            <input
                              type="password"
                              minLength={6}
                              value={editUserNewPassword}
                              onChange={(e) => setEditUserNewPassword(e.target.value)}
                              placeholder="Kosongkan jika tidak mengubah kata sandi"
                              className={filledInputCls}
                            />
                          </div>

                          <div className="pt-2 flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingManagedUser(null)}
                              className={`px-4 py-2 rounded-full text-xs font-medium cursor-pointer ${secondaryBtnCls}`}
                            >
                              Batal
                            </button>
                            <button
                              type="submit"
                              disabled={savingManagedUser}
                              className="px-4 py-2 rounded-full bg-gradient-to-r from-[#9b0923] to-[#630922] hover:from-[#b4102e] hover:to-[#800020] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                            >
                              {savingManagedUser ? 'Menyimpan...' : 'Simpan Perubahan'}
                            </button>
                          </div>
                        </form>
                      )}
                    </Modal>
                  </div>
                )}

                <AuditLogPanel
                  logs={data.auditLogs ?? []}
                  isLightMode={isLightMode}
                  onNotify={onNotify}
                />
              </div>
            )}

            {/* TAB 5: PENYIMPANAN & DATA (Unified Storage + Sync + Backup + Restore + Reset) */}
            {settingsTab === 'data' && (
              <div className="space-y-5 max-w-3xl">
                <div>
                  <div className={sectionTitleCls}>Cloud Firestore &amp; Ringkasan Data</div>
                  <div
                    className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}
                  >
                    <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 h-6 flex items-center justify-center shrink-0 news-ink">
                          <Cloud className="w-[17px] h-[17px]" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium news-ink">
                            Status Sinkronisasi
                          </div>
                          <div className="text-[11.5px] news-muted truncate tabular-nums">
                            {firestoreError ? (
                              <span className="text-rose-500">{firestoreError}</span>
                            ) : data.lastSyncedAt ? (
                              `Sinkronisasi terakhir: ${new Date(data.lastSyncedAt).toLocaleString('id-ID')}`
                            ) : (
                              'Terhubung ke Firebase Cloud Firestore'
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isSyncing}
                        onClick={() => onSyncGas('')}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#9b0923] to-[#630922] hover:from-[#b4102e] hover:to-[#800020] disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                        <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan'}</span>
                      </button>
                    </div>

                    {storageStats && (
                      <div className="px-4 py-3 space-y-2.5">
                        <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                          <span className="font-medium news-ink">
                            Total {storageStats.totalItems} entri tersimpan
                          </span>
                          <span className="font-mono news-muted">{storageStats.sizeLabel}</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums pt-0.5">
                          <div>
                            <div className="text-[11px] news-muted">Pengurus &amp; Pembina</div>
                            <div className="font-mono font-semibold news-ink mt-0.5">
                              {data.pengurus.length} / {data.pembina.length}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] news-muted">Anggota &amp; Org</div>
                            <div className="font-mono font-semibold news-ink mt-0.5">
                              {data.anggota.length} / {data.organisasi.length}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] news-muted">Inventaris</div>
                            <div className="font-mono font-semibold news-ink mt-0.5">
                              {data.inventaris.length} item
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] news-muted">Agenda &amp; Peserta</div>
                            <div className="font-mono font-semibold news-ink mt-0.5">
                              {data.agenda.length} / {data.pesertaAgenda.length}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <div className={sectionTitleCls}>Cadangkan &amp; Pulihkan</div>
                  <div
                    className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            onImportBackup(reader.result);
                          }
                        };
                        reader.readAsText(file);
                        e.target.value = '';
                      }}
                    />

                    <button
                      type="button"
                      onClick={() => {
                        downloadJSON('backup_sipramuka_lengkap', data);
                        onNotify('File cadangan JSON lengkap berhasil diunduh.', 'success');
                      }}
                      className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${rowHoverCls}`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 flex items-center justify-center shrink-0 news-ink">
                          <Download className="w-[17px] h-[17px]" />
                        </span>
                        <div>
                          <div className="text-[13px] font-medium news-ink">
                            Unduh Cadangan Database (JSON)
                          </div>
                          <div className="text-[11.5px] news-muted">
                            Simpan seluruh data aplikasi ke perangkat sebagai arsip cadangan.
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 news-muted opacity-60 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${rowHoverCls}`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 flex items-center justify-center shrink-0 news-ink">
                          <Upload className="w-[17px] h-[17px]" />
                        </span>
                        <div>
                          <div className="text-[13px] font-medium news-ink">
                            Pulihkan dari File JSON
                          </div>
                          <div className="text-[11.5px] news-muted">
                            Muat ulang seluruh data dari file cadangan JSON sebelumnya.
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 news-muted opacity-60 shrink-0" />
                    </button>
                  </div>
                </div>

                {isAdminUtama && (
                  <div>
                    <div className={sectionTitleCls}>Pemulihan Template Awal</div>
                    <div className={`rounded-[20px] overflow-hidden ${groupSurface}`}>
                      <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-6 h-6 flex items-center justify-center shrink-0 news-ink">
                            <RotateCcw className="w-[17px] h-[17px]" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium news-ink">
                              Reset Template Awal
                            </div>
                            <div className="text-[11.5px] news-muted">
                              Mengembalikan seluruh data contoh ke kondisi awal.
                            </div>
                          </div>
                        </div>
                        <div className="shrink-0 self-start sm:self-center">
                          {confirmResetSeed ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmResetSeed(false);
                                  onResetSeed();
                                }}
                                className="px-4 py-1.5 rounded-full bg-rose-700 hover:bg-rose-600 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                              >
                                Konfirmasi Reset
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmResetSeed(false)}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer ${secondaryBtnCls}`}
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmResetSeed(true)}
                              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                                isLightMode
                                  ? 'bg-rose-500/[0.08] text-rose-600 hover:bg-rose-500/[0.15]'
                                  : 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                              }`}
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Muat Template</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 5B: BUKU PANDUAN INTERAKTIF (Otomatis Update) */}
            {settingsTab === 'panduan' && (
              <AppGuideBookPanel
                data={data}
                isLightMode={isLightMode}
                onNavigate={onNavigate}
                onNotify={onNotify}
              />
            )}

            {/* TAB 6: TENTANG (Clean AppleOS General > About) */}
            {settingsTab === 'tentang' && (
              <div className="space-y-5 max-w-3xl">
                <div className={`rounded-[20px] p-5 flex items-center gap-4 ${groupSurface}`}>
                  <div
                    className={`w-14 h-14 rounded-[16px] flex items-center justify-center p-2 shrink-0 overflow-hidden ${
                      isLightMode ? 'bg-[#9b0923]/[0.08]' : 'bg-[#9b0923]/25'
                    }`}
                  >
                    <RamyaLogo alt="SIPRAM" className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-sipram-brand text-[17px] font-bold tracking-tight news-ink">
                      {settings.memberAppName || 'SIPRAM'}
                    </div>
                    <div className="text-xs news-muted truncate">
                      {settings.namaGugusDepan || 'DKR Selaawi'} · Sistem Informasi &amp; Kegiatan
                    </div>
                  </div>
                </div>

                <div>
                  <div className={sectionTitleCls}>Informasi Sistem</div>
                  <div
                    className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}
                  >
                    <div className="px-4 py-2.5 flex items-center justify-between gap-4 text-[13px]">
                      <span className="news-ink">Gugus Depan</span>
                      <span className="news-muted truncate">{settings.namaGugusDepan || '-'}</span>
                    </div>
                    <div className="px-4 py-2.5 flex items-center justify-between gap-4 text-[13px]">
                      <span className="news-ink">Email Kontak Admin</span>
                      <span className="news-muted truncate">
                        {settings.emailAdmin || authAccountEmail || '-'}
                      </span>
                    </div>
                    <div className="px-4 py-2.5 flex items-center justify-between gap-4 text-[13px]">
                      <span className="news-ink">Basis Data Cloud</span>
                      <span
                        className={`text-[12px] font-medium ${
                          firestoreError ? 'text-rose-500' : 'text-emerald-500'
                        }`}
                      >
                        {firestoreError ? 'Gangguan koneksi' : 'Cloud Firestore aktif'}
                      </span>
                    </div>
                    <div className="px-4 py-2.5 flex items-center justify-between gap-4 text-[13px]">
                      <span className="news-ink">Status Aplikasi Perangkat</span>
                      <span className="news-muted text-[12px]">
                        {pwaInstall?.isInstalled ? 'Terpasang' : 'Berjalan di browser'}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <div className={sectionTitleCls}>Pasang di Perangkat</div>
                  <div className={`rounded-[20px] overflow-hidden ${groupSurface}`}>
                    <button
                      type="button"
                      onClick={() => setIsAppDownloadModalOpen(true)}
                      className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${rowHoverCls}`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 flex items-center justify-center shrink-0 news-ink">
                          <Smartphone className="w-[17px] h-[17px]" />
                        </span>
                        <div>
                          <div className="text-[13px] font-medium news-ink">
                            Unduh &amp; Panduan Instalasi
                          </div>
                          <div className="text-[11.5px] news-muted">
                            Android, iOS, Windows, dan macOS
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 news-muted opacity-60 shrink-0" />
                    </button>
                  </div>
                </div>

                <div className="text-center text-[11px] news-muted pt-1 space-y-0.5">
                  <p>©2026 <span className="font-sipram-brand">SIPRAM</span> DKR Selaawi, All Right Reserved</p>
                  <p className="text-[10.5px] opacity-85">Developed by Anamsel Creative Studio</p>
                </div>
              </div>
            )}

            <SipramyaAppDownloadModal
              isOpen={isAppDownloadModalOpen}
              onClose={() => setIsAppDownloadModalOpen(false)}
              pwaInstall={pwaInstall}
              appUrl={appMemberUrl}
              installerUrls={{
                android: settings.downloadUrlAndroidApk,
                windows: settings.downloadUrlWindows,
                macos: settings.downloadUrlMacos,
                ios: settings.downloadUrlIos,
              }}
              onNotify={onNotify}
            />
          </div>
        </div>
      </div>
    );
  }

  const openCreateAcara = () => {
    setEditingAcara(null);
    setAcaraModalOpen(true);
  };

  const openEditAcara = (ev: Agenda) => {
    setEditingAcara(ev);
    setAcaraModalOpen(true);
  };

  const openUndanganModal = (defaultAgendaName?: string) => {
    setUndanganAgendaName(defaultAgendaName || data.agenda[0]?.nama || '');
    setUndanganCatatan('');
    setRecipientSearch('');
    setSelectedRecipients([]);
    setWaDeliveryStatus({});
    setWaBroadcastNotice(null);
    setIsSendingWa(false);
    setEmailDeliveryStatus({});
    setIsSendingEmail(false);
    setUndanganModalOpen(true);
  };

  const toggleRecipient = (key: string) => {
    setSelectedRecipients((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const selectedRecipientObjects = allRecipients.filter((r) => selectedRecipients.includes(r.key));

  return (
    <div className="space-y-5">
      <div className="bg-[#1F0B12] rounded-[20px] border border-[#3D1A26] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-white">Daftar Agenda Kegiatan Pramuka</h2>
          <p className="text-xs text-[#B894A1] mt-0.5 tabular-nums">
            {data.agenda.length} kegiatan terjadwal
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openUndanganModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#4E2231] bg-[#16070C] hover:bg-[#2C101A] text-rose-200 text-xs sm:text-sm font-semibold whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span>Buat Undangan</span>
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={openCreateAcara}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white text-xs sm:text-sm font-semibold whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Buat Agenda</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.agenda.map((ev) => {
          const pct = ev.kuota > 0 ? Math.min(100, Math.round((ev.terdaftar / ev.kuota) * 100)) : 0;
          const isHighlighted = highlightedAgendaId === ev.id;
          const visMeta = getAgendaVisibilityMeta(ev);
          return (
            <div
              key={ev.id}
              ref={(el) => {
                agendaCardRefs.current[ev.id] = el;
              }}
              className={`bg-[#1F0B12] rounded-[20px] border p-5 space-y-4 scroll-mt-24 transition-all duration-300 ${
                isHighlighted
                  ? 'border-rose-400 ring-2 ring-rose-500/70 shadow-lg shadow-rose-500/20'
                  : 'border-[#3D1A26]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-amber-400">{ev.status}</span>
                    <span
                      title={visMeta.label}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                        visMeta.visibility === 'semua'
                          ? 'border-emerald-500/30 bg-emerald-950/40 text-emerald-300'
                          : visMeta.visibility === 'anggota'
                            ? 'border-sky-500/30 bg-sky-950/40 text-sky-300'
                            : 'border-rose-500/30 bg-rose-950/50 text-rose-300'
                      }`}
                    >
                      {visMeta.visibility === 'semua' ? (
                        <Globe className="w-3 h-3 shrink-0" />
                      ) : visMeta.visibility === 'anggota' ? (
                        <Users className="w-3 h-3 shrink-0" />
                      ) : (
                        <Lock className="w-3 h-3 shrink-0" />
                      )}
                      <span className="truncate max-w-[200px]">{visMeta.shortLabel}</span>
                    </span>
                  </div>
                  <h3 className="font-semibold text-white mt-1.5">{ev.nama}</h3>
                  <div className="mt-1.5 space-y-1 text-xs text-[#B894A1]">
                    <p className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                      <span>
                        {ev.tanggal}
                        {ev.waktu ? ` · ${ev.waktu}` : ''}
                      </span>
                    </p>
                    <p className="text-[#DFC7CF]">{ev.lokasi}</p>
                    {visMeta.visibility === 'organisasi' && visMeta.targets.length > 0 && (
                      <p className="text-[11px] text-rose-200/90">
                        Akses Internal: {visMeta.targets.join(', ')}
                      </p>
                    )}
                    {ev.catatan && (
                      <p className="text-[11px] text-[#9C7683] italic pt-0.5">{ev.catatan}</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-[#B894A1] tabular-nums">
                  <span>Kapasitas Terisi</span>
                  <span className="font-mono font-semibold text-white">
                    {ev.terdaftar} / {ev.kuota} ({pct}%)
                  </span>
                </div>
                <div className="w-full h-2 bg-[#331520] rounded-sm overflow-hidden">
                  <div
                    style={{ width: `${pct}%` }}
                    className="h-full bg-gradient-to-r from-[#800020] to-[#6B0F2B]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#331520] flex items-center justify-between text-xs font-medium">
                <button
                  type="button"
                  onClick={() => onNavigate('agenda', 'peserta-kegiatan')}
                  className="text-rose-300 hover:underline font-semibold"
                >
                  Lihat Peserta →
                </button>
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openUndanganModal(ev.nama)}
                    title="Buat Undangan WhatsApp"
                    aria-label={`Buat undangan ${ev.nama}`}
                    className="p-1.5 rounded-lg border border-[#4E2231] bg-[#16070C] hover:bg-[#361320] text-emerald-400 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => openEditAcara(ev)}
                      title="Edit Agenda"
                      aria-label={`Edit ${ev.nama}`}
                      className="p-1.5 rounded-lg border border-[#4E2231] bg-[#16070C] hover:bg-[#2C101A] text-[#DFC7CF] hover:text-white transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => onDeleteAgenda(ev.id)}
                      title="Hapus Agenda"
                      aria-label={`Hapus ${ev.nama}`}
                      className="p-1.5 rounded-lg border border-rose-900/70 bg-[#16070C] hover:bg-rose-950/60 text-rose-400 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Verifikasi Rencana Kegiatan & Bukti Pelaksanaan Organisasi */}
      <RencanaVerifikasiPanel
        rencanaList={data.rencanaKegiatan || []}
        agendaList={data.agenda || []}
        verifierName={adminSenderName}
        canEdit={canEdit}
        onUpdateRencana={onUpdateRencanaKegiatan}
        onNotify={onNotify}
      />

      {/* Modal Buat / Edit Agenda */}
      <Modal
        isOpen={acaraModalOpen}
        title={editingAcara ? 'Edit Agenda Kegiatan' : 'Buat Agenda Kegiatan'}
        onClose={() => setAcaraModalOpen(false)}
        maxWidthClass="max-w-xl"
      >
        {acaraModalOpen && (
          <AgendaFormModalContent
            key={editingAcara ? `edit-agenda-${editingAcara.id}` : 'create-agenda'}
            editingAcara={editingAcara}
            organisasiList={data.organisasi || []}
            onCancel={() => setAcaraModalOpen(false)}
            onSave={(payload) => {
              if (editingAcara) {
                onUpdateAgenda(editingAcara.id, payload);
              } else {
                onAddAgenda(payload);
              }
              setAcaraModalOpen(false);
            }}
          />
        )}
      </Modal>

      {/* Modal Buat Undangan WhatsApp & Email */}
      <Modal
        isOpen={undanganModalOpen}
        title="Buat Undangan Kegiatan (WhatsApp & Email)"
        onClose={() => setUndanganModalOpen(false)}
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Nama Agenda</label>
              <select
                value={undanganAgendaName}
                onChange={(e) => setUndanganAgendaName(e.target.value)}
                className={inputClass}
              >
                {data.agenda.map((ev) => (
                  <option key={ev.id} value={ev.nama}>
                    {ev.nama} ({ev.tanggal})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                Email Pengirim (Admin: {adminSenderName})
              </label>
              <input
                type="email"
                readOnly={!isAdminUtama}
                value={data.pengaturanAgenda.emailAdmin ?? authAccountEmail}
                onChange={(e) => {
                  if (isAdminUtama) onUpdatePengaturan({ emailAdmin: e.target.value });
                }}
                placeholder={authAccountEmail || 'admin@gugusdepan.sch.id'}
                className={`${inputClass} ${!isAdminUtama ? 'opacity-70 cursor-not-allowed' : ''}`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Catatan Undangan</label>
            <textarea
              rows={2}
              value={undanganCatatan}
              onChange={(e) => setUndanganCatatan(e.target.value)}
              placeholder="Contoh: Harap memakai Seragam Pramuka Lengkap dan hadir 15 menit lebih awal."
              className={`${inputClass} resize-y`}
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-medium text-[#E5CDD5]">
                Tabel Pilihan Penerima (Anggota &amp; Pembina)
              </label>
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedRecipients(
                      allRecipients
                        .filter((r) => Boolean(normalizeWhatsAppNumber(r.noTelepon)))
                        .map((r) => r.key)
                    )
                  }
                  className="text-rose-300 hover:underline font-medium"
                >
                  Pilih Semua (Ada WA)
                </button>
                <span className="text-[#5E3A47]">·</span>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedRecipients(
                      allRecipients
                        .filter((r) => Boolean(normalizeValidEmail(r.email)))
                        .map((r) => r.key)
                    )
                  }
                  className="text-rose-300 hover:underline font-medium"
                >
                  Pilih Semua (Ada Email)
                </button>
                <span className="text-[#5E3A47]">·</span>
                <button
                  type="button"
                  onClick={() => setSelectedRecipients([])}
                  className="text-[#B894A1] hover:text-white"
                >
                  Kosongkan
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#B894A1] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={recipientSearch}
                onChange={(e) => setRecipientSearch(e.target.value)}
                placeholder="Cari nama anggota / pembina, nomor WhatsApp, atau email..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#4E2231] bg-[#14050A] text-[#FAF2F5] placeholder:text-[#9C7683] text-xs focus:outline-none focus:border-[#800020]"
              />
            </div>

            <div className="max-h-56 overflow-y-auto rounded-xl border border-[#3D1A26] bg-[#14050A]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-[#1B080F] border-b border-[#3D1A26] text-[11px] font-semibold text-[#B894A1]">
                  <tr>
                    <th className="py-2 px-3 w-8">
                      <input
                        type="checkbox"
                        aria-label="Pilih semua penerima yang tampil"
                        checked={
                          filteredRecipients.length > 0 &&
                          filteredRecipients.every((r) => selectedRecipients.includes(r.key))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            const visibleKeys = filteredRecipients.map((r) => r.key);
                            setSelectedRecipients((prev) =>
                              Array.from(new Set([...prev, ...visibleKeys]))
                            );
                          } else {
                            const visibleSet = new Set(filteredRecipients.map((r) => r.key));
                            setSelectedRecipients((prev) =>
                              prev.filter((k) => !visibleSet.has(k))
                            );
                          }
                        }}
                        className="w-4 h-4 accent-[#800020]"
                      />
                    </th>
                    <th className="py-2 px-2">Nama</th>
                    <th className="py-2 px-2">Kategori</th>
                    <th className="py-2 px-2">No. WhatsApp</th>
                    <th className="py-2 px-2">Email</th>
                    <th className="py-2 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2B1019]">
                  {filteredRecipients.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 px-4 text-center text-[#9C7683]">
                        Tidak ada data anggota atau pembina yang sesuai pencarian.
                      </td>
                    </tr>
                  ) : (
                    filteredRecipients.map((r) => {
                      const checked = selectedRecipients.includes(r.key);
                      const hasWa = Boolean(normalizeWhatsAppNumber(r.noTelepon));
                      const validEmail = normalizeValidEmail(r.email);
                      const waDeliv = waDeliveryStatus[r.key];
                      const emailDeliv = emailDeliveryStatus[r.key];
                      return (
                        <tr
                          key={r.key}
                          onClick={() => toggleRecipient(r.key)}
                          className={`cursor-pointer hover:bg-[#230B14] transition-colors ${
                            checked ? 'bg-[#2C101A]/75' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleRecipient(r.key)}
                              aria-label={`Pilih ${r.nama}`}
                              className="w-4 h-4 accent-[#800020]"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <div className="font-medium text-white whitespace-nowrap">{r.nama}</div>
                            <div className="text-[10px] text-[#9C7683] max-w-[180px] truncate">
                              {r.peran}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap">
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                r.kategori === 'Pembina'
                                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                  : 'bg-[#361320] text-rose-200'
                              }`}
                            >
                              {r.kategori}
                            </span>
                          </td>
                          <td
                            className={`py-2.5 px-2 font-mono tabular-nums whitespace-nowrap ${
                              hasWa ? 'text-emerald-400' : 'text-[#7A5662]'
                            }`}
                          >
                            {r.noTelepon || 'Belum ada WA'}
                          </td>
                          <td
                            className={`py-2.5 px-2 max-w-[175px] truncate ${
                              validEmail ? 'text-rose-300' : 'text-[#7A5662]'
                            }`}
                            title={validEmail || undefined}
                          >
                            {validEmail || 'Belum ada email'}
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1">
                              {waDeliv?.status === 'sent' && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold">
                                  Broadcast WA ✓
                                </span>
                              )}
                              {waDeliv?.status === 'opened' && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold">
                                  WA Dibuka ✓
                                </span>
                              )}
                              {waDeliv?.status === 'failed' && (
                                <span
                                  title={waDeliv.detail}
                                  className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 font-semibold"
                                >
                                  WA Gagal
                                </span>
                              )}
                              {emailDeliv?.status === 'sent' && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 font-semibold">
                                  Email ✓
                                </span>
                              )}
                              {emailDeliv?.status === 'opened' && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 font-semibold">
                                  Email Dibuka ✓
                                </span>
                              )}
                              {emailDeliv?.status === 'failed' && (
                                <span
                                  title={emailDeliv.detail}
                                  className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 font-semibold"
                                >
                                  Email Gagal
                                </span>
                              )}
                              {!waDeliv && !emailDeliv && (
                                <span className="text-[10px] text-[#7A5662]">-</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-[#3D1A26] bg-[#14050A] p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-rose-200">Pratinjau Pesan Undangan</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (!isEditingMessage && !customMessageTemplate) {
                      setCustomMessageTemplate(buildUndanganMessage());
                    }
                    setIsEditingMessage((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-rose-300 hover:underline"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{isEditingMessage ? 'Selesai Edit' : 'Edit Pesan'}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await copyJSONToClipboard(buildUndanganMessage());
                    onNotify('Teks undangan berhasil disalin.', 'success');
                  }}
                  className="inline-flex items-center gap-1 text-xs text-rose-300 hover:underline"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin Pesan</span>
                </button>
              </div>
            </div>
            {isEditingMessage ? (
              <textarea
                rows={7}
                value={customMessageTemplate}
                onChange={(e) => setCustomMessageTemplate(e.target.value)}
                placeholder="Sesuaikan isi pesan undangan..."
                className={`w-full px-3 py-2 rounded-lg border text-xs font-sans leading-relaxed resize-y focus:outline-none focus:border-rose-500 ${
                  data.pengaturanAgenda.themeMode === 'light'
                    ? 'bg-white text-slate-900 border-slate-300 placeholder:text-slate-400'
                    : 'bg-[#1A080F] text-white border-[#4E2231] placeholder:text-[#8E6774]'
                }`}
              />
            ) : (
              <pre className="text-xs text-[#DFC7CF] whitespace-pre-wrap font-sans leading-relaxed">
                {buildUndanganMessage()}
              </pre>
            )}
          </div>

          {selectedRecipientObjects.length > 0 && (() => {
            const validRecipients = selectedRecipientObjects
              .map((rec) => ({
                rec,
                waDigits: normalizeWhatsAppNumber(rec.noTelepon),
              }))
              .filter(
                (item): item is { rec: UndanganRecipient; waDigits: string } =>
                  Boolean(item.waDigits)
              );

            const validEmailRecipients = selectedRecipientObjects
              .map((rec) => ({
                rec,
                emailAddress: normalizeValidEmail(rec.email),
              }))
              .filter(
                (item): item is { rec: UndanganRecipient; emailAddress: string } =>
                  Boolean(item.emailAddress)
              );

            const missingWaCount = selectedRecipientObjects.length - validRecipients.length;
            const missingEmailCount =
              selectedRecipientObjects.length - validEmailRecipients.length;

            const emailSubject = `Undangan Kegiatan ${
              selectedAgendaObj?.nama || undanganAgendaName || 'Pramuka'
            } — ${data.pengaturanAgenda.namaGugusDepan}`;
            const plainInvitationBody = buildUndanganMessage();
            const mailtoUrl = (() => {
              if (validEmailRecipients.length === 0) return '';
              const primaryTo = validEmailRecipients[0].emailAddress;
              const bccOthers = validEmailRecipients
                .slice(1)
                .map((item) => item.emailAddress)
                .join(',');
              const params = new URLSearchParams();
              if (bccOthers) params.set('bcc', bccOthers);
              params.set('subject', emailSubject);
              params.set('body', plainInvitationBody);
              return `mailto:${encodeURIComponent(primaryTo)}?${params
                .toString()
                .replace(/\+/g, '%20')}`;
            })();

            const handleBroadcastWhatsApp = async () => {
              if (!authToken || validRecipients.length === 0 || isSendingWa) return;
              setIsSendingWa(true);
              setWaBroadcastNotice(null);
              try {
                const res = await fetch('/api/whatsapp/send-invitations', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${authToken}`,
                  },
                  body: JSON.stringify({
                    mode: 'broadcast',
                    agendaName: selectedAgendaObj?.nama || undanganAgendaName,
                    defaultMessage: plainInvitationBody,
                    recipients: validRecipients.map((v) => ({
                      key: v.rec.key,
                      nama: v.rec.nama,
                      kategori: v.rec.kategori,
                      phone: v.waDigits,
                      message: buildUndanganMessage(v.rec.nama),
                    })),
                  }),
                });
                const json = (await res.json().catch(() => ({}))) as {
                  ok?: boolean;
                  configured?: boolean;
                  sentCount?: number;
                  failedCount?: number;
                  error?: string;
                  results?: Array<{
                    key: string;
                    status: 'sent' | 'failed';
                    detail?: string;
                  }>;
                };

                if (json.configured === false) {
                  setWaGatewayConfigured(false);
                  setWaBroadcastNotice(
                    'Gateway WhatsApp server belum dikonfigurasi. Tambahkan FONNTE_TOKEN atau WHATSAPP_API_TOKEN pada Environment Variables server agar broadcast terkirim langsung dari WebApp tanpa membuka aplikasi WhatsApp.'
                  );
                  onNotify(
                    'Gateway WhatsApp server belum dikonfigurasi di Environment Variables.',
                    'info'
                  );
                  return;
                }

                if (Array.isArray(json.results)) {
                  setWaDeliveryStatus((prev) => {
                    const next = { ...prev };
                    for (const r of json.results!) {
                      next[r.key] = { status: r.status, detail: r.detail };
                    }
                    return next;
                  });
                }

                if (res.ok && json.ok) {
                  setWaBroadcastNotice(
                    `Broadcast selesai dikirim langsung ke ${
                      json.sentCount ?? validRecipients.length
                    } nomor WhatsApp terpilih.${
                      json.failedCount ? ` (${json.failedCount} gagal)` : ''
                    }`
                  );
                  onNotify(
                    `Broadcast WhatsApp terkirim ke ${json.sentCount ?? validRecipients.length} nomor.${
                      json.failedCount ? ` (${json.failedCount} gagal)` : ''
                    }`,
                    'success'
                  );
                } else {
                  setWaBroadcastNotice(
                    json.error || 'Sebagian atau seluruh pengiriman broadcast WhatsApp gagal.'
                  );
                  onNotify(
                    json.error || 'Sebagian atau seluruh pengiriman broadcast WhatsApp gagal.',
                    'error'
                  );
                }
              } catch {
                setWaBroadcastNotice('Koneksi ke layanan broadcast WhatsApp server gagal.');
                onNotify('Koneksi ke server WhatsApp gagal.', 'error');
              } finally {
                setIsSendingWa(false);
              }
            };

            const handleSendAllViaEmail = async () => {
              if (!authToken || validEmailRecipients.length === 0 || isSendingEmail) return;
              setIsSendingEmail(true);
              try {
                const res = await fetch('/api/email/send-invitations', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${authToken}`,
                  },
                  body: JSON.stringify({
                    agendaName: selectedAgendaObj?.nama || undanganAgendaName,
                    tanggal: selectedAgendaObj?.tanggal || '',
                    waktu: selectedAgendaObj?.waktu || '',
                    lokasi: selectedAgendaObj?.lokasi || '',
                    catatan: undanganCatatan.trim() || selectedAgendaObj?.catatan || '',
                    namaGugusDepan: data.pengaturanAgenda.namaGugusDepan,
                    senderName: adminSenderName,
                    senderEmail: adminSenderEmail || undefined,
                    defaultMessage: plainInvitationBody,
                    recipients: validEmailRecipients.map((v) => ({
                      key: v.rec.key,
                      nama: v.rec.nama,
                      kategori: v.rec.kategori,
                      email: v.emailAddress,
                      message: buildUndanganMessage(v.rec.nama),
                    })),
                  }),
                });
                const json = (await res.json().catch(() => ({}))) as {
                  ok?: boolean;
                  configured?: boolean;
                  senderEmail?: string | null;
                  sentCount?: number;
                  failedCount?: number;
                  error?: string;
                  results?: Array<{
                    key: string;
                    status: 'sent' | 'failed';
                    detail?: string;
                  }>;
                };

                if (json.configured === false) {
                  setEmailGatewayConfigured(false);
                  onNotify(
                    'Layanan email server belum aktif; gunakan tombol aplikasi email.',
                    'info'
                  );
                  return;
                }

                if (Array.isArray(json.results)) {
                  setEmailDeliveryStatus((prev) => {
                    const next = { ...prev };
                    for (const r of json.results!) {
                      next[r.key] = { status: r.status, detail: r.detail };
                    }
                    return next;
                  });
                }

                if (res.ok && json.ok) {
                  const usedSender = json.senderEmail || adminSenderEmail || adminSenderName;
                  onNotify(
                    `Undangan berhasil dikirim ke ${json.sentCount ?? validEmailRecipients.length} email atas nama ${usedSender}.${
                      json.failedCount ? ` (${json.failedCount} gagal)` : ''
                    }`,
                    'success'
                  );
                } else {
                  onNotify(
                    json.error || 'Sebagian atau seluruh pengiriman email gagal.',
                    'error'
                  );
                }
              } catch {
                onNotify('Koneksi ke server email gagal.', 'error');
              } finally {
                setIsSendingEmail(false);
              }
            };

            return (
              <div className="rounded-xl border border-[#3D1A26] bg-[#14050A] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-emerald-400">
                    WA: {validRecipients.length} siap
                    {missingWaCount > 0 ? ` (${missingWaCount} kosong)` : ''}
                    <span className="text-[#5E3A47] mx-2">|</span>
                    <span className="text-rose-300">
                      Email: {validEmailRecipients.length} siap
                      {missingEmailCount > 0 ? ` (${missingEmailCount} kosong)` : ''}
                    </span>
                  </span>
                  <span className="text-[11px] text-[#B894A1] truncate max-w-xs">
                    {selectedRecipientObjects.map((r) => r.nama).join(', ')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* Tombol Kirim Broadcast WhatsApp Langsung (In-App) */}
                  <div className="space-y-2">
                    {validRecipients.length === 0 ? (
                      <button
                        type="button"
                        disabled
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2C101A] text-[#9C7683] text-xs font-semibold cursor-not-allowed"
                      >
                        <MessageCircle className="w-4 h-4 shrink-0" />
                        <span>Tidak ada No. WhatsApp terpilih</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isSendingWa}
                        onClick={handleBroadcastWhatsApp}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                      >
                        <Send className="w-4 h-4 shrink-0" />
                        <span>
                          {isSendingWa
                            ? `Mengirim Broadcast (${validRecipients.length} Nomor)...`
                            : `Kirim Broadcast WhatsApp (${validRecipients.length} Nomor)`}
                        </span>
                      </button>
                    )}

                    {waGatewayChecked && !waGatewayConfigured && (
                      <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200 leading-relaxed space-y-1.5">
                        <p>
                          Gateway WhatsApp server belum dikonfigurasi. Tambahkan{' '}
                          <code className="font-mono font-semibold text-white">FONNTE_TOKEN</code>{' '}
                          atau{' '}
                          <code className="font-mono font-semibold text-white">
                            WHATSAPP_API_TOKEN
                          </code>{' '}
                          pada Environment Variables server agar broadcast terkirim langsung dari
                          WebApp tanpa membuka aplikasi WhatsApp.
                        </p>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!authToken) return;
                            try {
                              const res = await fetch('/api/whatsapp/status', {
                                headers: { Authorization: `Bearer ${authToken}` },
                              });
                              const json = (await res.json().catch(() => ({}))) as {
                                configured?: boolean;
                                provider?: string | null;
                              };
                              setWaGatewayConfigured(Boolean(json.configured));
                              setWaGatewayProvider(json.provider ?? null);
                              if (json.configured) {
                                setWaBroadcastNotice(null);
                                onNotify(
                                  `Gateway WhatsApp (${(json.provider || 'server').toUpperCase()}) aktif dan siap broadcast.`,
                                  'success'
                                );
                              } else {
                                onNotify(
                                  'FONNTE_TOKEN / WHATSAPP_API_TOKEN belum terdeteksi di server.',
                                  'info'
                                );
                              }
                            } catch {
                              onNotify('Gagal memeriksa status gateway WhatsApp.', 'error');
                            }
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 hover:text-white underline"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Periksa Ulang Status Gateway</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Tombol Kirim Email */}
                  <div>
                    {validEmailRecipients.length === 0 ? (
                      <button
                        type="button"
                        disabled
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2C101A] text-[#9C7683] text-xs font-semibold cursor-not-allowed"
                      >
                        <Mail className="w-4 h-4 shrink-0" />
                        <span>Tidak ada Email terpilih</span>
                      </button>
                    ) : emailGatewayConfigured ? (
                      <button
                        type="button"
                        disabled={isSendingEmail}
                        onClick={handleSendAllViaEmail}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#800020] hover:bg-[#9B1234] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                      >
                        <Mail className="w-4 h-4 shrink-0" />
                        <span>
                          {isSendingEmail
                            ? 'Mengirim Email...'
                            : `Kirim via Email (${validEmailRecipients.length} Penerima)`}
                        </span>
                      </button>
                    ) : (
                      <a
                        href={mailtoUrl}
                        onClick={() => {
                          const keys = validEmailRecipients.map((v) => ({
                            key: v.rec.key,
                            email: v.emailAddress,
                          }));
                          window.setTimeout(() => {
                            setEmailDeliveryStatus((prev) => {
                              const next = { ...prev };
                              for (const item of keys) {
                                next[item.key] = { status: 'opened', detail: item.email };
                              }
                              return next;
                            });
                          }, 80);
                          onNotify(
                            `Membuka aplikasi email dengan ${validEmailRecipients.length} alamat penerima terpilih.`,
                            'success'
                          );
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#800020] hover:bg-[#9B1234] text-white text-xs font-semibold transition-colors"
                      >
                        <Mail className="w-4 h-4 shrink-0" />
                        <span>
                          Kirim via Email ({validEmailRecipients.length} Penerima)
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
                      </a>
                    )}
                  </div>
                </div>

                {waBroadcastNotice && (
                  <div className="rounded-lg border border-[#4E2231] bg-[#1B080F] px-3 py-2 text-[11px] text-[#E5CDD5] leading-relaxed">
                    {waBroadcastNotice}
                  </div>
                )}

                <p className="text-[11px] text-[#B894A1] leading-relaxed">
                  {waGatewayConfigured
                    ? `Broadcast WA langsung aktif (${waGatewayProvider?.toUpperCase() || 'SERVER'}): pesan dikirim serentak ke semua nomor terpilih tanpa beralih ke WhatsApp · `
                    : waGatewayChecked
                    ? 'Siapkan FONNTE_TOKEN atau WHATSAPP_API_TOKEN di Environment Variables server untuk broadcast WA otomatis · '
                    : 'Memeriksa kesiapan broadcast WhatsApp server · '}
                  {emailGatewayConfigured
                    ? `Email dikirim atas nama ${adminSenderName}${
                        adminSenderEmail ? ` (${adminSenderEmail})` : ''
                      } via ${emailGatewayProvider?.toUpperCase() || 'SERVER'}.`
                    : `Email membuka draf atas nama ${adminSenderName}${
                        adminSenderEmail ? ` (${adminSenderEmail})` : ''
                      } ke seluruh penerima terpilih.`}
                </p>
              </div>
            );
          })()}

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={() => setUndanganModalOpen(false)}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white text-xs font-semibold"
            >
              Selesai
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
