import type { LearningResourceDto } from 'src/redux/academicAPI/CurriculumManagementApi/LearningResourcesApi/learning-resources-api';

import { vi, it, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';
import {
  LearningResourceStatus,
  LearningResourceVisibility,
} from 'src/redux/academicAPI/CurriculumManagementApi/LearningResourcesApi/learning-resources-api';

import HierarchyTree from './treeStrcutre';

vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));
vi.mock('@mui/x-tree-view/TreeItem', () => ({
  TreeItem: ({ label, children }: { label: React.ReactNode; children?: React.ReactNode }) => (
    <div>{label}{children}</div>
  ),
}));
vi.mock('@mui/x-tree-view/SimpleTreeView', () => ({
  SimpleTreeView: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));

it('requires submission before publication and hides author review and unauthorized actions', () => {
  const resource: LearningResourceDto = {
    id: 'resource',
    standardId: 'class',
    standardName: 'Class 5',
    subjectId: 'subject',
    subjectName: 'Mathematics',
    chapterId: 'chapter',
    chapterName: 'Fractions',
    resourceTitle: 'Worksheet',
    resourceType: 'Document',
    blobName: 'worksheet.pdf',
    fileName: 'worksheet.pdf',
    contentType: 'application/pdf',
    size: 100,
    status: LearningResourceStatus.Draft,
    visibility: LearningResourceVisibility.Students,
    creatorId: 'author',
  };
  const props = {
    canArchive: false,
    onEdit: vi.fn(),
    onArchive: vi.fn(),
    onPublish: vi.fn(),
    onSubmitForReview: vi.fn(),
  };
  const theme = createTheme(defaultSettings);
  const view = (record: LearningResourceDto, user: string, canAdd = true) => (
    <ThemeProvider theme={theme}>
      <HierarchyTree {...props} resources={[record]} currentUserId={user} canAdd={canAdd} />
    </ThemeProvider>
  );
  const { rerender } = render(view(resource, 'author'));
  fireEvent.click(screen.getByRole('button', { name: 'Submit Worksheet for review' }));
  expect(props.onSubmitForReview).toHaveBeenCalledWith(resource);
  expect(screen.queryByRole('button', { name: 'Publish Worksheet' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Archive Worksheet' })).not.toBeInTheDocument();

  const submitted = { ...resource, status: LearningResourceStatus.Submitted, submittedBy: 'author' };
  rerender(view(submitted, 'author'));
  expect(screen.queryByRole('button', { name: 'Publish Worksheet' })).not.toBeInTheDocument();
  rerender(view(submitted, 'reviewer', false));
  expect(screen.queryByRole('button', { name: 'Publish Worksheet' })).not.toBeInTheDocument();
  rerender(view(submitted, 'reviewer'));
  fireEvent.click(screen.getByRole('button', { name: 'Publish Worksheet' }));
  expect(props.onPublish).toHaveBeenCalledWith(submitted);
});
