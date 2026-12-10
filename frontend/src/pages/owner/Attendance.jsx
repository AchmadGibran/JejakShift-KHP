import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, MapPin, Pencil, RefreshCw, ShieldX, UserRoundCog } from 'lucide-react';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Help,
  MonthPicker,
  PageHeader,
  Spinner,
  cx,
  useConfirm,
} from '../../components/ui';
import { useAsync } from '../../lib/hooks';
import { useToast } from '../../lib/contexts';
import { errorMessage, get, send } from '../../lib/api';
import {
  AI_REASON,
  currentMonth,
  dateLabel,
  duration,
  timeWita,
  todayWita,
} from '../../lib/format';

const mapUrl = (a) =>
  `https://www.openstreetmap.org/?mlat=${a.inLat}&mlon=${a.inLng}#map=18/${a.inLat}/${a.inLng}`;
/** [[tanggal, presensi[]], ...] dengan urutan tanggal seperti data masuk (terbaru dulu). */
const groupByDate = (rows) => {
  const groups = new Map();
  for (const row of rows) groups.set(row.workDate, [...(groups.get(row.workDate) || []), row]);
  return [...groups];
};
const correctionUrl = (a) =>
  `/owner/karyawan/${a.userId}?month=${a.workDate.slice(0, 7)}&date=${a.workDate}`;

/** Status penandaan dan keputusan owner atas satu presensi. */
function ReviewState({ a, absentMin }) {
  if (a.source === 'manual') return <Badge tone="brand">Dikoreksi owner</Badge>;
  if (a.lateMinutes >= absentMin) return <Badge tone="danger">Alpa</Badge>;
  if (a.ownerReview)
    return (
      <Badge tone={a.ownerReview === 'valid' ? 'success' : 'danger'}>
        {a.ownerReview === 'valid' ? 'Valid' : 'Tidak valid'}
      </Badge>
    );
  if (a.isSuspicious)
    return (
      <Badge tone="warn" dot>
        Perlu ditinjau
      </Badge>
    );
  return a.aiStatus === 'ok' ? (
    <Badge tone="success">Wajar</Badge>
  ) : (
    <Badge>Belum dianalisis</Badge>
  );
}

function Location({ a }) {
  if (!a.hasLocation) return <span className="text-xs text-mute">Tanpa lokasi</span>;
  return (
    <a
      className="inline-flex items-center gap-1 text-xs font-medium text-info hover:underline"
      target="_blank"
      rel="noreferrer"
      href={mapUrl(a)}
    >
      <MapPin className="h-3.5 w-3.5" aria-hidden />
      {a.inRadius === false
        ? `${a.inDistanceM} m dari kedai`
        : a.inRadius === true
          ? `Dalam radius (${a.inDistanceM} m)`
          : `±${Math.round(a.inAccuracyM)} m`}
    </a>
  );
}

function Actions({ a, absentMin, busy, onReview, onReanalyze }) {
  const needsReview =
    a.isSuspicious && !a.ownerReview && a.source !== 'manual' && a.lateMinutes < absentMin;
  return (
    <div className="flex flex-wrap gap-1.5">
      {needsReview && (
        <>
          <Button
            variant="success"
            size="sm"
            icon={Check}
            loading={busy === `${a.id}valid`}
            onClick={() => onReview(a, 'valid')}
          >
            Valid
          </Button>
          <Button
            variant="danger"
            size="sm"
            icon={ShieldX}
            loading={busy === `${a.id}invalid`}
            onClick={() => onReview(a, 'invalid')}
          >
            Tidak valid
          </Button>
        </>
      )}
      {a.aiStatus !== 'ok' && a.source !== 'manual' && (
        <Button
          variant="secondary"
          size="sm"
          icon={RefreshCw}
          loading={busy === `${a.id}ai`}
          onClick={() => onReanalyze(a)}
        >
          Analisis ulang
        </Button>
      )}
      <ButtonLink to={correctionUrl(a)} variant="edit" size="sm" icon={Pencil}>
        Koreksi
      </ButtonLink>
    </div>
  );
}

