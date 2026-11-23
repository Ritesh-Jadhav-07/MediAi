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
import { APPOINTMENT_STATUS, PAGE_SIZE } from '../../utils/constants';
import { getErrorMessage } from '../../utils/errors';
import { formatDateTime, patientName } from '../../utils/format';

export default function DoctorRequestsPage() {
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
      const { data } = await appointmentService.getDoctorRequests({
        page: nextPage,
        limit: PAGE_SIZE,
        status: APPOINTMENT_STATUS.PENDING,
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
      const { data } = await appointmentService.respondToRequest(target._id, {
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
        title="Appointment requests"
        description="Accepting a request reserves that time. Rejecting it returns a reason to the patient."
      />
      <Alert variant="error" className="mb-4">{error}</Alert>
      <Alert variant="success" className="mb-4">{success}</Alert>

      {loading ? (
        <PageLoader label="Loading appointment requests" />
      ) : (
        <Card padding={false}>
          <Table
            rowKey={(row) => row._id}
            rows={items}
            empty={
              <EmptyState
                title="No pending requests"
                description="New patient booking requests will appear here."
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
                header: 'Requested time',
                render: (row) => formatDateTime(row.appointmentDate),
              },
              {
                key: 'duration',
                header: 'Duration',
                render: (row) => `${row.durationMinutes} min`,
              },
              {
                key: 'reason',
                header: 'Reason',
                render: (row) => row.reason,
              },
              {
                key: 'status',
                header: 'Status',
                render: (row) => <Badge status={row.status} />,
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
        title={action === 'ACCEPT' ? 'Accept this appointment?' : 'Reject this request'}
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
            This will confirm {patientName(target)} at {formatDateTime(target?.appointmentDate)}.
          </p>
        )}
      </Modal>
    </div>
  );
}
