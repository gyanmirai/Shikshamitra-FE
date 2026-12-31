export interface Props {
  examId: string;
  initialStandardId?: string;
  onClose?: () => void;
  onOpenReview?: (context: {
    divisionId: string;
    roomIds: string[];
    seatingPlanId?: string;
  }) => void;
  /** Notifies the host (e.g. workspace drawer) whenever unsaved changes exist. */
  onDirtyStateChange?: (isDirty: boolean) => void;
}
