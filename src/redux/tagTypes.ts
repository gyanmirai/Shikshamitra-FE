// ===== Academic Calendar API (reducerPath: academicApi) =====
export const hostTenantType = { tenants: 'HostTenants' } as const;
export const instituteFieldFormattingType = {
  instituteFieldFormatting: 'InstituteFieldFormatting',
} as const;

export const academicFieldFormattingType = {
  academicFieldFormatting: 'AcademicFieldFormatting',
} as const;
export const academicCalendarType = {
  calendar: 'AcademicCalendar',
  calendarDay: 'AcademicCalendarDay',
  workingHour: 'AcademicCalendarWorkingHour',
  checkDate: 'AcademicCalendarCheckDate',
  impactLog: 'AcademicCalendarImpactLog',
  auditLog: 'AcademicCalendarAuditLog',
  settings: 'AcademicCalendarSettings',
  emergencyClosure: 'AcademicCalendarEmergencyClosure',
} as const;

// ===== Academic API (reducerPath: academicApi) =====
export const academicType = {
  subject: 'Subject',
  division: 'Division',
  standard: 'Standard',
  academicYear: 'AcademicYear',
  medium: 'Medium',
  mediumStage: 'MediumStage',
  courseProgress: 'CourseProgress',
  electiveGroup: 'ElectiveGroup',
  subjectAssignment: 'SubjectAssignment',
  chapter: 'Chapter',
  assignment: 'Assignment',
  assignmentList: 'AssignmentList',
  assignmentDetail: 'AssignmentDetail',
  assignmentSubmissions: 'AssignmentSubmissions',
  assignmentType: 'AssignmentType',
  assignmentTypeList: 'AssignmentTypeList',
  assignmentTypeDetail: 'AssignmentTypeDetail',
  homework: 'Homework',
  homeworkSubmissions: 'HomeworkSubmissions',
  homeworkType: 'HomeworkType',
  learningResource: 'LearningResource',
  assessmentRubric: 'AssessmentRubric',
  rubricEvaluation: 'RubricEvaluation',
  exam: 'Exam',
  curriculumFile: 'CurriculumFile',
  examinationType: 'ExaminationType',
  gradeScaling: 'GradeScaling',
  reportCardTemplate: 'ReportCardTemplate',
  seatAllocation: 'SeatAllocation',
  recordMarks: 'RecordMarks',
  quiz: 'Quiz',
  weeklyLectureSlot: 'WeeklyLectureSlot',
  lectureSlot: 'LectureSlot',
  timetableManagement: 'TimetableManagement',
  substitutionList: 'SubstitutionList',
  substitutionDashboard: 'SubstitutionDashboard',
  substitutionDuties: 'SubstitutionDuties',
  substitutionAvailability: 'SubstitutionAvailability',
  substitutionCreateMetadata: 'SubstitutionCreateMetadata',
  substitutionLectures: 'SubstitutionLectures',
  substitutionAffectedLectures: 'SubstitutionAffectedLectures',
  substitutionSuggestions: 'SubstitutionSuggestions',
  substitutionDailySheet: 'SubstitutionDailySheet',
  substitutionAnalytics: 'SubstitutionAnalytics',
  academicReport: 'AcademicReport',
  academicReportExport: 'AcademicReportExport',
  examResult: 'ExamResult',
  academic360: 'Academic360',
  questionBank: 'QuestionBank',
  questionPaper: 'QuestionPaper',
  // Lesson Plan / Teacher Diary
  lessonPlan: 'LessonPlan',
  lessonLogPeriods: 'LessonLogPeriods',
  teacherDiary: 'TeacherDiary',
  diaryEvidence: 'DiaryEvidence',
  lessonPlanReview: 'LessonPlanReview',
  missedLesson: 'MissedLesson',
  lessonResource: 'LessonResource',
  lessonPlanSettings: 'LessonPlanSettings',
  lessonPlanAuditLog: 'LessonPlanAuditLog',
  studentDiary: 'StudentDiary',
  aiLessonSuggestion: 'AiLessonSuggestion',
  lessonPlanReport: 'LessonPlanReport',
  teachingExecutionHealth: 'TeachingExecutionHealth',
  coverageTracker: 'CoverageTracker',
  academicAudit: 'AcademicAudit',
} as const;

