import { it, expect, describe } from 'vitest';

import { parseApiProblemDetail } from './api-problem-details';

describe('parseApiProblemDetail', () => {
  it.each([
    [
      200,
      'The server returned an unexpected response. Refresh and check whether your changes were saved before trying again.',
    ],
    [401, 'Your session may have expired. Sign in again and retry.'],
    [413, 'The request exceeds the server size limit. Reduce the size and try again.'],
    [
      502,
      'The server is temporarily unavailable. Refresh and check whether your changes were saved before trying again.',
    ],
    [
      503,
      'The server is temporarily unavailable. Refresh and check whether your changes were saved before trying again.',
    ],
  ])('handles non-JSON HTTP %s without exposing the parser error', (originalStatus, detail) => {
    expect(
      parseApiProblemDetail({
        status: 'PARSING_ERROR',
        originalStatus,
        data: '<html lang="en"><body>Server page</body></html>',
        error: 'SyntaxError: Unexpected token \'<\', "<html lang"... is not valid JSON',
      })
    ).toEqual({ detail });
  });

  it('explains an actual duplicate student without treating a shared parent mobile as a duplicate', () => {
    expect(
      parseApiProblemDetail({
        status: 400,
        data: {
          errorCode: 'Admissions.InquiryDuplicateStudent',
          detail: 'One or more business rules were violated.',
        },
      }).detail
    ).toBe(
      'An inquiry for this student already exists in this admission cycle. Review the student name and date of birth or open the existing inquiry. A shared parent mobile is allowed for a different child; use Confirm Siblings to link their family.'
    );
  });
  it('explains an admission form revision conflict instead of the generic business error', () => {
    expect(
      parseApiProblemDetail({
        status: 400,
        data: {
          errorCode: 'Admissions.FormConcurrencyConflict',
          detail: 'One or more business rules were violated.',
        },
      })
    ).toEqual({
      errorCode: 'Admissions.FormConcurrencyConflict',
      detail:
        'This form has changed since it was opened. Close and reopen it to review the latest version before trying again.',
    });
  });
  it.each([
    'An internal error occurred during your request!',
    'An internal error occurred during your request.',
  ])('explains duplicate concession benefits behind the generic message: %s', (message) => {
    expect(
      parseApiProblemDetail({
        status: 403,
        data: {
          error: {
            code: 'Finance:Concession:010034',
            message,
          },
        },
      }).detail
    ).toBe(
      'This student already has an approved benefit for this concession type in this academic year. Another benefit cannot be requested or approved.'
    );
  });
  it.each(['problem', 'abp'])(
    'explains a salary template duplicate name in %s responses',
    (format) => {
      const code = 'HR:Payroll:SalaryTemplateNameExists';
      const data =
        format === 'problem'
          ? { errorCode: code, detail: 'One or more business rules were violated.' }
          : { error: { code, message: 'One or more business rules were violated.' } };
      expect(parseApiProblemDetail({ status: 400, data })).toEqual({
        errorCode: code,
        detail: 'A salary template already uses this name. Enter a different template name.',
      });
    }
  );
  it.each(['problem', 'abp'])(
    'shows the assessment room conflict reason in %s responses',
    (format) => {
      const reason = "Room is reserved for 'Entrance exam' (Exam) from 14:15 to 15:05.";
      const message =
        'This assessment action is not available in the current state. Refresh the record and check its requirements.';
      const code = 'Admissions:Assessment:InvalidState';
      const data =
        format === 'problem'
          ? { errorCode: code, detail: message, data: { Reason: reason } }
          : { error: { code, message, data: { Reason: reason } } };

      expect(parseApiProblemDetail({ status: 400, data })).toEqual({
        detail: reason,
        errorCode: code,
      });
    }
  );
  it.each([
    ['UserScope:InvalidHierarchy', 'same branch'],
    ['UserScope:UsersNotFound', 'linked account'],
    ['UserScope:InvalidReferences', 'Reload the academic hierarchy'],
    ['UserScope:AcademicYearNotFound', 'Select an available academic year'],
  ])('explains %s when an older backend returns only generic detail', (errorCode, recovery) => {
    expect(
      parseApiProblemDetail({
        status: 400,
        data: { errorCode, detail: 'One or more business rules were violated.' },
      }).detail
    ).toContain(recovery);
  });
  it.each([
    {
      detail: 'One or more business rules were violated.',
      data: { Reason: "The email must match the selected person's saved profile." },
    },
    {
      error: {
        message: 'One or more business rules were violated.',
        data: { Reason: "The email must match the selected person's saved profile." },
      },
    },
  ])('shows the portal account profile reason from both API error formats', (data) => {
    expect(parseApiProblemDetail({ status: 400, data }).detail).toBe(
      "The email must match the selected person's saved profile."
    );
  });
  it.each([
    ['PasswordRequiresNonAlphanumeric', 'a special character'],
    ['PasswordRequiresLower', 'a lowercase letter'],
    ['PasswordRequiresUpper', 'an uppercase letter'],
    ['PasswordRequiresDigit', 'a digit'],
    ['PasswordTooShort', 'too short'],
    ['PasswordRequiresUniqueChars', 'different characters'],
    ['PasswordCommonOrCompromised', 'commonly used'],
    ['PasswordContextual', 'school names'],
  ])('explains ABP identity %s in RFC and nested error responses', (code, message) => {
    const errorCode = `Volo.Abp.Identity:${code}`;
    expect(
      parseApiProblemDetail({
        data: {
          detail: 'One or more business rules were violated.',
          errorCode,
        },
      }).detail
    ).toContain(message);
    expect(
      parseApiProblemDetail({
        data: {
          error: {
            message: 'One or more business rules were violated.',
            code: errorCode,
          },
        },
      }).detail
    ).toContain(message);
  });
  it.each(['Students.Onboarding.RollNumberDuplicate', 'Students:Onboarding:RollNumberDuplicate'])(
    'explains an occupied onboarding Roll number for %s',
    (errorCode) => {
      const parsed = parseApiProblemDetail({
        status: 400,
        data: {
          title: 'Business rule violated',
          detail: 'One or more business rules were violated.',
          errorCode,
        },
      });

      expect(parsed.errorCode).toBe(errorCode);
      expect(parsed.detail).toBe(
        'This roll number is already assigned or reserved in the selected class/division for this academic year. Enter an unused number, or use Automatic if available.'
      );
    }
  );

  it('identifies an unassigned refund policy from the eligibility error code', () => {
    const parsed = parseApiProblemDetail({
      status: 400,
      data: {
        title: 'Business rule violated',
        detail: 'One or more business rules were violated.',
        errorCode: 'Finance:FeeRefund:010010',
      },
    });

    expect(parsed.detail).toBe(
      "No refund policy is assigned to this student's fee structure. Assign a refund policy before creating a refund request."
    );
  });

  it('shows the Income Category dependency reason from problem details', () => {
    const parsed = parseApiProblemDetail({
      status: 400,
      data: {
        title: 'Business rule violated',
        detail: 'One or more business rules were violated.',
        errorCode: 'Finance:Accounts:Settings:CategoryInUse',
        data: {
          Reason: 'Deactivate or remap the active Fee Heads using this Income Category first.',
        },
      },
    });

    expect(parsed.detail).toBe(
      'Deactivate or remap the active Fee Heads using this Income Category first.'
    );
    expect(parsed.errorCode).toBe('Finance:Accounts:Settings:CategoryInUse');
  });

  it('prefers specific ABP business details over generic messages', () => {
    const parsed = parseApiProblemDetail({
      data: {
        error: {
          code: 'ST:Records:050006',
          message: 'One or more business rules were violated.',
          details: 'Roll numbers must be greater than zero.',
        },
      },
    });

    expect(parsed.detail).toBe('Roll numbers must be greater than zero.');
    expect(parsed.errorCode).toBe('ST:Records:050006');
  });

  it('extracts validation messages from RFC-style error dictionaries', () => {
    const parsed = parseApiProblemDetail({
      data: {
        title: 'One or more validation errors occurred.',
        errors: {
          formNumber: ['Form number is required.'],
        },
      },
    });

    expect(parsed.detail).toBe('Form number is required.');
  });

  it('supports nested middleware detail payloads', () => {
    const parsed = parseApiProblemDetail({
      data: {
        data: {
          message: 'Document type name already exists.',
        },
      },
    });

    expect(parsed.detail).toBe('Document type name already exists.');
  });

  it('preserves actionable locally thrown Error messages', () => {
    const parsed = parseApiProblemDetail(
      new Error('Current academic year is required before creating an employee.')
    );

    expect(parsed.detail).toBe('Current academic year is required before creating an employee.');
  });

  it('uses timetable lecture-slot message when only generic detail and error code are returned', () => {
    const parsed = parseApiProblemDetail({
      data: {
        errorCode: 'Academic:Timetable:020004',
        detail: 'One or more business rules were violated.',
      },
    });

    expect(parsed.detail).toBe(
      'This class already has generated timetable assignments. Remove or update those timetable assignments before changing lecture slot timings.'
    );
    expect(parsed.errorCode).toBe('Academic:Timetable:020004');
  });

  it('maps the homework feedback review business rule to an actionable message', () => {
    const parsed = parseApiProblemDetail({
      data: {
        status: 400,
        title: 'Business rule violated',
        detail: 'One or more business rules were violated.',
        errorCode: 'ShikshaMitra.Submission:UseFeedbackToReview',
      },
    });

    expect(parsed.detail).toBe('Please save the feedback before marking the homework as Reviewed.');
    expect(parsed.errorCode).toBe('ShikshaMitra.Submission:UseFeedbackToReview');
  });

  it('extracts ABP exception data messages before generic business-rule text', () => {
    const parsed = parseApiProblemDetail({
      data: {
        error: {
          code: 'Academic:Timetable:020004',
          message: 'One or more business rules were violated.',
          data: {
            message:
              'This class already has generated timetable assignments. Remove or update those timetable assignments before changing lecture slot timings.',
          },
        },
      },
    });

    expect(parsed.detail).toBe(
      'This class already has generated timetable assignments. Remove or update those timetable assignments before changing lecture slot timings.'
    );
  });

  it('maps CannotEvaluateMissingSubmission error code to user-friendly message', () => {
    const parsed = parseApiProblemDetail({
      data: {
        status: 400,
        title: 'Business rule violated.',
        detail: 'One or more business rules were violated.',
        errorCode: 'ShikshaMitra.Submission.CannotEvaluateMissingSubmission',
      },
    });

    expect(parsed.detail).toBe(
      'Cannot evaluate feedback as the student has not submitted their work yet.'
    );
    expect(parsed.errorCode).toBe('ShikshaMitra.Submission.CannotEvaluateMissingSubmission');
  });

  it.each(['Admissions.FormMakerCheckerRequired', 'Admissions.FormAdminOverrideReasonRequired'])(
    'preserves a legacy server reason for retired form approval error %s',
    (errorCode) => {
      const reason = 'This form action is no longer available. Refresh the form and try again.';
      const parsed = parseApiProblemDetail({
        status: 400,
        data: {
          error: {
            code: errorCode,
            message: 'One or more business rules were violated.',
            details: reason,
          },
        },
      });

      expect(parsed).toEqual({ errorCode, detail: reason });
      expect(
        parseApiProblemDetail({
          status: 400,
          data: { errorCode, detail: reason },
        })
      ).toEqual({ errorCode, detail: reason });
    }
  );

  it('maps an admission workflow concurrency conflict to a safe retry message', () => {
    const parsed = parseApiProblemDetail({
      data: {
        status: 400,
        title: 'Business rule violated',
        detail: 'One or more business rules were violated.',
        errorCode: 'Admissions.WorkflowConcurrencyConflict',
      },
    });

    expect(parsed.detail).toBe(
      'This workflow changed after the list was loaded. Refresh the latest version, review it, and try again.'
    );
    expect(parsed.errorCode).toBe('Admissions.WorkflowConcurrencyConflict');
  });

  it('maps a duplicate admission cycle code to an actionable retry message', () => {
    const parsed = parseApiProblemDetail({
      data: {
        status: 400,
        title: 'Business rule violated',
        detail: 'One or more business rules were violated.',
        errorCode: 'Admissions.CycleCodeAlreadyExists',
      },
    });

    expect(parsed.detail).toBe(
      'An admission cycle already uses this code. Choose a different cycle code and try again.'
    );
    expect(parsed.errorCode).toBe('Admissions.CycleCodeAlreadyExists');
  });

  it('maps an admission stage status conflict to an actionable message', () => {
    const parsed = parseApiProblemDetail({
      data: {
        status: 400,
        title: 'Business rule violated',
        detail: 'One or more business rules were violated.',
        errorCode: 'Admissions:ApplicationStageCannotAdvance',
      },
    });

    expect(parsed.detail).toBe(
      "This admission step is not available in the application's current status. Refresh the application, complete the required decision or submission first, then try again."
    );
    expect(parsed.errorCode).toBe('Admissions:ApplicationStageCannotAdvance');
  });
});
