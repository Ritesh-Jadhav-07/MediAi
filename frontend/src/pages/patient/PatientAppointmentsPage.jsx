import { useEffect, useState } from 'react';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';
import Table from '../../components/ui/Table';
import EmptyState from '../../components/ui/EmptyState';
import Modal, { ConfirmFooter } from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import { PageLoader } from '../../components/ui/Spinner';
import ScheduleFields, { emptySchedule } from '../../components/appointments/ScheduleFields';
import { appointmentService } from '../../services/appointment.service';
import { APPOINTMENT_STATUS, APPOINTMENT_STATUS_OPTIONS, PAGE_SIZE } from '../../utils/constants';
import { getErrorMessage } from '../../utils/errors';
import { datetimeLocalToIso, doctorName, formatDateTime, isFutureDate } from '../../utils/format';

const cancellable = [APPOINTMENT_STATUS.PENDING, APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.SCHEDULED];
const reschedulable = [APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.SCHEDULED];

export default function PatientAppointmentsPage() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [schedule, setSchedule] = useState(emptySchedule);
  const [busy, setBusy] = useState(false);

  const load = async (nextPage = page, nextStatus = status) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await appointmentService.getPatientAppointments({
        page: nextPage,
        limit: PAGE_SIZE,
        status: nextStatus || undefined,
      });
      setItems(data.data || []);
      setPagination(data.pagination || { currentPage: nextPage, totalPages: 1 });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(page, status);
  }, [page, status]);

  const onCancel = async () => {
    if (!cancelTarget) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await appointmentService.cancel(cancelTarget._id, cancelReason.trim() || undefined);
      setSuccess(data.message);
      setCancelTarget(null);
      setCancelReason('');
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to cancel appointment.'));
    } finally {
      setBusy(false);
    }
  };

  const onReschedule = async () => {
    if (!rescheduleTarget) return;
    if (!schedule.appointmentDate) {
      setError('A new date and time are required.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { data } = await appointmentService.requestPatientReschedule(rescheduleTarget._id, {
        newAppointmentDate: datetimeLocalToIso(schedule.appointmentDate),
        durationMinutes: Number(schedule.durationMinutes),
        reason: schedule.reason.trim() || undefined,
      });
      setSuccess(data.message);
      setRescheduleTarget(null);
      setSchedule(emptySchedule);
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to request a new time.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Appointments"
        description="Track requests, confirmed visits, and outcomes. You can cancel a future visit or propose a new time."
        actions={
          <Select
            id="status"
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value);
            }}
          >
            <option value="">All statuses</option>
            {APPOINTMENT_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        }
      />
      <Alert variant="error" className="mb-4">{error}</Alert>
      <Alert variant="success" className="mb-4">{success}</Alert>

      {loading ? (
        <PageLoader label="Loading appointments" />
      ) : (
        <Card padding={false}>
          <Table
            rowKey={(row) => row._id}
            rows={items}
            empty={
              <EmptyState
                title="No appointments yet"
                description="Book a visit from the verified doctors directory."
              />
            }
            columns={[
              {
                key: 'doctor',
                header: 'Doctor',
                render: (row) => (
                  <div>
                    <p className="font-medium text-slate-900">{doctorName(row)}</p>
                    <p className="text-xs text-slate-500">{row.doctorId?.specialization}</p>
                  </div>
                ),
              },
              {
                key: 'when',
                header: 'When',
                render: (row) => formatDateTime(row.appointmentDate),
              },
              {
                key: 'duration',
                header: 'Duration',
                render: (row) => `${row.durationMinutes} min`,
              },
              {
                key: 'status',
                header: 'Status',
                render: (row) => <Badge status={row.status} />,
              },
              {
                key: 'reason',
                header: 'Reason',
                render: (row) => row.reason,
              },
              {
                key: 'actions',
                header: '',
                render: (row) => {
                  const future = isFutureDate(row.appointmentDate);
                  const pendingReschedule = row.rescheduleRequest?.status === 'PENDING';
                  return (
                    <div className="flex justify-end gap-2">
                      {future && cancellable.includes(row.status) && (
                        <Button size="sm" variant="outline" onClick={() => setCancelTarget(row)}>
                          Cancel
                        </Button>
                      )}
                      {future && reschedulable.includes(row.status) && (
                        <Button
                          size="sm"
                          disabled={pendingReschedule}
                          onClick={() => {
                            setSchedule({
                              ...emptySchedule,
                              durationMinutes: row.durationMinutes || 30,
                            });
                            setRescheduleTarget(row);
                          }}
                        >
                          {pendingReschedule ? 'Reschedule pending' : 'Reschedule'}
                        </Button>
                      )}
                    </div>
                  );
                },
              },
            ]}
          />
          <Pagination
            page={pagination.currentPage}
            totalPages={pagination.totalPages}
            onPageChange={setPage}
          />
        </Card>
      )}

      <Modal
        open={Boolean(cancelTarget)}
        title="Cancel appointment"
        onClose={() => setCancelTarget(null)}
        footer={
          <ConfirmFooter
            danger
            confirmLabel="Cancel appointment"
            onCancel={() => setCancelTarget(null)}
            onConfirm={onCancel}
            loading={busy}
          />
        }
      >
        <p className="mb-3 text-sm text-slate-600">
          This will notify the doctor. You can optionally include a reason.
        </p>
        <Textarea
          id="cancellationReason"
          label="Cancellation reason"
          value={cancelReason}
          onChange={(event) => setCancelReason(event.target.value)}
        />
      </Modal>

      <Modal
        open={Boolean(rescheduleTarget)}
        title="Request a new time"
        onClose={() => setRescheduleTarget(null)}
        footer={
          <ConfirmFooter
            confirmLabel="Send request"
            onCancel={() => setRescheduleTarget(null)}
            onConfirm={onReschedule}
            loading={busy}
          />
        }
      >
        <p className="mb-3 text-sm text-slate-600">
          The current time stays booked until the doctor accepts your proposal.
        </p>
        <ScheduleFields
          values={schedule}
          onChange={setSchedule}
          reasonLabel="Reason for the change"
        />
      </Modal>
    </div>
  );
}