export const dailyTimetableTags = [
  academicType.timetableManagement,
  academicType.lectureSlot,
  academicType.substitutionList,
  academicType.substitutionAvailability,
  academicCalendarType.calendar,
  academicCalendarType.calendarDay,
] as const;

export const lessonLogPeriodsTag = ({ academicYearId, academicMediumId, date }: {
  academicYearId: string; academicMediumId: string; date: string;
}) => ({
  type: academicType.lessonLogPeriods,
  id: `${academicYearId}:${academicMediumId}:${date}`,
} as const);

// ===== Quiz Management API (reducerPath: quizManagementApi) =====
export const quizManagementType = {
  quiz: 'Quiz',
} as const;

// ===== Homework Type API (reducerPath: homeworkTypeApi) =====
export const homeworkType = {
  homeworkType: 'HomeworkType',
} as const;

// ===== Board API (reducerPath: boardApi) =====
export const boardType = {
  board: 'Board',
} as const;

// ===== Book Reservation API (reducerPath: ReservationBookApi) =====
export const reservationBookType = {
  reservationBook: 'ReservationBook',
} as const;

// ===== Book Category API (reducerPath: BookCategoryApi) =====
export const bookCategoryType = {
  bookCategory: 'BookCategory',
} as const;

// ===== Book Category Options API (reducerPath: BookCategoryOptionsApi) =====
export const bookCategoryOptionsType = {
  bookCategoryOptions: 'BookCategoryOptions',
} as const;

// ===== Book Issued API (reducerPath: BookIssuedApi) =====
export const bookIssuedType = {
  bookIssued: 'BookIssued',
} as const;

// ===== Book Management API (reducerPath: BookManagementApi) =====
export const bookManagementType = {
  bookManagement: 'BookManagement',
} as const;

// ===== Budget API (reducerPath: BudgetApi) =====
export const budgetType = {
  budget: 'Budget',
} as const;

// ===== Budget Sub Category API (reducerPath: BudgetSubCategoryApi) =====
export const budgetSubCategoryType = {
  budgetSubCategoryData: 'BudgetSubCategoryData',
} as const;

// ===== Budget Category API (reducerPath: budgetCategoryApi) =====
export const budgetCategoryType = {
  budgetCategoryData: 'BudgetCategoryData',
} as const;

// ===== Calendar Module API (reducerPath: calendarModuleApi) =====
export const calendarModuleType = {
  employee: 'Employee',
  users: 'Users',
  holiday: 'Holiday',
  holidayType: 'HolidayType',
  eventTypeOptions: 'EventTypeOptions',
  events: 'Events',
  groups: 'Groups',
  groupDetails: 'GroupDetails',
} as const;

// ===== Class API (reducerPath: classApi) =====
export const classType = {
  class: 'Class',
} as const;

// ===== Class Management API (reducerPath: classManagementApi) =====
export const classManagementType = {
  dashboard: 'ClassManagementDashboard',
  class: 'Class',
  division: 'Division',
  standard: 'Standard',
  teacher: 'Teacher',
  student: 'Student',
  room: 'Room',
  timetable: 'Timetable',
  studentElectiveAssignment: 'StudentElectiveAssignment',
  subjectProgress: 'SubjectProgress',
  classTeacherAssignment: 'ClassTeacherAssignment',
  teacherAssignment: 'TeacherAssignment',
} as const;

