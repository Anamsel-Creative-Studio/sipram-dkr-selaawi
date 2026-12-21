import React from 'react';
import { createRoot } from 'react-dom/client';
import { QRCodeCanvas } from 'qrcode.react';
import { Agenda, PesertaAgenda } from '../types/sipramuka';
import { RAMYA_LOGO_COLOR_SRC } from '../components/RamyaLogo';
import { buildVerificationQrUrl } from './publicRouteUtils';

export interface DownloadActivityCertificateOptions {
  agenda: Agenda;
  peserta: PesertaAgenda;
  gugusDepan: string;
  organisasiLogoUrl?: string;
}

function sanitizeFileSegment(value: string): string {
  return value
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

function loadImage(src: string, useCrossOrigin = false): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (useCrossOrigin && !src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar sertifikat'));
    img.src = src;
  });
}

async function renderQrToCanvas(value: string, size = 180): Promise<HTMLCanvasElement | null> {
  if (typeof document === 'undefined' || !value || value === '-') return null;
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-9999px';
  host.style.top = '-9999px';
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    root.render(
      React.createElement(QRCodeCanvas, {
        value,
        size,
        level: 'M',
        marginSize: 2,
        bgColor: '#FFFFFF',
        fgColor: '#180B10',
      })
    );
    await new Promise((resolve) => window.setTimeout(resolve, 40));
    const rendered = host.querySelector('canvas');
    if (!rendered) return null;
    const copy = document.createElement('canvas');
    copy.width = rendered.width;
    copy.height = rendered.height;
    const copyCtx = copy.getContext('2d');
    if (copyCtx) {
      copyCtx.drawImage(rendered, 0, 0);
    }
    return copy;
  } catch {
    return null;
  } finally {
    root.unmount();
    if (host.parentNode) {
      host.parentNode.removeChild(host);
    }
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return startY;
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    } else {
      current = test;
    }
  }
  if (current) {
    lines.push(current);
  }

  let y = startY;
  for (const line of lines.slice(0, maxLines)) {
    ctx.fillText(line, centerX, y);
    y += lineHeight;
  }
  return y;
}

