import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';

export const professionalTaxStates: Record<string, string> = {
  'IN-AN': 'Andaman and Nicobar Islands',
  'IN-AP': 'Andhra Pradesh',
  'IN-AR': 'Arunachal Pradesh',
  'IN-AS': 'Assam',
  'IN-BR': 'Bihar',
  'IN-CH': 'Chandigarh',
  'IN-CG': 'Chhattisgarh',
  'IN-DH': 'Dadra and Nagar Haveli and Daman and Diu',
  'IN-DL': 'Delhi',
  'IN-GA': 'Goa',
  'IN-GJ': 'Gujarat',
  'IN-HR': 'Haryana',
  'IN-HP': 'Himachal Pradesh',
  'IN-JK': 'Jammu and Kashmir',
  'IN-JH': 'Jharkhand',
  'IN-KA': 'Karnataka',
  'IN-KL': 'Kerala',
  'IN-LA': 'Ladakh',
  'IN-LD': 'Lakshadweep',
  'IN-MP': 'Madhya Pradesh',
  'IN-MH': 'Maharashtra',
  'IN-MN': 'Manipur',
  'IN-ML': 'Meghalaya',
  'IN-MZ': 'Mizoram',
  'IN-NL': 'Nagaland',
  'IN-OD': 'Odisha',
  'IN-PY': 'Puducherry',
  'IN-PB': 'Punjab',
  'IN-RJ': 'Rajasthan',
  'IN-SK': 'Sikkim',
  'IN-TN': 'Tamil Nadu',
  'IN-TS': 'Telangana',
  'IN-TR': 'Tripura',
  'IN-UP': 'Uttar Pradesh',
  'IN-UK': 'Uttarakhand',
  'IN-WB': 'West Bengal',
};
const options = Object.entries(professionalTaxStates).map(([value, name]) => ({
  value,
  label: `${name} (${value})`,
}));

export function ProfessionalTaxState({
  value,
  onChange,
  disabled,
  error,
  sample,
}: {
  value: string;
  onChange: (code: string) => void;
  disabled: boolean;
  error?: string;
  sample?: boolean;
}) {
  return (
    <ShakingTextField error={Boolean(error)}>
      <CustomSelect
        size="small"
        fullWidth
        required
        name="jurisdictionCode"
        label="Professional tax state or union territory"
        options={options}
        searchPlaceholder="Search state or union territory"
        disabled={disabled}
        value={value}
        onChange={(code) => onChange(String(code))}
        error={Boolean(error)}
        helperText={
          error ||
          (sample
            ? 'For this preview only. Choose a state separately for each staff member.'
            : undefined)
        }
      />
    </ShakingTextField>
  );
}
