import type { ReactNode } from 'react';
import type { FormikProps } from 'formik';

import { useId, useCallback } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Tooltip, IconButton, Typography } from '@mui/material';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import StudentIdentityCard from 'src/screens/student/components/student-identity-card';
import { useLazyGetTransportMemberCandidatesQuery } from 'src/redux/transport/vehicle-management/member-manage-api';

import type { RequestValues } from '../request-workflow';
import type { ITransportApplicationPayload } from '../type';

const minimumSearchLength = 2;

function memberMetadata(member: ITransportApplicationPayload) {
  if (member.memberType === 1)
    return ['Employee', member.role !== 'Employee' && member.role, member.grNo]
      .filter(Boolean)
      .join(' · ');

  const grNo = member.grNumber?.trim() || member.grNo?.trim();
  const applicationNumber = member.applicationNumber?.trim();
  const identifier = grNo
    ? `GR no. ${grNo}`
    : applicationNumber && `Application no. ${applicationNumber}`;
  const standardName = member.standardName?.trim();
  const standard =
    standardName && member.standardIsIntended ? `${standardName} (intended)` : standardName;
  const academics = [member.boardName, member.mediumName, standard]
    .map((name) => name?.trim())
    .filter(Boolean)
    .join(' / ');
  return [identifier, academics].filter(Boolean).join(' · ') || 'Student';
}

export function RequestMemberSelection({
  academicMediumId,
  formik,
  canChangeMember,
  status,
}: {
  academicMediumId: string;
  formik: FormikProps<RequestValues>;
  canChangeMember: boolean;
  status?: ReactNode;
}) {
  const searchId = useId();
  const [searchMembers] = useLazyGetTransportMemberCandidatesQuery();
  const { member } = formik.values;
  const error = formik.touched.member && formik.errors.member;
  const fetchOptions = useCallback(
    async (search: string, pageNumber: number) => {
      const query = search.trim();
      if (query.length < minimumSearchLength) return { data: [], hasMore: false };
      const pageSize = 15;
      const result = await searchMembers(
        {
          academicMediumId,
          memberType: 0,
          search: query,
          pageNumber,
          pageSize,
          excludeExisting: true,
        },
        true
      ).unwrap();
      return {
        data: result.data as ITransportApplicationPayload[],
        hasMore: pageNumber * pageSize < result.totalCount,
      };
    },
    [academicMediumId, searchMembers]
  );

  return (
    <FormSectionCard
      title={canChangeMember ? 'Select Student' : 'Member'}
      icon={GlobalIcons.admissionStudent}
      sx={{ width: 1 }}
    >
      {canChangeMember && (
        <ShakingTextField error={Boolean(error)}>
          <PaginatedSearchSelect<ITransportApplicationPayload>
            id={searchId}
            label="Search student"
            placeholder="Search by name or GR no."
            name="member"
            size="small"
            fullWidth
            required
            minChars={minimumSearchLength}
            openOnFocus
            clearSearchOnOpen
            searchOnValueReset={false}
            forcePopupIcon={false}
            value={null}
            error={Boolean(error)}
            helperText={error ? String(error) : undefined}
            fetchOptions={fetchOptions}
            getOptionKey={(option) => option.sourceId ?? option.selectedStudent}
            getOptionLabel={(option) => option.name}
            isOptionEqualToValue={(option, selected) =>
              (option.sourceId ?? option.selectedStudent) ===
              (selected.sourceId ?? selected.selectedStudent)
            }
            onChange={(_, next) => {
              if (next) {
                formik.setFieldValue('member', next, false);
                formik.setFieldError('member', undefined);
              }
            }}
            renderOption={({ key, ...props }, option) => (
              <li key={key} {...props}>
                <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  <Typography variant="body2">{option.name}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {memberMetadata(option)}
                  </Typography>
                </Box>
              </li>
            )}
          />
        </ShakingTextField>
      )}
      {member && (
        <StudentIdentityCard
          name={member.name}
          studentId={member.studentId}
          hasPhoto={Boolean(member.photoUrl || member.avatarUrl)}
          ariaLabel="Selected member"
          metadata={memberMetadata(member)}
          titleAction={
            canChangeMember && (
              <Tooltip title="Change student">
                <IconButton
                  type="button"
                  color="inherit"
                  size="small"
                  aria-label="Change student"
                  sx={{ width: { xs: 44, sm: 32 }, height: { xs: 44, sm: 32 } }}
                  onClick={() => document.getElementById(searchId)?.focus()}
                >
                  <Iconify icon={GlobalIcons.edit} width={18} />
                </IconButton>
              </Tooltip>
            )
          }
          actions={canChangeMember ? undefined : status}
        />
      )}
    </FormSectionCard>
  );
}
