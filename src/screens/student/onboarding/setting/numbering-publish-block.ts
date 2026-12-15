import { parseApiProblemDetail } from 'src/utils/api-problem-details';

type ConflictData = {
  ReasonCode?: unknown;
  ConflictingRuleName?: unknown;
};

type ProblemBody = ConflictData & {
  data?: ConflictData;
  error?: { data?: ConflictData };
};

export function getNumberingPublishBlockMessage(error: unknown, isGr: boolean) {
  const problem = parseApiProblemDetail(error);
  const code = problem.errorCode?.replaceAll(':', '.');
  if (isGr && code === 'Students.Onboarding.GrScopeConflict') {
    return problem.detail ?? 'This GR scope conflicts with an existing series or number. Review the scope and try again.';
  }
  if (code !== 'Students.Onboarding.PolicyScopeInvalid') {
    return undefined;
  }

  const failure = error as ProblemBody & {
    data?: ProblemBody;
    error?: ProblemBody['error'];
    response?: { data?: ProblemBody };
  };
  const problemBody = failure?.response?.data ?? failure?.data ?? failure;
  const data = problemBody.error?.data ?? problemBody.data ?? problemBody;
  const name =
    typeof data?.ConflictingRuleName === 'string' ? data.ConflictingRuleName.trim() : '';
  const publishedRule = isGr ? 'a published GR series' : 'a published roll number rule';
  const existingRule = name ? `“${name}”` : publishedRule;

  if (data?.ReasonCode === 'NumberingRuleUnchanged') {
    return `This draft matches ${existingRule}. Change the number settings or class coverage before publishing.`;
  }
  if (
    data?.ReasonCode === 'NumberingRuleOverlap' ||
    problem.detail === 'Rules with the same priority cannot overlap. Narrow their academic coverage.'
  ) {
    return name
      ? `${existingRule} already covers these classes. Choose different classes for this draft.`
      : `These classes are already covered by ${publishedRule}. Choose different classes for this draft.`;
  }
  return undefined;
}
