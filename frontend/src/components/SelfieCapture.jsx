import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw } from 'lucide-react';
import { Alert, Button, Modal } from './ui';

const OUTPUT_WIDTH = 480; // px; cukup untuk mengenali wajah, ±40 KB sebagai JPEG
const JPEG_QUALITY = 0.7;

/** Pesan ramah untuk galat kamera (izin ditolak, tidak ada kamera, dipakai aplikasi lain). */
export function cameraErrorMessage(e) {
  if (!navigator.mediaDevices?.getUserMedia)
    return 'Browser ini tidak bisa membuka kamera. Gunakan browser ponsel versi terbaru lewat alamat https.';
  switch (e?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Izin kamera ditolak. Buka pengaturan situs di browser (ikon gembok di samping alamat), izinkan Kamera, lalu coba lagi.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'Kamera depan tidak ditemukan di perangkat ini.';
    case 'NotReadableError':
      return 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu, lalu coba lagi.';
    default:
      return 'Kamera belum bisa dibuka. Coba lagi.';
  }
}

/**
 * Mengambil foto selfie untuk verifikasi wajah.
 * Foto hanya hidup di memori perangkat: dikecilkan, dikirim sekali ke server saat presensi, lalu dibuang.
 * onCapture(dataUrl) = foto diambil; onSkip() = lanjut tanpa foto (ditandai untuk ditinjau); onCancel() = batal presensi.
 */
export default function SelfieCapture({ open, onCapture, onSkip, onCancel }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [state, setState] = useState('starting'); // starting | live | error
  const [message, setMessage] = useState('');

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const start = useCallback(async () => {
    stop();
    setState('starting');
    setMessage('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) return stop();
      video.srcObject = stream;
      await video.play();
      setState('live');
    } catch (e) {
      stop();
      setMessage(cameraErrorMessage(e));
      setState('error');
    }
  }, [stop]);

  useEffect(() => {
    if (!open) return undefined;
    // Dialog baru memasang <video> setelah render; tunda satu tick agar ref terisi.
    const t = setTimeout(start, 0);
    return () => {
      clearTimeout(t);
      stop();
    };
  }, [open, start, stop]);

  function snap() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const scale = Math.min(1, OUTPUT_WIDTH / video.videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    stop();
    onCapture(dataUrl);
  }

  return (
    <Modal open={open} onClose={onCancel} title="Foto wajah untuk presensi" z="z-[60]">
      <p className="text-sm text-mute">
        Arahkan wajah ke kamera depan. Foto hanya dipakai untuk mencocokkan wajah saat ini dan tidak
        disimpan.
      </p>
      <div className="mt-3 overflow-hidden rounded-2xl bg-black">
        {/* Dicerminkan agar terasa seperti cermin; foto yang dikirim tidak dicerminkan. */}
        <video
          ref={videoRef}
          playsInline
          muted
          className="aspect-square w-full -scale-x-100 object-cover"
          aria-label="Pratinjau kamera depan"
        />
      </div>
      {state === 'starting' && <p className="mt-3 text-sm text-mute">Membuka kamera…</p>}
      {state === 'error' && (
        <Alert className="mt-3">
          {message} Kamu tetap bisa presensi tanpa foto; presensi akan ditandai untuk ditinjau
          owner.
        </Alert>
      )}
      <div className="mt-4 flex flex-col gap-2">
        {state === 'error' ? (
          <>
            <Button variant="primary" icon={RefreshCw} onClick={start}>
              Coba buka kamera lagi
            </Button>
            <Button variant="ghost" onClick={onSkip}>
              Presensi tanpa foto
            </Button>
          </>
        ) : (
          <Button
            variant="primary"
            icon={Camera}
            disabled={state !== 'live'}
            onClick={snap}
            className="min-h-[56px]"
          >
            Ambil foto &amp; presensi
          </Button>
        )}
        <Button variant="ghost" onClick={onCancel}>
          Batal
        </Button>
      </div>
    </Modal>
  );
}
