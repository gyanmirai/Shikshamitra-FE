import CustomSelect from 'src/components/custom-select';

type Props = {
  division: string;
  subject: string;
  assignmentType: string;
  assignmentTitle: string;
  setSubject: (value: string) => void;
  setAssignmentType: (value: string) => void;
  setAssignmentTitle: (value: string) => void;
};

export function AssignmentSelectors({
  division,
  subject,
  assignmentType,
  assignmentTitle,
  setSubject,
  setAssignmentType,
  setAssignmentTitle,
}: Props) {
  return (
    <>
      <CustomSelect
        label="Subject"
        disabled={!division}
        options={[
          { value: 'math', label: 'Mathematics' },
          { value: 'science', label: 'Science' },
          { value: 'english', label: 'English' },
        ]}
        onChange={(val) => {
          setSubject(val as string);
        }}
        value={subject}
        formControlProps={{
          sx: { width: '100%', maxWidth: '200px' },
        }}
      />
      <CustomSelect
        label="Assignment Type"
        disabled={!subject}
        options={[
          { value: 'homework', label: 'Homework' },
          { value: 'quiz', label: 'Quiz' },
          { value: 'exam', label: 'Exam' },
        ]}
        onChange={(val) => {
          setAssignmentType(val as string);
        }}
        value={assignmentType}
        formControlProps={{
          sx: { width: '100%', maxWidth: '200px' },
        }}
      />
      <CustomSelect
        label="Assignment Title"
        disabled={!assignmentType}
        options={[
          { value: 'Chapter 1 Quiz', label: 'Chapter 1 Quiz' },
          { value: 'Chapter 2 Quiz', label: 'Chapter 2 Quiz' },
          { value: 'Chapter 3 Quiz', label: 'Chapter 3 Quiz' },
          { value: 'Assignment 1', label: 'Assignment 1' },
          { value: 'Assignment 2', label: 'Assignment 2' },
          { value: 'Quiz 3', label: 'Quiz 3' },
          { value: 'Lab Report', label: 'Lab Report' },
        ]}
        onChange={(val) => {
          setAssignmentTitle(val as string);
        }}
        value={assignmentTitle}
        formControlProps={{
          sx: { width: '100%', maxWidth: '200px' },
        }}
      />
    </>
  );
}
