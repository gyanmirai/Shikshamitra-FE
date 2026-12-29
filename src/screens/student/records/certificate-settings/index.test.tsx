import type { IColumn } from 'src/components/customizabaleTable/types';
import type { ReactNode, MouseEvent, ReactElement, MouseEventHandler } from 'react';
import type {
  CertificateDesign,
  CertificateDesignSummary,
} from 'src/redux/student/records/student-certificate-design-api';

import { it, vi, expect, beforeEach } from 'vitest';
import { Children, createRef, cloneElement, isValidElement } from 'react';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import CertificateSettings from './index';
import DesignPreviewDialog from './design-preview-dialog';
import { StudentSetupEmbeddingProvider } from '../../setup/embedding';

const fixture = vi.hoisted(() => ({
  canView: true,
  canManage: true,
  search: '',
  starterLoading: false,
  save: vi.fn(),
  change: vi.fn(),
  preview: vi.fn((_input: { design: CertificateDesign }) => ({ abort: vi.fn() })),
  previewReady: false,
  templates: [] as CertificateDesignSummary[],
  push: vi.fn(),
}));

const design: CertificateDesign = {
  orientation: 'portrait',
  brandingMode: 'both',
  elements: (
    [
      'logo',
      'banner',
      'schoolName',
      'title',
      'metadata',
      'message',
      'particulars',
      'signatory',
    ] as const
  ).map((kind, index) => ({
    id: kind,
    kind,
    x: 10,
    y: 10 + index * 25,
    width: 100,
    height: 20,
    align: 'left',
    fontSize: 10,
  })),
};

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: fixture.push }),
  usePathname: () => '/student/records/settings/certificate-settings',
  useSearchParams: () => new URLSearchParams(fixture.search),
}));

