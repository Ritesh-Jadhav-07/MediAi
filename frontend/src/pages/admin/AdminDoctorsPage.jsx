import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Table from '../../components/ui/Table';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import { PageLoader } from '../../components/ui/Spinner';
import { adminService } from '../../services/admin.service';
import { PAGE_SIZE, VERIFICATION_STATUS } from '../../utils/constants';
import { getErrorMessage } from '../../utils/errors';
import { formatDate } from '../../utils/format';

export default function AdminDoctorsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = searchParams.get('verificationStatus') || '';
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [verificationStatus, setVerificationStatus] = useState(initialStatus);
  const [page, setPage] = useState(1);
  const [doctors, setDoctors] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1 });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await adminService.getDoctors({
        page,
        limit: PAGE_SIZE,
        search: appliedSearch || undefined,
        verificationStatus: verificationStatus || undefined,
      });
      setDoctors(data.data || []);
      setPagination(data.pagination || { currentPage: page, totalPages: 1 });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [page, appliedSearch, verificationStatus]);

  useEffect(() => {
    const status = searchParams.get('verificationStatus') || '';
    setVerificationStatus(status);
  }, [searchParams]);

  const onSubmit = (event) => {
    event.preventDefault();
    setPage(1);
    setAppliedSearch(search.trim());
  };

  return (
    <div>
      <PageHeader
        title="Doctors"
        description="Search the full clinician directory and open a record to approve, reject, suspend, or restore verification."
      />

      <Card className="mb-6">
        <form className="grid gap-3 md:grid-cols-[1fr_220px_auto]" onSubmit={onSubmit}>
          <Input
            id="search"
            label="Search"
            placeholder="Name, email, specialization, or registration"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Select
            id="verificationStatus"
            label="Verification"
            value={verificationStatus}
            onChange={(event) => {
              const value = event.target.value;
              setPage(1);
              setVerificationStatus(value);
              setSearchParams(value ? { verificationStatus: value } : {});
            }}
          >
            <option value="">All statuses</option>
            {Object.values(VERIFICATION_STATUS).map((value) => (
              <option key={value} value={value}>
                {value.replaceAll('_', ' ')}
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

      {loading ? (
        <PageLoader label="Loading doctors" />
      ) : (
        <Card padding={false}>
          <Table
            rowKey={(row) => row._id}
            rows={doctors}
            empty={
              <EmptyState
                title="No doctors found"
                description="Try a different search or verification filter."
              />
            }
            columns={[
              {
                key: 'name',
                header: 'Doctor',
                render: (row) => (
                  <div>
                    <p className="font-medium text-slate-900">{row.userId?.name || '—'}</p>
                    <p className="text-xs text-slate-500">{row.userId?.email}</p>
                  </div>
                ),
              },
              { key: 'specialization', header: 'Specialization' },
              { key: 'registrationNumber', header: 'Registration' },
              {
                key: 'experience',
                header: 'Experience',
                render: (row) => `${row.experience} yrs`,
              },
              {
                key: 'status',
                header: 'Verification',
                render: (row) => <Badge status={row.verificationStatus} />,
              },
              {
                key: 'account',
                header: 'Account',
                render: (row) => <Badge status={row.userId?.accountStatus} />,
              },
              {
                key: 'createdAt',
                header: 'Submitted',
                render: (row) => formatDate(row.createdAt),
              },
              {
                key: 'actions',
                header: '',
                render: (row) => (
                  <div className="text-right">
                    <Link to={`/admin/doctors/${row._id}`}>
                      <Button size="sm" variant="outline">
                        Review
                      </Button>
                    </Link>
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
    </div>
  );
}
