import type { ThreeDotsActionContext } from 'src/components/three-dots-actions/types';

export type AcademicRowAction<Row> = {
  popover: Pick<ThreeDotsActionContext['popover'], 'onClose'>;
  row: Row;
};
