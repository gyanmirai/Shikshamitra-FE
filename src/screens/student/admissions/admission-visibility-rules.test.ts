import { it, expect, describe } from 'vitest';

import { evaluateAdmissionRule, isAdmissionRuleVisible, isRetainedRegistrationRuleVisible } from './admission-visibility-rules';

describe('admission visibility rules', () => {
  it('supports nested ALL and ANY expressions', () => {
    expect(evaluateAdmissionRule({ operator: 'ALL', conditions: [
      { field: 'Applicant.Age', operator: 'GreaterThanOrEqual', value: 5 },
      { operator: 'ANY', conditions: [
        { field: 'Applicant.Gender', operator: 'Equals', value: 'Female' },
        { field: 'Applicant.Category', operator: 'In', value: ['General', 'OBC'] },
      ] },
    ] }, { 'Applicant.Age': '6', 'Applicant.Category': 'OBC' })).toBe(true);
  });

  it('fails closed for malformed or unsupported rules', () => {
    expect(isAdmissionRuleVisible('{bad json', {})).toBe(false);
    expect(evaluateAdmissionRule({ field: 'x', operator: 'Execute', value: 'y' }, { x: 'y' })).toBe(false);
  });

  it('supports text operators shared by form and workflow rules', () => {
    expect(evaluateAdmissionRule({ field: 'CODE', operator: 'StartsWith', value: 'AD' }, { CODE: 'ADMISSION' })).toBe(true);
    expect(evaluateAdmissionRule({ field: 'CODE', operator: 'EndsWith', value: 'ION' }, { CODE: 'ADMISSION' })).toBe(true);
    expect(evaluateAdmissionRule({ field: 'CODE', operator: 'NotContains', value: 'TEST' }, { CODE: 'ADMISSION' })).toBe(true);
  });

  it.each(['', ' ', '\t', '0x10', '1e1'])('does not interpret %j as a decimal for numeric conditions', (answer) => {
    const rule = { field: 'AGE', operator: 'LessThan', value: '18' };
    expect(evaluateAdmissionRule(rule, { AGE: answer })).toBe(false);
  });

  it('retains zero, ordinary decimals and invariant grouped decimal comparisons', () => {
    const rule = { field: 'AGE', operator: 'LessThan', value: '18' };
    expect(evaluateAdmissionRule(rule, {})).toBe(false);
    expect(evaluateAdmissionRule(rule, { AGE: '0' })).toBe(true);
    expect(evaluateAdmissionRule(rule, { AGE: '17.5' })).toBe(true);
    expect(evaluateAdmissionRule(rule, { AGE: '18' })).toBe(false);
    expect(evaluateAdmissionRule({ field: 'AMOUNT', operator: 'GreaterThan', value: '1000' }, { AMOUNT: '1,200.50' })).toBe(true);
    expect(evaluateAdmissionRule({ field: 'AGE', operator: 'GreaterThanOrEqual', value: '' }, { AGE: '18' })).toBe(false);
  });

  it('retains established Student Profile visibility for historical blank numeric values', () => {
    const rule = JSON.stringify({ field: 'AGE', operator: 'LessThan', value: '18' });
    expect(isRetainedRegistrationRuleVisible(rule, {})).toBe(true);
    expect(isRetainedRegistrationRuleVisible(rule, { AGE: '1e1' })).toBe(true);
    expect(isAdmissionRuleVisible(rule, {})).toBe(false);
  });
});
