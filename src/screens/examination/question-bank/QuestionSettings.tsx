import { Iconify } from 'src/components/iconify';
import SubmitButton from 'src/components/submit-button';
import CancelButton from 'src/components/cancel-button';
import { Box, Stack, Switch, Popover, IconButton, Typography } from '@mui/material';

export type Settings = Record<string, unknown>;
type Props = {
  settingsAnchorEl: HTMLButtonElement | null;
  handleCloseSettings: () => void;
  handleSaveSettings: () => void;
  isSaveSettingsLoading: boolean;
  localSettings: Settings | null;
  setLocalSettings: React.Dispatch<React.SetStateAction<Settings | null>>;
};
export default function QuestionSettings({
  settingsAnchorEl,
  handleCloseSettings,
  handleSaveSettings,
  isSaveSettingsLoading,
  localSettings,
  setLocalSettings,
}: Props) {
  return (
    <Popover
      open={Boolean(settingsAnchorEl)}
      anchorEl={settingsAnchorEl}
      onClose={handleCloseSettings}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      slotProps={{
        paper: {
          sx: {
            width: 380,
            borderRadius: 2.5,
            boxShadow: (t) => t.shadows[16],
            overflow: 'hidden',
          },
        },
      }}
    >
      {/* Header */}
      <Box
        sx={{
          px: 2.5,
          py: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1}>
          <Box
            sx={{
              width: 32,
              height: 32,
              borderRadius: 1,
              bgcolor: 'primary.lighter',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Iconify icon="mingcute:settings-3-line" color="primary.main" width={18} />
          </Box>
          <Box>
            <Typography variant="subtitle2" fontWeight={700}>
              Question Bank Settings
            </Typography>
            <Typography variant="caption" color="text.disabled">
              Changes save when you click Save
            </Typography>
          </Box>
        </Stack>
        <IconButton
          size="small"
          onClick={handleCloseSettings}
          aria-label="Close question bank settings"
        >
          <Iconify icon="mingcute:close-line" width={18} />
        </IconButton>
      </Box>

      {/* Scrollable body */}
      <Box sx={{ maxHeight: 480, overflowY: 'auto', px: 2.5, py: 2 }}>
        <Stack spacing={0}>
          {/* Required Fields section */}
          <Typography
            variant="overline"
            color="text.disabled"
            sx={{ letterSpacing: 1, fontSize: '0.68rem', mb: 0.5 }}
          >
            Required Fields
          </Typography>
          {[
            {
              field: 'requireChapter',
              label: 'Require chapter',
              desc: 'Every question must be linked to a chapter',
            },
            {
              field: 'requireTopic',
              label: 'Require topic',
              desc: 'Force teachers to enter a topic name',
            },
            {
              field: 'requireDifficulty',
              label: 'Require difficulty level',
              desc: 'Easy / Medium / Hard must be set',
            },
            {
              field: 'requireBloomLevel',
              label: "Require Bloom's level",
              desc: 'Cognitive taxonomy tag is mandatory',
            },
            {
              field: 'requireAnswerKey',
              label: 'Require answer key',
              desc: 'Must be filled for subjective types',
            },
            {
              field: 'requireLearningOutcome',
              label: 'Require learning outcome',
              desc: 'Outcome tag improves report quality',
            },
          ].map(({ field, label, desc }, idx, arr) => (
            <Box
              key={field}
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                py: 1.25,
                borderBottom: idx < arr.length - 1 ? '1px solid' : 'none',
                borderColor: 'divider',
              }}
            >
              <Box>
                <Typography variant="body2" fontWeight={500}>
                  {label}
                </Typography>
                <Typography variant="caption" color="text.disabled">
                  {desc}
                </Typography>
              </Box>
              <Switch
                size="small"
                checked={Boolean(localSettings?.[field])}
                onChange={(_, checked) =>
                  setLocalSettings((prev) => ({ ...prev, [field]: checked }))
                }
              />
            </Box>
          ))}

          {/* Marks & Validation section */}
          <Typography
            variant="overline"
            color="text.disabled"
            sx={{ letterSpacing: 1, fontSize: '0.68rem', mt: 2, mb: 0.5 }}
          >
            Marks & Validation
          </Typography>
          {[
            {
              field: 'allowDecimalMarks',
              label: 'Allow decimal marks',
              desc: 'Permit 0.5, 1.5 etc. as mark values',
            },
            {
              field: 'enableNegativeMarking',
              label: 'Negative marking',
              desc: 'Show negative marks field on MCQs',
            },
            {
              field: 'enableDuplicateCheck',
              label: 'Duplicate detection',
              desc: 'Warn when similar question exists',
            },
            {
              field: 'enableQuestionVersioning',
              label: 'Question versioning',
              desc: 'Lock used questions and create new versions on edit',
            },
          ].map(({ field, label, desc }, idx, arr) => (
            <Box
              key={field}
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                py: 1.25,
                borderBottom: idx < arr.length - 1 ? '1px solid' : 'none',
                borderColor: 'divider',
              }}
            >
              <Box>
                <Typography variant="body2" fontWeight={500}>
                  {label}
                </Typography>
                <Typography variant="caption" color="text.disabled">
                  {desc}
                </Typography>
              </Box>
              <Switch
                size="small"
                checked={Boolean(localSettings?.[field])}
                onChange={(_, checked) =>
                  setLocalSettings((prev) => ({ ...prev, [field]: checked }))
                }
              />
            </Box>
          ))}
        </Stack>
      </Box>

      {/* Footer */}
      <Box
        sx={{
          px: 2.5,
          py: 1.75,
          borderTop: '1px solid',
          borderColor: 'divider',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: 1,
          bgcolor: 'background.neutral',
        }}
      >
        <CancelButton onClick={handleCloseSettings} />
        <SubmitButton
          buttonText="Save"
          loading={isSaveSettingsLoading}
          onClick={handleSaveSettings}
        />
      </Box>
    </Popover>
  );
}
