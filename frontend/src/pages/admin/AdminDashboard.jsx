import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { PageLoader } from '../../components/ui/Spinner';
import { adminService } from '../../services/admin.service';
import { getErrorMessage } from '../../utils/errors';
import { formatDateTime } from '../../utils/format';

function Stat({ label, value }) {
  return (
    <Card>
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-semibold text-slate-900">{value ?? '—'}</p>
    </Card>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { data } = await adminService.getDashboardStats();
        if (mounted) setStats(data.data);
      } catch (err) {
        if (mounted) setError(getErrorMessage(err));
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) return <PageLoader label="Loading administration" />;

  const overview = stats?.overview || {};
  const accounts = stats?.accountStatistics || {};
  const verification = stats?.doctorVerificationStatistics || {};
  const recent = stats?.recentRegistrations || [];

  return (
    <div>
      <PageHeader
        title="Administration"
        description="Platform counts, verification load, and the most recent registrations."
      />
      <Alert variant="error" className="mb-6">{error}</Alert>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Patients" value={overview.totalPatients} />
        <Stat label="Doctors" value={overview.totalDoctors} />
        <Stat label="Administrators" value={overview.totalAdmins} />
      </div>

      <h2 className="mt-8 mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Accounts
      </h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Active" value={accounts.active} />
        <Stat label="Suspended" value={accounts.suspended} />
        <Stat label="Disabled" value={accounts.disabled} />
      </div>

      <h2 className="mt-8 mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Doctor verification
      </h2>
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Pending" value={verification.pending} />
        <Stat label="Under review" value={verification.underReview} />
        <Stat label="Info required" value={verification.infoRequired} />
        <Stat label="Verified" value={verification.verified} />
        <Stat label="Rejected" value={verification.rejected} />
        <Stat label="Suspended" value={verification.suspended} />
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/admin/doctors?verificationStatus=PENDING">
          <Button size="sm">Review pending doctors</Button>
        </Link>
        <Link to="/admin/users">
          <Button size="sm" variant="outline">
            Manage users
          </Button>
        </Link>
      </div>

      <Card className="mt-8">
        <h2 className="text-base font-semibold text-slate-900">Recent registrations</h2>
        <ul className="mt-4 divide-y divide-slate-100">
          {recent.length === 0 && (
            <li className="py-4 text-sm text-slate-500">No recent registrations.</li>
          )}
          {recent.map((user) => (
            <li key={user._id} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium text-slate-900">{user.name}</p>
                <p className="text-xs text-slate-500">{user.email}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge status={user.role} />
                <Badge status={user.accountStatus} />
                <span className="text-xs text-slate-500">{formatDateTime(user.createdAt)}</span>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
