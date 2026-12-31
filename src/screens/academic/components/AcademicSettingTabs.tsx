import { Tab, Card } from '@mui/material';
import { CustomTabs } from 'src/components/custom-tabs';

type Props = {
  tabs: { label: string; value: string; icon: React.ReactElement }[];
  value: string;
  currentIndex: number;
  onSelect: (value: string, back: boolean) => void;
};

export function AcademicSettingTabs({ tabs, value, currentIndex, onSelect }: Props) {
  return (
    <Card
      sx={{
        '& *': { fontSize: '13px !important', '& svg': { fontSize: '18px !important' } },
      }}
    >
      <CustomTabs
        value={value}
        onChange={(_, next: string) =>
          onSelect(next, currentIndex > tabs.findIndex((tab) => tab.value === next))
        }
        sx={{ '& .MuiTabs-flexContainer': { gap: 1 } }}
        role="tablist"
      >
        {tabs.map((tab) => (
          <Tab key={tab.value} value={tab.value} label={tab.label} icon={tab.icon} />
        ))}
      </CustomTabs>
    </Card>
  );
}
