import { it, expect } from 'vitest';

import { draftSchema, toDraftValues, toDraftPayload } from './template-draft';

const subjects = [
  { id: 'p', name: 'Physics' },
  { id: 'c', name: 'Chemistry' },
  { id: 'b', name: 'Biology' },
  { id: 'h', name: 'History' },
];
const schema = draftSchema(subjects);
const science = { label: 'Science', subjectIds: ['p', 'c'] };

it('rejects subjects repeated in the same group or across groups', async () => {
  await expect(
    schema.validate(toDraftValues([{ ...science, subjectIds: ['p', 'p'] }]))
  ).rejects.toMatchObject({
    inner: [{ path: 'groups[0].subjectIds', message: 'Use each subject in only one place.' }],
  });
  await expect(
    schema.validate(toDraftValues([science, { label: 'Lab sciences', subjectIds: ['p', 'b'] }]))
  ).rejects.toMatchObject({
    inner: [{ path: 'groups[1].subjectIds', message: 'Use each subject in only one place.' }],
  });
});

it('rejects an out-of-class subject and a name matching a standalone subject', async () => {
  await expect(
    schema.validate(toDraftValues([{ ...science, subjectIds: ['foreign', 'c'] }]))
  ).rejects.toMatchObject({ path: 'groups[0].subjectIds' });
  await expect(
    schema.validate(toDraftValues([{ ...science, label: ' biology  ' }]))
  ).rejects.toMatchObject({
    inner: [
      {
        path: 'groups[0].label',
        message: 'This name is used by a subject outside the groups.',
      },
    ],
  });
});

it('supports intentionally empty drafts and serializes trimmed labels in paper order', async () => {
  await expect(schema.isValid(toDraftValues([]))).resolves.toBe(true);
  const entries = [
    { label: '  Physics ', subjectIds: ['c', 'p'] },
    { label: 'Humanities', subjectIds: ['h', 'b'] },
  ];
  const draft = toDraftValues(entries);
  await expect(schema.isValid(draft)).resolves.toBe(true);
  expect(toDraftPayload(draft)).toEqual([{ ...entries[0], label: 'Physics' }, entries[1]]);
});
