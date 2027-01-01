import { vi, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { AcademicModuleUiProvider } from './AcademicModuleUiProvider';
import { useAcademicLanguageTyping } from './language-typing/AcademicLanguageTypingContext';

const guideLoad = vi.hoisted(() => vi.fn());

vi.mock('./language-typing/AcademicLanguageTypingGuide', async () => {
  guideLoad();
  const { useState } = await import('react');
  const { useAcademicLanguageTyping: useTyping } = await import(
    './language-typing/AcademicLanguageTypingContext'
  );
  return {
    AcademicLanguageTypingGuide: () => {
      const { setupGuideOpen, closeSetupGuide } = useTyping();
      const [text, setText] = useState('');
      return setupGuideOpen ? (
        <section role="dialog" aria-label="Language typing guide">
          <input aria-label="Typing test" value={text} onChange={(event) => setText(event.target.value)} />
          <button type="button" onClick={closeSetupGuide}>Close guide</button>
        </section>
      ) : null;
    },
  };
});

function Workspace() {
  const { openSetupGuide } = useAcademicLanguageTyping();
  return <button type="button" onClick={openSetupGuide}>Open typing guide</button>;
}

it('loads the optional typing guide only when opened and retains its state when reopened', async () => {
  render(<AcademicModuleUiProvider><Workspace /></AcademicModuleUiProvider>);
  expect(screen.getByRole('button', { name: 'Open typing guide' })).toBeVisible();
  expect(guideLoad).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Open typing guide' }));
  await screen.findByRole('dialog', { name: 'Language typing guide' });
  expect(guideLoad).toHaveBeenCalledOnce();
  fireEvent.change(screen.getByRole('textbox', { name: 'Typing test' }), { target: { value: 'test' } });
  fireEvent.click(screen.getByRole('button', { name: 'Close guide' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Open typing guide' }));
  expect(screen.getByRole('textbox', { name: 'Typing test' })).toHaveValue('test');
  expect(guideLoad).toHaveBeenCalledOnce();
});
