import { useId } from 'react';
import { Label } from 'src/components/label';
import { Box, Stack, Alert, Button, Slider, Typography, LinearProgress } from '@mui/material';

type Props = {
  value: number;
  minimum: number;
  disabled?: boolean;
  loading?: boolean;
  error?: string;
  onRetry: () => void;
  onChange: (value: number) => void;
};

export function ChapterCompletionSlider({
  value,
  minimum,
  disabled,
  loading,
  error,
  onRetry,
  onChange,
}: Props) {
  const guidanceId = useId();
  const target = Math.min(100, Math.max(minimum, value));
  const marks = [0, 50, 100].map((percentage) => ({
    value: percentage,
    label: `${percentage}%`,
  }));
  return (
    <Box
      sx={{
        flex: 1,
        width: '100%',
        p: 1.5,
        borderRadius: 1.5,
        bgcolor: 'background.neutral',
        border: 1,
        borderColor: 'divider',
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="body2" color="text.secondary" fontWeight={600}>
          Target Chapter Completion
        </Typography>
        {!loading && !error && (
          <Label color="primary" variant="soft">
            {target}%
          </Label>
        )}
      </Stack>
      {loading && <LinearProgress aria-label="Loading recorded chapter progress" sx={{ my: 1 }} />}
      {error && (
        <Alert
          severity="error"
          action={
            <Button size="small" color="inherit" onClick={onRetry}>
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      )}
      {!loading &&
        !error &&
        (minimum === 100 ? (
          <LinearProgress
            variant="determinate"
            value={100}
            aria-label="Chapter completed"
            sx={{ my: 2 }}
          />
        ) : (
          <Slider
            aria-label="Target Chapter Completion"
            aria-describedby={guidanceId}
            getAriaValueText={(percentage) => `${percentage}% target; minimum allowed ${minimum}%`}
            min={0}
            max={100}
            step={5}
            size="small"
            value={target}
            disabled={disabled}
            onChange={(_, next) => onChange(Math.max(minimum, next as number))}
            valueLabelDisplay="auto"
            marks={marks}
            sx={{ mt: 1 }}
          />
        ))}
      {!loading && !error && (
        <Typography id={guidanceId} variant="caption" color="text.secondary">
          {minimum > 0
            ? `Recorded chapter progress: ${minimum}%. The target cannot be lower.`
            : 'Percentage of this chapter to complete by the end of the lesson.'}
        </Typography>
      )}
    </Box>
  );
}
