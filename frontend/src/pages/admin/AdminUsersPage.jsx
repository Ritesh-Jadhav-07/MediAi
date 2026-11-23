import { useEffect, useState } from 'react';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Table from '../../components/ui/Table';
import EmptyState from '../../components/ui/EmptyState';
import Modal, { ConfirmFooter } from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import { PageLoader } from '../../components/ui/Spinner';
import { adminService } from '../../services/admin.service';
import { ACCOUNT_STATUS, PAGE_SIZE, ROLES } from '../../utils/constants';
import { getErrorMessage } from '../../utils/errors';
import { formatDateTime } from '../../utils/format';
import { useAuth } from '../../hooks/useAuth';

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [role, setRole] = useState('');
  const [accountStatus, setAccountStatus] = useState('');
  const [page, setPage] = useState(1);
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [target, setTarget] = useState(null);
  const [nextStatus, setNextStatus] = useState(ACCOUNT_STATUS.ACTIVE);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await adminService.getUsers({
        page,
        limit: PAGE_SIZE,
        search: appliedSearch || undefined,
        role: role || undefined,
        accountStatus: accountStatus || undefined,
      });
      setUsers(data.data || []);
      setPagination(data.pagination || { currentPage: page, totalPages: 1 });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [page, appliedSearch, role, accountStatus]);

  const onSubmit = (event) => {
    event.preventDefault();
    setPage(1);
    setAppliedSearch(search.trim());
  };

  const onUpdateStatus = async () => {
    if (!target) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await adminService.updateUserAccountStatus(target._id, nextStatus);
      setSuccess(data.message);
      setTarget(null);
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to update account status.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Users"
        description="Search accounts and change ACTIVE, SUSPENDED, or DISABLED status. You cannot change your own administrator account."
      />

      <Card className="mb-6">
        <form className="grid gap-3 md:grid-cols-[1fr_160px_180px_auto]" onSubmit={onSubmit}>
          <Input
            id="search"
            label="Search"
            placeholder="Name or email"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Select
            id="role"
            label="Role"
            value={role}
            onChange={(event) => {
              setPage(1);
              setRole(event.target.value);
            }}
          >
            <option value="">All roles</option>
            {Object.values(ROLES).map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Select>
          <Select
            id="accountStatus"
            label="Account status"
            value={accountStatus}
            onChange={(event) => {
              setPage(1);
              setAccountStatus(event.target.value);
            }}
          >
            <option value="">All statuses</option>
            {Object.values(ACCOUNT_STATUS).map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Select>
          <div className="flex items-end">
            <Button type="submit" className="w-full">
              Apply
            </Button>
          </div>
        </form>
      </Card>

      <Alert variant="error" className="mb-4">{error}</Alert>
      <Alert variant="success" className="mb-4">{success}</Alert>

      {loading ? (
        <PageLoader label="Loading users" />
      ) : (
        <Card padding={false}>
          <Table
            rowKey={(row) => row._id}
            rows={users}
            empty={<EmptyState title="No users found" description="Try a different search or filter." />}
            columns={[
              {
                key: 'name',
                header: 'User',
                render: (row) => (
                  <div>
                    <p className="font-medium text-slate-900">{row.name}</p>
                    <p className="text-xs text-slate-500">{row.email}</p>
                  </div>
                ),
              },
              {
                key: 'role',
                header: 'Role',
                render: (row) => <Badge status={row.role} />,
              },
              {
                key: 'status',
                header: 'Account',
                render: (row) => <Badge status={row.accountStatus} />,
              },
              {
                key: 'createdAt',
                header: 'Joined',
                render: (row) => formatDateTime(row.createdAt),
              },
              {
                key: 'actions',
                header: '',
                render: (row) => {
                  const isSelf = row._id === currentUser?._id;
                  return (
                    <div className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isSelf}
                        onClick={() => {
                          setNextStatus(row.accountStatus);
                          setTarget(row);
                        }}
                      >
                        {isSelf ? 'You' : 'Change status'}
                      </Button>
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
        open={Boolean(target)}
        title="Update account status"
        onClose={() => setTarget(null)}
        footer={
          <ConfirmFooter
            confirmLabel="Save"
            onCancel={() => setTarget(null)}
            onConfirm={onUpdateStatus}
            loading={busy}
          />
        }
      >
        <p className="mb-3 text-sm text-slate-600">
          {target?.name} currently has status {target?.accountStatus}.
        </p>
        <Select
          id="nextStatus"
          label="Account status"
          value={nextStatus}
          onChange={(event) => setNextStatus(event.target.value)}
        >
          {Object.values(ACCOUNT_STATUS).map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </Select>
      </Modal>
    </div>
  );
}
