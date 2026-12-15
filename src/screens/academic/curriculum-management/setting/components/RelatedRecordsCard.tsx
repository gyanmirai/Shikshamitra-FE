import type { ReactNode } from 'react';

import { Stack, Button, Divider } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';

export function RelatedRecordsCard({
  helpText,
  shortcuts,
  onNavigate,
  children,
}: {
  helpText: string;
  shortcuts: ReadonlyArray<{ label: string; path: string }>;
  onNavigate: (path: string) => void;
  children: ReactNode;
}) {
  return (
    <FormSectionCard
      title="Related Records"
      titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
      descriptionTooltip={helpText}
      contentSpacing={1}
    >
      <Stack
        divider={<Divider />}
        sx={{
          borderTop: '1px solid',
          borderColor: 'divider',
          '& > .MuiAccordion-root': { bgcolor: 'transparent', backgroundImage: 'none' },
          '& > .MuiAccordion-root.Mui-expanded': { my: 0, boxShadow: 'none' },
          '& .MuiAccordionDetails-root': { pt: 0, px: 0, pb: 1 },
        }}
      >
        {children}
        {shortcuts.length > 0 && (
          <Stack
            role="group"
            aria-label="Dependency shortcuts"
            direction="row"
            gap={1}
            flexWrap="wrap"
            sx={{ pt: 1.5 }}
          >
            {shortcuts.map(({ label, path }) => (
              <Button
                key={path}
                size="small"
                variant="outlined"
                color="inherit"
                onClick={() => onNavigate(path)}
              >
                {label}
              </Button>
            ))}
          </Stack>
        )}
      </Stack>
    </FormSectionCard>
  );
}
