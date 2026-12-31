import type { Dayjs } from 'dayjs';

export interface HolidayTypeOption {
  id: string;
  name: string;
  isDefault?: boolean;
}

export interface IHoliday {
  id: string;
  holidayName: string; // Holiday Name (e.g., Independence Day 2025)
  holidayTypeId: string;
  holidayType?: HolidayTypeOption;
  startDate: Dayjs | string | null; // Start Date
  endDate: Dayjs | string | null; // End Date
  description: string; // Description / Message Body
  attachment?:
    File | { name: string; url?: string; base64?: string; size?: number; type?: string } | null; // File Uploads (circular, poster, pdf, etc.)
  attachments?: string | null;
  audience: string[];
  audienceIds?: string[];
  createdBy: string;
  createdOn: Dayjs | string | null;
  status: number; // Draft / Published / Archived
}

export interface IHolidayTableProps {
  setOpen: (value: boolean) => void;
  data: IHoliday[];
  onEdit: (holiday: IHoliday) => void;
  onDelete: (holiday: IHoliday) => void;
  onPublish: (holiday: IHoliday) => void;
  isLoading: boolean;
}

export interface IHolidayFormProps {
  initialValues: IHoliday | null;
  onClose: (e: unknown, isSubmit: boolean) => void;
  isEdit?: boolean;
}
