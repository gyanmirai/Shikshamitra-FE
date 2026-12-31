export interface IResourceType {
  id: number;
  name: string;
}

export interface ILearningResourceTypeFormProps {
  data?: IResourceType | null;
  onClose: (e: unknown, isSubmit: boolean) => void;
  isEdit?: boolean;
}
