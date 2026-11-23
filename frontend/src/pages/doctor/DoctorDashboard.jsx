import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { PageLoader } from '../../components/ui/Spinner';
import { useAuth } from '../../hooks/useAuth';
import { doctorService } from '../../services/doctor.service';
import { appointmentService } from '../../services/appointment.service';
import { getErrorMessage } from '../../utils/errors';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [pendingRequests, setPendingRequests] = useState(null);
  const [rescheduleRequests, setRescheduleRequests] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { data } = await doctorService.getProfile();
        if (mounted) setProfile(data.data);
        if (data.data?.verificationStatus === 'VERIFIED') {
          const [requestsRes, rescheduleRes] = await Promise.all([
            appointmentService.getDoctorRequests({ page: 1, limit: 1, status: 'PENDING' }),
            appointmentService.getDoctorRescheduleRequests({ page: 1, limit: 1 }),
          ]);
          if (!mounted) return;
          setPendingRequests(requestsRes.data.pagination?.totalAppointments ?? 0);
          setRescheduleRequests(rescheduleRes.data.pagination?.totalRequests ?? 0);
        }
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

  if (loading) return <PageLoader label="Loading your dashboard" />;

  const status = profile?.verificationStatus;

  return (
    <div>
      <PageHeader
        title={`Welcome, Dr. ${user?.name?.split(' ')[0] || ''}`}
        description="Your workspace reflects verification status. After approval you can accept bookings, record outcomes, and manage availability."
      />
      <Alert variant="error" className="mb-6">{error}</Alert>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <p className="text-sm font-medium text-slate-500">Verification</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Badge status={status}>{status}</Badge>
            {status === 'PENDING' && (
              <p className="text-sm text-slate-600">
                Your application is waiting for administrator review.
              </p>
            )}
            {status === 'REJECTED' && (
              <p className="text-sm text-slate-600">
                Update your credentials on your profile and resubmit for review.
              </p>
            )}
            {status === 'VERIFIED' && (
              <p className="text-sm text-slate-600">
                Patients can send booking requests. Accept them to reserve the time slot.
              </p>
            )}
          </div>
          {profile?.rejectionReason && (
            <Alert variant="warning" className="mt-4" title="Rejection reason">
              {profile.rejectionReason}
            </Alert>
          )}
          <div className="mt-6 flex flex-wrap gap-2">
            <Link to="/doctor/profile">
              <Button variant="outline">View profile</Button>
            </Link>
            {status === 'VERIFIED' && (
              <>
                <Link to="/doctor/requests">
                  <Button>Review requests</Button>
                </Link>
                <Link to="/doctor/availability">
                  <Button variant="outline">Manage availability</Button>
                </Link>
              </>
            )}
          </div>
        </Card>
        <Card>
          <p className="text-sm font-medium text-slate-500">Practice</p>
          <dl className="mt-3 space-y-2 text-sm">
            <div>
              <dt className="text-slate-500">Specialization</dt>
              <dd className="font-medium text-slate-900">{profile?.specialization || '—'}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Experience</dt>
              <dd className="font-medium text-slate-900">
                {profile?.experience != null ? `${profile.experience} years` : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Registration</dt>
              <dd className="font-medium text-slate-900">{profile?.registrationNumber || '—'}</dd>
            </div>
          </dl>
        </Card>
      </div>

      {status === 'VERIFIED' && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Card>
            <p className="text-sm font-medium text-slate-500">Pending booking requests</p>
            <p className="mt-2 text-3xl font-semibold text-slate-900">{pendingRequests ?? '—'}</p>
            <Link to="/doctor/requests">
              <Button className="mt-5" size="sm">
                Open inbox
              </Button>
            </Link>
          </Card>
          <Card>
            <p className="text-sm font-medium text-slate-500">Patient reschedule requests</p>
            <p className="mt-2 text-3xl font-semibold text-slate-900">{rescheduleRequests ?? '—'}</p>
            <Link to="/doctor/reschedule-requests">
              <Button className="mt-5" size="sm" variant="outline">
                Review times
              </Button>
            </Link>
          </Card>
        </div>
      )}
    </div>
  );
}
