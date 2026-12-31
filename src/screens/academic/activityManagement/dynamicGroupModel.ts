export const AVAILABLE_FIELDS = [
  'Position',
  'Skills',
  'Subject',
  'Min Marks',
  'Max Marks',
  'Attendance Percentage',
  'Activity',
  'Performace Level',
  'Tag',
  'Participation',
];

export interface DynamicGroup {
  id: number;
  name: string;
  fields: string[];
}

export const INITIAL_GROUPS: DynamicGroup[] = [
  {
    id: 1,
    name: 'Academic Group',
    fields: ['Subject', 'Min Marks', 'Max Marks'],
  },
  {
    id: 2,
    name: 'Attendance Based Group',
    fields: ['Attendance Percentage'],
  },
  {
    id: 3,
    name: 'Extracurriculum Group',
    fields: ['Activity', 'Performace Level'],
  },
];
