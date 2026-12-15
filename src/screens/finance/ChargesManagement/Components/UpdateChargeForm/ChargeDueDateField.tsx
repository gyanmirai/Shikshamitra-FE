import type { Dayjs } from 'dayjs';
import type { FocusEvent, ClipboardEvent } from 'react';
import type { FieldRef } from '@mui/x-date-pickers/models';

import dayjs from 'dayjs';
import { useRef } from 'react';
import { DatePicker } from '@mui/x-date-pickers';
import ShakingTextField from 'src/components/shaking-text-field';

interface Props {
  value: Dayjs | null;
  maxDate: Dayjs;
  error?: string;
  editingYear: boolean;
  onChange: (value: Dayjs | null, validate: boolean) => void;
  onBlur: (validate?: boolean) => void;
  onEditingYearChange: (editing: boolean) => void;
}

export default function ChargeDueDateField({
  value,
  maxDate,
  error,
  editingYear,
  onChange,
  onBlur,
  onEditingYearChange,
}: Props) {
  const fieldRef = useRef<FieldRef<Dayjs | null>>(null);
  const fieldSlotProps = { unstableFieldRef: fieldRef, readOnly: false };
  const yearDigits = useRef('');
  const resetYearEntry = () => {
    yearDigits.current = '';
    onEditingYearChange(false);
  };

  const visibleError = editingYear ? undefined : error;

  return (
    <ShakingTextField error={Boolean(visibleError)}>
      <DatePicker
        label="Due date *"
        format="DD/MM/YYYY"
        minDate={dayjs().startOf('day')}
        maxDate={maxDate}
        value={value}
        onSelectedSectionsChange={(section) => {
          if (section !== 2 && section !== 'year') resetYearEntry();
        }}
        onChange={(date, context) => {
          if (context?.source === 'view') resetYearEntry();
          onChange(date, yearDigits.current.length === 0);
        }}
        slotProps={{
          field: fieldSlotProps,
          textField: {
            size: 'small',
            fullWidth: true,
            error: Boolean(visibleError),
            helperText: visibleError,
            onMouseDownCapture: () => {
              if (yearDigits.current && fieldRef.current?.getActiveSectionIndex() === 2) {
                // Let the picker select the clicked section with a fresh character buffer.
                fieldRef.current.setSelectedSections(null);
              }
              yearDigits.current = '';
            },
            onPasteCapture: (event: ClipboardEvent<HTMLElement>) => {
              if (
                fieldRef.current?.getActiveSectionIndex() === 2 &&
                /^\d{5,}$/.test(event.clipboardData.getData('text').trim())
              ) {
                event.preventDefault();
                event.stopPropagation();
                return;
              }
              resetYearEntry();
            },
            onKeyDownCapture: (event) => {
              if (fieldRef.current?.getActiveSectionIndex() !== 2) return;
              if (
                ['ArrowUp', 'ArrowDown', 'Home', 'End', 'Delete', 'Backspace'].includes(event.key)
              ) {
                resetYearEntry();
                return;
              }
              if (!/^\d$/.test(event.key) || event.metaKey || event.ctrlKey || event.altKey) return;
              if (yearDigits.current.length === 4) {
                event.preventDefault();
                return;
              }
              yearDigits.current += event.key;
              onEditingYearChange(true);
            },
            onKeyUp: (event) => {
              if (!/^\d$/.test(event.key) || yearDigits.current.length !== 4 || !editingYear) return;
              const [day, month] = fieldRef.current?.getSections() ?? [];
              if (day?.value && month?.value) {
                // The picker buffers keystrokes for a limited time. Use the four
                // actual digits even if the user paused while entering the year.
                const enteredDate = `${yearDigits.current}-${month.value}-${day.value}`;
                const parsed = dayjs(enteredDate);
                onBlur(false);
                onChange(parsed.format('YYYY-MM-DD') === enteredDate ? parsed : value, true);
              }
              onEditingYearChange(false);
            },
            onBlur: (event: FocusEvent<HTMLElement>) => {
              if (event.currentTarget.contains(event.relatedTarget)) return;
              resetYearEntry();
              onBlur();
            },
          },
        }}
      />
    </ShakingTextField>
  );
}