// ===== Communication API (reducerPath: communicationApi) =====
export const communicationType = {
  classWiseAnnouncement: 'ClassWiseAnnouncement',
  eventAnnouncement: 'EventAnnouncement',
  schoolWiseAnnouncement: 'SchoolWiseAnnouncement',
  holiday: 'Holiday',
  meetingDetails: 'MeetingDetails',
  announcementTypeOptions: 'AnnouncementTypeOptions',
  notificationChannels: 'NotificationChannels',
  eventTypeOptions: 'EventTypeOptions',
  holidayTypeOptions: 'HolidayTypeOptions',
  importanceLevelOptions: 'ImportanceLevelOptions',
  deliveryChannelTypeOptions: 'DeliveryChannelTypeOptions',
  notificationTemplates: 'NotificationTemplates',
  notificationHistory: 'NotificationHistory',
  sentNotificationHistory: 'SentNotificationHistory',
  notifications: 'Notifications',
  communicationDashboard: 'CommunicationDashboard',
  communicationAppointments: 'CommunicationAppointments',
  communicationFeedback: 'CommunicationFeedback',
  communicationProviderSettings: 'CommunicationProviderSettings',
  communicationDeliveryAttempts: 'CommunicationDeliveryAttempts',
  communicationReplies: 'CommunicationReplies',
  communicationUsageLedger: 'CommunicationUsageLedger',
  communicationApprovalRules: 'CommunicationApprovalRules',
} as const;

// ===== Meeting Type Options API (reducerPath: MeetingTypeOptionsApi) =====
export const meetingTypeOptionsType = {
  meetingTypeOptions: 'MeetingTypeOptions',
} as const;

// ===== Survey Type Options API (reducerPath: SurveyTypeOptionsApi) =====
export const surveyTypeOptionsType = {
  surveyTypeOptions: 'SurveyTypeOptions',
} as const;

// ===== Core Subject API (reducerPath: coreSubjectApi) =====
export const coreSubjectType = {
  subject: 'Subject',
} as const;

// ===== Division API (reducerPath: divisionApi) =====
export const divisionType = {
  division: 'Division',
} as const;

// ===== Document API (reducerPath: documentApi) =====
export const documentType = {
  document: 'Document',
} as const;

// ===== Main Dashboard API (reducerPath: api) =====
export const dashboardType = {
  summary: 'DashboardSummary',
} as const;

// ===== Earning Component API (reducerPath: earningComponentApi) =====
export const earningComponentType = {
  earningComponent: 'EarningComponent',
} as const;

// ===== Employee API (reducerPath: employeeApi) =====
export const employeeType = {
  employee: 'Employee',
  employeeApplication: 'Employee-Application',
  hrDashboard: 'HR-Dashboard',
  employeeDocument: 'EmployeeDocument',
  employeeType: 'Employee-Type',
  deductionComponents: 'Deduction-Components',
  employeePayroll: 'Employee-Payroll',
  earningComponents: 'Earning-Components',
  salarySlip: 'Salary-Slip',
  pf: 'PF',
  runPayroll: 'Run-Payroll',
  salaryStructure: 'Salary-Structure',
  employeeDocumentConfig: 'Employee-Document-Config',
  employeeLeavePolicy: 'Employee-Leave-Policy',
  attendanceRule: 'AttendanceRule',
  attendance: 'Attendance',
  attendanceImport: 'Attendance-Import',
  attendanceEmailRules: 'Attendance-Email-Rules',
  hrNotificationEvents: 'HR-Notification-Events',
  attendanceDeviceEvents: 'Attendance-Device-Events',
  employeeICardTemplate: 'Employee-Icard-Template',
  professionalReview: 'Professional-Review',
  hrReports: 'HR-Reports',
} as const;

// ===== Student Report API (reducerPath: studentReportApi) =====
export const studentReportType = {
  studentReport: 'Student-Report',
  studentReportExport: 'Student-Report-Export',
} as const;

// ===== Entrance Exam API (reducerPath: EntranceExamApi) =====
export const entranceExamType = {
  entranceExam: 'Entrance-Exam',
} as const;

