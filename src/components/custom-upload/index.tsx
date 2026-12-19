import type { BoxProps } from '@mui/material';
import type { ReactNode, DragEvent, ChangeEvent } from 'react';

import React, { useState, useEffect } from 'react';
import { Close } from '@mui/icons-material';
import { GlobalIcons } from 'src/utils/icons';
import { useBoolean } from 'src/hooks/use-boolean';
import { getCachedAuthSession } from 'src/redux/session-cache';
import {
  Box,
  Card,
  Stack,
  Button,
  Dialog,
  Tooltip,
  Typography,
  IconButton,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
} from '@mui/material';

import { Iconify } from '../iconify';
import { shikshaMitraToast } from '../toast';
import CustomTooltip from '../custom-tooltip';
import { FileThumbnail } from '../file-thumbnail';
import { fetchProtectedPreview } from '../preview-document/fetch-protected-preview';

const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'application/pdf'];

export interface FileData {
  filePath: string | undefined;
  name: string;
  size?: number;
  type?: string;
  url?: string;
  base64?: string;
}

interface FileUploaderProps<T extends boolean = true> {
  primaryText?: string;
  secondaryText?: string;
  onChange: T extends true
    ? (files: (File | FileData)[]) => void
    : (files: File | FileData) => void;
  onPreview?: (file: File | FileData) => void;
  loadFile?: (file: FileData, signal?: AbortSignal) => Promise<Blob>;
  validateFile?: (file: File) => string | undefined;
  onReject?: (message: string) => void;
  showRejectionToast?: boolean;
  formatFileSize?: (bytes: number) => string;
  error?: string;
  multiple?: T;
  value?: T extends true ? (File | FileData)[] : File | FileData;
  propertyPr?: string;
  showVisibleDocumentCount?: number;
  parentsProps?: BoxProps;
  dragProps?: BoxProps;
  isLoading?: boolean;
  loading?: boolean;
  disabled?: boolean;
  hideDropzone?: boolean;
  readOnly?: boolean;
  accept?: string;
  maxFileSizeMb?: number;
  showPreview?: boolean;
  renderFileDetails?: (file: File | FileData) => ReactNode;
}

const getAbsoluteFileUrl = (url: string) => {
  if (!url) return '';
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('blob:') ||
    url.startsWith('data:')
  ) {
    return url;
  }

  const apiRoot = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

  // If the url is already prefixed with /api/files/ or api/files/
  if (url.includes('/api/files/')) {
    if (url.startsWith('/')) {
      return `${apiRoot}${url}`;
    }
    return `${apiRoot}/${url}`;
  }

  const cleanFilename = url.startsWith('/') ? url.slice(1) : url;

  if (cleanFilename.startsWith('api/')) {
    return `${apiRoot}/${cleanFilename}`;
  }
  return `${apiRoot}/api/files/${encodeURIComponent(cleanFilename)}`;
};

const getFileNameFromUrl = (file: string | File): string => {
  if (!file) return '';
  if (file instanceof File) return file.name;
  const parts = file.split('/');
  const nameWithGuid = parts[parts.length - 1];
  const guidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/i;
  return nameWithGuid.replace(guidPattern, '');
};

const getFileType = (fileUrl: string): string => {
  const urlWithoutQuery = fileUrl.split('?')[0];
  const extension = urlWithoutQuery.split('.').pop()?.toLowerCase();
  if (extension === 'pdf') {
    return 'application/pdf';
  }
  if (['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp'].includes(extension || '')) {
    return `image/${extension === 'jpg' ? 'jpeg' : extension}`;
  }
  return '';
};

const isStoredApiFile = (url: string) => {
  try {
    const origin = window.location.origin;
    const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_URL || origin, origin).origin;
    const fileUrl = new URL(url, origin);
    return fileUrl.origin === apiOrigin && fileUrl.pathname.startsWith('/api/files/');
  } catch {
    return false;
  }
};

