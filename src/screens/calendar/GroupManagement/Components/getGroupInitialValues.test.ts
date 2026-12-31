import { it, expect, describe } from 'vitest';

import { getGroupInitialValues } from './getGroupInitialValues';

const emptyMembers = {
  academicSelection: null,
  studentFilters: [],
  employeeFilters: [],
  students: [],
  employees: [],
  studentCount: 0,
  employeeCount: 0,
};

describe('getGroupInitialValues', () => {
  it('hydrates selected employees from enriched nameBased employees', () => {
    const values = getGroupInitialValues({
      id: 'group-1',
      name: 'Staff Calendar',
      nameBased: {
        ...emptyMembers,
        selectedMembers: [
          {
            memberType: 1,
            memberId: 'employee-1',
            userId: null,
          },
        ],
        employeeCount: 1,
        employees: [
          {
            id: 'employee-1',
            firstName: 'Asha',
            lastName: 'Teacher',
            genderType: 0,
            roleId: 'role-teacher',
            employeeName: 'Asha Teacher',
            employeeCode: 'EMP001',
            roleName: 'Teacher',
            department: 'Science',
            designation: 'Senior Teacher',
            employeeStatusType: 0,
            userId: null,
          },
        ],
      },
    });

    expect(values.nameBased.selectedMembers).toEqual([
      expect.objectContaining({
        memberType: 1,
        memberId: 'employee-1',
        userId: null,
        displayName: 'Asha Teacher',
        employeeCode: 'EMP001',
        roleName: 'Teacher',
        department: 'Science',
        designation: 'Senior Teacher',
        employeeStatusType: 0,
      }),
    ]);
  });

  it('keeps unknown selected members without replacing null userId with memberId', () => {
    const values = getGroupInitialValues({
      nameBased: {
        ...emptyMembers,
        selectedMembers: [
          {
            memberType: 1,
            memberId: 'employee-without-user',
            userId: null,
          },
        ],
      },
    });

    expect(values.nameBased.selectedMembers[0]).toEqual(
      expect.objectContaining({
        memberId: 'employee-without-user',
        userId: null,
      })
    );
  });
});
