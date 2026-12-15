import type { IdCard } from 'src/redux/student/records/student-record-documents-api';

import { useRef, useState, useEffect } from 'react';
import { Stack, Typography } from '@mui/material';
import { useGetRecordIdPhotoQuery } from 'src/redux/student/records/student-record-documents-api';

import { StudentCardPreview } from './student-card-preview';

export function StudentRecordICardPreview({
  card,
  studentName,
  eagerPhoto = false,
}: {
  card: IdCard;
  studentName?: string;
  eagerPhoto?: boolean;
}) {
  const preview = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const hasPhoto = Boolean(card.hasPhoto && card.templateSnapshot.showPhoto);

  useEffect(() => {
    const element = preview.current;
    if (!element || eagerPhoto || !hasPhoto || typeof IntersectionObserver === 'undefined')
      return undefined;

    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(element);
    return () => observer.disconnect();
  }, [eagerPhoto, hasPhoto]);

  const { currentData } = useGetRecordIdPhotoQuery(card.studentId, {
    skip: !hasPhoto || !(eagerPhoto || visible),
  });

  return (
    <Stack spacing={1} ref={preview}>
      {studentName && (
        <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
          {studentName}
        </Typography>
      )}
      <StudentCardPreview
        template={card.templateSnapshot}
        card={card}
        photoUrl={currentData?.imageData}
      />
    </Stack>
  );
}
