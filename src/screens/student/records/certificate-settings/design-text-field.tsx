import type { FormEvent, KeyboardEvent } from 'react';

import { useRef, useMemo } from 'react';
import { Stack, TextField } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import { insertTemplateVariable } from 'src/screens/academic/AcademicNotification/notification-template-model';
import { NotificationVariableSuggestions } from 'src/screens/academic/AcademicNotification/Components/notification-variable-suggestions';
import {
  variableQueryAt,
  useNotificationVariableSuggestions,
} from 'src/screens/academic/AcademicNotification/use-notification-variable-suggestions';

type Props = {
  label: string;
  value: string;
  placeholders: string[];
  disabled: boolean;
  helperText?: string;
  onChange: (value: string) => void;
};

const fieldLabels: Record<string, string> = {
  StudentName: 'Student name',
  GRNo: 'GR number',
  AdmissionNo: 'Admission number',
  DOB: 'Date of birth',
  CertificateNo: 'Certificate number',
  IssueDate: 'Issue date',
  AcademicYear: 'Academic year',
  OrganizationName: 'School name',
  FirstTrialDetails: 'First trial details',
  ExitType: 'Exit type',
  ExitStatus: 'Exit status',
  ExitEffectiveDate: 'Exit effective date',
  LeavingReason: 'Reason for leaving',
};

export default function DesignTextField({
  label,
  value,
  placeholders,
  disabled,
  helperText = 'Type @ to insert a certificate field.',
  onChange,
}: Props) {
  const anchor = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const currentQuery = useRef<ReturnType<typeof variableQueryAt>>(null);
  const variables = useMemo(
    () => placeholders.map((key) => ({ key, label: fieldLabels[key] ?? key })),
    [placeholders]
  );
  const suggestions = useNotificationVariableSuggestions(variables, disabled);

  function updateQuery(query: ReturnType<typeof variableQueryAt>) {
    currentQuery.current = query;
    suggestions.update(query);
  }

  function insert(key: string, replaceQuery = false) {
    const element = input.current;
    if (!element) return;
    const range = replaceQuery ? currentQuery.current : null;
    if (replaceQuery && !range) return;
    const next = insertTemplateVariable(
      element.value,
      range?.start ?? element.selectionStart ?? element.value.length,
      range?.end ?? element.selectionEnd ?? element.value.length,
      key
    );
    if (next.value.length > 4000) return;
    updateQuery(null);
    onChange(next.value);
    requestAnimationFrame(() => {
      if (!element.isConnected || element.disabled) return;
      element.focus();
      element.setSelectionRange(next.caret, next.caret);
    });
  }

  return (
    <Stack spacing={1.5}>
      <TextField
        inputRef={input}
        ref={anchor}
        label={label}
        value={value}
        size="small"
        multiline
        minRows={4}
        fullWidth
        disabled={disabled}
        helperText={helperText}
        onChange={(event) => {
          const element = event.target;
          const caret = element.selectionStart;
          updateQuery(
            caret !== null && caret === element.selectionEnd
              ? variableQueryAt(element.value.slice(0, caret), caret)
              : null
          );
          onChange(element.value);
        }}
        onBlur={() => updateQuery(null)}
        slotProps={{
          htmlInput: {
            ...suggestions.inputAttributes,
            maxLength: 4000,
            onSelect: ({ currentTarget: element }: FormEvent<HTMLTextAreaElement>) => {
              const query = currentQuery.current;
              if (
                query &&
                (element.selectionStart !== query.end || element.selectionEnd !== query.end)
              ) {
                updateQuery(null);
              }
            },
            onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => {
              suggestions.handleKey(event, (key) => insert(key, true));
            },
          },
        }}
      />
      {suggestions.open && anchor.current && (
        <NotificationVariableSuggestions
          anchor={anchor.current}
          field={label}
          listId={suggestions.listId}
          matches={suggestions.matches}
          activeId={suggestions.activeId}
          onInsert={(key) => insert(key, true)}
        />
      )}
      {placeholders.length > 0 && (
        <CustomSelect
          size="small"
          label="Insert certificate field"
          value=""
          options={variables.map(({ key, label: optionLabel }) => ({
            label: optionLabel,
            value: key,
          }))}
          disabled={disabled}
          isSearch
          onChange={(key) => insert(String(key))}
        />
      )}
    </Stack>
  );
}
