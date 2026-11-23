import Input from '../ui/Input';
import Select from '../ui/Select';
import Textarea from '../ui/Textarea';
import { DURATION_OPTIONS } from '../../utils/constants';
import { minDateTimeLocal } from '../../utils/format';

export default function ScheduleFields({
  values,
  onChange,
  reasonLabel = 'Reason',
  reasonRequired = false,
  reasonHint,
}) {
  const set = (field) => (event) => onChange({ ...values, [field]: event.target.value });

  return (
    <div className="space-y-3">
      <Input
        id="appointmentDate"
        type="datetime-local"
        label="Date and time"
        required
        step={300}
        min={minDateTimeLocal()}
        value={values.appointmentDate}
        onChange={set('appointmentDate')}
        hint="Times are aligned to five-minute intervals."
      />
      <Select
        id="durationMinutes"
        label="Duration"
        required
        value={values.durationMinutes}
        onChange={set('durationMinutes')}
      >
        {DURATION_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
      <Textarea
        id="reason"
        label={reasonLabel}
        required={reasonRequired}
        value={values.reason}
        onChange={set('reason')}
        hint={reasonHint}
      />
    </div>
  );
}

export const emptySchedule = {
  appointmentDate: '',
  durationMinutes: 30,
  reason: '',
};
