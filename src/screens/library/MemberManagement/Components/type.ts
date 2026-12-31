import type { LibraryOverdueClassification } from 'src/redux/library/member-statistics-types';

export interface IMember extends LibraryOverdueClassification {
  id: string;
  role: string;
  name: string;
  rollNo?: string;
  grNo?: string;
  class?: string;
  division?: string;
  student?: string;
  avatar?: string;
  currentIssue: number;
  overdueReturn: number;
  memberStatus: 'Active' | 'Inactive';
  contactNo?: string;
  memberId?: string;
  memberIdentifier?: string;
  email?: string;
  phone?: string;
  classDivision?: string;
  reservedBooks?: number;
}

export interface IMemberTableProps {
  onView: (member: IMember) => void;
}
