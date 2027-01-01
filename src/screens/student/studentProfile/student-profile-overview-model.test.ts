import type { StudentRecordDetails } from 'src/redux/student/records/student-record-details-api';

import { it, expect, describe } from 'vitest';

import { mainContactRelationship } from './student-parents-contact-model';
import { profileOverviewContacts, profileOverviewStudentEmail } from './student-profile-overview-model';

const family = {
  fatherDetails: {
    fullName: 'Father',
    email: 'father@example.test',
    contactNo: '+919000000001',
    occupation: 'Teacher',
  },
  motherDetails: { fullName: 'Mother', email: 'mother@example.test', contactNo: '+919000000002' },
  guardianDetails: { fullName: 'Aunt', email: 'aunt@example.test', contactNo: '+919000000003' },
  guardianRelationship: 'Aunt',
  mainContactRelationship: 'guardian',
  siblingStudentIds: ['sibling-1'],
  isSingleParent: false,
};
const details = (data: Record<string, unknown>): StudentRecordDetails => ({
  studentId: 'student-1',
  recordsAccess: 'Full',
  customDetailsMasked: false,
  customDetailsEditable: false,
  registrationSources: [],
  structuredSections: [{ section: 'family', hasData: true, isMasked: false, canEdit: true, data }],
});

describe('parents and main school contact', () => {
  it('returns only the saved student mailbox and hides absent or restricted student email', () => {
    const profile = details(family);
    expect(profileOverviewStudentEmail(profile)).toBeUndefined();
    profile.structuredSections.push({ section: 'general', hasData: true, isMasked: false, canEdit: true, data: { email: ' student@example.test ' } });
    expect(profileOverviewStudentEmail(profile)).toBeUndefined();
    profile.studentEmail = ' student@example.test ';
    expect(profileOverviewStudentEmail(profile)).toBe('student@example.test');
    expect(profileOverviewStudentEmail({ ...profile, recordsAccess: 'Summary' })).toBeUndefined();
    profile.structuredSections[1].isMasked = true;
    expect(profileOverviewStudentEmail(profile)).toBeUndefined();
    profile.structuredSections[1].isMasked = false;
    profile.studentEmail = null;
    profile.structuredSections[1].data = { email: 'father@example.test' };
    expect(profileOverviewStudentEmail(profile)).toBeUndefined();
  });
  it('shows the explicitly selected guardian with its own mailbox even when both parents exist', () => {
    expect(profileOverviewContacts(details(family))).toEqual(
      expect.arrayContaining([
        { label: 'Main contact', value: 'Aunt' },
        { label: 'Relationship', value: 'Aunt' },
        { label: 'Phone', value: '+919000000003' },
        { label: 'Email', value: 'aunt@example.test' },
        { label: 'Father', value: 'Father' },
        { label: 'Mother', value: 'Mother' },
      ])
    );
  });
  it('defaults to the only saved parent and requires a choice when both parents exist', () => {
    expect(
      mainContactRelationship({
        fatherDetails: family.fatherDetails,
        guardianDetails: family.guardianDetails,
      })
    ).toBe('father');
    expect(
      mainContactRelationship({
        fatherDetails: family.fatherDetails,
        motherDetails: family.motherDetails,
      })
    ).toBe('');
  });
  it('recognizes contact-only parent profiles and never uses the student mailbox', () => {
    const result = profileOverviewContacts(
      details({ fatherDetails: { email: 'father@example.test' } })
    );
    expect(result).toContainEqual({ label: 'Email', value: 'father@example.test' });
    expect(result).toContainEqual({ label: 'Main contact', value: undefined });
  });
  it('keeps a saved contact selection explicit rather than silently switching a missing adult', () => {
    expect(
      mainContactRelationship({
        fatherDetails: family.fatherDetails,
        mainContactRelationship: 'mother',
      })
    ).toBe('');
  });
  it.each(['Summary', 'Full'] as const)(
    'does not disclose masked family data with %s access',
    (access) => {
      const restricted = details(family);
      restricted.recordsAccess = access;
      restricted.structuredSections[0].isMasked = true;
      expect(
        profileOverviewContacts(restricted)
          .slice(0, 7)
          .every((field) => field.value === 'Restricted')
      ).toBe(true);
    }
  );
});
