/** Formatted, student-specific read model supplied by the owning profile integration. */
export interface StudentTransportProfileModel {
  assignment?: StudentTransportAssignmentView | null;
  upcomingAssignment?: StudentTransportAssignmentView | null;
  request?: StudentTransportRequestView | null;
  history?: StudentTransportHistoryEntry[];
  /** An empty array confirms that the available operational checks found no issues. */
  attention?: string[];
}

export interface StudentTransportAssignmentView {
  id: string;
  status: 'active' | 'scheduled';
  route: string;
  service: string;
  effectiveFrom?: string | null;
  lastServiceDate?: string | null;
  journeys: StudentTransportJourneyView[];
  fee?: StudentTransportFeeView | null;
}

export interface StudentTransportJourneyView {
  direction: 'pickup' | 'drop';
  from: string;
  to: string;
  departureTime?: string | null;
  arrivalTime?: string | null;
  vehicle?: string | null;
  seat?: string | null;
  driver?: string | null;
  conductor?: string | null;
  status?: string | null;
  actualDetail?: string | null;
}

export interface StudentTransportFeeView {
  amount?: number | null;
  period?: string | null;
  model?: string | null;
  financeStatus?: string | null;
  effectiveFrom?: string | null;
}

export interface StudentTransportRequestView {
  id: string;
  status: string;
  reference?: string | null;
  submittedOn?: string | null;
  service?: string | null;
  effectiveFrom?: string | null;
  route?: string | null;
  pickupStop?: string | null;
  dropStop?: string | null;
  estimatedFare?: StudentTransportFeeView | null;
}

export interface StudentTransportHistoryEntry {
  id: string;
  title: string;
  date?: string | null;
  status?: string | null;
  kind?: 'assignment' | 'request' | 'attendance';
}

/** Only supply callbacks for actions allowed by the current student state and permissions. */
export interface StudentTransportProfileActions {
  onNewRequest?: () => void;
  onReviewRequest?: (requestId: string) => void;
  onViewRequest?: (requestId: string) => void;
  onTransferRoute?: (assignmentId: string) => void;
  onChangeStop?: (assignmentId: string) => void;
  onChangeService?: (assignmentId: string) => void;
  onDiscontinue?: (assignmentId: string) => void;
  discontinueUnavailableReason?: string;
  onViewFee?: () => void;
  onViewAssignments?: () => void;
  onViewAttendance?: () => void;
  onViewRequests?: () => void;
}

export interface StudentTransportProfilePanelProps {
  data?: StudentTransportProfileModel;
  isLoading?: boolean;
  isFetching?: boolean;
  error?: boolean;
  accessDenied?: boolean;
  onRetry?: () => void;
  actions?: StudentTransportProfileActions;
}
