import React, { useMemo, useState } from 'react';
import {
  Award,
  Building2,
  ChevronRight,
  Search,
  ShieldCheck,
  Star,
  Users,
  X,
} from 'lucide-react';
import { PublicMemberProfileTarget } from './MemberPublicProfileModal';
import { getInitials } from '../shared/EditorialChrome';

interface MemberDirectorySubViewProps {
  members: PublicMemberProfileTarget[];
  loading?: boolean;
  onSelectMember: (member: PublicMemberProfileTarget) => void;
}

const DirectoryAvatar: React.FC<{ photoURL?: string; name: string }> = ({ photoURL, name }) => {
  const [failed, setFailed] = useState(false);

  if (photoURL && !failed) {
    return (
      <img
        src={photoURL}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-12 h-12 rounded-full object-cover object-top border border-black/10 bg-white shrink-0 shadow-sm"
      />
    );
  }

  return (
    <div className="w-12 h-12 rounded-full mref-avatar-crimson-bg flex items-center justify-center text-sm font-extrabold shrink-0 shadow-sm">
      {getInitials(name)}
    </div>
  );
};

export const MemberDirectorySubView: React.FC<MemberDirectorySubViewProps> = ({
  members,
  loading = false,
  onSelectMember,
}) => {
  const [search, setSearch] = useState('');
  const [ambalanFilter, setAmbalanFilter] = useState<string>('Semua');
  const [golonganFilter, setGolonganFilter] = useState<string>('Semua');

  const ambalanOptions = useMemo(() => {
    const unique = Array.from(
      new Set(members.map((m) => m.ambalan.trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));
    return ['Semua', ...unique];
  }, [members]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (m.isAmbalanAccount) return false;
      const ambOk = ambalanFilter === 'Semua' || m.ambalan === ambalanFilter;
      const golOk = golonganFilter === 'Semua' || m.golongan === golonganFilter;
      const textOk =
        !q ||
        m.nama.toLowerCase().includes(q) ||
        m.nta.toLowerCase().includes(q) ||
        m.ambalan.toLowerCase().includes(q) ||
        m.pangkalan.toLowerCase().includes(q) ||
        m.roleLabel.toLowerCase().includes(q);
      return ambOk && golOk && textOk;
    });
  }, [members, search, ambalanFilter, golonganFilter]);

  return (
    <div className="space-y-4">
      <section className="mref-card rounded-[20px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold mref-ink">Direktori Anggota</h3>
            <p className="text-xs mref-muted">
              Jelajahi dan lihat profil, capaian, serta peringkat sesama anggota Pramuka
            </p>
          </div>
          <span className="mref-cat-chip px-3 py-1 rounded-full text-[11px] font-bold tabular-nums">
            {filtered.length} Anggota
          </span>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 mref-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NTA, jabatan, atau ambalan..."
            className="mref-input w-full pl-10 pr-9 py-2.5 rounded-full text-xs font-medium"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Hapus pencarian"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 mref-muted hover:mref-ink cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 @md:grid-cols-2 gap-2.5">
          <select
            value={ambalanFilter}
            onChange={(e) => setAmbalanFilter(e.target.value)}
            aria-label="Filter Ambalan"
            className="mref-input px-3.5 py-2 rounded-[20px] text-xs font-semibold"
          >
            {ambalanOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 'Semua' ? 'Semua Ambalan' : opt}
              </option>
            ))}
          </select>

          <select
            value={golonganFilter}
            onChange={(e) => setGolonganFilter(e.target.value)}
            aria-label="Filter Golongan"
            className="mref-input px-3.5 py-2 rounded-[20px] text-xs font-semibold"
          >
            <option value="Semua">Semua Golongan</option>
            <option value="Siaga">Siaga</option>
            <option value="Penggalang">Penggalang</option>
            <option value="Penegak">Penegak</option>
            <option value="Pandega">Pandega</option>
          </select>
        </div>
      </section>

      {loading ? (
        <div className="mref-card rounded-[20px] p-10 text-center space-y-2">
          <div className="w-7 h-7 mx-auto rounded-full border-2 border-rose-500/30 border-t-[#9b0923] animate-spin" />
          <div className="text-xs mref-muted">Memuat direktori anggota...</div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mref-card rounded-[20px] p-10 text-center space-y-2">
          <Users className="w-8 h-8 mx-auto mref-muted opacity-70" />
          <div className="text-sm font-extrabold mref-ink">Anggota tidak ditemukan</div>
          <p className="text-xs mref-muted max-w-sm mx-auto">
            Ubah kata kunci pencarian atau filter ambalan untuk melihat anggota lainnya.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 @2xl:grid-cols-2 gap-3">
          {filtered.map((member) => {
            const pts = member.leaderboardEntry?.totalPoints ?? 0;
            return (
              <button
                key={member.key}
                type="button"
                onClick={() => onSelectMember(member)}
                className={`w-full text-left mref-card-interactive rounded-[20px] p-3.5 flex items-center justify-between gap-3 cursor-pointer ${
                  member.isSelf ? 'ring-2 ring-[#9b0923]/35' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <DirectoryAvatar photoURL={member.photoURL} name={member.nama} />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[13.5px] font-extrabold mref-ink truncate">
                        {member.nama}
                      </span>
                      {member.isSelf && (
                        <span className="text-[10px] font-bold mref-accent shrink-0">(Anda)</span>
                      )}
                      {member.hasAppAccount && (
                        <ShieldCheck
                          className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                          aria-label="Akun terverifikasi"
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-1 text-[11px] font-semibold mref-accent truncate">
                      <Award className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {member.roleLabel}
                        {member.tingkatan && member.tingkatan !== '-'
                          ? ` · ${member.tingkatan}`
                          : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] mref-muted truncate">
                      <Building2 className="w-3 h-3 shrink-0" />
                      <span className="truncate">{member.ambalan}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  {pts > 0 ? (
                    <span className="mref-crimson-badge inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums">
                      <Star className="w-2.5 h-2.5 mref-star-gold shrink-0" />
                      <span>{pts.toLocaleString('id-ID')}</span>
                    </span>
                  ) : (
                    <span className="mref-surface-muted px-2 py-0.5 rounded-full text-[10px] font-bold mref-muted">
                      {member.golongan}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 mref-accent" strokeWidth={2.5} />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
