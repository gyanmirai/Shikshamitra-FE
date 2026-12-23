'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AttendanceUploadPreview } from 'src/redux/hr/attendanceApi';

import { useMemo, useState } from 'react';
import { Label } from 'src/components/label';
import { hrPaths } from 'src/constants/hr-menus';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Card, Button, Typography } from '@mui/material';
import { AttendanceImportUpload } from 'src/screens/hr/biometricAttendance/attendance-import-upload';
import { useDownloadAttendanceTemplateMutation } from 'src/redux/hr/attendanceApi';

const BiometricIntegrationScreen = () => {
  const isDownLoadingTemplate = useBoolean();
  const [importResults, setImportResults] = useState<AttendanceUploadPreview>();

  const [downloadAttendanceTemplate] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDownloadAttendanceTemplateMutation,
  });

  const handleDownloadTemplate = async () => {
    try {
      isDownLoadingTemplate.onTrue();
      const blob: Blob = await downloadAttendanceTemplate({}).unwrap();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Employee_import_attendance.xlsx';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download attendance template:', error);
      shikshaMitraToast.error({
        message: 'Failed to download template. Please try again.',
      });
    } finally {
      isDownLoadingTemplate.onFalse();
    }
  };

  const columns: IColumn[] = useMemo(
    () => [
      { id: 'rowNumber', filterType: 'number', label: 'Row', minWidth: '4vw', align: 'left' },
      { id: 'employeeName', label: 'Name', minWidth: '12vw', align: 'left', sticky: true },
      { id: 'employeeCode', label: 'Staff Code', align: 'left', minWidth: '10vw' },
      { id: 'attendanceDate', filterType: 'date', label: 'Date', align: 'left', minWidth: '8vw' },
      { id: 'timeIn', label: 'In-Time', align: 'left', minWidth: '6vw' },
      { id: 'timeOut', label: 'Out-Time', align: 'left', minWidth: '6vw' },
      {
        id: 'status',
        filterType: 'enum',
        enumOptions: ['Present', 'Absent', 'HalfDay', 'Pending'].map((value) => ({
          value,
          label: value === 'HalfDay' ? 'Half day' : value,
        })),
        label: 'Status',
        align: 'left',
        minWidth: '6vw',
        render(value) {
          return (
            <Label
              color={value === 'Present' ? 'success' : value === 'Absent' ? 'error' : 'warning'}
            >
              {value}
            </Label>
          );
        },
      },
      { id: 'remarks', label: 'Remarks', align: 'left', minWidth: '10vw' },
      {
        id: 'errors',
        label: 'Errors',
        align: 'left',
        minWidth: '3vw',
        render(value) {
          return value?.length > 0 ? (
            <CustomTooltip title={value.join(', ')}>
              <Iconify icon="material-symbols:error-outline" color="error.main" />
            </CustomTooltip>
          ) : (
            '-'
          );
        },
      },
      {
        id: 'warnings',
        label: 'Warnings',
        align: 'left',
        minWidth: '3vw',
        render(value) {
          return value?.length > 0 ? (
            <CustomTooltip title={value.join(', ')}>
              <Iconify icon="material-symbols:warning-outline" color="warning.main" />
            </CustomTooltip>
          ) : (
            '-'
          );
        },
      },
    ],
    []
  );
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <CustomBreadcrumbs
        heading="Import Attendance"
        description="Download the sample file and upload attendance records for review."
        links={[
          { name: 'Attendance Management', href: hrPaths.attendance.dashboard },
          { name: 'Import Attendance' },
        ]}
      />

      <Card
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          p: 1,
          flexWrap: 'wrap',
          mb: 1,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Button
            loading={isDownLoadingTemplate.value}
            variant="outlined"
            size="small"
            startIcon={<Iconify icon="eva:download-fill" />}
            onClick={handleDownloadTemplate}
          >
            Download sample file
          </Button>

          <AttendanceImportUpload
            disabled={isDownLoadingTemplate.value}
            onImported={setImportResults}
          />
        </Box>
      </Card>

      {importResults && (
        <Card sx={{ p: 2, mb: 1, display: 'flex', gap: 3, bgcolor: 'background.neutral' }}>
          <Box>
            <Typography variant="overline" color="success.main">
              Valid Rows
            </Typography>
            <Typography variant="h6">{importResults.summary.validRows}</Typography>
          </Box>
          <Box>
            <Typography variant="overline" color="error.main">
              Invalid Rows
            </Typography>
            <Typography variant="h6">{importResults.summary.invalidRows}</Typography>
          </Box>
          <Box>
            <Typography variant="overline" color="info.main">
              New Records
            </Typography>
            <Typography variant="h6">{importResults.summary.createCount}</Typography>
          </Box>
          <Box>
            <Typography variant="overline" color="warning.main">
              Replaced Records
            </Typography>
            <Typography variant="h6">{importResults.summary.replaceCount}</Typography>
          </Box>
        </Card>
      )}

      <CustomizableTable
        noDataText={
          importResults
            ? 'No attendance rows found.'
            : 'Upload an attendance file to preview records.'
        }
        wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
        tableContainerProps={{ sx: { height: 1 } }}
        tableId="biometric-integration-table"
        tableTitle="Biometric attendance preview"
        columns={columns}
        data={importResults?.rows || []}
      />
    </Box>
  );
};

export default BiometricIntegrationScreen;
