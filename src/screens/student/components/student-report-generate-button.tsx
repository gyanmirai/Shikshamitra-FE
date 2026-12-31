import { Button } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { GlobalIcons } from 'src/utils/icons';
import { RouterLink } from 'src/routes/components';

export default function StudentReportGenerateButton({ canGenerate, disabled, href, onClick }: {
  canGenerate: boolean;
  disabled?: boolean;
  href?: string;
  onClick?: () => void;
}) {
  const label = canGenerate ? 'Generate report' : 'Preview report';
  const startIcon = <Iconify icon={canGenerate ? GlobalIcons.addIcon : GlobalIcons.eye} />;
  if (href) return (
    <Button component={RouterLink} href={href} scroll={false} variant="contained" size="small" disabled={disabled} startIcon={startIcon}>
      {label}
    </Button>
  );
  return (
    <Button variant="contained" size="small" disabled={disabled} startIcon={startIcon} onClick={onClick}>
      {label}
    </Button>
  );
}
