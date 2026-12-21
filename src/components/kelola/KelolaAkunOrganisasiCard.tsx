import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { MemberAccountProfile, Organisasi, UserPermissions } from '../../types/sipramuka';
import { Modal } from '../Modal';

interface KelolaAkunOrganisasiCardProps {
  organisasiList: Organisasi[];
  orgAccounts: MemberAccountProfile[];
  accountsLoading: boolean;
  permissions: UserPermissions;
  hasFullAdminAccess?: boolean;
  authToken?: string;
  orgAppUrl: string;
  themeMode?: 'dark' | 'light';
  onChangePassword?: (acc: MemberAccountProfile) => void;
  onEditAccount?: (acc: MemberAccountProfile) => void;
  onDeleteOrgAccount: (uid: string) => Promise<void>;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

interface ProvisionedOrgCreds {
  ambalan: string;
  nama: string;
  email: string;
  username: string;
  password: string;
  loginUrl: string;
  emailSent: boolean;
  emailError?: string;
  isReset: boolean;
}

export const KelolaAkunOrganisasiCard: React.FC<KelolaAkunOrganisasiCardProps> = ({
  organisasiList,
  orgAccounts,
  accountsLoading,
  permissions,
  hasFullAdminAccess = true,
  authToken,
  orgAppUrl,
  themeMode = 'light',
  onChangePassword,
  onEditAccount,
  onDeleteOrgAccount,
  onNotify,
}) => {
  const canCreateOrg = hasFullAdminAccess || permissions.canCreate || permissions.canEdit;
  const canEditOrg = hasFullAdminAccess || permissions.canEdit;
  const canDeleteOrg = hasFullAdminAccess || permissions.canDelete;
  const [search, setSearch] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState<MemberAccountProfile | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Form states
  const [selectedAmbalan, setSelectedAmbalan] = useState('');
  const [namaAkun, setNamaAkun] = useState('');
  const [email, setEmail] = useState('');
  const [pangkalan, setPangkalan] = useState('');
  const [noTelepon, setNoTelepon] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Result / Delete modals
  const [credsModal, setCredsModal] = useState<ProvisionedOrgCreds | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<MemberAccountProfile | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isLight = themeMode === 'light';

  const groupSurface = isLight
    ? 'bg-white/75 backdrop-blur-xl shadow-[0_1px_2px_rgba(15,23,42,0.03),0_10px_28px_-16px_rgba(128,0,32,0.12)]'
    : 'bg-white/[0.06] backdrop-blur-xl shadow-[0_6px_24px_-10px_rgba(0,0,0,0.45)]';
  const dividerCls = isLight ? 'divide-black/[0.06]' : 'divide-white/[0.07]';
  const rowHoverCls = isLight ? 'hover:bg-[#800020]/[0.05]' : 'hover:bg-white/[0.06]';
  const secondaryBtnCls = isLight
    ? 'bg-black/[0.05] hover:bg-[#800020]/[0.09] text-slate-800'
    : 'bg-white/[0.08] hover:bg-[#800020]/25 text-white/90';
  const searchInputCls = isLight
    ? 'bg-black/[0.045] text-slate-900 placeholder:text-slate-500 focus:bg-white/85 focus:shadow-[0_1px_4px_rgba(128,0,32,0.08)]'
    : 'bg-white/[0.07] text-white placeholder:text-white/40 focus:bg-white/[0.11]';
  const modalInputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-[#4E2231] bg-[#16070C] text-[#FAF2F5] placeholder:text-[#9C7683] text-sm focus:outline-none focus:border-[#800020] transition-colors';

  const uniqueOrgOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: Organisasi[] = [];
    for (const org of organisasiList) {
      const key = (org.nama || '').trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push(org);
    }
    return list;
  }, [organisasiList]);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orgAccounts;
    return orgAccounts.filter((acc) => {
      return (
        (acc.ambalan || '').toLowerCase().includes(q) ||
        (acc.nama || '').toLowerCase().includes(q) ||
        (acc.username || '').toLowerCase().includes(q) ||
        (acc.email || '').toLowerCase().includes(q) ||
        (acc.pangkalan || '').toLowerCase().includes(q)
      );
    });
  }, [orgAccounts, search]);

  const copyText = async (text: string, key: string, message: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedKey(key);
      onNotify(message, 'success');
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      onNotify('Gagal menyalin ke clipboard.', 'error');
    }
  };

  const openCreateModal = () => {
    setEditingTarget(null);
    const firstOrg = uniqueOrgOptions[0];
    setSelectedAmbalan(firstOrg?.nama || '');
    setNamaAkun(firstOrg?.nama ? `Admin ${firstOrg.nama}` : '');
    setPangkalan(firstOrg?.pangkalan || '');
    setEmail('');
    setNoTelepon('');
    setUsername('');
    setPassword('');
    setShowPassword(false);
    setIsFormOpen(true);
  };

  const openResetModal = (acc: MemberAccountProfile) => {
    setEditingTarget(acc);
    setSelectedAmbalan(acc.ambalan || '');
    setNamaAkun(acc.nama || '');
    setPangkalan(acc.pangkalan || '');
    setEmail(acc.email || '');
    setNoTelepon(acc.noTelepon || '');
    setUsername(acc.username || '');
    setPassword('');
    setShowPassword(false);
    setIsFormOpen(true);
  };

  const handleAmbalanChange = (val: string) => {
    setSelectedAmbalan(val);
    if (!editingTarget) {
      const matched = uniqueOrgOptions.find(
        (org) => org.nama.trim().toLowerCase() === val.trim().toLowerCase()
      );
      if (matched) {
        setNamaAkun(`Admin ${matched.nama}`);
        if (matched.pangkalan) {
          setPangkalan(matched.pangkalan);
        }
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      onNotify('Sesi admin diperlukan untuk membuat akun organisasi.', 'error');
      return;
    }
    if (!canCreateOrg && !canEditOrg) {
      onNotify('Akun Anda tidak memiliki izin mengelola akun organisasi.', 'error');
      return;
    }

    const cleanAmbalan = selectedAmbalan.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanAmbalan.length < 2) {
      onNotify('Pilih atau isi nama satuan / organisasi.', 'error');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      onNotify('Masukkan alamat email organisasi yang valid.', 'error');
      return;
    }
    if (password && password.length < 6) {
      onNotify('Kata sandi minimal 6 karakter (atau kosongkan untuk otomatis).', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/admin-provision-org', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          uid: editingTarget?.uid,
          ambalan: cleanAmbalan,
          nama: namaAkun.trim() || `Admin ${cleanAmbalan}`,
          email: cleanEmail,
          pangkalan: pangkalan.trim() || undefined,
          noTelepon: noTelepon.trim() || undefined,
          username: username.trim() || undefined,
          password: password || undefined,
          resetIfExists: Boolean(editingTarget),
          appOrigin: typeof window !== 'undefined' ? window.location.origin : '',
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        created?: boolean;
        reset?: boolean;
        error?: string;
        credentials?: { username: string; password: string; loginUrl: string };
        emailSent?: boolean;
        emailError?: string;
      };

      if (!res.ok || !json.ok || !json.credentials) {
        onNotify(json.error || 'Gagal menyimpan akun organisasi.', 'error');
        return;
      }

      setIsFormOpen(false);
      setCredsModal({
        ambalan: cleanAmbalan,
        nama: namaAkun.trim() || `Admin ${cleanAmbalan}`,
        email: cleanEmail,
        username: json.credentials.username,
        password: json.credentials.password,
        loginUrl: json.credentials.loginUrl || orgAppUrl,
        emailSent: Boolean(json.emailSent),
        emailError: json.emailError,
        isReset: Boolean(json.reset),
      });
      onNotify(
        json.reset
          ? `Password akun organisasi ${cleanAmbalan} berhasil diperbarui.`
          : `Akun organisasi ${cleanAmbalan} berhasil dibuat!`,
        'success'
      );
    } catch {
      onNotify('Gagal terhubung ke server saat membuat akun organisasi.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await onDeleteOrgAccount(confirmDelete.uid);
      onNotify(
        `Akun organisasi ${confirmDelete.ambalan || confirmDelete.nama} telah dihapus.`,
        'info'
      );
      setConfirmDelete(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menghapus akun organisasi.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Group: Portal Login Organisasi */}
      <div>
        <div className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider news-muted">
          Tautan &amp; Akses Organisasi
        </div>
        <div className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}>
          <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[13px] font-semibold news-ink">Alamat Login Organisasi</div>
              <div className="text-[11.5px] font-mono news-muted truncate mt-0.5">{orgAppUrl}</div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  void copyText(orgAppUrl, 'org-url', 'Tautan login Aplikasi Organisasi disalin.')
                }
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${secondaryBtnCls}`}
              >
                {copiedKey === 'org-url' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5 news-muted" />
                )}
                <span>{copiedKey === 'org-url' ? 'Tersalin' : 'Salin Link'}</span>
              </button>
              <button
                type="button"
                disabled={!canCreateOrg}
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Buat Akun Organisasi</span>
              </button>
            </div>
          </div>
        </div>
        <p className="px-3 mt-1.5 text-[11px] news-muted leading-relaxed">
          Akun organisasi memiliki peran khusus satuan/ambalan untuk masuk dan mengelola berita serta
          kegiatan di portal <span className="font-mono">/?app=organisasi</span>.
        </p>
      </div>

      {/* Group: Daftar Akun Organisasi */}
      <div>
        <div className="px-3 mb-1.5 flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider news-muted">
            Daftar Akun Terdaftar
          </span>
          <span className="text-[11px] font-medium news-muted tabular-nums">
            {orgAccounts.length} akun
          </span>
        </div>

        {orgAccounts.length > 0 && (
          <div className="relative mb-2.5">
            <Search className="w-3.5 h-3.5 news-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari satuan, username, email, atau pangkalan..."
              className={`w-full pl-9 pr-3 py-2 rounded-[12px] text-[13px] focus:outline-none transition-all ${searchInputCls}`}
            />
          </div>
        )}

        <div className={`rounded-[20px] overflow-hidden ${groupSurface}`}>
          {accountsLoading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs news-muted">
              <Loader2 className="w-4 h-4 animate-spin news-accent" />
              <span>Memuat daftar akun organisasi...</span>
            </div>
          ) : orgAccounts.length === 0 ? (
            <div className="px-5 py-9 text-center space-y-2">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center mx-auto ${
                  isLight ? 'bg-[#800020]/[0.08] text-[#800020]' : 'bg-[#800020]/20 text-[#c45673]'
                }`}
              >
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="text-[13px] font-semibold news-ink">Belum ada akun organisasi</div>
              <p className="text-xs news-muted max-w-sm mx-auto leading-relaxed">
                Tekan <strong>Buat Akun</strong> untuk membuat username dan kata sandi resmi bagi
                satuan atau ambalan.
              </p>
            </div>
          ) : filteredAccounts.length === 0 ? (
            <div className="py-8 px-4 text-center text-xs news-muted">
              Tidak ada akun yang cocok dengan pencarian &ldquo;{search}&rdquo;.
            </div>
          ) : (
            <div className={`divide-y ${dividerCls}`}>
              {filteredAccounts.map((acc) => {
                const metaParts = [
                  acc.username ? `@${acc.username}` : null,
                  acc.email || null,
                  acc.pangkalan || null,
                  acc.noTelepon || null,
                ].filter(Boolean);

                return (
                  <div
                    key={acc.uid}
                    className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${rowHoverCls}`}
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-[10px] bg-[#9b0923] shadow-[0_2px_10px_-2px_rgba(155,9,35,0.34)] text-white flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-semibold news-ink truncate">
                          {acc.ambalan || acc.nama}
                        </div>
                        <div className="text-[11.5px] news-muted truncate mt-0.5">
                          {metaParts.join(' · ')}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0 pl-11 sm:pl-0">
                      {canEditOrg && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangePassword ? onChangePassword(acc) : openResetModal(acc)
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${secondaryBtnCls}`}
                        >
                          <KeyRound className="w-3.5 h-3.5 news-accent" />
                          <span>Atur Login</span>
                        </button>
                      )}
                      {canEditOrg && (
                        <button
                          type="button"
                          onClick={() => (onEditAccount ? onEditAccount(acc) : openResetModal(acc))}
                          title="Edit Akun Organisasi"
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer ${secondaryBtnCls}`}
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                      )}
                      {canDeleteOrg && (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(acc)}
                          aria-label={`Hapus akun ${acc.ambalan || acc.nama}`}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer ${
                            isLight
                              ? 'bg-rose-500/[0.08] text-rose-600 hover:bg-rose-500/[0.15]'
                              : 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                          }`}
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Modal: Buat / Reset Akun Organisasi */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingTarget ? 'Reset Password Akun Organisasi' : 'Buat Akun Organisasi Baru'}
        subtitle={
          editingTarget
            ? `Perbarui kata sandi atau username untuk ${editingTarget.ambalan || editingTarget.nama}`
            : 'Akun otomatis mendapat peran Organisasi/Ambalan untuk masuk ke /?app=organisasi'
        }
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-medium text-[#E5CDD5]">
                Satuan / Organisasi (Ambalan) <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                value={selectedAmbalan}
                onChange={(e) => handleAmbalanChange(e.target.value)}
                list="org-account-ambalan-options"
                placeholder="Contoh: Ambalan Pangeran Diponegoro"
                className={modalInputCls}
              />
              <datalist id="org-account-ambalan-options">
                {uniqueOrgOptions.map((org) => (
                  <option key={org.id} value={org.nama} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">
                Nama Tampilan Akun
              </label>
              <input
                type="text"
                value={namaAkun}
                onChange={(e) => setNamaAkun(e.target.value)}
                placeholder="Admin Ambalan..."
                className={modalInputCls}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">
                Pangkalan / Gugus Depan
              </label>
              <input
                type="text"
                value={pangkalan}
                onChange={(e) => setPangkalan(e.target.value)}
                placeholder="SMAN / SMKN..."
                className={modalInputCls}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">
                Email Organisasi <span className="text-rose-400">*</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ambalan@contoh.com"
                className={modalInputCls}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">
                No. WhatsApp / HP (Opsional)
              </label>
              <input
                type="text"
                value={noTelepon}
                onChange={(e) => setNoTelepon(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className={modalInputCls}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">
                Username (Opsional)
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Kosongkan agar otomatis"
                className={modalInputCls}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">
                Password Awal (Opsional)
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Kosongkan agar otomatis"
                  className={`${modalInputCls} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9C7683] hover:text-white cursor-pointer"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[#B894A1] leading-relaxed">
            Jika username atau password dikosongkan, sistem akan membuatnya otomatis. Jika layanan
            email server aktif, detail login juga otomatis dikirim ke email organisasi di atas.
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#4E2231] text-xs font-semibold text-[#DFC7CF] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {submitting
                  ? 'Menyimpan...'
                  : editingTarget
                    ? 'Simpan Password Baru'
                    : 'Buat Akun Organisasi'}
              </span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Kredensial Akun Organisasi */}
      <Modal
        isOpen={Boolean(credsModal)}
        onClose={() => setCredsModal(null)}
        title={
          credsModal?.isReset
            ? 'Password Akun Organisasi Diperbarui'
            : 'Akun Organisasi Berhasil Dibuat'
        }
        subtitle={credsModal?.ambalan}
        maxWidthClass="max-w-md"
      >
        {credsModal && (
          <div className="space-y-4">
            <div
              className={`rounded-xl border p-3.5 text-xs leading-relaxed ${
                credsModal.emailSent
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
              }`}
            >
              {credsModal.emailSent ? (
                <>
                  Kredensial login telah dikirim otomatis ke{' '}
                  <strong className="text-white">{credsModal.email}</strong>.
                </>
              ) : (
                <>
                  <strong>Kredensial siap dibagikan manual:</strong>{' '}
                  {credsModal.emailError || 'Layanan email server belum aktif.'} Salin detail di
                  bawah lalu kirimkan ke pengurus organisasi.
                </>
              )}
            </div>

            <div className="rounded-xl border border-[#4E2231] bg-[#16070C] p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#B894A1]">Satuan</span>
                <span className="font-semibold text-white text-right">{credsModal.ambalan}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#B894A1]">Username</span>
                <span className="font-mono font-bold text-white">{credsModal.username}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#B894A1]">Email</span>
                <span className="font-mono text-[#E5CDD5] truncate">{credsModal.email}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#B894A1]">Password</span>
                <span className="font-mono font-bold text-rose-300">{credsModal.password}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  void copyText(
                    `Akun Aplikasi Organisasi SIPRAM\nSatuan: ${credsModal.ambalan}\nUsername: ${credsModal.username}\nEmail: ${credsModal.email}\nPassword: ${credsModal.password}\nLink Login: ${credsModal.loginUrl}`,
                    'org-creds',
                    'Detail akun organisasi disalin ke clipboard.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#4E2231] bg-[#220A12] text-xs font-semibold text-white cursor-pointer"
              >
                {copiedKey === 'org-creds' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === 'org-creds' ? 'Tersalin' : 'Salin Kredensial'}</span>
              </button>
              <button
                type="button"
                onClick={() => setCredsModal(null)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-bold cursor-pointer"
              >
                Selesai
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal: Konfirmasi Hapus Akun Organisasi */}
      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Hapus Akun Organisasi?"
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#DFC7CF] leading-relaxed">
            Hapus akun login untuk{' '}
            <strong className="text-white">{confirmDelete?.ambalan || confirmDelete?.nama}</strong>{' '}
            ({confirmDelete?.email})? Data master satuan/organisasi tidak ikut terhapus.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(null)}
              className="px-4 py-2 rounded-xl border border-[#4E2231] text-xs font-semibold text-[#DFC7CF] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
              className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
            >
              {deleting ? 'Menghapus...' : 'Ya, Hapus'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
