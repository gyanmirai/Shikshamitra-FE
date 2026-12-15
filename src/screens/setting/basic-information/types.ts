export type TenantRecord = {
  id: string;
  name?: string;
  concurrencyStamp?: string;
  adminEmailAddress?: string;
  extraProperties?: {
    InstituteName?: string;
    Email?: string;
    Logo?: string[];
    Banner?: string[];
    PrincipleSign?: string[];
    Address1?: string;
    Address2?: string;
    Address3?: string;
    City?: string;
    State?: string | { name: string; isoCode?: string };
    Country?: string | { name: string; isoCode?: string };
    PostalCode?: string;
    ContactNumber?: string;
  };
};

export type BasicInformationFormProps = {
  editData?: TenantRecord | null;
  handleClose?: () => void;
  canSubmit?: boolean;
  canViewSchoolIdentity?: boolean;
};
