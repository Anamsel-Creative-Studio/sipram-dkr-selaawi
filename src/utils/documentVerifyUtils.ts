import { SipramukaData } from '../types/sipramuka';
import { findKtaProfileByCode } from './ktaQrUtils';

export type VerifiedDocumentKind = 'sertifikat' | 'piagam' | 'surat' | 'kta';

export interface VerifiedDocumentResult {
  found: boolean;
  query: string;
  kind?: VerifiedDocumentKind;
  title?: string;
  nomorDokumen?: string;
  holderName?: string;
  holderSub?: string;
  issuer?: string;
  issuedDate?: string;
  statusLabel?: string;
  isAuthentic: boolean;
  redacted?: boolean;
  details?: Array<{ label: string; value: string }>;
}

function normalizeCode(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('verif=') || trimmed.includes('verify=')) {
      const parsed = new URL(
        trimmed.startsWith('http')
          ? trimmed
          : `https://sipramuka.local/${trimmed.replace(/^\/+/, '')}`
      );
      const q = parsed.searchParams.get('verif') || parsed.searchParams.get('verify');
      if (q) return q.trim().toUpperCase();
    }
  } catch {
    // Fallback to raw code
  }
  return trimmed.toUpperCase();
}

export function verifyDocumentByCode(data: SipramukaData, rawCode: string): VerifiedDocumentResult {
  const code = normalizeCode(rawCode);
  const gugusDepan = data.pengaturanAgenda.namaGugusDepan || 'Gerakan Pramuka';
  if (!code) {
    return { found: false, query: '', isAuthentic: false };
  }

  // 1. Cek Sertifikat Kegiatan berdasarkan kodeTiket (mis. PRK-xxxx)
  const peserta = (data.pesertaAgenda ?? []).find(
    (p) => (p.kodeTiket || '').trim().toUpperCase() === code
  );
  if (peserta) {
    const agenda = (data.agenda ?? []).find(
      (ag) => ag.nama.trim().toLowerCase() === (peserta.acara || '').trim().toLowerCase()
    );
    const verifiedAttendance = Boolean(peserta.checkin);
    return {
      found: true,
      query: code,
      kind: 'sertifikat',
      title: 'Sertifikat Partisipasi Kegiatan',
      nomorDokumen: peserta.kodeTiket,
      holderName: peserta.nama,
      holderSub: `NTA: ${peserta.nta || '-'} · ${peserta.sangga || gugusDepan}`,
      issuer: agenda?.ambalanPenyelenggara || gugusDepan,
      issuedDate: agenda?.tanggal || '-',
      statusLabel: verifiedAttendance ? 'Terverifikasi Hadir & Sah' : 'Terdaftar (Belum Cek-In)',
      isAuthentic: verifiedAttendance,
      details: [
        { label: 'Nama Kegiatan', value: peserta.acara },
        { label: 'Lokasi', value: agenda?.lokasi || '-' },
        {
          label: 'Tingkat Kegiatan',
          value: agenda?.tingkatKegiatan === 'Ambalan' ? 'Tingkat Ambalan' : 'Tingkat Kwartir',
        },
        { label: 'Waktu Check-In', value: peserta.waktuCheckin || '-' },
      ],
    };
  }

  // 2. Cek Piagam Diklat & Pelatihan berdasarkan nomorSertifikat
  const diklat = (data.diklat ?? []).find(
    (d) => (d.nomorSertifikat || '').trim().toUpperCase() === code
  );
  if (diklat) {
    const tanggalTerbit = diklat.tanggalSelesai || diklat.tanggalMulai || '-';
    return {
      found: true,
      query: code,
      kind: 'piagam',
      title: 'Piagam Pendidikan & Pelatihan',
      nomorDokumen: diklat.nomorSertifikat || code,
      holderName: diklat.namaPeserta,
      holderSub: `NTA: ${diklat.nta || '-'} · ${diklat.namaKursus || gugusDepan}`,
      issuer: diklat.penyelenggara || gugusDepan,
      issuedDate: tanggalTerbit,
      statusLabel: 'Sah & Tercatat di Basis Data Diklat',
      isAuthentic: true,
      details: [
        { label: 'Program Diklat', value: `${diklat.jenisKursus} · ${diklat.namaKursus}` },
        { label: 'Penyelenggara', value: diklat.penyelenggara },
        { label: 'Status Kelulusan', value: diklat.status },
        { label: 'Tanggal Sertifikat', value: tanggalTerbit },
      ],
    };
  }

  // 3. Cek Surat Resmi berdasarkan nomorSurat
  const surat = (data.suratMenyurat ?? []).find(
    (s) => (s.nomorSurat || '').trim().toUpperCase() === code
  );
  if (surat) {
    const isSecret = surat.sifat === 'Rahasia';
    return {
      found: true,
      query: code,
      kind: 'surat',
      title: `${surat.jenis} Resmi`,
      nomorDokumen: surat.nomorSurat,
      holderName: isSecret ? '[Perihal Disamarkan — Surat Rahasia]' : surat.perihal,
      holderSub: isSecret ? 'Akses detail dibatasi untuk admin berwenang' : surat.pengirimTujuan,
      issuer: gugusDepan,
      issuedDate: surat.tanggal,
      statusLabel: `Terdaftar (${surat.sifat || 'Biasa'})`,
      isAuthentic: true,
      redacted: isSecret,
      details: [
        { label: 'Jenis Arsip', value: surat.jenis },
        { label: 'Tanggal Surat', value: surat.tanggal },
        { label: 'Sifat Surat', value: surat.sifat || 'Biasa' },
        ...(isSecret
          ? []
          : [
              { label: 'Pengirim / Tujuan', value: surat.pengirimTujuan },
              ...(surat.ringkasan ? [{ label: 'Ringkasan', value: surat.ringkasan }] : []),
            ]),
      ],
    };
  }

  // 4. Cek Kartu Tanda Anggota (NTA)
  const ktaProfile = findKtaProfileByCode(data, code);
  if (ktaProfile) {
    const isActive = (ktaProfile.status || '').toLowerCase() === 'aktif';
    return {
      found: true,
      query: code,
      kind: 'kta',
      title: `Kartu Tanda Anggota (${ktaProfile.kind.toUpperCase()})`,
      nomorDokumen: ktaProfile.nta,
      holderName: ktaProfile.nama,
      holderSub: ktaProfile.subLabel || ktaProfile.organisasi,
      issuer: ktaProfile.gugusDepan,
      issuedDate: ktaProfile.masaBakti || 'Berlaku Selama Aktif',
      statusLabel: isActive ? 'Anggota Aktif & Terverifikasi' : `Status: ${ktaProfile.status}`,
      isAuthentic: isActive,
      details: [
        { label: 'Nomor Tanda Anggota', value: ktaProfile.nta },
        { label: 'Satuan / Organisasi', value: ktaProfile.organisasi },
        ...(ktaProfile.golongan
          ? [{ label: 'Golongan / Tingkatan', value: `${ktaProfile.golongan} ${ktaProfile.tingkatan || ''}`.trim() }]
          : []),
        ...(ktaProfile.jabatan ? [{ label: 'Jabatan', value: ktaProfile.jabatan }] : []),
        { label: 'Status Keanggotaan', value: ktaProfile.status },
      ],
    };
  }

  return {
    found: false,
    query: code,
    isAuthentic: false,
  };
}