it('switches certificate types inside the setup guide without leaving its route', () => {
  const onFormStateChange = vi.fn();
  render(
    <StudentSetupEmbeddingProvider onFormStateChange={onFormStateChange}>
      <CertificateSettings />
    </StudentSetupEmbeddingProvider>
  );
  const character = screen.getByRole('tab', { name: 'Character' });
  expect(character).not.toHaveAttribute('href');
  fireEvent.click(character);
  expect(character).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('button', { name: 'New template' })).toBeVisible();
});
vi.mock('react-redux', () => ({
  useSelector: () => [
    { name: 'Students.Records.CertificateTemplates.View', isGranted: fixture.canView },
    { name: 'Students.Records.CertificateTemplates.Add', isGranted: fixture.canManage },
  ],
}));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ heading }: { heading: string }) => <h1>{heading}</h1>,
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({
    toolbarFilters,
    columns,
    data,
  }: {
    toolbarFilters: ReactNode;
    columns: IColumn[];
    data: CertificateDesignSummary[];
  }) => (
    <>
      {toolbarFilters}
      {data.map((row) => (
        <div key={row.id}>
          {columns.find((column) => column.id === 'actions')?.render?.('', row)}
        </div>
      ))}
    </>
  ),
}));
vi.mock('src/components/customDialog', () => ({
  default: ({ title, children }: { title: string; children: ReactNode }) => (
    <section role="dialog" aria-label={title}>
      {children}
    </section>
  ),
  DialogScrollContent: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('src/components/confirm-dialog', () => ({
  ConfirmDialog: ({ open, title, action }: { open: boolean; title: string; action: ReactNode }) =>
    open ? (
      <section role="dialog" aria-label={title}>
        {action}
      </section>
    ) : null,
}));
vi.mock('src/components/custom-tabs', () => ({
  CustomTabs: ({
    children,
    value,
    onChange,
    'aria-label': label,
  }: {
    children: ReactNode;
    value: string | number;
    onChange?: (event: unknown, value: string | number) => void;
    'aria-label': string;
  }) => (
    <div role="tablist" aria-label={label}>
      {Children.map(children, (child) => {
        if (!isValidElement(child)) return child;
        const tab = child as ReactElement<{
          value: string | number;
          selected?: boolean;
          onClick?: MouseEventHandler;
        }>;
        return cloneElement(tab, {
          selected: tab.props.value === value,
          onClick: (event: MouseEvent) => onChange?.(event, tab.props.value),
        });
      })}
    </div>
  ),
}));
vi.mock('src/components/custom-select', () => ({
  default: ({
    label,
    value,
    options,
    onChange,
  }: {
    label: string;
    value: string;
    options: { value: string; label: string }[];
    onChange: (value: string) => void;
  }) =>
    label === 'Details format' || label === 'Canvas zoom' ? (
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    ) : null,
}));
vi.mock('src/components/label', () => ({
  Label: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}));
vi.mock('src/components/scrollbar', () => ({
  Scrollbar: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('src/components/preview-document/pdf-preview/use-pdf-page', () => ({
  usePdfPage: () => ({
    canvasRef: createRef<HTMLCanvasElement>(),
    loading: false,
    error: false,
    pageCount: 1,
    renderedPage: 1,
    hasRendered: true,
    text: 'Extracted sample certificate text',
  }),
}));
vi.mock('src/redux/student/records/student-certificate-design-api', () => ({
  useGetCertificateDesignTemplatesQuery: () => ({ currentData: fixture.templates }),
  useGetCertificateDesignStarterQuery: () => ({
    currentData: fixture.starterLoading ? undefined : design,
    isFetching: fixture.starterLoading,
  }),
  useGetCertificateDesignTemplateQuery: () => ({}),
  useGetCertificateDesignVersionQuery: () => ({}),
  useGetCertificateDesignPlaceholdersQuery: () => ({ currentData: ['StudentName'] }),
  useSaveCertificateDesignDraftMutation: () => [
    (input: unknown) => ({ unwrap: () => fixture.save(input) }),
    {},
  ],
  useChangeCertificateDesignStateMutation: () => [
    (input: unknown) => ({ unwrap: () => fixture.change(input) }),
    {},
  ],
  usePreviewCertificateDesignMutation: () => [
    fixture.preview,
    fixture.previewReady
      ? {
          originalArgs: fixture.preview.mock.lastCall?.[0],
          data: { pdfBase64: 'JVBERi0=' },
        }
      : {},
  ],
}));

beforeEach(() => {
  fixture.canView = true;
  fixture.canManage = true;
  fixture.search = '';
  fixture.starterLoading = false;
  fixture.previewReady = false;
  fixture.templates = [];
  fixture.preview.mockClear();
  fixture.save.mockReset();
  fixture.change.mockReset();
});

it('does not offer template creation to staff with view access alone', () => {
  fixture.canManage = false;
  render(<CertificateSettings />);
  const tabs = within(screen.getByRole('tablist', { name: 'Certificate types' }));
  expect(tabs.getAllByRole('tab')).toHaveLength(4);
  expect(tabs.getByRole('tab', { name: 'Character' })).toHaveAttribute(
    'href',
    '/student/records/settings/certificate-settings?type=2'
  );
  expect(screen.queryByRole('button', { name: 'New template' })).not.toBeInTheDocument();
});

it('keeps the same editor dialog open while a new starter loads', async () => {
  fixture.starterLoading = true;
  const view = render(<CertificateSettings />);
  fireEvent.click(screen.getByRole('button', { name: 'New template' }));
  const editor = screen.getByRole('dialog');
  expect(
    within(editor).getByRole('status', { name: 'Loading certificate template' })
  ).toBeVisible();

  fixture.starterLoading = false;
  view.rerender(<CertificateSettings />);

  const name = await screen.findByRole('textbox', { name: 'Template name' });
  expect(screen.getByRole('dialog', { name: 'New Certificate Template' })).toBe(editor);
  expect(within(editor).queryByText('Bonafide template', { exact: true })).not.toBeInTheDocument();
  expect(name).toHaveValue('');
});

it('offers 125% canvas zoom and returns to 100% with Fit', async () => {
  render(<CertificateSettings />);
  fireEvent.click(screen.getByRole('button', { name: 'New template' }));
  const editor = await screen.findByRole('dialog', { name: 'New Certificate Template' });
  const zoom = within(editor).getByRole('combobox', { name: 'Canvas zoom' });

  expect(within(zoom).getByRole('option', { name: '125%' })).toBeInTheDocument();
  fireEvent.change(zoom, { target: { value: '125' } });
  expect(zoom).toHaveValue('125');
  fireEvent.click(within(editor).getByRole('button', { name: 'Fit' }));
  expect(zoom).toHaveValue('100');
});

it('opens the sample in the Student right-side drawer and returns to the editor', async () => {
  const { rerender } = render(<CertificateSettings />);
  fireEvent.click(screen.getByRole('button', { name: 'New template' }));
  const editor = await screen.findByRole('dialog', { name: 'New Certificate Template' });
  fireEvent.click(within(editor).getByRole('button', { name: 'Preview Sample PDF' }));

  const sample = await screen.findByRole('dialog', { name: 'Certificate Sample PDF' });
  expect(sample).toHaveClass('MuiDrawer-paperAnchorRight');
  expect(sample.closest('.MuiDrawer-root')).toHaveStyle({ zIndex: '1301' });
  fixture.previewReady = true;
  rerender(<CertificateSettings />);
  expect(
    await within(sample).findByRole('img', { name: 'Certificate Sample PDF, page 1' })
  ).toBeVisible();
  expect(within(sample).queryByText('Page Text')).not.toBeInTheDocument();
  expect(within(sample).queryByText('Extracted sample certificate text')).not.toBeInTheDocument();
  expect(
    within(sample).queryByText('Sample student data is used in this PDF preview.')
  ).not.toBeInTheDocument();
  fireEvent.click(within(sample).getByRole('button', { name: 'Close Certificate Sample PDF' }));
  expect(screen.getByRole('dialog', { name: 'New Certificate Template' })).toBeVisible();
});

it('shows the published PDF without the page text or sample note', async () => {
  const props = {
    title: 'Published Certificate · Version 1',
    certificateType: 1 as const,
    design,
    onClose: vi.fn(),
  };
  const { rerender } = render(<DesignPreviewDialog {...props} />);
  fixture.previewReady = true;
  rerender(<DesignPreviewDialog {...props} />);
  const dialog = screen.getByRole('dialog', { name: props.title });
  expect(await within(dialog).findByRole('img')).toBeVisible();
  expect(within(dialog).queryByText('Page Text')).not.toBeInTheDocument();
  expect(
    within(dialog).queryByText('Sample student data is used in this PDF preview.')
  ).not.toBeInTheDocument();
});

it('publishes a saved draft directly from the table after confirmation', async () => {
  const template: CertificateDesignSummary = {
    id: 'draft-1',
    name: 'School Bonafide',
    certificateType: 1,
    isDefault: false,
    isArchived: false,
    draftVersion: 2,
    publishedVersion: 1,
    concurrencyStamp: 'draft-stamp',
  };
  fixture.templates = [
    template,
    { ...template, id: 'published-1', name: 'Published Only', draftVersion: null },
    { ...template, id: 'archived-1', name: 'Archived Draft', isArchived: true },
  ];
  fixture.change.mockResolvedValue({});
  const { rerender } = render(<CertificateSettings />);
  expect(screen.queryByRole('button', { name: 'Publish Published Only' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Publish Archived Draft' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Publish School Bonafide' }));
  expect(fixture.change).not.toHaveBeenCalled();
  const confirm = screen.getByRole('dialog', { name: 'Publish Certificate Template' });
  fireEvent.click(within(confirm).getByRole('button', { name: 'Publish' }));
  await waitFor(() => expect(confirm).not.toBeInTheDocument());
  expect(fixture.change).toHaveBeenCalledWith({
    id: 'draft-1',
    action: 'publish',
    concurrencyStamp: 'draft-stamp',
  });
  expect(fixture.save).not.toHaveBeenCalled();
  fixture.canManage = false;
  rerender(<CertificateSettings />);
  expect(screen.queryByRole('button', { name: 'Publish School Bonafide' })).not.toBeInTheDocument();
});

it('keeps the editor open on save failure and returns to the current tab after saving', async () => {
  fixture.search = 'type=2';
  fixture.save.mockRejectedValueOnce(new Error('Draft request failed')).mockResolvedValueOnce({
    id: 'saved-draft',
    name: 'Character Draft',
    draft: { design, version: 1 },
  });
  render(<CertificateSettings />);
  fireEvent.click(screen.getByRole('button', { name: 'New template' }));
  const editor = screen.getByRole('dialog', { name: 'New Certificate Template' });
  const name = within(editor).getByRole('textbox', { name: 'Template name' });
  fireEvent.change(name, { target: { value: 'Character Draft' } });
  const saveDraft = within(editor).getByRole('button', { name: 'Save Draft' });
  fireEvent.click(saveDraft);
  expect(await within(editor).findByRole('alert')).toHaveTextContent(
    'The draft could not be saved.'
  );
  expect(name).toHaveValue('Character Draft');
  fireEvent.click(saveDraft);
  await waitFor(() => expect(editor).not.toBeInTheDocument());
  expect(screen.getByRole('tab', { name: 'Character' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('button', { name: 'New template' })).toBeVisible();
});

it('starts a template, retains the message token across editor tabs and publishes the saved draft', async () => {
  fixture.search = 'type=2';
  fixture.save.mockImplementation(async (input) => ({
    ...input,
    id: 'template-1',
    concurrencyStamp: 'saved-stamp',
    draft: { design: input.design, version: 1 },
  }));
  fixture.change.mockResolvedValue({
    name: 'Character 2026',
    id: 'template-1',
    isDefault: false,
    isArchived: false,
    published: { design, version: 1 },
    publishedVersion: 1,
    concurrencyStamp: 'published-stamp',
  });

  render(<CertificateSettings />);
  fireEvent.click(screen.getByRole('button', { name: 'New template' }));
  const editor = screen.getByRole('dialog', { name: 'New Certificate Template' });
  const name = within(editor).getByRole('textbox', { name: 'Template name' });
  expect(name).toHaveValue('');
  fireEvent.change(name, { target: { value: 'Character 2026' } });
  const message = within(editor).getByRole('textbox', { name: 'Certificate message' });
  fireEvent.change(message, { target: { value: '@stu', selectionStart: 4, selectionEnd: 4 } });
  fireEvent.keyDown(message, { key: 'Enter' });
  expect(message).toHaveValue('{{StudentName}}');
  fireEvent.change(within(editor).getByRole('combobox', { name: 'Details format' }), {
    target: { value: 'custom' },
  });
  const details = 'Class / Division: {{Class}} / {{Division}}\nAcademic year: {{AcademicYear}}';
  fireEvent.change(within(editor).getByRole('textbox', { name: 'Student details text' }), {
    target: { value: details },
  });
  fireEvent.click(within(editor).getByRole('tab', { name: 'Branding' }));
  fireEvent.click(within(editor).getByRole('radio', { name: 'Logo only' }));
  fireEvent.click(within(editor).getByRole('tab', { name: 'Layout' }));
  fireEvent.click(within(editor).getByRole('button', { name: 'Select Certificate message' }));
  const width = within(editor).getByRole('spinbutton', { name: 'Width (mm)' });
  fireEvent.change(width, { target: { value: '201' } });
  fireEvent.blur(width);
  expect(width).toHaveValue(100);
  expect(width).toHaveAttribute('aria-invalid', 'true');
  fireEvent.click(within(editor).getByRole('button', { name: 'Move layer forward' }));
  fireEvent.click(within(editor).getByRole('button', { name: 'Publish' }));
  const confirm = await screen.findByRole('dialog', { name: 'Publish Certificate Template' });
  fireEvent.click(within(confirm).getByRole('button', { name: 'Publish' }));

  await waitFor(() =>
    expect(fixture.change).toHaveBeenCalledWith({
      id: 'template-1',
      action: 'publish',
      concurrencyStamp: 'saved-stamp',
    })
  );
  await waitFor(() => expect(editor).not.toBeInTheDocument());
  expect(
    fixture.save.mock.lastCall?.[0].design.elements.map((block: { id: string }) => block.id)
  ).toEqual([
    'logo',
    'banner',
    'schoolName',
    'title',
    'metadata',
    'particulars',
    'message',
    'signatory',
  ]);
  expect(fixture.save).toHaveBeenCalledWith(
    expect.objectContaining({
      name: 'Character 2026',
      certificateType: 2,
      design: expect.objectContaining({
        brandingMode: 'logo',
        elements: expect.arrayContaining([
          expect.objectContaining({ id: 'message', text: '{{StudentName}}' }),
          expect.objectContaining({ id: 'particulars', text: details }),
        ]),
      }),
    })
  );
});
