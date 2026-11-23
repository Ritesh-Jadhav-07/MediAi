import { Link } from 'react-router-dom';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';

export default function AdminVerificationHistoryPage() {
  return (
    <div>
      <PageHeader
        title="Verification history"
        description="History is stored on each doctor record, including approvals, rejections, resubmissions, and suspensions."
      />
      <Card>
        <Alert variant="info" title="Open a doctor record">
          Use the doctors list to find a clinician, then review the audit trail on their detail page.
        </Alert>
        <p className="mt-4 text-sm leading-6 text-slate-600">
          You can also filter doctors by verification status, then approve, reject, suspend, or restore
          a record with a required reason.
        </p>
        <Link to="/admin/doctors">
          <Button className="mt-5">Go to doctors</Button>
        </Link>
      </Card>
    </div>
  );
}