const getAuthenticatedDownloadOptions = async (url: string): Promise<RequestInit> => {
  const apiRoot = process.env.NEXT_PUBLIC_API_URL || '';
  const isApiFileUrl = !!apiRoot && url.startsWith(`${apiRoot}/api/`);

  if (!isApiFileUrl) {
    return {};
  }

  const session = await getCachedAuthSession();
  const headers = new Headers();

  if (session?.accessToken) {
    headers.set('Authorization', `Bearer ${session.accessToken}`);
  }

  return {
    credentials: 'include',
    headers,
  };
};

const normalizeFile = (file: any): File | FileData => {
  if (typeof file === 'string') {
    const absoluteUrl = getAbsoluteFileUrl(file);
    return {
      url: absoluteUrl,
      filePath: absoluteUrl,
      name: getFileNameFromUrl(file),
      size: undefined,
      type: getFileType(file),
    };
  }

  if (file && typeof file === 'object' && !(file instanceof File)) {
    return {
      ...file,
      url: file.url ? getAbsoluteFileUrl(file.url) : file.url,
      filePath: file.filePath ? getAbsoluteFileUrl(file.filePath) : file.filePath,
    };
  }

  return file;
};

const FileUploader = <T extends boolean = true>({
  primaryText = 'Upload Files',
  secondaryText = '',
  onChange,
  onPreview,
  loadFile,
  validateFile,
  onReject,
  showRejectionToast = true,
  formatFileSize = (bytes) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`,
  error,
  multiple = true as T,
  value,
  propertyPr,
  showVisibleDocumentCount = 3,
  parentsProps = {},
  dragProps = {},
  isLoading = false,
  loading = false,
  disabled = false,
  hideDropzone = false,
  readOnly = false,
  accept,
  maxFileSizeMb = 5,
  showPreview = true,
  renderFileDetails,
}: FileUploaderProps<T>) => {
  const { sx: parentSx = {}, ...remainingProps } = parentsProps;
  const { sx = {}, ...dragRemainingProps } = dragProps;
  const isUploading = Boolean(isLoading || loading);
  const isDisabled = isUploading || disabled;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const viewDialog = useBoolean();
  const [previewFile, setPreviewFile] = useState<File | FileData | null>(null);
  const [preview, setPreview] = useState<{ url: string; type: string } | null>(null);
  const [previewError, setPreviewError] = useState(false);
  const [showAllDialog, setShowAllDialog] = useState<boolean>(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const errorId = React.useId();

  useEffect(() => {
    if (!previewFile) return undefined;

    const controller = new AbortController();
    let objectUrl: string | undefined;
    const load = async () => {
      try {
        const source =
          previewFile instanceof File
            ? ''
            : previewFile.base64 || previewFile.url || previewFile.filePath;
        let content: Blob | null = null;
        if (previewFile instanceof File) {
          content = previewFile;
        } else if (loadFile) {
          content = await loadFile(previewFile, controller.signal);
        } else if (!source) {
          throw new Error('Missing file URL');
        } else if (isStoredApiFile(source)) {
          content = await fetchProtectedPreview(source, controller.signal);
        }
        if (controller.signal.aborted) return;
        if (content) objectUrl = URL.createObjectURL(content);
        const url = objectUrl || source || '';
        const type = content?.type || previewFile.type || getFileType(previewFile.name);
        setPreview({ url, type });
      } catch {
        if (!controller.signal.aborted) setPreviewError(true);
      }
    };
    load();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [previewFile, loadFile]);

  /**
   * Memoization Justification:
   * Normalizes stored blob identifiers into display/download objects.
   * Prevents rebuilding file card values on every uploader render.
   */
  const normalizedValue = React.useMemo(() => {
    if (!value) return value;
    if (Array.isArray(value)) {
      return value.map(normalizeFile);
    }
    return normalizeFile(value);
  }, [value]);

  const handlePreview = (file: File | FileData) => {
    if (onPreview) {
      onPreview(file);
    } else {
      setPreview(null);
      setPreviewError(false);
      setPreviewFile(file);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (isDisabled) return;
    const dropped = Array.from(e.dataTransfer.files);
    handleFiles(multiple ? (dropped as any) : (dropped[0] as File));
  };

  const handleFiles = (newFile: T extends true ? File[] | FileData[] : File | FileData) => {
    const maxSizeInBytes = maxFileSizeMb * 1024 * 1024;
    const sizeError = `File exceeds the ${maxFileSizeMb} MB size limit.`;

    if (multiple) {
      const existingFiles = (value || []) as (File | FileData)[];
      const newFiles = Array.isArray(newFile) ? newFile : [newFile];
      let oversized = false;
      let validationError: string | undefined;
      const filteredFiles = newFiles.filter((file: File | FileData) => {
        const size = file instanceof File ? file.size : (file?.size ?? 0);
        if (size > maxSizeInBytes) {
          oversized = true;
          return false;
        }
        if (file instanceof File) {
          const message = validateFile
            ? validateFile(file)
            : allowedTypes.includes(file.type)
              ? undefined
              : 'Select a PDF, JPG, JPEG or PNG file.';
          validationError ??= message;
          return !message;
        }
        if (file.type) return allowedTypes.includes(file.type);
        if (file.base64) {
          const mimeType = file.base64.split(';')[0].split(':')[1];
          return allowedTypes.includes(mimeType);
        }
        return true;
      });
      const updatedFiles = [...existingFiles, ...filteredFiles];
      onChange(updatedFiles as any);
      if (oversized) {
        if (showRejectionToast) shikshaMitraToast.error({ message: sizeError });
        onReject?.(sizeError);
      } else if (validationError) {
        onReject?.(validationError);
      }
    } else {
      let size = 0;

      if (newFile instanceof File) {
        // eslint-disable-next-line prefer-destructuring
        size = newFile.size;
      } else if (typeof newFile === 'object' && 'size' in newFile) {
        size = (newFile as FileData).size ?? 0;
      }

      if (size > maxSizeInBytes) {
        if (showRejectionToast) shikshaMitraToast.error({ message: sizeError });
        onReject?.(sizeError);
        return;
      }
      const validationError = newFile instanceof File ? validateFile?.(newFile) : undefined;
      if (validationError) {
        onReject?.(validationError);
        return;
      }
      onChange(newFile as any);
    }
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    if (isDisabled) return;
    if (e.target.files?.length) {
      handleFiles(multiple ? (Array.from(e.target.files) as any) : e.target.files[0]);
      // Permit selecting the same file again after removal, rejection, or a failed upload.
      e.target.value = '';
    }
  };

  const downloadFile = async (file: File | FileData) => {
    const resolve = !(file instanceof File) && loadFile ? () => loadFile(file) : undefined;
    let url: string;
    if (file instanceof File) {
      url = URL.createObjectURL(file);
    } else if (file.base64) {
      url = file.base64;
    } else if (file.url || file.filePath) {
      url = file.url || file.filePath || '';
    } else if (resolve) {
      url = '';
    } else {
      console.error('Invalid file format for download');
      return;
    }

    const protectedFile = isStoredApiFile(url);
    try {
      if (!resolve && (url.startsWith('blob:') || url.startsWith('data:'))) {
        const a = document.createElement('a');
        a.href = url;
        a.download = file.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } else {
        let blob: Blob;
        if (resolve) {
          blob = await resolve();
        } else if (protectedFile) {
          blob = await fetchProtectedPreview(url, new AbortController().signal);
        } else {
          const response = await fetch(url, await getAuthenticatedDownloadOptions(url));
          if (!response.ok) throw new Error('Network response was not ok');
          blob = await response.blob();
        }
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = file.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      }
    } catch (err) {
      if (resolve || protectedFile) {
        shikshaMitraToast.error({ message: 'The file could not be downloaded.' });
      } else {
        console.warn('Failed to download file via fetch, opening in new tab as fallback:', err);
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } finally {
      if (file instanceof File) window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  const removeFile = (index: number) => {
    if (isDisabled) return;
    if (Array.isArray(value)) {
      const newFiles = value.filter((_, i) => i !== index);
      onChange(newFiles as any);
    } else {
      onChange(null as any);
    }
  };

  const renderFileCard = (file: any, i: number) => (
    <Card
      key={i}
      variant="outlined"
      sx={{
        p: 1,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        position: 'relative',
        overflow: 'visible',
      }}
    >
      {/* <IconButton
        size="small"
        onClick={() => removeFile(i)}
        sx={{
          position: 'absolute',
          right: -7,
          top: -7,
          zIndex: 2,
          p: '1px',
          background: (theme) => theme.vars.palette.grey[200],
        }}
      >
        <Close sx={{ width: 16, height: 16 }} />
      </IconButton> */}

      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <FileThumbnail
          file={file instanceof File ? file : file?.url || file?.filePath || file?.name || ''}
          sx={{ height: 25, width: 25 }}
        />
        <Box sx={{ ml: 1.5, flex: 1, minWidth: 0 }}>
          <Tooltip title={file.name}>
            <Typography
              variant="body2"
              sx={{
                display: '-webkit-box',
                WebkitBoxOrient: 'vertical',
                WebkitLineClamp: 1,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {file.name}
            </Typography>
          </Tooltip>
          <Typography variant="caption" color="text.secondary">
            {file.size ? formatFileSize(file.size) : 'Unknown size'}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          {showPreview && (
            <CustomTooltip title="Preview">
              <IconButton
                size="small"
                aria-label={`Preview ${file.name}`}
                onClick={() => handlePreview(file)}
                disabled={isDisabled}
              >
                <Iconify icon={GlobalIcons.eye} sx={{ width: 16, height: 16 }} />
              </IconButton>
            </CustomTooltip>
          )}
          <CustomTooltip title="Download">
            <IconButton
              size="small"
              aria-label={`Download ${file.name}`}
              onClick={() => downloadFile(file)}
              disabled={isDisabled}
            >
              <Iconify icon={GlobalIcons.download} sx={{ width: 16, height: 16 }} />
            </IconButton>
          </CustomTooltip>
          {!readOnly && (
            <CustomTooltip title="Remove">
              <IconButton
                size="small"
                aria-label={`Remove ${file.name}`}
                onClick={() => removeFile(i)}
                disabled={isDisabled}
                sx={{ color: 'error.main' }}
              >
                <Iconify icon={GlobalIcons.delete} sx={{ width: 16, height: 16 }} />
              </IconButton>
            </CustomTooltip>
          )}
        </Box>
      </Box>
      {renderFileDetails?.(file)}
    </Card>
  );

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const hasFiles = Array.isArray(value) ? value.length > 0 : !!value;

  return (
    <Box sx={{ height: '100%', ...parentSx }} {...remainingProps}>
      {!hideDropzone && !readOnly && (
        <Box
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          role="button"
          tabIndex={isDisabled ? -1 : 0}
          aria-label={primaryText}
          aria-disabled={isDisabled}
          aria-busy={isUploading}
          sx={{
            border: (theme) =>
              `1px dashed ${error ? theme.palette.error.main : theme.vars.palette.grey[400]}`,
            padding: value && (Array.isArray(value) ? value.length > 0 : value) ? 1 : 2,
            borderRadius: 2,
            textAlign:
              value && (Array.isArray(value) ? value.length > 0 : value) ? 'left' : 'center',
            cursor: isDisabled ? 'default' : 'pointer',
            backgroundColor: error ? 'error.lighter' : 'transparent',
            transition: 'all 0.3s ease-in-out',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 2,
            opacity: isUploading ? 0.75 : 1,
            pointerEvents: isDisabled ? 'none' : 'auto',
            height: value && (Array.isArray(value) ? value.length > 0 : value) ? 'auto' : '150px',
            ...sx,
          }}
          onClick={() => {
            if (!isDisabled) {
              fileInputRef.current?.click();
            }
          }}
          onKeyDown={(event) => {
            if (!isDisabled && (event.key === 'Enter' || event.key === ' ')) {
              event.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          {...dragRemainingProps}
          aria-describedby={
            [dragRemainingProps['aria-describedby'], error ? errorId : undefined]
              .filter(Boolean)
              .join(' ') || undefined
          }
        >
          {isUploading ? (
            <>
              <CircularProgress
                aria-label="Uploading document"
                size={value && (Array.isArray(value) ? value.length > 0 : value) ? 22 : 28}
                sx={{ color: 'primary.main' }}
              />
              <Typography
                role="status"
                variant="body2"
                color="text.secondary"
                sx={{ fontWeight: 500 }}
              >
                Uploading document...
              </Typography>
            </>
          ) : (
            <>
              <Iconify
                icon="eva:cloud-upload-fill"
                width={value && (Array.isArray(value) ? value.length > 0 : value) ? 24 : 28}
                sx={{
                  color: error ? 'error.main' : 'default.main',
                  transition: 'all 0.3s ease-in-out',
                  borderRadius: 1,
                }}
              />
              {(!value || (Array.isArray(value) && value.length === 0)) && (
                <Stack spacing={1}>
                  <Typography variant="body2">{primaryText}</Typography>
                  {secondaryText && (
                    <Typography color={error ? 'error' : 'text.secondary'} variant="caption">
                      {secondaryText}
                    </Typography>
                  )}
                  {propertyPr && (
                    <Typography color="text.secondary" variant="caption">
                      {propertyPr}
                    </Typography>
                  )}
                </Stack>
              )}
            </>
          )}

          <input
            ref={fileInputRef}
            type="file"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            accept={accept || allowedTypes.join(',')}
            multiple={multiple}
            hidden
            disabled={isDisabled}
            onChange={handleFileInput}
          />
        </Box>
      )}
      {(Array.isArray(normalizedValue) ? normalizedValue.length > 0 : normalizedValue) && (
        <Stack spacing={1} mt={readOnly || hideDropzone ? 0 : 2}>
          {Array.isArray(normalizedValue) &&
            normalizedValue.slice(0, showVisibleDocumentCount).map(renderFileCard)}

          {Array.isArray(normalizedValue) && normalizedValue.length > showVisibleDocumentCount && (
            <Button variant="outlined" onClick={() => setShowAllDialog(true)}>
              View All Files ({normalizedValue.length})
            </Button>
          )}
          {!Array.isArray(normalizedValue) && normalizedValue && renderFileCard(normalizedValue, 0)}
        </Stack>
      )}

      {error && (
        <Typography
          id={errorId}
          role="alert"
          color="error"
          variant="caption"
          sx={{ mt: 1, display: 'block' }}
        >
          {error}
        </Typography>
      )}

      <Dialog open={!!previewFile} onClose={() => setPreviewFile(null)} maxWidth="md" fullWidth>
        <DialogTitle>
          {previewFile?.name}
          <IconButton
            onClick={() => setPreviewFile(null)}
            aria-label="Close file preview"
            sx={{ position: 'absolute', right: 8, top: 8 }}
          >
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {previewError ? (
            <Typography role="alert" color="error">
              Unable to load the file preview.
            </Typography>
          ) : !preview ? (
            <CircularProgress size={24} aria-label="Loading file preview" />
          ) : preview.type.startsWith('image/') ? (
            <img
              src={preview.url}
              alt={previewFile?.name}
              style={{ width: '100%', objectFit: 'cover' }}
              onError={() => setPreviewError(true)}
            />
          ) : preview.type === 'application/pdf' ? (
            <embed src={preview.url} type="application/pdf" width="100%" height="600px" />
          ) : (
            <Typography>Use Download to open this file.</Typography>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showAllDialog} onClose={() => setShowAllDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          All Uploaded Files
          <IconButton
            onClick={() => setShowAllDialog(false)}
            sx={{ position: 'absolute', right: 8, top: 8 }}
          >
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            {Array.isArray(normalizedValue) && normalizedValue.map(renderFileCard)}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            onClick={() => {
              setShowAllDialog(false);
            }}
            variant="outlined"
            size="small"
          >
            Cancel
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default FileUploader;