// ===== Event Holiday API (reducerPath: EventHolidayApi) =====
export const eventHolidayType = {
  eventHoliday: 'EventHoliday',
} as const;

// ===== Expense API (reducerPath: ExpenseApi) =====
export const expenseType = {
  expense: 'Expense',
} as const;

// ===== Fee Concession API (reducerPath: FeeConcessionApi) =====
export const feeConcessionType = {
  feeConcession: 'Fee-Concession',
} as const;

// ===== Fee Refund Terms API (reducerPath: FeeRefundTermsApi) =====
export const feeRefundTermsType = {
  refundTermsData: 'refund-terms-data',
} as const;

// ===== Fee Terms API (reducerPath: FeeTermsApi) =====
export const feeTermsType = {
  feeTerms: 'Fee-Terms',
} as const;

// ===== Finance Module API (reducerPath: financeModuleApi) =====
export const financeModuleType = {
  workContext: 'FinanceWorkContext',
  setupGuide: 'FinanceSetupGuide',
  cashManagement: 'CashManagement',
  charges: 'Charges',
  studentCharges: 'StudentCharges',
  feeRefund: 'FeeRefund',
  feeAdjustment: 'FeeAdjustment',
  concession: 'Concession',
  concessionRequest: 'ConcessionRequest',
  concessionApplications: 'ConcessionApplications',
  concessionContext: 'ConcessionContext',
  studentConcessions: 'StudentConcessions',
  incomeCategories: 'IncomeCategories',
  bankAccounts: 'BankAccounts',
  concessionType: 'Concession-Type',
  expenseCategory: 'expense-category',
  budgetOptions: 'budget-options',
  receiptBook: 'ReceiptBook',
  feeCategory: 'FeeCategory',
  feeHead: 'FeeHead',
  feeHeadModule: 'FeeHeadModule',
  studentFeeAssignment: 'StudentFeeAssignment',
  feeCollection: 'FeeCollection',
  feeDetails: 'FeeDetails',
  expenseDetails: 'ExpenseDetails',
  expenseOptions: 'ExpenseOptions',
  paymentMethodsConfig: 'paymentMethodsConfig',
  incomeTracking: 'IncomeTracking',
  chargeCategory: 'Charge-Category',
  incomeCategoryData: 'incomeCategoryData',
  bankAccount: 'bank-account',
  feeStructure: 'FeeStructure',
  classWiseFeeStructure: 'ClassWiseFeeStructure',
  financeAudit: 'FinanceAudit',
  accountHead: 'AccountHead',
  accountPosting: 'AccountPosting',
  draftPosting: 'DraftPosting',
  payrollPostingConfig: 'PayrollPostingConfig',
} as const;

// ===== Finance Budgets Category API (reducerPath: BudgetsCategoryApi) =====
export const budgetsCategoryType = {
  budgetCategory: 'Budget-Category',
  budgetSubCategory: 'Budget-Sub-Category',
} as const;

// ===== Income API (reducerPath: IncomeApi) =====
export const incomeType = {
  income: 'Income',
  paymentMethodsConfig: 'paymentMethodsConfig',
} as const;

// ===== Income Details API (reducerPath: IncomeDetailsApi) =====
export const incomeDetailsType = {
  incomeDetails: 'IncomeDetails',
} as const;

// ===== Inquiry Preference API (reducerPath: inquiryPreferenceApi) =====
export const inquiryPreferenceType = {
  studentDocumentType: 'Student-Document-Type',
} as const;

// ===== Institute Setup API (reducerPath: instituteSetupApi) =====
export const instituteSetupType = {
  reportHistory: 'InstituteReportHistory',
  schoolIdentity: 'SchoolIdentity',
  schoolDocuments: 'SchoolDocuments',
  roomTypes: 'RoomTypes',
  rooms: 'Rooms',
  roomDetails: 'RoomDetails',
  roomImages: 'RoomImages',
  roomFeatures: 'RoomFeatures',
  buildings: 'Buildings',
  floors: 'Floors',
  hostels: 'Hostels',
  beds: 'Beds',
  wings: 'Wings',
} as const;

