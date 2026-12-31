import { screen } from '@testing-library/react';
import { vi, it, expect, describe } from 'vitest';
import userEvent from '@testing-library/user-event';
import {
  documentSummary,
  documentEvidence,
} from 'src/redux/student/admissions/document-test-fixture';

import { renderDocumentUi } from './document-ui-test-fixture';
import { DocumentTableActions } from './document-table-actions';

const permissions = {
  view: true,
  upload: true,
  original: true,
  review: true,
  waive: true,
  download: true,
};

describe('DocumentTableActions', () => {
  it('opens History directly and hides Download without its permission', async () => {
    renderDocumentUi(
      <DocumentTableActions
        requirement={{ ...documentSummary.requirements[0], evidence: [documentEvidence] }}
        permissions={{ ...permissions, download: false }}
        readOnly
        onView={vi.fn()}
      />
    );
    expect(
      screen.queryByRole('button', { name: /More Actions For Birth certificate/ })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Download Birth certificate' })
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'History for Birth certificate' }));
    expect(screen.getByRole('dialog', { name: /Birth certificate.*History/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Download' })).not.toBeInTheDocument();
  });

  it('shows action-only help and opens the overflow menu from its trigger', async () => {
    const user = userEvent.setup();
    renderDocumentUi(
      <DocumentTableActions
        requirement={{ ...documentSummary.requirements[0], evidence: [documentEvidence] }}
        permissions={permissions}
        onView={vi.fn()}
        onAction={vi.fn()}
      />
    );
    const view = screen.getByRole('button', { name: 'View Document For Birth certificate' });
    const more = screen.getByRole('button', { name: 'More Actions For Birth certificate' });
    await user.hover(view);
    expect(await screen.findByRole('tooltip', { name: 'View document' })).toBeVisible();
    await user.hover(more);
    expect(await screen.findByRole('tooltip', { name: 'More actions' })).toBeVisible();
    await user.click(more);
    expect(screen.getAllByRole('menuitem')).toHaveLength(1);
    expect(screen.getByRole('menuitem', { name: 'History for Birth certificate' })).toBeVisible();
    await user.keyboard('{Escape}');
    expect(more).toHaveFocus();
  });

  it('prefers right-side heading help for Student photograph history', async () => {
    renderDocumentUi(
      <DocumentTableActions
        requirement={{
          ...documentSummary.requirements[0],
          name: 'Student photograph',
          evidence: [documentEvidence],
        }}
        permissions={permissions}
        readOnly
      />
    );
    await userEvent.click(screen.getByRole('button', { name: 'History for Student photograph' }));
    await userEvent.hover(
      screen.getByRole('button', { name: 'Student photograph · History information' })
    );
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('Review uploaded versions, decisions and rejection reasons.');
    expect(tooltip.querySelector('.MuiTooltip-tooltipPlacementRight')).toBeInTheDocument();
  });
  it('opens the requirement and upload separately when evidence is missing', async () => {
    const onAction = vi.fn();
    const onView = vi.fn();
    renderDocumentUi(
      <DocumentTableActions
        requirement={documentSummary.requirements[0]}
        permissions={permissions}
        onAction={onAction}
        onView={onView}
      />
    );
    const view = screen.getByRole('button', { name: 'View Document For Birth certificate' });
    expect(view).toBeEnabled();
    await userEvent.click(view);
    expect(onView).toHaveBeenCalledOnce();
    const upload = screen.getByRole('button', { name: 'Upload document for Birth certificate' });
    expect(upload).toHaveTextContent('');
    await userEvent.click(upload);
    expect(onAction).toHaveBeenCalledExactlyOnceWith('upload');
    expect(onView).toHaveBeenCalledOnce();
  });

  it('prioritizes physical receipt as the third direct action before Download and History', async () => {
    const onRecordPhysicalReceipt = vi.fn();
    renderDocumentUi(
      <DocumentTableActions
        requirement={{
          ...documentSummary.requirements[0],
          evidence: [documentEvidence],
          canRecordPhysicalReceipt: true,
        }}
        permissions={permissions}
        onAction={vi.fn()}
        onView={vi.fn()}
        onRecordPhysicalReceipt={onRecordPhysicalReceipt}
      />
    );

    const receipt = screen.getByRole('button', { name: 'Mark physical copy received' });
    expect(receipt).toBeVisible();
    await userEvent.click(receipt);
    expect(onRecordPhysicalReceipt).toHaveBeenCalledOnce();

    await userEvent.click(
      screen.getByRole('button', { name: 'More Actions For Birth certificate' })
    );
    const menuItems = screen.getAllByRole('menuitem');
    expect(menuItems.map((item) => item.getAttribute('aria-label') || item.textContent)).toEqual([
      'Download Birth certificate',
      'History for Birth certificate',
    ]);
  });

  it('shows original collection directly and keeps waiver in overflow', async () => {
    const onAction = vi.fn();
    renderDocumentUi(
      <DocumentTableActions
        requirement={{ ...documentSummary.requirements[0], canRecordOriginal: true }}
        permissions={permissions}
        allowWaivers
        onAction={onAction}
        onView={vi.fn()}
      />
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'More Actions For Birth certificate' })
    );
    expect(screen.getByRole('menuitem', { name: 'Waive Requirement' })).toBeEnabled();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Record Physical Original' }));
    expect(onAction).toHaveBeenCalledExactlyOnceWith('original');
  });

  it('keeps viewing an uploaded file available while upload is temporarily locked', async () => {
    const onView = vi.fn();
    renderDocumentUi(
      <DocumentTableActions
        requirement={{ ...documentSummary.requirements[0], evidence: [documentEvidence] }}
        permissions={permissions}
        disabled
        onAction={vi.fn()}
        onView={onView}
      />
    );
    expect(
      screen.getByRole('button', { name: 'Upload replacement for Birth certificate' })
    ).toBeDisabled();
    await userEvent.click(
      screen.getByRole('button', { name: 'View Document For Birth certificate' })
    );
    expect(onView).toHaveBeenCalledOnce();
  });

  it.each([
    ['historical', { readOnly: true }, permissions],
    ['no upload permission', {}, { ...permissions, upload: false }],
    ['no View permission', {}, { ...permissions, view: false }],
  ])('does not offer upload when %s', (_, props, currentPermissions) => {
    renderDocumentUi(
      <DocumentTableActions
        requirement={documentSummary.requirements[0]}
        permissions={currentPermissions}
        onAction={vi.fn()}
        onView={vi.fn()}
        {...props}
      />
    );
    expect(
      screen.queryByRole('button', { name: 'Upload document for Birth certificate' })
    ).not.toBeInTheDocument();
  });

  it('does not offer collection forbidden by the requirement or waiver policy', () => {
    renderDocumentUi(
      <DocumentTableActions
        requirement={{
          ...documentSummary.requirements[0],
          canUpload: false,
          canRecordOriginal: false,
        }}
        permissions={permissions}
        allowWaivers={false}
        onAction={vi.fn()}
        onView={vi.fn()}
      />
    );
    expect(screen.queryByRole('button', { name: /Upload|More Actions/ })).not.toBeInTheDocument();
  });
});