export async function downloadActivityCertificatePng(
  options: DownloadActivityCertificateOptions
): Promise<string> {
  const { agenda, peserta, gugusDepan, organisasiLogoUrl } = options;

  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }
  const width = 1600;
  const height = 1130;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung kanvas gambar sertifikat.');
  }

  // Warm porcelain paper base
  ctx.fillStyle = '#FCF9FA';
  ctx.fillRect(0, 0, width, height);

  // Subtle top crimson accent header bar
  ctx.fillStyle = '#800020';
  ctx.fillRect(0, 0, width, 24);
  ctx.fillStyle = '#D99B26';
  ctx.fillRect(0, 24, width, 6);

  // Outer & inner formal border frames
  ctx.strokeStyle = '#800020';
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 62, width - 112, height - 124);

  ctx.strokeStyle = '#D99B26';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(72, 78, width - 144, height - 156);

  // Load emblem logo
  const logoSrc = (organisasiLogoUrl || '').trim() || RAMYA_LOGO_COLOR_SRC;
  try {
    const logoImg = await loadImage(logoSrc, logoSrc.startsWith('http'));
    const maxLogoH = 96;
    const ratio = logoImg.width / Math.max(1, logoImg.height);
    const drawH = maxLogoH;
    const drawW = drawH * ratio;
    ctx.drawImage(logoImg, width / 2 - drawW / 2, 118, drawW, drawH);
  } catch {
    ctx.fillStyle = '#800020';
    ctx.beginPath();
    ctx.arc(width / 2, 166, 42, 0, Math.PI * 2);
    ctx.fill();
  }

  // Header organization
  ctx.textAlign = 'center';
  ctx.fillStyle = '#800020';
  ctx.font = '700 22px "One UI Sans", "One UI Sans App VF", "OneUI Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('GERAKAN PRAMUKA', width / 2, 250);

  ctx.fillStyle = '#4B2834';
  ctx.font = '600 18px "One UI Sans", "One UI Sans App VF", "OneUI Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText((gugusDepan || 'Gugus Depan / Kwartir Ranting').toUpperCase(), width / 2, 280);

  // Certificate main title
  ctx.fillStyle = '#180B10';
  ctx.font = '800 50px "One UI Sans", "One UI Sans App VF", "OneUI Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('SERTIFIKAT KEGIATAN', width / 2, 362);

  // Gold divider pill
  drawRoundedRectPath(ctx, width / 2 - 140, 386, 280, 34, 17);
  ctx.fillStyle = '#F7EFE0';
  ctx.fill();
  ctx.strokeStyle = '#D99B26';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#8B5E00';
  ctx.font = '700 14px "One UI Sans", "One UI Sans App VF", "OneUI Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(`NO. TIKET VERIFIKASI: ${peserta.kodeTiket}`, width / 2, 408);

  // Recipient intro
  ctx.fillStyle = '#5E424C';
  ctx.font = '500 21px "One UI Sans", "One UI Sans App VF", "OneUI Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('Diberikan dengan bangga kepada:', width / 2, 474);

  // Recipient Name
  ctx.fillStyle = '#800020';
  ctx.font = '800 44px "One UI Sans", "One UI Sans App VF", "OneUI Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(peserta.nama.toUpperCase(), width / 2, 534);

  // NTA & Unit
  ctx.fillStyle = '#332027';
  ctx.font = '600 19px "One UI Sans", "One UI Sans App VF", "OneUI Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  const unitText = peserta.sangga ? ` · ${peserta.sangga}` : '';
  ctx.fillText(`NTA: ${peserta.nta || '-'}${unitText}`, width / 2, 572);

  // Participation statement
  ctx.fillStyle = '#4B363E';
  ctx.font = '500 20px "One UI Sans", "One UI Sans App VF", "OneUI Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('Atas partisipasi aktif dan kehadirannya sebagai Peserta pada kegiatan:', width / 2, 636);

  // Event Name
  ctx.fillStyle = '#180B10';
  ctx.font = '800 32px "One UI Sans", "One UI Sans App VF", "OneUI Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  const afterTitleY = wrapCenteredText(ctx, agenda.nama, width / 2, 692, 1140, 42, 2);

  // Details Card Box
  const detailY = Math.max(760, afterTitleY + 22);
  drawRoundedRectPath(ctx, 250, detailY, width - 500, 108, 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#EAD8DF';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const levelLabel = agenda.tingkatKegiatan === 'Ambalan' ? 'Tingkat Ambalan' : 'Tingkat Kwartir';
  const cols = [
    { label: 'TANGGAL KEGIATAN', val: agenda.tanggal || '-' },
    { label: 'LOKASI', val: agenda.lokasi || '-' },
    { label: 'TINGKAT / CEK-IN', val: `${levelLabel} · ${peserta.waktuCheckin || 'Terverifikasi'}` },
  ];
  const boxW = (width - 500) / 3;
  cols.forEach((c, idx) => {
    const cx = 250 + boxW * idx + boxW / 2;
    if (idx > 0) {
      ctx.strokeStyle = '#F0E3E8';
      ctx.beginPath();
      ctx.moveTo(250 + boxW * idx, detailY + 20);
      ctx.lineTo(250 + boxW * idx, detailY + 88);
      ctx.stroke();
    }
    ctx.fillStyle = '#8E6774';
    ctx.font = '700 12px "One UI Sans", "One UI Sans App VF", "OneUI Sans", -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(c.label, cx, detailY + 42);

    ctx.fillStyle = '#180B10';
    ctx.font = '700 16px "One UI Sans", "One UI Sans App VF", "OneUI Sans", -apple-system, BlinkMacSystemFont, sans-serif';
    const clipped = c.val.length > 34 ? `${c.val.slice(0, 31)}...` : c.val;
    ctx.fillText(clipped, cx, detailY + 72);
  });

  // Footer motto & verification note
  ctx.fillStyle = '#800020';
  ctx.font = '700 16px "One UI Sans", "One UI Sans App VF", "OneUI Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('SATYAKU KUDARMAKAN, DARMAKU KUBAKTIKAN', width / 2, height - 122);

  ctx.fillStyle = '#8E6774';
  ctx.font = '500 13px "One UI Sans", "One UI Sans App VF", "OneUI Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(
    `Dokumen Elektronik Terverifikasi SIPRAM · ${agenda.ambalanPenyelenggara || gugusDepan}`,
    width / 2,
    height - 96
  );

  // Embedded scannable QR verification stamp (bottom-right inside border)
  const verifUrl = buildVerificationQrUrl(peserta.kodeTiket);
  const qrCanvas = await renderQrToCanvas(verifUrl, 128);
  if (qrCanvas) {
    const qrX = width - 252;
    const qrY = height - 242;
    drawRoundedRectPath(ctx, qrX - 10, qrY - 10, 148, 166, 14);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#EAD8DF';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.drawImage(qrCanvas, qrX, qrY, 128, 128);
    ctx.fillStyle = '#4B2834';
    ctx.font = '700 10px "One UI Sans", "One UI Sans App VF", "OneUI Sans", -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText('SCAN VERIFIKASI QR', qrX + 64, qrY + 144);
  }

  const safeEvent = sanitizeFileSegment(agenda.nama) || 'kegiatan';
  const safeName = sanitizeFileSegment(peserta.nama) || 'anggota';
  const filename = `Sertifikat-${safeEvent}-${safeName}.png`;

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return filename;
}