// ===== Invoice API (reducerPath: InvoiceApi) =====
export const invoiceType = {
  invoice: 'Invoice',
} as const;

// ===== Issue Return Form API (reducerPath: IssueReturnFormApi) =====
export const issueReturnFormType = {
  issueReturnForm: 'IssueReturnForm',
} as const;

// ===== Book Condition Options API (reducerPath: BookConditionOptionsApi) =====
export const bookConditionOptionsType = {
  bookConditionOptions: 'BookConditionOptions',
} as const;

// ===== Library Charge Category Options API (reducerPath: LibraryChargeCategoryOptionsApi) =====
export const libraryChargeCategoryOptionsType = {
  libraryChargeCategoryOptions: 'LibraryChargeCategoryOptions',
} as const;

// ===== Library Charge API (reducerPath: LibraryChargeApi) =====
export const libraryChargeType = {
  libraryCharge: 'LibraryCharge',
} as const;

// ===== Library Module API (reducerPath: libraryModuleApi) =====
export const libraryModuleType = {
  campusTransfers: 'LibraryCampusTransfers',
  receiving: 'LibraryReceiving',
  stockVerification: 'LibraryStockVerification',
  books: 'Books',
  copies: 'Copies',
  copyLabels: 'CopyLabels',
  members: 'Members',
  bookCategory: 'BookCategory',
  bookIssue: 'BookIssue',
  bookReturn: 'BookReturn',
  bookReservation: 'BookReservation',
  memberCharges: 'MemberCharges',
  borrowHistory: 'BorrowHistory',
  librarySettings: 'LibrarySettings',
  dashboard: 'LibraryDashboard',
  reports: 'LibraryReports',
  reportExports: 'LibraryReportExports',
  libraryNotifications: 'LibraryNotifications',
  libraryNotificationHistory: 'LibraryNotificationHistory',
} as const;

// ===== Library Settings API (reducerPath: LibrarySettingsApi) =====
export const librarySettingsType = {
  librarySettings: 'LibrarySettings',
} as const;

// ===== Medium API (reducerPath: mediumApi) =====
export const mediumType = {
  medium: 'Medium',
  board: 'Board',
} as const;

// ===== Member Management API (reducerPath: MemberManagementApi) =====
export const memberManagementType = {
  memberManagement: 'MemberManagement',
  memberOptions: 'MemberOptions',
  roleOptions: 'RoleOptions',
  classOptions: 'ClassOptions',
  divisionOptions: 'DivisionOptions',
  studentOptions: 'StudentOptions',
  statusOptions: 'StatusOptions',
  bookCategoryOptions: 'BookCategoryOptions',
  bookTitleOptions: 'BookTitleOptions',
} as const;

// ===== Organization API (reducerPath: organizationApi) =====
export const organizationType = {
  organization: 'Organization',
  academicOrganizationOptions: 'AcademicOrganizationOptions',
  academicHierarchyOptions: 'AcademicHierarchyOptions',
} as const;

// ===== Organization Unit API (reducerPath: organizationUnitApi) =====
export const organizationUnitType = {
  organizationUnit: 'OrganizationUnit',
} as const;

// ===== Outstanding Fee API (reducerPath: OutstandingFeeApi) =====
export const outstandingFeeType = {
  outstandingFee: 'Outstanding-Fee',
} as const;

// ===== Payment History API (reducerPath: PaymentHistoryApi) =====
export const paymentHistoryType = {
  paymentHistory: 'Payment-History',
} as const;

// ===== Payment Status Option API (reducerPath: paymentStatusOptionApi) =====
export const paymentStatusOptionType = {
  paymentStatusOption: 'paymentStatusOption',
} as const;

// ===== Payment Term API (reducerPath: PaymentTermApi) =====
export const paymentTermType = {
  paymentTerm: 'Payment-Term',
} as const;

