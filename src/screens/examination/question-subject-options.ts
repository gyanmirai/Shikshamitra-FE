type SubjectLookup = {
  data?: {
    items?: {
      id: string;
      electiveGroupName?: string;
      subjects: { subjectId: string; subjectName?: string; subject?: { name: string } }[];
    }[];
  };
};
export function buildSubjectOptions(data?: SubjectLookup | null) {
  const options: { value: string; label: string }[] = [];
  data?.data?.items?.forEach((item) => {
    if (item.subjects?.length > 1 && item.electiveGroupName) {
      item.subjects.forEach((sub, i: number) => {
        options.push({
          value: sub.subjectId,
          label: sub.subjectName || `${item.electiveGroupName} ${i + 1}`,
        });
      });
    } else {
      options.push({
        value: item.subjects?.[0]?.subjectId || item.id,
        label: item.subjects?.[0]?.subject?.name || item.subjects?.[0]?.subjectName || '',
      });
    }
  });
  return options;
}
