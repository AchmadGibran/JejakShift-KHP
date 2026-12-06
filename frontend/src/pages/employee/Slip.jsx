import { useCallback, useState } from 'react';
import { ErrorState, MonthPicker, PageHeader, Spinner } from '../../components/ui';
import Slip from '../../components/Slip';
import { useAuth } from '../../lib/contexts';
import { useAsync } from '../../lib/hooks';
import { get } from '../../lib/api';
import { currentMonth } from '../../lib/format';

export default function SlipPage() {
  const { user } = useAuth();
  const [month, setMonth] = useState(currentMonth());
  const load = useCallback(() => get('/me/payroll', { month }).then((r) => r.data), [month]);
  const { data, error, loading, reload } = useAsync(load);
  return (
    <>
      <PageHeader title="Slip gaji" actions={<MonthPicker value={month} onChange={setMonth} />} />
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <Slip payroll={data} showDays employeeName={user.name} />
      )}
    </>
  );
}