// ===== Finance Policy API (reducerPath: api) =====
export const financePolicyType = {
  collectionPolicy: 'Collection-Policy',
  concessionPolicy: 'Concession-Policy',
  prorationPolicy: 'Proration-Policy',
  refundPolicy: 'Refund-Policy',
  financePolicy: 'Finance-Policy',
} as const;

// ===== Payroll Structure API (reducerPath: payrollStructureApi) =====
export const payrollStructureType = {
  payrollStructure: 'PayrollStructure',
  salaryTemplate: 'SalaryTemplate',
  statutoryScheme: 'StatutoryScheme',
} as const;

// ===== Professional Tax API (reducerPath: ProfessionalApi) =====
export const professionalType = {
  pf: 'PF',
} as const;

// ===== Receipt API (reducerPath: ReceiptApi) =====
export const receiptType = {
  receipt: 'Receipt',
} as const;

// ===== Reconciliation API (reducerPath: ReconciliationApi) =====
export const reconciliationType = {
  reconciliation: 'Reconciliation',
} as const;

// ===== Reservation Data API (reducerPath: ReservationDataApi) =====
export const reservationDataType = {
  reservation: 'Reservation',
} as const;

// ===== Reservation Request API (reducerPath: ReservationRequestApi) =====
export const reservationRequestType = {
  reservationRequest: 'ReservationRequest',
} as const;

// ===== Role API (reducerPath: roleApi) =====
export const roleType = {
  role: 'Role',
} as const;

// ===== Role Options API (reducerPath: RoleOptionsApi) =====
export const roleOptionsType = {
  roleOptions: 'RoleOptions',
} as const;

// ===== Shift Management API (reducerPath: shiftManagementApi) =====
export const workShiftType = {
  workShift: 'EmployeeWorkShift',
  shiftAssignment: 'EmployeeShiftAssignment',
} as const;
export const shiftManagementType = {
  shift: 'Shift',
} as const;

// ===== Student API (reducerPath: StudentApi) =====
export const studentType = {
  student: 'Student',
  photo: 'StudentPhoto',
} as const;

// ===== Student Admission API (reducerPath: StudentAdmissionApi) =====
export const studentAdmissionType = {
  studentAdmission: 'Student-Admission',
  studentDocument: 'Student-Document',
} as const;

// ===== Admissions Platform API (reducerPath: api) =====
export const studentAdmissionsCrmType = {
  admissionCycle: 'AdmissionCycle',
  admissionOffering: 'AdmissionOffering',
  admissionInquiry: 'AdmissionInquiry',
  admissionWorkflow: 'AdmissionWorkflow',
  admissionForm: 'AdmissionForm',
  admissionApplication: 'AdmissionApplication',
  admissionApplicant: 'AdmissionApplicant',
  admissionReport: 'AdmissionReport',
  lead: 'Student-Admissions-Crm-Lead',
  configuration: 'Student-Admissions-Crm-Configuration',
  task: 'Student-Admissions-Crm-Task',
  timeline: 'Student-Admissions-Crm-Timeline',
  exam: 'Student-Admissions-Crm-Exam',
  assessmentSlot: 'Student-Admissions-Assessment-Slot',
  event: 'Student-Admissions-Crm-Event',
  structuredReview: 'Student-Admissions-Crm-Structured-Review',
  analytics: 'Student-Admissions-Crm-Analytics',
  publicForm: 'Student-Admissions-Crm-Public-Form',
  communication: 'Student-Admissions-Crm-Communication',
} as const;

