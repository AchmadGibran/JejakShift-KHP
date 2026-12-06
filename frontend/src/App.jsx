import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './lib/contexts';
import { Spinner } from './components/ui';
import { EmployeeLayout, OwnerLayout } from './components/Layouts';
import Login from './pages/Login';
import Guide from './pages/Guide';
import EmpHome from './pages/employee/Home';
import EmpHistory from './pages/employee/History';
import EmpRequests from './pages/employee/Requests';
import EmpSlip from './pages/employee/Slip';
import Overview from './pages/owner/Overview';
import Confirmations from './pages/owner/Confirmations';
import Staff from './pages/owner/Staff';
import StaffDetail from './pages/owner/StaffDetail';
import Attendance from './pages/owner/Attendance';
import Payroll from './pages/owner/Payroll';
import Rules from './pages/owner/Rules';
import Dashboard from './pages/owner/Dashboard';

const home = (u) => (u.role === 'owner' ? '/owner' : '/app');

/** Penjaga rute di frontend (penjaga sebenarnya tetap di backend). */
function Guard({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner label="Memeriksa sesi…" />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={home(user)} replace />;
  return children;
}

function Root() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner label="Memeriksa sesi…" />;
  return <Navigate to={user ? home(user) : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Root />} />
      <Route
        path="/app"
        element={
          <Guard role="employee">
            <EmployeeLayout />
          </Guard>
        }
      >
        <Route index element={<EmpHome />} />
        <Route path="riwayat" element={<EmpHistory />} />
        <Route path="pengajuan" element={<EmpRequests />} />
        <Route path="slip" element={<EmpSlip />} />
        <Route path="panduan" element={<Guide />} />
      </Route>
      <Route
        path="/owner"
        element={
          <Guard role="owner">
            <OwnerLayout />
          </Guard>
        }
      >
        <Route index element={<Overview />} />
        <Route path="konfirmasi" element={<Confirmations />} />
        <Route path="karyawan" element={<Staff />} />
        <Route path="karyawan/:id" element={<StaffDetail />} />
        <Route path="presensi" element={<Attendance />} />
        <Route path="gaji" element={<Payroll />} />
        <Route path="aturan" element={<Rules />} />
        <Route path="dasbor" element={<Dashboard />} />
        <Route path="panduan" element={<Guide />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
