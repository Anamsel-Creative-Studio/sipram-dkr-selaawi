import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CheckCircle2, ImageUp, QrCode, RefreshCw } from 'lucide-react';
import { Modal } from '../Modal';

interface MemberBarcodeDetectorLike {
  detect: (source: HTMLVideoElement | HTMLCanvasElement) => Promise<Array<{ rawValue?: string }>>;
}

interface MemberQrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDetectedCode: (rawValue: string) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
  title?: string;
  subtitle?: string;
}

export const MemberQrScannerModal: React.FC<MemberQrScannerModalProps> = ({
  isOpen,
  onClose,
  onDetectedCode,
  onNotify,
  title = 'Pindai QR Kegiatan & KTA',
  subtitle = 'Scan QR presensi agenda atau verifikasi KTA anggota',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<MemberBarcodeDetectorLike | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastCodeRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const mountedRef = useRef(true);

  const [cameraStatus, setCameraStatus] = useState<'idle' | 'starting' | 'active' | 'error'>('idle');
  const [cameraError, setCameraError] = useState('');
  const [manualCode, setManualCode] = useState('');

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraStatus('idle');
  }, []);

  const handleDecoded = useCallback(
    (rawValue: string) => {
      const cleaned = rawValue.trim();
      if (!cleaned) return;
      const now = Date.now();
      if (lastCodeRef.current.code === cleaned && now - lastCodeRef.current.at < 2500) {
        return;
      }
      lastCodeRef.current = { code: cleaned, at: now };
      stopCamera();
      onDetectedCode(cleaned);
    },
    [onDetectedCode, stopCamera]
  );

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('error');
      setCameraError('Browser tidak mendukung akses kamera. Gunakan Pindai Foto QR atau input manual.');
      return;
    }

    stopCamera();
    setCameraStatus('starting');
    setCameraError('');

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
      }

      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraStatus('active');
    } catch (err) {
      if (!mountedRef.current) return;
      const name = err instanceof Error ? err.name : '';
      const message =
        name === 'NotAllowedError' || name === 'PermissionDeniedError'
          ? 'Izin kamera diblokir browser. Aktifkan izin kamera atau unggah foto QR di bawah.'
          : 'Kamera gagal diaktifkan. Gunakan Pindai Foto QR atau masukkan kode secara manual.';
      setCameraStatus('error');
      setCameraError(message);
    }
  }, [stopCamera]);

  useEffect(() => {
    mountedRef.current = true;
    const winWithBarcode =
      typeof window !== 'undefined'
        ? (window as unknown as {
            BarcodeDetector?: new (options?: { formats?: string[] }) => MemberBarcodeDetectorLike;
          })
        : null;
    if (winWithBarcode?.BarcodeDetector) {
      try {
        detectorRef.current = new winWithBarcode.BarcodeDetector({ formats: ['qr_code'] });
      } catch {
        detectorRef.current = null;
      }
    }
    return () => {
      mountedRef.current = false;
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setManualCode('');
      setCameraError('');
    }
  }, [isOpen, stopCamera]);

  useEffect(() => {
    if (cameraStatus !== 'active') return;
    let cancelled = false;
    let lastScanTime = 0;

    const scanFrame = async (ts: number) => {
      if (cancelled) return;
      const video = videoRef.current;
      if (video && video.readyState >= 2 && ts - lastScanTime >= 160) {
        lastScanTime = ts;
        try {
          if (detectorRef.current) {
            const found = await detectorRef.current.detect(video);
            if (found.length > 0 && found[0].rawValue) {
              handleDecoded(found[0].rawValue);
              return;
            }
          }
          const canvas = canvasRef.current;
          if (canvas && video.videoWidth > 0 && video.videoHeight > 0) {
            const maxDim = 640;
            const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
            canvas.width = Math.max(1, Math.floor(video.videoWidth * scale));
            canvas.height = Math.max(1, Math.floor(video.videoHeight * scale));
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const decoded = jsQR(imageData.data, canvas.width, canvas.height, {
                inversionAttempts: 'dontInvert',
              });
              if (decoded?.data) {
                handleDecoded(decoded.data);
                return;
              }
            }
          }
        } catch {
          // Continue scanning next frame
        }
      }
      rafRef.current = requestAnimationFrame(scanFrame);
    };

    rafRef.current = requestAnimationFrame(scanFrame);
    return () => {
      cancelled = true;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [cameraStatus, handleDecoded]);

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.floor(img.width * scale));
        canvas.height = Math.max(1, Math.floor(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          onNotify('Gagal membaca gambar QR.', 'error');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, canvas.width, canvas.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (decoded?.data) {
          handleDecoded(decoded.data);
        } else {
          onNotify('QR Code tidak terbaca pada foto tersebut.', 'error');
        }
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="relative rounded-[20px] overflow-hidden bg-black/80 border border-white/12 aspect-[4/3] flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full h-full object-cover ${cameraStatus === 'active' ? 'block' : 'hidden'}`}
          />
          <canvas ref={canvasRef} className="hidden" />

          {cameraStatus === 'active' && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="w-48 h-48 rounded-[20px] border-2 border-rose-400/80" />
            </div>
          )}

          {cameraStatus !== 'active' && (
            <div className="p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-[20px] bg-[#9b0923]/20 border border-rose-500/35 flex items-center justify-center mx-auto text-[#ff455f]">
                <QrCode className="w-6 h-6" />
              </div>
              <p className="text-xs text-[#AEAEB2] max-w-xs mx-auto leading-relaxed">
                {cameraError ||
                  'Aktifkan kamera untuk memindai QR Code kegiatan atau KTA anggota secara langsung.'}
              </p>
              <button
                type="button"
                onClick={() => void startCamera()}
                disabled={cameraStatus === 'starting'}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#9b0923] hover:bg-[#b4102e] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {cameraStatus === 'starting' ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
                <span>{cameraStatus === 'starting' ? 'Membuka Kamera...' : 'Aktifkan Kamera'}</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <label className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#2C2C2E] border border-white/15 text-xs font-semibold text-[#E5E5EA] hover:text-white cursor-pointer">
            <ImageUp className="w-3.5 h-3.5 text-[#ff455f]" />
            <span>Pindai Foto QR</span>
            <input type="file" accept="image/*" onChange={handleImageFile} className="hidden" />
          </label>
          {cameraStatus === 'active' && (
            <button
              type="button"
              onClick={stopCamera}
              className="px-3.5 py-2.5 rounded-xl bg-[#2C2C2E] border border-white/15 text-xs font-semibold text-[#ff455f] cursor-pointer"
            >
              Hentikan
            </button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!manualCode.trim()) {
              onNotify('Masukkan kode tiket atau nomor NTA terlebih dahulu.', 'error');
              return;
            }
            handleDecoded(manualCode);
          }}
          className="pt-3 border-t border-white/10 space-y-2"
        >
          <label className="block text-[11px] font-semibold text-[#AEAEB2]">
            Atau masukkan kode tiket / No. NTA manual:
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Contoh: TKT-XXXX atau 0905..."
              className="flex-1 px-3.5 py-2 rounded-xl border border-white/15 bg-[#2C2C2E] text-white placeholder:text-[#8E8E93] text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9b0923] hover:bg-[#b4102e] text-white text-xs font-bold cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Proses</span>
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
};
