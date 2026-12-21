import {
  type AuthRequestLike,
  type AuthResponseLike,
  checkRateLimit,
  extractBearerToken,
  getClientIp,
  isEmailDeliveryConfigured,
  isResendConfigured,
  isSmtpConfigured,
  readPengaturanSettingsForEmail,
  resolveAllowedGasWebAppUrl,
  sendTransactionalEmail,
  sendViaGasEmailRelay,
  verifySessionToken,
} from './authCore.js';

interface EmailInvitationRecipientInput {
  key: string;
  nama: string;
  kategori?: string;
  email: string;
  message?: string;
}

export interface EmailDeliveryResult {
  key: string;
  nama: string;
  email: string;
  status: 'sent' | 'failed';
  detail?: string;
}

function isValidEmailAddress(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

function isUsableAdminEmail(email?: string): email is string {
  if (!email) return false;
  const trimmed = email.trim().toLowerCase();
  return isValidEmailAddress(trimmed) && !trimmed.endsWith('.local');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildInvitationHtml(options: {
  recipientName: string;
  recipientCategory?: string;
  namaGugusDepan: string;
  agendaName: string;
  tanggal: string;
  waktu?: string;
  lokasi?: string;
  catatan?: string;
  senderName: string;
  senderEmail?: string;
}): string {
  const safeName = escapeHtml(options.recipientName);
  const safeCategory = options.recipientCategory ? escapeHtml(options.recipientCategory) : '';
  const safeGudep = escapeHtml(options.namaGugusDepan || 'SIPRAM');
  const safeAgenda = escapeHtml(options.agendaName || 'Kegiatan Pramuka');
  const safeTanggal = escapeHtml(options.tanggal || '-');
  const safeWaktu = options.waktu ? escapeHtml(options.waktu) : '';
  const safeLokasi = options.lokasi ? escapeHtml(options.lokasi) : '-';
  const safeCatatan = options.catatan ? escapeHtml(options.catatan) : '';
  const safeSenderName = escapeHtml(options.senderName || 'Admin SIPRAM');
  const safeSenderEmail = options.senderEmail ? escapeHtml(options.senderEmail) : '';

  return `
    <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; background: #14050A; color: #F8EEF1; border: 1px solid #3D1A26; border-radius: 16px; padding: 28px;">
      <div style="font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #FDA4AF; font-weight: 700;">
        ${safeGudep}
      </div>
      <h2 style="margin: 8px 0 6px; font-size: 20px; color: #FFFFFF;">
        Undangan Kegiatan: ${safeAgenda}
      </h2>
      <p style="font-size: 14px; line-height: 1.6; color: #DFC7CF; margin: 12px 0 18px;">
        Salam Pramuka, <strong>${safeName}</strong>${safeCategory ? ` (${safeCategory})` : ''}.<br/>
        Dengan hormat kami mengundang Kakak/Adik untuk menghadiri agenda kegiatan berikut:
      </p>
      <div style="background: #220911; border: 1px solid #800020; border-radius: 12px; padding: 16px; margin-bottom: 18px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13px; color: #F8EEF1;">
          <tr>
            <td style="padding: 5px 0; color: #B894A1; width: 110px;">Kegiatan</td>
            <td style="padding: 5px 0; font-weight: 600;">${safeAgenda}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0; color: #B894A1;">Tanggal</td>
            <td style="padding: 5px 0;">${safeTanggal}</td>
          </tr>
          ${
            safeWaktu
              ? `<tr><td style="padding: 5px 0; color: #B894A1;">Waktu</td><td style="padding: 5px 0;">${safeWaktu}</td></tr>`
              : ''
          }
          <tr>
            <td style="padding: 5px 0; color: #B894A1;">Lokasi</td>
            <td style="padding: 5px 0;">${safeLokasi}</td>
          </tr>
        </table>
      </div>
      ${
        safeCatatan
          ? `<div style="background: #1B080F; border-left: 3px solid #C81E4B; padding: 12px 14px; border-radius: 6px; margin-bottom: 18px; font-size: 13px; color: #E5CDD5; white-space: pre-line;"><strong>Catatan:</strong><br/>${safeCatatan}</div>`
          : ''
      }
      <p style="font-size: 13px; line-height: 1.5; color: #B894A1; margin: 0 0 16px;">
        Terima kasih atas kehadiran dan partisipasinya.
      </p>
      <div style="border-top: 1px solid #3D1A26; padding-top: 12px; font-size: 12px; color: #B894A1;">
        Dikirim oleh Admin WebApp: <strong style="color: #FFFFFF;">${safeSenderName}</strong>${
          safeSenderEmail ? ` (&lt;${safeSenderEmail}&gt;)` : ''
        }
      </div>
    </div>
  `;
}

export function buildMemberWelcomeEmail(options: {
  nama: string;
  nta: string;
  golongan: string;
  tingkatan: string;
  ambalan: string;
  pangkalan?: string;
  namaGugusDepan: string;
  username: string;
  password: string;
  loginUrl: string;
  downloadUrl: string;
  senderName?: string;
  senderEmail?: string;
}): { subject: string; textBody: string; htmlBody: string } {
  const gudepName = options.namaGugusDepan || 'DKR Selaawi';
  const safeNama = escapeHtml(options.nama);
  const safeNta = escapeHtml(options.nta || '-');
  const safeGolongan = escapeHtml(
    `${options.golongan || 'Penegak'}${options.tingkatan ? ` · ${options.tingkatan}` : ''}`
  );
  const safeAmbalan = escapeHtml(options.ambalan || gudepName);
  const safePangkalan = escapeHtml(options.pangkalan || '-');
  const safeGudep = escapeHtml(gudepName);
  const safeUsername = escapeHtml(options.username);
  const safePassword = escapeHtml(options.password);
  const safeLoginUrl = escapeHtml(options.loginUrl);
  const safeDownloadUrl = escapeHtml(options.downloadUrl);
  const safeSenderName = escapeHtml(options.senderName || `Pengurus ${gudepName}`);

  const subject = `Selamat! Anda Resmi Menjadi Anggota ${gudepName} — Informasi Akun Aplikasi Anggota SIPRAM`;

  const textBody = [
    'Salam Pramuka!',
    '',
    `Yth. Kak ${options.nama},`,
    '',
    `Dengan penuh kebanggaan dan rasa hormat, kami sampaikan bahwa pendaftaran keanggotaan Anda telah berhasil diproses dan Anda kini resmi terdaftar sebagai anggota ${gudepName} melalui sistem informasi SIPRAM.`,
    '',
    'RINGKASAN DATA ANGGOTA:',
    `- Nama Lengkap : ${options.nama}`,
    `- No. NTA / Kode : ${options.nta}`,
    `- Golongan / SKU : ${options.golongan}${options.tingkatan ? ` · ${options.tingkatan}` : ''}`,
    `- Ambalan / Satuan : ${options.ambalan}`,
    ...(options.pangkalan ? [`- Pangkalan : ${options.pangkalan}`] : []),
    '',
    'INFORMASI AKUN APLIKASI ANGGOTA (AKTIF):',
    'Akun anggota Anda sudah aktif. Gunakan username/email dan password sementara berikut untuk masuk ke Aplikasi Anggota SIPRAM:',
    `- Username           : ${options.username}`,
    `- Password Sementara : ${options.password}`,
    'Catatan Keamanan: Demi menjaga keamanan akun Anda, mohon segera mengganti password sementara tersebut setelah login pertama melalui menu Profil -> Pengaturan.',
    '',
    `Masuk ke Aplikasi Anggota : ${options.loginUrl}`,
    `Unduh Aplikasi SIPRAM     : ${options.downloadUrl}`,
    '',
    'PANDUAN SINGKAT PEMASANGAN APLIKASI:',
    '- Android (Chrome): Buka tautan Unduh di Chrome -> Ketuk menu titik tiga -> Tambahkan ke Layar Utama / Instal Aplikasi.',
    '- iOS (Safari): Buka tautan Unduh di Safari -> Ketuk Bagikan (Share) -> Tambah ke Layar Utama.',
    '- Windows / macOS: Buka tautan Unduh di Chrome, Edge, atau Safari (File -> Add to Dock) untuk memasang aplikasi desktop.',
    '',
    `Selamat berkarya, bertumbuh, dan mengabdi bersama keluarga besar ${gudepName}.`,
    'Satyaku Kudarmakan, Darmaku Kubaktikan.',
    '',
    'Hormat kami,',
    `${options.senderName || `Pengurus ${gudepName}`}`,
  ].join('\n');

  const htmlBody = `
    <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #14050A; color: #F8EEF1; border: 1px solid #3D1A26; border-radius: 18px; padding: 28px;">
      <div style="font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #FDA4AF; font-weight: 700;">
        Gerakan Pramuka · ${safeGudep}
      </div>
      <h2 style="margin: 10px 0 8px; font-size: 22px; line-height: 1.3; color: #FFFFFF;">
        Selamat, Anda Sudah Resmi Menjadi Anggota ${safeGudep}
      </h2>
      <p style="font-size: 14px; line-height: 1.65; color: #DFC7CF; margin: 0 0 18px;">
        Salam Pramuka!<br/>
        Yth. Kak <strong style="color: #FFFFFF;">${safeNama}</strong>,<br/><br/>
        Dengan penuh kebanggaan, kami informasikan bahwa pendaftaran Anda telah berhasil diproses dan Anda kini <strong style="color: #FFFFFF;">resmi terdaftar sebagai anggota ${safeGudep}</strong> pada sistem keanggotaan SIPRAM.
      </p>

      <div style="background: #1C0810; border: 1px solid #3D1A26; border-radius: 14px; padding: 16px; margin-bottom: 18px;">
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #FDA4AF; margin-bottom: 10px;">
          Ringkasan Identitas Keanggotaan
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 13px; color: #F8EEF1;">
          <tr>
            <td style="padding: 5px 0; color: #B894A1; width: 140px;">Nama Lengkap</td>
            <td style="padding: 5px 0; font-weight: 600;">${safeNama}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0; color: #B894A1;">No. NTA / Kode</td>
            <td style="padding: 5px 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-variant-numeric: tabular-nums; font-weight: 700; color: #FDA4AF;">${safeNta}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0; color: #B894A1;">Golongan &amp; SKU</td>
            <td style="padding: 5px 0;">${safeGolongan}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0; color: #B894A1;">Ambalan / Satuan</td>
            <td style="padding: 5px 0;">${safeAmbalan}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0; color: #B894A1;">Pangkalan</td>
            <td style="padding: 5px 0;">${safePangkalan}</td>
          </tr>
        </table>
      </div>

      <div style="background: #240A13; border: 1px solid #9F1239; border-radius: 14px; padding: 18px; margin-bottom: 20px;">
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #FDA4AF; margin-bottom: 6px;">
          Akun Aplikasi Anggota (Aktif)
        </div>
        <p style="font-size: 12px; color: #DFC7CF; margin: 0 0 12px; line-height: 1.55;">
          Akun anggota Anda sudah <strong>aktif</strong>. Gunakan username/email dan password sementara berikut untuk masuk ke Aplikasi Anggota SIPRAM agar Anda dapat mengakses informasi kegiatan, pendaftaran agenda, dan Kartu Tanda Anggota (KTA) Digital Anda:
        </p>
        <table style="width: 100%; border-collapse: collapse; font-size: 13px; background: #14050A; border: 1px solid #4E2231; border-radius: 10px;">
          <tr>
            <td style="padding: 10px 14px; color: #B894A1; width: 150px; border-bottom: 1px solid #2C101A;">Username</td>
            <td style="padding: 10px 14px; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-variant-numeric: tabular-nums; font-size: 15px; font-weight: 700; color: #FFFFFF; border-bottom: 1px solid #2C101A;">${safeUsername}</td>
          </tr>
          <tr>
            <td style="padding: 10px 14px; color: #B894A1;">Password Sementara</td>
            <td style="padding: 10px 14px; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-variant-numeric: tabular-nums; font-size: 15px; font-weight: 700; color: #FDA4AF;">${safePassword}</td>
          </tr>
        </table>
        <p style="font-size: 11px; color: #B894A1; margin: 10px 0 0; line-height: 1.5;">
          Demi keamanan akun, mohon segera mengganti password sementara Anda setelah login pertama melalui menu <strong>Profil → Pengaturan</strong>.
        </p>
      </div>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
        <tr>
          <td style="padding: 0 6px 8px 0;">
            <a href="${safeLoginUrl}" style="display: block; text-align: center; background: #9F1239; color: #FFFFFF; text-decoration: none; font-size: 13px; font-weight: 700; padding: 12px 16px; border-radius: 10px;">
              Masuk Aplikasi Anggota
            </a>
          </td>
          <td style="padding: 0 0 8px 6px;">
            <a href="${safeDownloadUrl}" style="display: block; text-align: center; background: #2A1019; border: 1px solid #6E223A; color: #FFFFFF; text-decoration: none; font-size: 13px; font-weight: 700; padding: 11px 16px; border-radius: 10px;">
              Unduh Aplikasi SIPRAM
            </a>
          </td>
        </tr>
      </table>

      <div style="background: #1B080F; border-left: 3px solid #C81E4B; padding: 12px 14px; border-radius: 8px; margin-bottom: 18px; font-size: 12px; color: #DFC7CF; line-height: 1.6;">
        <strong style="color: #FFFFFF;">Panduan Pasang Aplikasi SIPRAM:</strong><br/>
        • <strong>Android (Chrome):</strong> Buka tombol <em>Unduh Aplikasi SIPRAM</em> di atas, lalu pilih <em>Instal Aplikasi</em> / <em>Tambahkan ke Layar Utama</em>.<br/>
        • <strong>iOS (Safari):</strong> Buka tautan di Safari → ketuk ikon <em>Bagikan</em> → <em>Tambah ke Layar Utama</em>.<br/>
        • <strong>Windows / macOS:</strong> Buka tautan di Chrome/Edge lalu klik ikon <em>Install</em> di bilah alamat, atau gunakan Safari <em>Add to Dock</em>.
      </div>

      <div style="border-top: 1px solid #3D1A26; padding-top: 14px; font-size: 12px; color: #B894A1; line-height: 1.6;">
        Selamat berkarya, bertumbuh, dan mengabdi bersama keluarga besar ${safeGudep}.<br/>
        <em>Satyaku Kudarmakan, Darmaku Kubaktikan.</em><br/><br/>
        Hormat kami,<br/>
        <strong style="color: #FFFFFF;">${safeSenderName}</strong>
      </div>
    </div>
  `;

  return { subject, textBody, htmlBody };
}

export async function handleEmailAction(
  action: string,
  req: AuthRequestLike,
  res: AuthResponseLike
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    const session = token ? verifySessionToken(token) : null;
    if (!session) {
      res.status(401).json({ error: 'Sesi tidak valid. Silakan masuk kembali.' });
      return;
    }

    const clientIp = getClientIp(req);
    if (!checkRateLimit(`email:${session.uid}:${clientIp}`, 25, 5 * 60 * 1000)) {
      res.status(429).json({
        error: 'Terlalu banyak permintaan pengiriman email. Tunggu beberapa saat.',
      });
      return;
    }

    const hasDirectServerMail = isEmailDeliveryConfigured();
    const hasResend = isResendConfigured();
    const hasSmtp = isSmtpConfigured();
    const sessionAdminEmail = isUsableAdminEmail(session.email) ? session.email : null;

    if (action === 'status') {
      if (req.method !== 'GET') {
        res.status(405).json({ error: 'Method tidak diizinkan.' });
        return;
      }
      const settings = await readPengaturanSettingsForEmail();
      const safeGasUrl = resolveAllowedGasWebAppUrl(settings.gasWebAppUrl);
      const hasGasRelay = Boolean(safeGasUrl);
      const provider = hasResend ? 'resend' : hasSmtp ? 'smtp' : hasGasRelay ? 'gas' : null;
      res.status(200).json({
        ok: true,
        configured: hasDirectServerMail || hasGasRelay,
        serverConfigured: hasDirectServerMail,
        hasResend,
        hasSmtp,
        hasGasRelay,
        provider,
        defaultSenderEmail: sessionAdminEmail,
        defaultSenderName: session.sub || 'Admin SIPRAM',
      });
      return;
    }

    if (action === 'send-test') {
      if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method tidak diizinkan.' });
        return;
      }
      if (session.accountType !== 'admin_utama' && !session.permissions.canEdit) {
        res.status(403).json({ error: 'Hanya admin dengan izin edit yang dapat menguji pengiriman email.' });
        return;
      }

      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        toEmail?: unknown;
      };
      const requestedEmail =
        typeof body.toEmail === 'string' ? body.toEmail.trim().toLowerCase() : '';
      const targetEmail = requestedEmail || sessionAdminEmail || '';

      if (!isValidEmailAddress(targetEmail) || targetEmail.endsWith('.local')) {
        res.status(400).json({ error: 'Masukkan alamat email tujuan uji coba yang valid.' });
        return;
      }

      const settings = await readPengaturanSettingsForEmail();
      const safeGasUrl = resolveAllowedGasWebAppUrl(settings.gasWebAppUrl);
      const gudepName = settings.namaGugusDepan?.trim() || 'DKR Selaawi';
      const subject = `Uji Coba Email Otomatis SIPRAM — ${gudepName}`;
      const textBody = `Halo ${session.sub || 'Admin'},\n\nIni adalah email uji coba dari sistem SIPRAM (${gudepName}). Pengiriman otomatis username & password default anggota baru siap digunakan.`;
      const htmlBody = `<div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 540px; margin: 0 auto; background: #14050A; color: #F8EEF1; border: 1px solid #3D1A26; border-radius: 16px; padding: 24px;"><div style="font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #FDA4AF; font-weight: 700;">SIPRAM · ${escapeHtml(gudepName)}</div><h2 style="margin: 8px 0 10px; font-size: 19px; color: #FFFFFF;">Email Uji Coba Berhasil Terkirim</h2><p style="font-size: 13px; line-height: 1.6; color: #DFC7CF; margin: 0;">Halo <strong>${escapeHtml(session.sub || 'Admin')}</strong>,<br/>Konfigurasi pengiriman email SIPRAM aktif dan siap mengirim username serta password default secara otomatis setiap kali anggota baru mendaftar.</p></div>`;

      if (hasDirectServerMail) {
        await sendTransactionalEmail({
          toEmail: targetEmail,
          subject,
          textBody,
          htmlBody,
          fromName: `SIPRAM ${gudepName}`,
          fromEmail: sessionAdminEmail || undefined,
          replyTo: sessionAdminEmail || undefined,
        });
        res.status(200).json({
          ok: true,
          configured: true,
          provider: hasResend ? 'resend' : 'smtp',
          toEmail: targetEmail,
        });
        return;
      }

      if (safeGasUrl) {
        await sendViaGasEmailRelay(safeGasUrl, {
          toEmail: targetEmail,
          subject,
          textBody,
          htmlBody,
          senderName: `SIPRAM ${gudepName}`,
          replyTo: sessionAdminEmail || undefined,
        });
        res.status(200).json({
          ok: true,
          configured: true,
          provider: 'gas',
          toEmail: targetEmail,
        });
        return;
      }

      res.status(200).json({
        ok: false,
        configured: false,
        provider: null,
        error:
          'Layanan email server belum dikonfigurasi. Tambahkan SMTP_USER & SMTP_PASS (App Password Gmail) atau RESEND_API_KEY di Secrets/Environment Variables server.',
      });
      return;
    }

    if (action === 'send-invitations') {
      if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method tidak diizinkan.' });
        return;
      }

      if (!hasDirectServerMail) {
        res.status(200).json({
          ok: false,
          configured: false,
          provider: null,
          error: 'Layanan email server belum dikonfigurasi.',
        });
        return;
      }

      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        agendaName?: unknown;
        tanggal?: unknown;
        waktu?: unknown;
        lokasi?: unknown;
        catatan?: unknown;
        namaGugusDepan?: unknown;
        senderName?: unknown;
        senderEmail?: unknown;
        defaultMessage?: unknown;
        recipients?: unknown;
      };

      const agendaName =
        typeof body.agendaName === 'string' ? body.agendaName.trim().slice(0, 200) : '';
      const tanggal = typeof body.tanggal === 'string' ? body.tanggal.trim().slice(0, 120) : '';
      const waktu = typeof body.waktu === 'string' ? body.waktu.trim().slice(0, 120) : '';
      const lokasi = typeof body.lokasi === 'string' ? body.lokasi.trim().slice(0, 200) : '';
      const catatan = typeof body.catatan === 'string' ? body.catatan.trim().slice(0, 1000) : '';
      const namaGugusDepan =
        typeof body.namaGugusDepan === 'string'
          ? body.namaGugusDepan.trim().slice(0, 160)
          : 'SIPRAM';
      const rawSenderName =
        typeof body.senderName === 'string' ? body.senderName.trim().slice(0, 100) : '';
      const rawSenderEmail =
        typeof body.senderEmail === 'string' ? body.senderEmail.trim().toLowerCase() : '';
      const defaultMessage =
        typeof body.defaultMessage === 'string' ? body.defaultMessage.trim().slice(0, 2500) : '';

      const senderName = rawSenderName || session.sub || 'Admin SIPRAM';
      const senderEmail = isUsableAdminEmail(rawSenderEmail)
        ? rawSenderEmail
        : sessionAdminEmail || undefined;

      if (!Array.isArray(body.recipients) || body.recipients.length === 0) {
        res.status(400).json({ error: 'Pilih minimal satu penerima yang memiliki email.' });
        return;
      }
      if (body.recipients.length > 100) {
        res.status(400).json({ error: 'Maksimal 100 penerima email dalam satu kali pengiriman.' });
        return;
      }

      const sanitizedRecipients: EmailInvitationRecipientInput[] = [];
      for (const raw of body.recipients) {
        if (!raw || typeof raw !== 'object') continue;
        const item = raw as Record<string, unknown>;
        const key = typeof item.key === 'string' ? item.key.trim().slice(0, 100) : '';
        const nama = typeof item.nama === 'string' ? item.nama.trim().slice(0, 120) : '';
        const kategori =
          typeof item.kategori === 'string' ? item.kategori.trim().slice(0, 40) : undefined;
        const email = typeof item.email === 'string' ? item.email.trim().toLowerCase() : '';
        const customMessage =
          typeof item.message === 'string' ? item.message.trim().slice(0, 2500) : '';

        if (!key || !nama || !isValidEmailAddress(email)) continue;
        const textToSend = customMessage || defaultMessage;
        if (!textToSend) continue;

        sanitizedRecipients.push({
          key,
          nama,
          kategori,
          email,
          message: textToSend,
        });
      }

      if (sanitizedRecipients.length === 0) {
        res.status(400).json({ error: 'Tidak ada alamat email penerima yang valid.' });
        return;
      }

      const subject = `Undangan Kegiatan ${agendaName || 'Pramuka'} — ${namaGugusDepan}`;
      const results: EmailDeliveryResult[] = [];

      for (const rec of sanitizedRecipients) {
        try {
          const htmlBody = buildInvitationHtml({
            recipientName: rec.nama,
            recipientCategory: rec.kategori,
            namaGugusDepan,
            agendaName,
            tanggal,
            waktu,
            lokasi,
            catatan,
            senderName,
            senderEmail,
          });
          await sendTransactionalEmail({
            toEmail: rec.email,
            subject,
            textBody: rec.message || defaultMessage,
            htmlBody,
            fromName: senderName,
            fromEmail: senderEmail,
            replyTo: senderEmail,
          });
          results.push({
            key: rec.key,
            nama: rec.nama,
            email: rec.email,
            status: 'sent',
            detail: `Terkirim ke ${rec.email}`,
          });
        } catch (err) {
          results.push({
            key: rec.key,
            nama: rec.nama,
            email: rec.email,
            status: 'failed',
            detail: err instanceof Error ? err.message : 'Gagal mengirim email.',
          });
        }
      }

      const sentCount = results.filter((r) => r.status === 'sent').length;
      const failedCount = results.length - sentCount;

      const activeProvider = hasResend ? 'resend' : hasSmtp ? 'smtp' : null;
      res.status(200).json({
        ok: sentCount > 0,
        configured: true,
        provider: activeProvider,
        senderName,
        senderEmail: senderEmail ?? null,
        sentCount,
        failedCount,
        results,
      });
      return;
    }

    res.status(404).json({ error: 'Endpoint email tidak ditemukan.' });
  } catch (err) {
    console.error('[SIPRAM EMAIL API ERROR]', err);
    res.status(500).json({ error: 'Terjadi kesalahan pada layanan pengiriman email.' });
  }
}
