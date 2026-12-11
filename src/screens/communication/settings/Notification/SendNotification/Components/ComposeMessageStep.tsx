'use client';

import type { FormikProps } from 'formik';

import React from 'react';
import { Editor } from 'src/components/editor';
import { Grid, TextField, Autocomplete } from '@mui/material';
import ShakingTextField from 'src/components/shaking-text-field';
import { SectionCard } from 'src/screens/hr/employee/employee-form-fields/InformationFields';
import CommunicationPrioritySelect from 'src/screens/communication/components/CommunicationPrioritySelect';

import MessagePreview from './MessagePreview';
import SelectedMembersSummary from './SelectedMembersSummary';
import { useComposeMessageStep } from '../hooks/useComposeMessageStep';

import type { INotificationSendSchema } from './type';

/**
 * Component: ComposeMessageStep
 * Responsibilities:
 * - Orchestrating the message composition step
 * - Connecting UI components with the useComposeMessageStep hook
 * - Layout management for editor and preview
 */
const ComposeMessageStep = ({ formik }: { formik: FormikProps<INotificationSendSchema> }) => {
  const {
    templateData,
    isTemplatesLoading,
    handleEditorChange,
    handleTemplateChange,
    activePriorities,
    loadingPriorities,
    priorityLookupFailed,
    applyPriority,
  } = useComposeMessageStep(formik);
  const {selectedTemplate} = formik.values;
  const priorityError =
    formik.touched.selectedTemplate?.priorityId && formik.errors.selectedTemplate?.priorityId;
  const priority = selectedTemplate.priorityId
    ? {
        id: selectedTemplate.priorityId,
        name: selectedTemplate.priorityName || 'Saved priority',
        badgeColor: selectedTemplate.priorityBadgeColor,
      }
    : null;

  return (
    <Grid container spacing={2}>
      {/* Editor Side */}
      <Grid size={{ xs: 12, lg: 6 }}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12 }}>
            <SelectedMembersSummary formik={formik} />
          </Grid>

          <Grid size={{ xs: 12 }}>
            <SectionCard title="Compose Message">
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Autocomplete
                    disabled={isTemplatesLoading}
                    options={templateData || []}
                    value={
                      templateData?.find(
                        (item: any) =>
                          item.templateName === formik.values.selectedTemplate?.templateName
                      ) || null
                    }
                    fullWidth
                    getOptionLabel={(option: any) => option.templateName}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="Template"
                        size="small"
                        fullWidth
                        error={
                          formik.touched.selectedTemplate?.templateName &&
                          Boolean(formik.errors.selectedTemplate?.templateName)
                        }
                        helperText={
                          formik.touched.selectedTemplate?.templateName &&
                          formik.errors.selectedTemplate?.templateName
                        }
                      />
                    )}
                    onChange={(e, value) => handleTemplateChange(value)}
                    onBlur={() => formik.setFieldTouched('selectedTemplate.id', true)}
                  />
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <CommunicationPrioritySelect
                    options={activePriorities ?? []}
                    value={priority}
                    onChange={applyPriority}
                    onBlur={() => formik.setFieldTouched('selectedTemplate.priorityId', true)}
                    loading={loadingPriorities}
                    error={Boolean(priorityError || priorityLookupFailed)}
                    helperText={
                      priorityError ||
                      (priorityLookupFailed ? 'Could not load priorities.' : undefined)
                    }
                    testId="importance-level-select"
                  />
                </Grid>

                <Grid size={{ xs: 12 }}>
                  <ShakingTextField
                    error={
                      !!(
                        formik.touched.selectedTemplate?.subject &&
                        formik.errors.selectedTemplate?.subject
                      )
                    }
                  >
                    <TextField
                      label="Subject *"
                      size="small"
                      fullWidth
                      value={formik.values.selectedTemplate?.subject}
                      disabled={!!formik.values.selectedTemplate?.templateName}
                      onChange={(e) => {
                        formik.setFieldValue('selectedTemplate.subject', e.target.value);
                      }}
                      error={
                        formik.touched.selectedTemplate?.subject &&
                        Boolean(formik.errors.selectedTemplate?.subject)
                      }
                      helperText={
                        formik.touched.selectedTemplate?.subject &&
                        formik.errors.selectedTemplate?.subject
                      }
                    />
                  </ShakingTextField>
                </Grid>

                <Grid size={{ xs: 12 }}>
                  <Editor
                    mentionable
                    mentionItems={[
                      { id: '1', label: 'Student Name' },
                      { id: '2', label: 'Parent Name' },
                    ]}
                    value={formik.values.selectedTemplate?.message}
                    onChange={(value) => handleEditorChange(value)}
                    placeholder="Message"
                    error={
                      !!(
                        formik.touched.selectedTemplate?.message &&
                        formik.errors.selectedTemplate?.message
                      )
                    }
                    editable={!formik.values.selectedTemplate?.templateName}
                    helperText={
                      (formik.touched.selectedTemplate?.message &&
                        formik.errors.selectedTemplate?.message) ||
                      ''
                    }
                  />
                </Grid>
              </Grid>
            </SectionCard>
          </Grid>
        </Grid>
      </Grid>

      {/* Preview Side */}
      <Grid size={{ xs: 12, lg: 6 }}>
        <MessagePreview formik={formik} />
      </Grid>
    </Grid>
  );
};

export default ComposeMessageStep;
