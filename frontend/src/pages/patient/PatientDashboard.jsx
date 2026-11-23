import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import { PageLoader } from '../../components/ui/Spinner';
import { useAuth } from '../../hooks/useAuth';
import { patientService } from '../../services/patient.service';
import { appointmentService } from '../../services/appointment.service';
import { getErrorMessage } from '../../utils/errors';

export default function PatientDashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [doctorsCount, setDoctorsCount] = useState(null);
  const [appointmentCount, setAppointmentCount] = useState(null);
  const [rescheduleCount, setRescheduleCount] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [profileRes, doctorsRes, appointmentsRes, rescheduleRes] = await Promise.all([
          patientService.getProfile(),
          patientService.getDoctors(),
          appointmentService.getPatientAppointments({ page: 1, limit: 1 }),
          appointmentService.getPatientRescheduleRequests({ page: 1, limit: 1 }),
        ]);
        if (!mounted) return;
        setProfile(profileRes.data.data);
        setDoctorsCount(doctorsRes.data.count ?? doctorsRes.data.data?.length ?? 0);
        setAppointmentCount(appointmentsRes.data.pagination?.totalAppointments ?? 0);
        setRescheduleCount(rescheduleRes.data.pagination?.totalRequests ?? 0);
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

  const completeness = [
    profile?.phone,
    profile?.dateOfBirth,
    profile?.gender,
    profile?.bloodGroup,
    profile?.address,
  ].filter(Boolean).length;

  return (
    <div>
      <PageHeader
        title={`Welcome, ${user?.name?.split(' ')[0] || 'there'}`}
        description="Keep your profile current, browse verified doctors, and manage appointment requests."
      />
      <Alert variant="error" className="mb-6">
        {error}
      </Alert>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <p className="text-sm font-medium text-slate-500">Account</p>
          <p className="mt-2 text-lg font-semibold text-slate-900">{user?.name}</p>
          <p className="mt-1 text-sm text-slate-500">{user?.email}</p>
          <div className="mt-4">
            <Badge status={user?.accountStatus || 'ACTIVE'} />
          </div>
        </Card>
        <Card>
          <p className="text-sm font-medium text-slate-500">Profile completeness</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900">{completeness}/5</p>
          <p className="mt-1 text-sm text-slate-500">Phone, date of birth, gender, blood group, and address.</p>
          <Link to="/patient/profile">
            <Button className="mt-5" variant="outline" size="sm">
              Update profile
            </Button>
          </Link>
        </Card>
        <Card>
          <p className="text-sm font-medium text-slate-500">Appointments</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900">{appointmentCount ?? '—'}</p>
          <p className="mt-1 text-sm text-slate-500">All requests and visits on your record.</p>
          <Link to="/patient/appointments">
            <Button className="mt-5" size="sm">
              View appointments
            </Button>
          </Link>
        </Card>
        <Card>
          <p className="text-sm font-medium text-slate-500">Doctor reschedule requests</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900">{rescheduleCount ?? '—'}</p>
          <p className="mt-1 text-sm text-slate-500">Proposed times waiting for your decision.</p>
          <Link to="/patient/reschedule-requests">
            <Button className="mt-5" variant="outline" size="sm">
              Review requests
            </Button>
          </Link>
        </Card>
        <Card className="sm:col-span-2">
          <p className="text-sm font-medium text-slate-500">Verified directory</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900">
            {doctorsCount ?? '—'}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Book a pending request with a verified, active doctor.
          </p>
          <Link to="/patient/doctors">
            <Button className="mt-5" size="sm">
              Explore doctors
            </Button>
          </Link>
        </Card>
      </div>
    </div>
  );
}
