import { useState } from 'react';
import { PageHeader, Segmented } from '../../components/ui';
import EmployeeList from './staff/EmployeeList';
import ScheduleBoard from './staff/ScheduleBoard';

/** Halaman owner "Karyawan & Jadwal": dua tab, isinya ada di folder ./staff. */
export default function Staff() {
  const [tab, setTab] = useState('karyawan');
  return (
    <>
      <PageHeader title="Karyawan & Jadwal" subtitle="Data karyawan, shift, dan jadwal bulanan." />
      <div className="mb-4">
        <Segmented
          label="Bagian"
          value={tab}
          onChange={setTab}
          options={[
            ['karyawan', 'Karyawan'],
            ['jadwal', 'Jadwal shift'],
          ]}
        />
      </div>
      {tab === 'karyawan' ? <EmployeeList /> : <ScheduleBoard />}
    </>
  );
}
