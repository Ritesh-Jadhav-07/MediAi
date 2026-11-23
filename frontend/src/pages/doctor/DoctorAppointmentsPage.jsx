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
import {
  datetimeLocalToIso,
  formatDateTime,
  hasEnded,
  isFutureDate,
  patientName,
} from '../../utils/format';

const outcomeEligible = [APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.SCHEDULED];

export default function DoctorAppointmentsPage() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [outcomeTarget, setOutcomeTarget] = useState(null);
  const [outcome, setOutcome] = useState('COMPLETED');
  const [notes, setNotes] = useState('');
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [schedule, setSchedule] = useState(emptySchedule);
  const [busy, setBusy] = useState(false);

  const load = async (nextPage = page, nextStatus = status) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await appointmentService.getDoctorAppointments({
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

  const onOutcome = async () => {
    if (!outcomeTarget) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await appointmentService.updateOutcome(outcomeTarget._id, {
        outcome,
        notes: notes.trim() || undefined,
      });
      setSuccess(data.message);
      setOutcomeTarget(null);
      setNotes('');
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to update the outcome.'));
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
      const { data } = await appointmentService.requestDoctorReschedule(rescheduleTarget._id, {
        newAppointmentDate: datetimeLocalToIso(schedule.appointmentDate),
        durationMinutes: Number(schedule.durationMinutes),
        reason: schedule.reason.trim() || undefined,
      });
      setSuccess(data.message);
      setRescheduleTarget(null);
      setSchedule(emptySchedule);
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to propose a new time.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="My appointments"
        description="Review confirmed visits, record outcomes after they end, or propose a new time to the patient."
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
                title="No appointments"
                description="Accepted requests and completed visits will appear here."
              />
            }
            columns={[
              {
                key: 'patient',
                header: 'Patient',
                render: (row) => (
                  <div>
                    <p className="font-medium text-slate-900">{patientName(row)}</p>
                    <p className="text-xs text-slate-500">{row.patientId?.email}</p>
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
                  const pendingReschedule = row.rescheduleRequest?.status === 'PENDING';
                  const canOutcome = outcomeEligible.includes(row.status) && hasEnded(row.appointmentEnd);
                  const canReschedule = outcomeEligible.includes(row.status) && isFutureDate(row.appointmentDate);
                  return (
                    <div className="flex justify-end gap-2">
                      {canOutcome && (
                        <Button size="sm" variant="outline" onClick={() => setOutcomeTarget(row)}>
                          Outcome
                        </Button>
                      )}
                      {canReschedule && (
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
                          {pendingReschedule ? 'Pending' : 'Reschedule'}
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
        open={Boolean(outcomeTarget)}
        title="Record appointment outcome"
        onClose={() => setOutcomeTarget(null)}
        footer={
          <ConfirmFooter
            confirmLabel="Save outcome"
            onCancel={() => setOutcomeTarget(null)}
            onConfirm={onOutcome}
            loading={busy}
          />
        }
      >
        <Select
          id="outcome"
          label="Outcome"
          value={outcome}
          onChange={(event) => setOutcome(event.target.value)}
        >
          <option value="COMPLETED">Completed</option>
          <option value="NO_SHOW">No show</option>
        </Select>
        <div className="mt-3">
          <Textarea
            id="notes"
            label="Notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>
      </Modal>

      <Modal
        open={Boolean(rescheduleTarget)}
        title="Propose a new time"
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
          The original time stays until the patient accepts.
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