// ===== Student Onboarding API (reducerPath: api) =====
export const studentOnboardingType = {
  rollNumberBatch: 'StudentRollNumberBatch',
  onboardingCaseList: 'StudentOnboardingCaseList',
  onboardingCaseDetail: 'StudentOnboardingCase',
  onboardingAnalytics: 'StudentOnboardingAnalytics',
  onboardingFilterOptions: 'StudentOnboardingFilterOptions',
  onboardingPlacementOptions: 'StudentOnboardingPlacementOptions',
  onboardingIdentifierSeries: 'StudentOnboardingIdentifierSeries',
  onboardingPolicies: 'StudentOnboardingPolicies',
  onboardingSettings: 'StudentOnboardingSettings',
  onboardingServiceHandoffs: 'StudentOnboardingServiceHandoffs',
  onboardingDocuments: 'StudentOnboardingDocuments',
  onboardingReconciliation: 'StudentOnboardingReconciliation',
} as const;

// ===== Student Attendance Type API (reducerPath: StudentAttendanceTypeApi) =====
export const studentAttendanceType = {
  studentAttendanceType: 'Student-Attendance-Type',
} as const;

// ===== Student Certificate API (reducerPath: StudentCertificateApi) =====
export const studentCertificateType = {
  enrollmentReportApi: 'Enrollment-Report-Api',
} as const;

// ===== Student Change Class API (reducerPath: studentChangeClassApi) =====
export const studentChangeClassType = {
  studentChangeClass: 'studentChangeClass',
} as const;

// ===== Student GR Number API (reducerPath: studentGrNumberApi) =====
export const studentGrNumberType = {
  studentGrNumber: 'studentGrNumber',
} as const;

// ===== Student Invoice API (reducerPath: StudentInvoiceApi) =====
export const studentInvoiceType = {
  studentInvoice: 'StudentInvoice',
} as const;

// ===== Student Leave API (reducerPath: StudentLeaveApi) =====
export const studentLeaveType = {
  studentLeave: 'Student-Leave',
} as const;

// ===== Student Receipt API (reducerPath: StudentReceiptApi) =====
export const studentReceiptType = {
  studentReceipt: 'StudentReceipt',
} as const;

// ===== Student Registration API (reducerPath: StudentRegistrationApi) =====
export const studentRegistrationType = {
  studentRegistration: 'Student-Registration',
  studentDocument: 'Student-Document',
} as const;

// ===== Student Roll Number API (reducerPath: studentRollNumberApi) =====
export const studentRollNumberType = {
  studentRollNumber: 'studentRollNumber',
} as const;

// ===== Student Take Attendance API (reducerPath: StudentTakeAttendanceApi) =====
export const studentTakeAttendanceType = {
  studentTakeAttendance: 'Student-Take-Attendance',
} as const;

// ===== Bulk Student API (reducerPath: BulkStudentApi) =====
export const bulkStudentType = {
  studentDocumentType: 'Student-Document-Type',
} as const;

// ===== Tenant API (reducerPath: tenantApi) =====
export const tenantType = {
  tenant: 'Tenant',
} as const;

// ===== Transport API (reducerPath: transportApi) =====
export const transportType = {
  transportAttendance: 'TransportAttendance',
  vehicleManagement: 'VehicleManagement',
  documentRows: 'DocumentRows',
  vehicleTypeOptions: 'VehicleTypeOptions',
  fuelTypeOptions: 'FuelTypeOptions',
  insurance: 'Insurance',
  driver: 'Driver',
  documents: 'Documents',
  documentDetailsData: 'documentDetailsData',
  vehicleDocuments: 'VehicleDocuments',
  vehicleTypes: 'VehicleTypes',
  seatLayouts: 'TransportSeatLayouts',
  seatAllocations: 'TransportSeatAllocations',
  serviceTypes: 'ServiceTypes',
  licenceTypes: 'LicenceTypes',
  fuelTypes: 'FuelTypes',
  maintenanceHistory: 'MaintenanceHistory',
  routeHistoryData: 'routeHistoryData',
  driverHistory: 'DriverHistory',
  driverConductorData: 'DriverConductorData',
  maintenanceData: 'MaintenanceData',
  availableRoutes: 'AvailableRoutes',
  stopManagement: 'StopManagement',
  routeAssignedStudentData: 'RouteAssignedStudentData',
  routeStopsData: 'RouteStopsData',
  vehicleHistoryData: 'VehicleHistoryData',
  driverConductorHistoryData: 'DriverConductorHistoryData',
  availableVehicles: 'AvailableVehicles',
  assignableVehicles: 'AssignableVehicles',
  selectableDrivers: 'SelectableDrivers',
  selectableConductors: 'SelectableConductors',
  routeTypeOptions: 'RouteTypeOptions',
  locationOptions: 'LocationOptions',
  routeManagementData: 'RouteManagementData',
  stopBasedFeeData: 'StopBasedFeeData',
  zoneAreaOptions: 'ZoneAreaOptions',
  member: 'Member',
  routeStop: 'RouteStop',
  feeConfiguration: 'FeeConfiguration',
  fareDistance: 'TransportFareDistance',
  feeDues: 'FeeDues',
  routeManagement: 'RouteManagement',
  transportDashboard: 'TransportDashboard',
  transportReports: 'TransportReports',
} as const;

