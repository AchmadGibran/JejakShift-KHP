import { useState } from 'react';
import { Save } from 'lucide-react';
import { Alert, Button, Field, Modal, cx, useConfirm } from '../../../components/ui';
import { useToast } from '../../../lib/contexts';
import { errorMessage, fieldErrors, send } from '../../../lib/api';
import { DAY_STATUS_UI, dateLabel, timeWita } from '../../../lib/format';

/** Pilihan status hari yang bisa ditetapkan owner. */
export const DAY_OPTIONS = [
  ['hadir', 'Hadir'],
  ['izin', 'Izin'],
  ['sakit', 'Sakit'],
  ['alpa', 'Alpa'],
  ['libur', 'Libur'],
];
const HINT = {
  hadir: [
    'info',
    'Isi jam masuk. Keterlambatan dan dendanya dihitung otomatis dari jam mulai shift.',
  ],
  izin: [
    'info',
    'Dihitung izin: potong 1 hari gaji, tanpa denda. Presensi hari itu (jika ada) dihapus.',
  ],
  sakit: [
    'info',
    'Dihitung sakit: potong 1 hari gaji, tanpa denda. Presensi hari itu (jika ada) dihapus.',
  ],
  alpa: [
    'warn',
    'Dihitung alpa: potong 1 hari gaji + denda alpa. Presensi hari itu (jika ada) dihapus.',
  ],
  libur: [
    'warn',
    'Jadwal hari itu dihapus: bukan hari kerja dan tidak dibayar. Presensi hari itu (jika ada) dihapus.',
  ],
};
const CHIP = {
  hadir: 'border-accent bg-accent text-on-accent',
  izin: 'border-info bg-info text-on-info',
  sakit: 'border-info bg-info text-on-info',
  alpa: 'border-danger bg-danger text-on-danger',
  libur: 'border-ink bg-ink text-paper',
};

/** Modal koreksi satu hari: hadir (jam masuk/keluar), izin, sakit, alpa, atau libur. */
export default function EditDayModal({ detail, shifts, date, status: initial, onClose, onDone }) {
  const toast = useToast();
  const confirm = useConfirm();
  const sch = detail.schedule.find((s) => s.date === date);
  const att = detail.attendance.find((a) => a.date === date);
  const pd = detail.payroll?.days?.find((d) => d.date === date);
  const activeShifts = shifts.filter((s) => s.isActive);
  const [f, setF] = useState({
    status: initial,
    shiftId: activeShifts[0]?.id || '',
    note: '',
    checkInTime: att ? timeWita(att.checkInAt) : sch?.startTime || '08:00',
    checkOutTime: att?.checkOutAt ? timeWita(att.checkOutAt) : '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const current = !sch ? 'libur' : pd?.status || 'belum_berlangsung';
  const needShift = !sch && f.status !== 'libur';

  async function submit(e) {
    e.preventDefault();
    setErr({});
    const ok = await confirm({
      title: 'Simpan perubahan status?',
      message: `${detail.employee.name} · ${dateLabel(date)}\n${DAY_STATUS_UI[current][0]} → ${DAY_OPTIONS.find(([k]) => k === f.status)[1]}${f.status === 'hadir' ? ` (masuk ${f.checkInTime}${f.checkOutTime ? `, keluar ${f.checkOutTime}` : ''})` : ''}\nAlasan: ${f.note || '—'}\n\nPerubahan memengaruhi potongan dan gaji bulan ini dan tercatat di log.`,
      tone: f.status === 'alpa' || f.status === 'libur' ? 'warn' : 'primary',
      confirmLabel: 'Ya, simpan',
      icon: Save,
    });
    if (!ok) return;
    setBusy(true);
    const body = {
      status: f.status,
      note: f.note,
      ...(needShift ? { shiftId: f.shiftId } : {}),
      ...(f.status === 'hadir'
        ? { checkInTime: f.checkInTime, checkOutTime: f.checkOutTime || null }
        : {}),
    };
    try {
      await send('put', `/employees/${detail.employee.id}/days/${date}`, body);
      toast.success('Status hari tersimpan.');
      onDone();
      onClose();
    } catch (x) {
      setErr({ ...fieldErrors(x), form: errorMessage(x) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} title={`Ubah status · ${dateLabel(date)}`}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <p className="text-sm text-mute">
          {detail.employee.name} ·{' '}
          {sch ? `${sch.shiftName} ${sch.startTime}–${sch.endTime}` : 'tanpa jadwal (libur)'} ·
          status sekarang <strong className="text-ink">{DAY_STATUS_UI[current][0]}</strong>
        </p>
        {err.form && <Alert>{err.form}</Alert>}
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Status baru</legend>
          <div className="flex flex-wrap gap-2">
            {DAY_OPTIONS.map(([k, l]) => (
              <label
                key={k}
                className={cx(
                  'flex min-h-[44px] cursor-pointer items-center rounded-xl border px-4 text-sm font-semibold transition',
                  f.status === k ? CHIP[k] : 'border-line bg-paper hover:border-ink/30',
                )}
              >
                <input
                  type="radio"
                  name="st"
                  className="sr-only"
                  checked={f.status === k}
                  onChange={() => setF({ ...f, status: k })}
                />
                {l}
              </label>
            ))}
          </div>
        </fieldset>
        <Alert tone={HINT[f.status][0]}>{HINT[f.status][1]}</Alert>
        {needShift && (
          <Field
            label="Shift hari itu"
            htmlFor="ds"
            error={err.shiftId}
            hint="Hari ini sebelumnya libur, jadi perlu dijadwalkan dulu."
          >
            <select id="ds" className="input" value={f.shiftId} onChange={set('shiftId')}>
              {activeShifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.startTime}–{s.endTime})
                </option>
              ))}
            </select>
          </Field>
        )}
        {f.status === 'hadir' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Jam masuk (WITA)" htmlFor="di" error={err.checkInTime}>
              <input
                id="di"
                type="time"
                className="input"
                value={f.checkInTime}
                onChange={set('checkInTime')}
              />
            </Field>
            <Field
              label="Jam keluar (opsional)"
              htmlFor="do"
              error={err.checkOutTime}
              hint="Lewat tengah malam? Isi 00:10 dst."
            >
              <input
                id="do"
                type="time"
                className="input"
                value={f.checkOutTime}
                onChange={set('checkOutTime')}
              />
            </Field>
          </div>
        )}
        <Field label="Alasan perubahan" htmlFor="dn" error={err.note}>
          <textarea
            id="dn"
            rows={2}
            maxLength={300}
            className="input"
            value={f.note}
            onChange={set('note')}
            placeholder="Contoh: lupa presensi, ponsel rusak, tukar shift"
          />
        </Field>
        <Button type="submit" variant="primary" icon={Save} loading={busy} className="w-full">
          Simpan perubahan
        </Button>
      </form>
    </Modal>
  );
}
