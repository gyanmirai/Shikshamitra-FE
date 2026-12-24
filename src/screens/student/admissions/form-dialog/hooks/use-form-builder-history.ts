import type { FormikProps } from 'formik';
import type { CreateUpdateAdmissionForm } from 'src/redux/student/admissions/admission-forms-api';

import { isEqual } from 'src/utils/helper';
import { useRef, useState, useEffect } from 'react';

type History = {
  previous?: CreateUpdateAdmissionForm;
  next?: CreateUpdateAdmissionForm;
};

export function useFormBuilderHistory(
  { values, setValues }: FormikProps<CreateUpdateAdmissionForm>,
  editingFieldSettings: boolean
) {
  const current = useRef(values);
  const [history, setHistory] = useState<History>({});

  useEffect(() => {
    if (current.current.concurrencyStamp !== values.concurrencyStamp) {
      current.current = values;
      setHistory({});
      return;
    }
    // Treat the field settings drawer as one edit when Done is clicked.
    if (editingFieldSettings || current.current === values) return;

    const previous = current.current;
    current.current = values;
    if (!isEqual(previous, values)) setHistory({ previous });
  }, [values, editingFieldSettings]);

  const restore = (direction: 'previous' | 'next') => {
    const target = history[direction];
    if (!target || editingFieldSettings) return;

    setHistory(direction === 'previous' ? { next: values } : { previous: values });
    current.current = target;
    setValues(target);
  };

  return {
    canUndo: Boolean(history.previous) && !editingFieldSettings,
    canRedo: Boolean(history.next) && !editingFieldSettings,
    undo: () => restore('previous'),
    redo: () => restore('next'),
  };
}
