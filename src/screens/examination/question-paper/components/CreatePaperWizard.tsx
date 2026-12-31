'use client';

import { LoadingButton } from '@mui/lab';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import CustomDialog from 'src/components/customDialog';
import { shikshaMitraToast } from 'src/components/toast';
import { Box, Stack, Alert, Button, Typography } from '@mui/material';

import StepPreview from './steps/StepPreview';
import { WizardStepper } from './WizardStepper';
import AIAssistantDrawer from './AIAssistantDrawer';
import { usePaperCommands } from './usePaperCommands';
import StepPaperPattern from './steps/StepPaperPattern';
import StepAddQuestions from './steps/StepAddQuestions';
import ReviewApprovalPanel from './ReviewApprovalPanel';
import StepPaperDetails from './steps/StepPaperDetails';
import StepReviewAndSubmit from './steps/StepReviewAndSubmit';
import { type CreatePaperWizardProps } from './paper-wizard-model';
import { WIZARD_STEPS, STATUS_LABEL, STATUS_COLOR } from '../constants';

import type { QuestionPaperMetadata } from '../types';

export default function CreatePaperWizard(props: CreatePaperWizardProps) {
  const paperCommands = usePaperCommands(props);

  const stepContent = () => {
    if (paperCommands.isReviewMode && paperCommands.activeStep === 0) {
      return (
        <ReviewApprovalPanel
          paper={paperCommands.paper as QuestionPaperMetadata}
          sections={paperCommands.sections}
          checkResults={paperCommands.checkResults}
          onApprove={paperCommands.handleApprove}
          onReject={paperCommands.handleReject}
          onPublish={paperCommands.handlePublish}
          isApproving={paperCommands.approveState.isLoading}
          isRejecting={paperCommands.rejectState.isLoading}
          isPublishing={paperCommands.publishState.isLoading}
          onPreview={() => paperCommands.goToStep(4)}
          onViewQuestions={() => paperCommands.goToStep(2)}
        />
      );
    }

    switch (paperCommands.activeStep) {
      case 0:
        return (
          <StepPaperDetails
            formik={paperCommands.formik}
            classOptions={paperCommands.classOptions}
            subjectOptions={paperCommands.subjectOptions}
            examOptions={paperCommands.examOptions}
            isSubjectLoading={paperCommands.isSubjectLoading || paperCommands.isSubjectFetching}
            isExamLoading={paperCommands.isExamLoading || paperCommands.isExamFetching}
            academicYearLabel={paperCommands.academicYearLabel}
            readOnly={paperCommands.mode !== 'create' && paperCommands.isReadOnly}
            paperTitleValidationAttempted={paperCommands.paperTitleValidationAttempted}
          />
        );
      case 1:
        return (
          <StepPaperPattern
            totalMarks={paperCommands.totalMarks}
            sections={paperCommands.sections}
            onSectionsChange={paperCommands.setSections}
            chapters={paperCommands.chapters}
            blueprintRules={paperCommands.blueprintRules}
            onUpdateChapterRule={(chapId, marks, count) =>
              paperCommands.setBlueprintRules((prev) => ({ ...prev, [chapId]: { marks, count } }))
            }
            difficultyDist={paperCommands.difficultyDist}
            onUpdateDifficulty={(lvl, pct) =>
              paperCommands.setDifficultyDist((prev) => ({ ...prev, [lvl]: pct }))
            }
            bloomDist={paperCommands.bloomDist}
            onUpdateBloom={(lvl, pct) =>
              paperCommands.setBloomDist((prev) => ({ ...prev, [lvl]: pct }))
            }
            validationIssues={paperCommands.validationIssues}
            readOnly={paperCommands.isReadOnly}
          />
        );
      case 2:
        return (
          <StepAddQuestions
            sections={paperCommands.sections}
            totalMarks={paperCommands.totalMarks}
            bankQuestions={paperCommands.bankQuestions}
            bankAvailableCount={
              paperCommands.bankQuestionsData?.totalCount ?? paperCommands.bankQuestions.length
            }
            bankLoading={paperCommands.bankLoading || paperCommands.bankFetching}
            bankError={paperCommands.bankError}
            chapters={paperCommands.chapters}
            onLibraryFiltersChange={paperCommands.setQuestionLibraryFilters}
            onAddQuestion={paperCommands.handleAddQuestion}
            onAddQuestions={(questions, sectionId) =>
              paperCommands.handleAddQuestions(questions, sectionId)
            }
            onRemoveQuestion={paperCommands.handleRemoveQuestion}
            onMoveQuestion={paperCommands.handleMoveQuestion}
            onMoveQuestionToSection={paperCommands.handleMoveQuestionToSection}
            onDuplicateQuestion={paperCommands.handleDuplicateQuestion}
            onReplaceQuestion={paperCommands.handleReplaceQuestion}
            isAddingQuestions={paperCommands.addQuestionState.isLoading}
            readOnly={paperCommands.isReadOnly}
          />
        );
      case 3:
        return (
          <StepPreview
            paper={paperCommands.paper}
            sections={paperCommands.sections}
            printHtml={paperCommands.preview?.printHtml}
            isLoading={paperCommands.previewLoading}
          />
        );
      case 4:
        return (
          <StepReviewAndSubmit
            paper={paperCommands.paper}
            results={paperCommands.checkResults}
            summary={[
              { label: 'Paper Details', ok: true },
              {
                label: 'Paper Pattern',
                ok: paperCommands.sections.length > 0,
                detail: paperCommands.sections.length === 0 ? 'no sections' : undefined,
              },
              {
                label: 'Questions',
                ok: paperCommands.currentTotalQuestions > 0,
                detail:
                  paperCommands.currentTotalQuestions === 0 ? 'no questions added' : undefined,
              },
              {
                label: 'Marks',
                ok: Math.abs(paperCommands.marksAllocated - paperCommands.totalMarks) < 0.01,
                detail: `${paperCommands.marksAllocated} / ${paperCommands.totalMarks}`,
              },
              {
                label: 'Validation',
                ok: paperCommands.blockingCount === 0,
                detail: `${paperCommands.blockingCount} blocking issues`,
              },
              { label: 'Preview', ok: true },
            ]}
            blockingCount={paperCommands.blockingCount}
            warningCount={paperCommands.warningCount}
            onSubmit={paperCommands.handleSubmit}
            onPreview={() => paperCommands.goToStep(3)}
            onGoToStep={paperCommands.goToStep}
            isSubmitting={paperCommands.submitState.isLoading}
            readOnly={paperCommands.isReadOnly}
          />
        );
      default:
        return null;
    }
  };

  const primaryAction = () => {
    if (paperCommands.isReviewMode && paperCommands.activeStep === 0) return null;
    switch (paperCommands.activeStep) {
      case 0:
        return (
          <LoadingButton
            size="small"
            variant="contained"
            loading={paperCommands.createState.isLoading || paperCommands.updateState.isLoading}
            onClick={() => paperCommands.handleStep0Continue()}
            endIcon={<Iconify icon="mdi:arrow-right" width={18} />}
          >
            Continue to Paper Pattern
          </LoadingButton>
        );
      case 1:
        return (
          <LoadingButton
            size="small"
            variant="contained"
            loading={paperCommands.updateState.isLoading || paperCommands.blueprintState.isLoading}
            onClick={() => paperCommands.handleStep1Continue()}
            endIcon={<Iconify icon="mdi:arrow-right" width={18} />}
          >
            Continue to Add Questions
          </LoadingButton>
        );
      case 2:
        return (
          <Button
            size="small"
            variant="contained"
            onClick={paperCommands.handleStep2Continue}
            endIcon={<Iconify icon="mdi:arrow-right" width={18} />}
          >
            Continue
          </Button>
        );
      case 3:
        return (
          <Button
            size="small"
            variant="contained"
            onClick={paperCommands.handleStep3Continue}
            endIcon={<Iconify icon="mdi:arrow-right" width={18} />}
          >
            Continue to Review &amp; Submit
          </Button>
        );
      case 4:
        if (paperCommands.isReadOnly) return null;
        return (
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Button
              size="small"
              variant="outlined"
              onClick={() => paperCommands.goToStep(3)}
              startIcon={<Iconify icon="mdi:eye-outline" width={17} />}
            >
              Preview Paper
            </Button>
            <LoadingButton
              size="small"
              variant="contained"
              disabled={paperCommands.blockingCount > 0}
              loading={paperCommands.submitState.isLoading}
              onClick={paperCommands.handleSubmit}
              startIcon={<Iconify icon="mdi:send-outline" width={17} />}
            >
              Submit for Review
            </LoadingButton>
          </Stack>
        );
      default:
        return null;
    }
  };

  return (
    <CustomDialog
      open={paperCommands.open}
      handleClose={paperCommands.onClose}
      fullScreen
      maxWidth="lg"
      hasForm={false}
      title={
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
          <Typography variant="subtitle1" fontWeight={700} noWrap>
            {paperCommands.mode === 'create'
              ? 'Create Question Paper'
              : paperCommands.paper?.paperTitle || 'Question Paper'}
          </Typography>
          {paperCommands.paper && (
            <Label
              variant="soft"
              color={STATUS_COLOR[paperCommands.paper.status] || 'default'}
              sx={{ fontWeight: 700, height: 22 }}
            >
              {STATUS_LABEL[paperCommands.paper.status] || 'Draft'}
            </Label>
          )}
          {paperCommands.lastSavedLabel && (
            <Stack direction="row" spacing={0.5} alignItems="center" sx={{ ml: 1 }}>
              <Iconify icon="mdi:check-circle-outline" width={13} color="success.main" />
              <Typography variant="caption" color="text.secondary">
                Saved {paperCommands.lastSavedLabel}
              </Typography>
            </Stack>
          )}
        </Stack>
      }
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: 'calc(100vh - 64px)',
          overflow: 'hidden',
        }}
      >
        {/* Stepper header */}
        <Box sx={{ flexShrink: 0, px: { xs: 1, md: 3 }, pt: 2 }}>
          <WizardStepper
            steps={[...WIZARD_STEPS]}
            activeStep={paperCommands.activeStep}
            completedSteps={paperCommands.completedSteps}
            maxReachedStep={paperCommands.maxReachedStep}
            onStepClick={paperCommands.goToStep}
          />
        </Box>

        {/* Step body */}
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            px: { xs: 1.5, md: 3 },
            py: 2,
            overflow:
              paperCommands.activeStep === 2 || paperCommands.activeStep === 4 ? 'hidden' : 'auto',
            bgcolor: 'background.default',
          }}
        >
          {paperCommands.activeStep === 4 ? (
            <Scrollbar sx={{ height: '100%', pr: 1 }}>{stepContent()}</Scrollbar>
          ) : (
            <>
              {/* Smart suggestions */}
              {paperCommands.activeStep === 2 &&
                paperCommands.aiSuggestions.length > 0 &&
                !paperCommands.isReadOnly && (
                  <Alert
                    severity="info"
                    icon={<Iconify icon="mdi:auto-fix" width={18} />}
                    sx={{ mb: 1.5, borderRadius: 2, maxWidth: 1080, mx: 'auto', width: '100%' }}
                  >
                    <Stack spacing={0.5}>
                      {paperCommands.aiSuggestions.slice(0, 2).map((s) => (
                        <Typography key={s.id} variant="caption">
                          <strong>{s.title}</strong> — {s.description}
                        </Typography>
                      ))}
                    </Stack>
                  </Alert>
                )}
              {stepContent()}
            </>
          )}
        </Box>

        {/* Footer */}
        <Box
          sx={{
            flexShrink: 0,
            borderTop: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper',
            px: { xs: 1.5, md: 3 },
            py: 1.25,
            zIndex: 10,
          }}
        >
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            {/* Left: optional step-2 assistance buttons */}
            <Stack direction="row" spacing={1} alignItems="center">
              {paperCommands.activeStep === 2 &&
                !paperCommands.isReadOnly &&
                paperCommands.aiSuggestions.length > 0 && (
                  <LoadingButton
                    size="small"
                    variant="text"
                    color="primary"
                    onClick={() => paperCommands.setAiDrawerOpen(true)}
                    startIcon={<Iconify icon="mdi:auto-fix" width={16} />}
                  >
                    Assistant ({paperCommands.aiSuggestions.length})
                  </LoadingButton>
                )}
            </Stack>

            {/* Right: navigation + primary action */}
            <Stack direction="row" spacing={1.25} alignItems="center">
              {paperCommands.activeStep > 0 &&
                !(paperCommands.isReviewMode && paperCommands.activeStep === 0) && (
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={paperCommands.handleBack}
                    startIcon={<Iconify icon="mdi:arrow-left" width={18} />}
                  >
                    Back
                  </Button>
                )}
              {paperCommands.activeStep === 0 && !paperCommands.isReadOnly && (
                <LoadingButton
                  size="small"
                  variant="outlined"
                  color="inherit"
                  loading={paperCommands.isSavingAndExiting}
                  onClick={paperCommands.handleSaveAndExit}
                  startIcon={<Iconify icon="mdi:content-save-outline" width={16} />}
                >
                  Save &amp; Exit
                </LoadingButton>
              )}
              {paperCommands.activeStep > 0 ? (
                <LoadingButton
                  size="small"
                  variant="outlined"
                  color="inherit"
                  loading={paperCommands.isSavingAndExiting}
                  onClick={paperCommands.handleSaveAndExit}
                  startIcon={<Iconify icon="mdi:content-save-outline" width={16} />}
                >
                  Save &amp; Exit
                </LoadingButton>
              ) : (
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  onClick={paperCommands.onClose}
                  startIcon={<Iconify icon="mdi:close" width={16} />}
                >
                  Cancel
                </Button>
              )}
              {primaryAction()}
            </Stack>
          </Stack>
        </Box>
      </Box>

      {/* AI Assistant — recommendations only, never silent changes (spec §45) */}
      <AIAssistantDrawer
        open={paperCommands.aiDrawerOpen}
        onClose={() => paperCommands.setAiDrawerOpen(false)}
        suggestions={paperCommands.aiSuggestions}
        onAcceptSuggestion={(suggestion) => {
          shikshaMitraToast.success({ message: `Accepted recommendation: ${suggestion.title}` });
          paperCommands.setAiDrawerOpen(false);
        }}
        onIgnoreSuggestion={() => paperCommands.setAiDrawerOpen(false)}
      />
    </CustomDialog>
  );
}