// ===== Year API (reducerPath: yearApi) =====
export const yearType = {
  year: 'Year',
} as const;

export const permissionType = {
  permission: 'Permission',
} as const;

export const allTagTypes = {
  userScope: 'UserScope',
  ...academicCalendarType,
  ...academicType,
  ...quizManagementType,
  ...homeworkType,
  ...boardType,
  ...reservationBookType,
  ...bookCategoryType,
  ...bookCategoryOptionsType,
  ...bookIssuedType,
  ...bookManagementType,
  ...budgetType,
  ...budgetSubCategoryType,
  ...budgetCategoryType,
  ...calendarModuleType,
  ...classType,
  ...classManagementType,
  ...communicationType,
  ...meetingTypeOptionsType,
  ...surveyTypeOptionsType,
  ...coreSubjectType,
  ...divisionType,
  ...documentType,
  ...dashboardType,
  ...earningComponentType,
  ...employeeType,
  ...studentReportType,
  ...entranceExamType,
  ...eventHolidayType,
  ...expenseType,
  ...feeConcessionType,
  ...feeRefundTermsType,
  ...feeTermsType,
  ...financeModuleType,
  ...budgetsCategoryType,
  ...incomeType,
  ...incomeDetailsType,
  ...inquiryPreferenceType,
  ...instituteSetupType,
  ...invoiceType,
  ...issueReturnFormType,
  ...bookConditionOptionsType,
  ...libraryChargeCategoryOptionsType,
  ...libraryChargeType,
  ...libraryModuleType,
  ...librarySettingsType,
  ...mediumType,
  ...memberManagementType,
  ...organizationType,
  ...organizationUnitType,
  ...outstandingFeeType,
  ...paymentHistoryType,
  ...paymentStatusOptionType,
  ...paymentTermType,
  ...financePolicyType,
  ...payrollStructureType,
  ...professionalType,
  ...receiptType,
  ...reconciliationType,
  ...reservationDataType,
  ...reservationRequestType,
  ...roleType,
  ...roleOptionsType,
  ...shiftManagementType,
  ...workShiftType,
  ...studentType,
  ...studentAdmissionType,
  ...studentAttendanceType,
  ...studentCertificateType,
  ...studentChangeClassType,
  ...studentGrNumberType,
  ...studentAdmissionsCrmType,
  ...studentOnboardingType,
  academicExam: academicType.exam,
  ...studentInvoiceType,
  ...studentLeaveType,
  ...studentReceiptType,
  ...studentRegistrationType,
  ...studentRollNumberType,
  ...studentTakeAttendanceType,
  ...bulkStudentType,
  ...tenantType,
  ...hostTenantType,
  ...academicFieldFormattingType,
  ...instituteFieldFormattingType,
  ...transportType,
  ...yearType,
  ...permissionType,
  staffAppraisals: 'StaffAppraisals',
  schoolCpd: 'SchoolCpd',
} as const;

export const tagTypes = Object.values(allTagTypes);
