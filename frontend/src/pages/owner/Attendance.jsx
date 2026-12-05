import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Pencil, RefreshCw, ShieldX, UserRoundCog } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, MonthPicker, PageHeader, Spinner, useConfirm } from '../../components/ui';
import { useAsync } from '../../lib/hooks';
import { useToast } from '../../lib/contexts';
import { errorMessage, get, send } from '../../lib/api';
import { AI_REASON, currentMonth, dateLabel, timeWita, todayWita } from '../../lib/format';

function AiCell({ a }) {
  if (a.isSuspicious) {
    return (
      <div>
        <Badge tone="warn">Perlu ditinjau</Badge>
        <ul className="mt-1 list-disc pl-4 text-xs text-mute">{(a.aiReasons || []).map((r) => <li key={r}>{AI_REASON[r] || r}</li>)}</ul>
        {a.aiStatus !== 'ok' && <p className="mt-1 text-xs text-mute">Analisis AI belum tersedia.</p>}
      </div>
    );
  }
  if (a.source === 'manual') return <Badge tone="neutral">Dikoreksi owner</Badge>;
  return a.aiStatus === 'ok' ? <Badge tone="success">Wajar</Badge> : <Badge tone="neutral">Belum dianalisis</Badge>;
}

export default function Attendance() {
  const toast = useToast();
  const confirm = useConfirm();
  const [month, setMonth] = useState(currentMonth());
  const [employeeId, setEmployeeId] = useState('');
  const [onlyReview, setOnlyReview] = useState(false);
  const [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    const [att, emp, rl] = await Promise.all([get('/attendance', { month, ...(employeeId ? { employeeId } : {}) }), get('/employees'), get('/settings/rules')]);
    return { rows: att.data, emps: emp.data, rules: rl.data };
  }, [month, employeeId]);
  const { data, error, loading, reload } = useAsync(load);

  async function act(id, key, fn) {
    setBusy(`${id}${key}`);
    try { await fn(); await reload(); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(''); }
  }
  const review = async (a, v) => {
    const ok = await confirm({ title: v === 'valid' ? 'Tandai presensi valid?' : 'Tandai presensi tidak valid?', message: `${a.employeeName} · ${dateLabel(a.workDate)}. ${v === 'valid' ? 'Presensi diakui: hari ini dihitung hadir/terlambat seperti biasa.' : 'Presensi TIDAK diakui: hari ini dihitung ALPA (potong 1 hari gaji + denda alpa) dan gaji langsung dihitung ulang.'}`, tone: v === 'valid' ? 'success' : 'danger', confirmLabel: v === 'valid' ? 'Ya, valid' : 'Ya, tidak valid', icon: v === 'valid' ? Check : ShieldX });
    if (ok) await markReview(a, v);
  };
  const markReview = (a, v) => act(a.id, v, async () => { await send('patch', `/attendance/${a.id}/review`, { review: v }); toast.success(v === 'valid' ? 'Ditandai valid.' : 'Ditandai tidak valid.'); });
  const reanalyze = (a) => act(a.id, 'ai', async () => {
    const { data: d } = await send('post', `/attendance/${a.id}/analyze`);
    d.ai.status === 'ok' ? toast.success('Analisis ulang selesai.') : toast.info(d.ai.message);
  });

  const today = todayWita();
  const rows = (data?.rows || []).filter((a) => !onlyReview || (a.isSuspicious && !a.ownerReview && a.lateMinutes < (data?.rules?.late_absent_min ?? 60)));
  return (
    <>
      <PageHeader title="Presensi" subtitle="Riwayat seluruh karyawan dan penandaan mencurigakan. Koreksi status dilakukan di Detail karyawan."
        actions={<><MonthPicker value={month} onChange={setMonth} />
          <select aria-label="Filter karyawan" className="input w-auto" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
            <option value="">Semua karyawan</option>{(data?.emps || []).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          {employeeId && <Link to={`/owner/karyawan/${employeeId}?month=${month}`} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-ink px-4 text-sm font-semibold text-paper shadow-sm transition hover:bg-ink/85"><UserRoundCog className="h-4 w-4" aria-hidden />Buka detail karyawan</Link>}</>} />
      <Alert tone="warn">Penandaan bersifat <strong>heuristik</strong> (akurasi lokasi, kecepatan perpindahan, waktu presensi, area kedai) — bukan deteksi fake GPS yang pasti. Keputusan akhir ada pada owner.</Alert>
      <details className="mt-3 rounded-2xl border border-line bg-paper p-3 text-sm">
        <summary className="cursor-pointer font-semibold">Apa arti “Perlu ditinjau”, Valid, dan Tidak valid?</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-mute">
          <li>Yang terlambat 60 menit atau lebih <strong className="text-ink">otomatis alpa</strong>, jadi tidak perlu ditinjau.</li>
          <li><strong className="text-ink">Perlu ditinjau</strong>: presensi tepat waktu/terlambat ringan, tetapi terlihat tidak wajar (akurasi GPS buruk, lokasi berpindah terlalu cepat, jam jauh dari jadwal, atau di luar radius kedai). Presensi tetap tersimpan, belum memengaruhi gaji.</li>
          <li><strong className="text-ink">Valid</strong>: owner mengakui presensi. Hari dihitung hadir/terlambat seperti biasa.</li>
          <li><strong className="text-ink">Tidak valid</strong>: presensi tidak diakui. Hari itu <strong className="text-ink">langsung dihitung alpa</strong> (potong 1 hari gaji + denda alpa) dan slip dihitung ulang. Bisa diubah lagi selama gaji bulan itu belum dikunci.</li>
          <li>Presensi yang <strong className="text-ink">belum ditinjau</strong> tetap dihitung normal.</li>
        </ul>
      </details>
      <label className="my-3 flex min-h-[44px] items-center gap-2 text-sm font-medium"><input type="checkbox" className="h-5 w-5" checked={onlyReview} onChange={(e) => setOnlyReview(e.target.checked)} />Hanya yang perlu ditinjau</label>
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !rows.length ? (
        <EmptyState title="Tidak ada presensi" text="Ubah bulan atau filter untuk melihat data lain." />
      ) : (
        <Card className="overflow-x-auto !p-0">
          <table className="w-full min-w-[60rem] text-left text-sm">
            <thead><tr className="border-b border-line bg-wash/60 text-mute"><th className="p-3">Tanggal</th><th className="p-3">Karyawan</th><th className="p-3">Masuk – Keluar</th><th className="p-3">Telat</th><th className="p-3">Lokasi</th><th className="p-3">Analisis</th><th className="p-3">Tinjauan &amp; tindakan</th></tr></thead>
            <tbody>{rows.map((a) => (
              <tr key={a.id} className="border-b border-line align-top last:border-0">
                <td className="p-3">{dateLabel(a.workDate)}<div className="text-xs text-mute">{a.shiftName}</div></td>
                <td className="p-3 font-medium">{a.employeeName}{a.source === 'manual' && <div><Badge>Manual</Badge></div>}</td>
                <td className="num p-3">{timeWita(a.checkInAt)} – {timeWita(a.checkOutAt)}{!a.checkOutAt && a.workDate < today && <div><Badge tone="warn">Belum presensi keluar</Badge></div>}</td>
                <td className="num p-3">{a.lateMinutes ? `${a.lateMinutes} mnt` : '—'}{a.lateMinutes >= (data?.rules?.late_absent_min ?? 60) && <div><Badge tone="danger">Dihitung alpa</Badge></div>}</td>
                <td className="p-3 text-xs">{a.hasLocation ? <>±{Math.round(a.inAccuracyM)} m{a.inRadius === true && <div><Badge tone="success">Dalam radius ({a.inDistanceM} m)</Badge></div>}{a.inRadius === false && <div><Badge tone="danger">Di luar radius ({a.inDistanceM} m)</Badge></div>}<a className="mt-1 block underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${a.inLat}&mlon=${a.inLng}#map=18/${a.inLat}/${a.inLng}`}>Lihat di peta</a></> : <Badge>Tanpa lokasi</Badge>}</td>
                <td className="p-3"><AiCell a={a} /></td>
                <td className="p-3">
                  {a.ownerReview && a.source !== 'manual' ? <Badge tone={a.ownerReview === 'valid' ? 'success' : 'danger'}>{a.ownerReview === 'valid' ? 'Valid' : 'Tidak valid'}</Badge> : null}
                  {a.source === 'manual' && a.reviewNote && <p className="max-w-[14rem] text-xs text-mute">Alasan: {a.reviewNote}</p>}
                  <div className="mt-1 flex flex-wrap gap-1">
                    {a.isSuspicious && (a.lateMinutes >= (data?.rules?.late_absent_min ?? 60) ? <p className="max-w-[14rem] text-xs text-mute">Sudah dihitung alpa otomatis karena terlambat. Tidak perlu ditinjau; bila keterlambatan salah catat, gunakan Koreksi.</p> : <><Button variant="success" size="sm" icon={Check} loading={busy === `${a.id}valid`} onClick={() => review(a, 'valid')}>Valid</Button>
                      <Button variant="danger" size="sm" icon={ShieldX} loading={busy === `${a.id}invalid`} onClick={() => review(a, 'invalid')}>Tidak valid</Button></>)}
                    {a.aiStatus !== 'ok' && a.source !== 'manual' && <Button variant="secondary" size="sm" icon={RefreshCw} loading={busy === `${a.id}ai`} onClick={() => reanalyze(a)}>Analisis ulang</Button>}
                    <Link to={`/owner/karyawan/${a.userId}?month=${a.workDate.slice(0, 7)}&date=${a.workDate}`} className="inline-flex min-h-[36px] items-center gap-2 rounded-xl bg-info-soft px-3 text-xs font-semibold text-info transition hover:bg-info hover:text-on-info"><Pencil className="h-4 w-4" aria-hidden />Koreksi</Link>
                  </div>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </Card>
      )}
    </>
  );
}
