import { it, expect, describe } from 'vitest';

import { memberCodeColumn } from './member-code-column';

describe('Transport member code column', () => {
  it.each(['GR-102', 'APP-001', 'EMP-004'])('displays and exports %s', (memberCode) => {
    expect(memberCodeColumn.render?.(memberCode, { memberCode })).toBe(memberCode);
    expect(memberCodeColumn.exportValue?.(memberCode, { memberCode })).toBe(memberCode);
  });

  it('uses the same empty value for the table and export', () => {
    expect(memberCodeColumn.render?.('-', {})).toBe('—');
    expect(memberCodeColumn.exportValue?.(undefined, {})).toBe('—');
  });
});
