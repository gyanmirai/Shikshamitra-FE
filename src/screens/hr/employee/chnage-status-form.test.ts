import dayjs from 'dayjs';
import { EmployeeStatusType } from 'src/enums/employee-status-type';
import { it, vi, expect, describe, afterEach, beforeEach } from 'vitest';

import {
  getEmployeeStatusOptions,
  isNonActiveEmployeeStatus,
  changeStatusValidationSchema,
  createChangeStatusValidationSchema,
} from './change-status-utils';

describe('staff change status form', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-24T18:31:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('rejects an exit before joining but permits the joining date', async () => {
    const schema = createChangeStatusValidationSchema('2026-01-21');
    const values = { status: { value: EmployeeStatusType.Left }, remarks: 'Test exit' };
    await expect(schema.validate({ ...values, effectiveDate: dayjs('2026-01-20') })).rejects.toThrow('date of joining');
    await expect(schema.validate({ ...values, effectiveDate: dayjs('2026-01-21') })).resolves.toBeTruthy();
  });
  it('uses the school date at midnight in India to reject future exits', async () => {
    const exit = (date: string) => changeStatusValidationSchema.validate({
      status: { value: EmployeeStatusType.Left },
      effectiveDate: dayjs(date),
      remarks: 'Exit',
    });
    await expect(exit('2026-12-25')).resolves.toBeTruthy();
    await expect(exit('2026-12-26')).rejects.toThrow('Effective date must be today or earlier');
    vi.setSystemTime(new Date('2026-12-24T18:29:59Z'));
    await expect(exit('2026-12-25')).rejects.toThrow('Effective date must be today or earlier');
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
