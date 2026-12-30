// @vitest-environment jsdom

import type { ReactNode, ComponentProps } from 'react';

import { it, vi, expect, describe } from 'vitest';
import { render } from '@testing-library/react';
import { AnnouncementStatus } from 'src/enums/communication_announcement_status_type';

import MessagePreview from './settings/Notification/SendNotification/Components/MessagePreview';
import NotificationTemplatePreview from './settings/Notification/NotificationTemplate/Components/NotificationTemplatePreview';
import SchoolWiseAnnouncementPreview from './announcement/components/SchoolWiseDetails/SchoolWiseAnnouncementPreview';

vi.mock('src/screens/hr/employee/employee-form-fields/InformationFields', () => ({
  SectionCard: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const richText = '<p><strong>School update</strong></p><img alt="unsupported image">';

describe('communication rich text previews', () => {
  it('keeps supported formatting and removes unsupported HTML from a template preview', () => {
    const values = {
      templateName: 'Update',
      message: richText,
    } as ComponentProps<typeof NotificationTemplatePreview>['values'];

    const { container } = render(<NotificationTemplatePreview values={values} />);
    expect(container.querySelector('strong')).toHaveTextContent('School update');
    expect(container.querySelector('img')).toBeNull();
  });

  it('sanitizes the selected template in the send-message preview', () => {
    const formik = {
      values: { selectedTemplate: { message: richText } },
    } as ComponentProps<typeof MessagePreview>['formik'];

    const { container } = render(<MessagePreview formik={formik} />);
    expect(container.querySelector('strong')).toHaveTextContent('School update');
    expect(container.querySelector('img')).toBeNull();
  });

  it('sanitizes announcement preview content while retaining safe formatting', () => {
    const formikValues: ComponentProps<typeof SchoolWiseAnnouncementPreview>['formikValues'] = {
      id: 'announcement-preview',
      title: 'Update',
      description: richText,
      audience: [],
      startDate: null,
      endDate: null,
      createdBy: 'Test user',
      createdOn: null,
      status: AnnouncementStatus.Draft,
      type: [],
      duration: '',
      attachment: null,
      link: '',
      notification_preferences: [],
      isAllowAcknoledgement: false,
    };

    const { container } = render(<SchoolWiseAnnouncementPreview formikValues={formikValues} />);
    expect(container.querySelector('strong')).toHaveTextContent('School update');
    expect(container.querySelector('img')).toBeNull();
  });
});
