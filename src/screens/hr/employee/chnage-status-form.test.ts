import dayjs from 'dayjs';
import { it, expect, describe } from 'vitest';
import { EmployeeStatusType } from 'src/enums/employee-status-type';

import {
  getEmployeeStatusOptions,
  isNonActiveEmployeeStatus,
  changeStatusValidationSchema,
  createChangeStatusValidationSchema,
} from './change-status-utils';

describe('staff change status form', () => {
  it('rejects an exit before joining but permits the joining date', async () => {
    const schema = createChangeStatusValidationSchema('2026-01-21');
    const values = { status: { value: EmployeeStatusType.Left }, remarks: 'Test exit' };
    await expect(schema.validate({ ...values, effectiveDate: dayjs('2026-01-20') })).rejects.toThrow('date of joining');
    await expect(schema.validate({ ...values, effectiveDate: dayjs('2026-01-21') })).resolves.toBeTruthy();
  });
  it('rejects a future exit effective date', async () => {
    await expect(changeStatusValidationSchema.validate({
      status: { value: EmployeeStatusType.Left },
      effectiveDate: dayjs().add(1, 'day'),
      remarks: 'Future exit',
    })).rejects.toThrow('Effective date must be today or earlier');
  });
  it('requires remarks for Left or Retired status', async () => {
    await expect(
      changeStatusValidationSchema.validate({
        status: { label: 'Left', value: EmployeeStatusType.Left },
        remarks: '',
      })
    ).rejects.toThrow('Remarks are required for Left or Retired status');

    await expect(
      changeStatusValidationSchema.validate({
        status: { label: 'Retired', value: EmployeeStatusType.Retired },
        effectiveDate: dayjs('2026-05-30'),
        remarks: 'Completed service',
      })
    ).resolves.toBeTruthy();
  });

  it('does not offer Active for terminal status transitions', () => {
    expect(getEmployeeStatusOptions(EmployeeStatusType.Left)).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ value: EmployeeStatusType.Active })])
    );

    expect(getEmployeeStatusOptions(EmployeeStatusType.Retired)).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ value: EmployeeStatusType.Active })])
    );
  });

  it('preserves same-status terminal updates', () => {
    expect(getEmployeeStatusOptions(EmployeeStatusType.Left)).toEqual(
      expect.arrayContaining([expect.objectContaining({ value: EmployeeStatusType.Left })])
    );

    expect(getEmployeeStatusOptions(EmployeeStatusType.Retired)).toEqual(
      expect.arrayContaining([expect.objectContaining({ value: EmployeeStatusType.Retired })])
    );
  });

  it('identifies non-active statuses', () => {
    expect(isNonActiveEmployeeStatus(EmployeeStatusType.Active)).toBe(false);
    expect(isNonActiveEmployeeStatus(EmployeeStatusType.Inactive)).toBe(true);
    expect(isNonActiveEmployeeStatus(EmployeeStatusType.Left)).toBe(true);
    expect(isNonActiveEmployeeStatus(EmployeeStatusType.Retired)).toBe(true);
  });
});