export default function Attendance() {
  const toast = useToast();
  const confirm = useConfirm();
  const [sp] = useSearchParams();
  const [month, setMonth] = useState(currentMonth());
  const [employeeId, setEmployeeId] = useState('');
  const [onlyReview, setOnlyReview] = useState(sp.get('tinjau') === '1');
  const [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    const [att, emp, rules] = await Promise.all([
      get('/attendance', { month, ...(employeeId ? { employeeId } : {}) }),
      get('/employees'),
      get('/settings/rules'),
    ]);
    return { rows: att.data, employees: emp.data, rules: rules.data };
  }, [month, employeeId]);
  const { data, error, loading, reload } = useAsync(load);
  const absentMin = data?.rules?.late_absent_min ?? 60;
  const tolerance = data?.rules?.late_tolerance_min ?? 20;

  async function run(id, key, fn) {
    setBusy(`${id}${key}`);
    try {
      await fn();
      await reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy('');
    }
  }
  const review = async (a, verdict) => {
    const valid = verdict === 'valid';
    const ok = await confirm({
      title: valid ? 'Tandai presensi valid?' : 'Tandai presensi tidak valid?',
      message: `${a.employeeName}, ${dateLabel(a.workDate)}.\n${valid ? 'Presensi diakui dan dihitung seperti biasa.' : 'Presensi tidak diakui: hari itu dihitung alpa (potong 1 hari gaji + denda alpa).'}`,
      tone: valid ? 'success' : 'danger',
      confirmLabel: valid ? 'Ya, valid' : 'Ya, tidak valid',
      icon: valid ? Check : ShieldX,
    });
    if (!ok) return;
    run(a.id, verdict, async () => {
      await send('patch', `/attendance/${a.id}/review`, { review: verdict });
      toast.success(valid ? 'Presensi ditandai valid.' : 'Presensi ditandai tidak valid.');
    });
  };
  const reanalyze = (a) =>
    run(a.id, 'ai', async () => {
      const { data: d } = await send('post', `/attendance/${a.id}/analyze`);
      if (d.ai.status === 'ok') toast.success('Analisis ulang selesai.');
      else toast.info(d.ai.message);
    });

  const today = todayWita();
  const needsReview = (a) =>
    a.isSuspicious && !a.ownerReview && a.source !== 'manual' && a.lateMinutes < absentMin;
  const rows = (data?.rows || []).filter((a) => !onlyReview || needsReview(a));
  const reviewCount = (data?.rows || []).filter(needsReview).length;
  const late = (a) =>
    a.lateMinutes > tolerance ? (
      <span className={cx('num', a.lateMinutes >= absentMin ? 'text-danger' : 'text-warn')}>
        {duration(a.lateMinutes)}
      </span>
    ) : (
      <span className="text-mute">—</span>
    );
  const noCheckout = (a) => !a.checkOutAt && a.workDate < today;

  return (
    <>
      <PageHeader
        title="Presensi"
        subtitle="Riwayat presensi seluruh karyawan dan penandaan yang perlu ditinjau."
        actions={
          <>
            <MonthPicker value={month} onChange={setMonth} />
            <select
              aria-label="Filter karyawan"
              className="input w-full sm:w-auto"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
            >
              <option value="">Semua karyawan</option>
              {(data?.employees || []).map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            {employeeId && (
              <ButtonLink
                to={`/owner/karyawan/${employeeId}?month=${month}`}
                variant="dark"
                icon={UserRoundCog}
              >
                Detail karyawan
              </ButtonLink>
            )}
          </>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <label
          className={cx(
            'flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm font-medium transition sm:w-auto',
            onlyReview ? 'border-ink bg-ink text-paper' : 'border-line bg-paper',
          )}
        >
          <input
            type="checkbox"
            className="h-4 w-4 accent-current"
            checked={onlyReview}
            onChange={(e) => setOnlyReview(e.target.checked)}
          />
          Hanya yang perlu ditinjau ({reviewCount})
        </label>
        <Help title="Apa arti “Perlu ditinjau”?" className="flex-1 basis-full sm:basis-auto">
          <p>
            Presensi ditandai bila tampak janggal: akurasi GPS buruk, lokasi berpindah terlalu
            cepat, di luar radius kedai, atau dilakukan dari perangkat berbeda. Penandaan ini
            perkiraan, bukan bukti pasti.
          </p>
          <p>
            <strong className="text-ink">Valid</strong>: presensi diakui.{' '}
            <strong className="text-ink">Tidak valid</strong>: hari itu dihitung alpa. Selama belum
            ditinjau, presensi dihitung normal.
          </p>
          <p>
            Presensi masuk ditutup {duration(absentMin)} setelah shift dimulai; yang tidak masuk
            sampai batas itu dihitung alpa. Salah catat jam? Pakai tombol Koreksi.
          </p>
        </Help>
      </div>

      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !rows.length ? (
        <EmptyState
          title={onlyReview ? 'Tidak ada yang perlu ditinjau' : 'Belum ada presensi'}
          text="Ubah bulan atau filter untuk melihat data lain."
        />
      ) : (
        <>
          {/* Ponsel & tablet: dikelompokkan per tanggal agar tanggal tidak diulang di setiap kartu */}
          <div className="space-y-4 xl:hidden">
            {groupByDate(rows).map(([date, items]) => (
              <section key={date}>
                <h2 className="sticky top-[60px] z-10 -mx-4 bg-wash/95 px-4 py-1.5 text-sm font-semibold text-mute backdrop-blur">
                  {dateLabel(date)}
                </h2>
                <ul className="mt-1 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-paper">
                  {items.map((a) => (
                    <li key={a.id} className="p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{a.employeeName}</p>
                          <p className="num text-sm">
                            {a.shiftName}, {timeWita(a.checkInAt)} – {timeWita(a.checkOutAt)}
                          </p>
                        </div>
                        <ReviewState a={a} absentMin={absentMin} />
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                        {a.lateMinutes >= absentMin ? (
                          <span className="text-danger">
                            Masuk {duration(a.lateMinutes)} setelah shift dimulai
                          </span>
                        ) : (
                          a.lateMinutes > tolerance && <span>Telat {late(a)}</span>
                        )}
                        <Location a={a} />
                        {noCheckout(a) && <Badge tone="warn">Belum presensi keluar</Badge>}
                      </div>
                      {a.isSuspicious && a.aiReasons?.length > 0 && (
                        <p className="mt-1.5 text-xs text-mute">
                          {a.aiReasons.map((r) => AI_REASON[r] || r).join('; ')}
                        </p>
                      )}
                      <div className="mt-2.5">
                        <Actions
                          a={a}
                          absentMin={absentMin}
                          busy={busy}
                          onReview={review}
                          onReanalyze={reanalyze}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          {/* Laptop: tabel */}
          <Card className="hidden overflow-x-auto !p-0 xl:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-wash/60">
                  <th className="th">Tanggal</th>
                  <th className="th">Karyawan</th>
                  <th className="th">Masuk – Keluar</th>
                  <th className="th">Telat</th>
                  <th className="th">Lokasi</th>
                  <th className="th">Status</th>
                  <th className="th">Tindakan</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id} className="row-hover border-b border-line align-top last:border-0">
                    <td className="p-3">
                      {dateLabel(a.workDate)}
                      <div className="text-xs text-mute">{a.shiftName}</div>
                    </td>
                    <td className="p-3 font-medium">{a.employeeName}</td>
                    <td className="num p-3">
                      {timeWita(a.checkInAt)} – {timeWita(a.checkOutAt)}
                      {noCheckout(a) && (
                        <div className="mt-1">
                          <Badge tone="warn">Belum keluar</Badge>
                        </div>
                      )}
                    </td>
                    <td className="p-3">{late(a)}</td>
                    <td className="p-3">
                      <Location a={a} />
                    </td>
                    <td className="p-3">
                      <ReviewState a={a} absentMin={absentMin} />
                      {a.isSuspicious && a.aiReasons?.length > 0 && (
                        <ul className="mt-1 max-w-[14rem] text-xs text-mute">
                          {a.aiReasons.map((r) => (
                            <li key={r}>{AI_REASON[r] || r}</li>
                          ))}
                        </ul>
                      )}
                      {a.source === 'manual' && a.reviewNote && (
                        <p className="mt-1 max-w-[14rem] text-xs text-mute">
                          Alasan: {a.reviewNote}
                        </p>
                      )}
                    </td>
                    <td className="p-3">
                      <Actions
                        a={a}
                        absentMin={absentMin}
                        busy={busy}
                        onReview={review}
                        onReanalyze={reanalyze}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </>
  );
}
