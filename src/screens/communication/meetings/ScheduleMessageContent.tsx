import type { ScheduleInput } from 'src/redux/communication/schoolScheduleApi';

import { Box } from '@mui/material';

import { scheduleMessageHtml } from './scheduleMessage';

export default function ScheduleMessageContent({ form }: { form: ScheduleInput }) {
  return (
    <Box
      sx={{
        typography: 'body2',
        color: 'text.primary',
        minWidth: 0,
        whiteSpace: 'normal',
        overflowWrap: 'anywhere',
        '& p': { my: 0.75 },
        '& ul, & ol': { my: 0.75, pl: 2.5 },
        '& ul': { listStyleType: 'disc' },
        '& ol': { listStyleType: 'decimal' },
        '& li': { mb: 0.5, pl: 0.25 },
        '& li p': { my: 0 },
        '& li:last-child': { mb: 0 },
        '& img': { maxWidth: '100%', height: 'auto' },
        '& > :first-of-type': { mt: 0 },
        '& > :last-of-type': { mb: 0 },
      }}
      dangerouslySetInnerHTML={{ __html: scheduleMessageHtml(form) }}
    />
  );
}
