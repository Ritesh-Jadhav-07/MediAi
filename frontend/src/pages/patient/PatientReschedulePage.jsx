import { useEffect, useState } from 'react';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Textarea from '../../components/ui/Textarea';
import Table from '../../components/ui/Table';
import EmptyState from '../../components/ui/EmptyState';
import Modal, { ConfirmFooter } from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import { PageLoader } from '../../components/ui/Spinner';
import { appointmentService } from '../../services/appointment.service';
import { PAGE_SIZE } from '../../utils/constants';
import { getErrorMessage } from '../../utils/errors';
import { doctorName, formatDateTime } from '../../utils/format';

export default function PatientReschedulePage() {
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [target, setTarget] = useState(null);
  const [action, setAction] = useState('ACCEPT');
  const [rejectionReason, setRejectionReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async (nextPage = page) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await appointmentService.getPatientRescheduleRequests({
        page: nextPage,
        limit: PAGE_SIZE,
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
    load(page);
  }, [page]);

  const respond = async () => {
    if (!target) return;
    if (action === 'REJECT' && !rejectionReason.trim()) {
      setError('A rejection reason is required.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { data } = await appointmentService.respondToDoctorReschedule(target._id, {
        action,
        rejectionReason: action === 'REJECT' ? rejectionReason.trim() : undefined,
      });
      setSuccess(data.message);
      setTarget(null);
      setRejectionReason('');
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to respond to this request.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Doctor reschedule requests"
        description="These are new times proposed by your doctor. Accepting replaces the original appointment."
      />
      <Alert variant="error" className="mb-4">{error}</Alert>
      <Alert variant="success" className="mb-4">{success}</Alert>

      {loading ? (
        <PageLoader label="Loading reschedule requests" />
      ) : (
        <Card padding={false}>
          <Table
            rowKey={(row) => row._id}
            rows={items}
            empty={
              <EmptyState
                title="No pending proposals"
                description="When a doctor asks to move a visit, it will appear here."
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
                key: 'current',
                header: 'Current time',
                render: (row) => formatDateTime(row.appointmentDate),
              },
              {
                key: 'proposed',
                header: 'Proposed time',
                render: (row) => formatDateTime(row.rescheduleRequest?.requestedDate),
              },
              {
                key: 'reason',
                header: 'Reason',
                render: (row) => row.rescheduleRequest?.reason || '—',
              },
              {
                key: 'status',
                header: 'Request',
                render: (row) => <Badge status={row.rescheduleRequest?.status} />,
              },
              {
                key: 'actions',
                header: '',
                render: (row) => (
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      onClick={() => {
                        setAction('ACCEPT');
                        setTarget(row);
                      }}
                    >
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        setAction('REJECT');
                        setTarget(row);
                      }}
                    >
                      Reject
                    </Button>
                  </div>
                ),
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
        open={Boolean(target)}
        title={action === 'ACCEPT' ? 'Accept the new time?' : 'Reject the proposed time'}
        onClose={() => setTarget(null)}
        footer={
          <ConfirmFooter
            danger={action === 'REJECT'}
            confirmLabel={action === 'ACCEPT' ? 'Accept' : 'Reject'}
            onCancel={() => setTarget(null)}
            onConfirm={respond}
            loading={busy}
          />
        }
      >
        {action === 'REJECT' ? (
          <Textarea
            id="rejectionReason"
            label="Rejection reason"
            required
            value={rejectionReason}
            onChange={(event) => setRejectionReason(event.target.value)}
          />
        ) : (
          <p className="text-sm text-slate-600">
            Your appointment will move to {formatDateTime(target?.rescheduleRequest?.requestedDate)}.
          </p>
        )}
      </Modal>
    </div>
  );
}
