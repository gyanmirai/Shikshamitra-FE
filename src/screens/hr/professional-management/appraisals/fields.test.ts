import { it, expect, describe } from 'vitest';

import { cycleError, assignmentError } from './fields';

const criterion = { name: 'Planning', guidance: '', weight: 100 };
const assignment = { employeeId: 'employee', reviewerId: 'reviewer' };
const valid = { criteria: [criterion], assignments: [assignment] };

describe('appraisal cycle validation', () => {
  it('applies the assignment limit to each batch and keeps the reviewer and contributor checks', () => {
    const batch = Array.from({ length: 100 }, (_, i) => ({ ...assignment, employeeId: String(i) }));
    expect(assignmentError(batch)).toBeUndefined();
    expect(assignmentError([...batch, assignment])).toContain('100');
    expect(assignmentError([assignment, assignment])).toContain('only once');
    expect(assignmentError([{ ...assignment, reviewerId: 'employee' }])).toContain('reviewer');
    expect(
      assignmentError([
        { ...assignment, contributors: [{ employeeId: 'reviewer', relationship: 'Peer' }] },
      ])
    ).toContain('contributors');
  });

  it('requires unique criteria and positive integer weights totalling one hundred', () => {
    expect(cycleError(valid)).toBeUndefined();
    [-1, 0, 99, 99.5, 101].forEach((weight) => {
      expect(cycleError({ ...valid, criteria: [{ ...criterion, weight }] })).toBeTruthy();
    });
    expect(
      cycleError({
        ...valid,
        criteria: [
          { ...criterion, weight: 50 },
          { ...criterion, weight: 50, name: ' planning ' },
        ],
      })
    ).toContain('different name');
  });

  it('rejects unassigned cycles, self review and repeated staff', () => {
    expect(cycleError({ ...valid, assignments: [] })).toBeTruthy();
    expect(
      cycleError({ ...valid, assignments: [{ ...assignment, reviewerId: 'employee' }] })
    ).toBeTruthy();
    expect(cycleError({ ...valid, assignments: [assignment, assignment] })).toBeTruthy();
  });
});

it('accepts an independent peer and rejects duplicate, conflicting or excess contributors', () => {
  const validate = (ids: string[]) =>
    cycleError({
      ...valid,
      assignments: [
        {
          ...assignment,
          contributors: ids.map((employeeId) => ({ employeeId, relationship: 'Peer' })),
        },
      ],
    });
  expect(validate(['peer'])).toBeUndefined();
  expect(validate(['employee'])).toContain('contributors');
  expect(validate(['reviewer'])).toContain('contributors');
  expect(validate(['peer', 'peer'])).toContain('contributors');
  expect(validate(Array.from({ length: 9 }, (_, i) => String(i)))).toContain('contributors');
});
