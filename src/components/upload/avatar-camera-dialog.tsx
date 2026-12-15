import type { MouseEvent } from 'react';

import Webcam from 'react-webcam';
import { useRef, useState } from 'react';
import { Box, Alert, Stack, Button, Skeleton, Typography, DialogActions } from '@mui/material';

import { Iconify } from '../iconify';
import CustomDialog, { DialogScrollContent } from '../customDialog';

const preferredCamera: MediaTrackConstraints = { facingMode: { ideal: 'environment' } };
const cameraSelectionErrors = new Set([
  'AbortError',
  'DevicesNotFoundError',
  'NotFoundError',
  'NotReadableError',
  'OverconstrainedError',
  'TrackStartError',
]);

function getCameraBlockReason() {
  if (!window.isSecureContext)
    return 'Open the HTTPS version of this inquiry link to use the camera preview.';

  const { featurePolicy } = document as Document & {
    featurePolicy?: { allowsFeature: (name: string) => boolean };
  };
  if (featurePolicy?.allowsFeature('camera') === false)
    return 'Camera access is blocked on this page. Open the inquiry link directly in your browser.';

  if (!navigator.mediaDevices?.getUserMedia)
    return 'This browser cannot show a camera preview. Use your device camera or select from your gallery.';

  return '';
}

function getCameraErrorMessage(name?: string) {
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Camera access was denied. Allow camera access in your browser settings, then retry.';
    case 'SecurityError':
      return 'Camera access is blocked on this page. Open the inquiry link directly in your browser.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return 'No camera was found. Check that your camera is connected or choose another photo option.';
    case 'AbortError':
    case 'NotReadableError':
    case 'TrackStartError':
      return 'The camera may be in use. Close other apps using the camera, then retry.';
    default:
      return 'The camera preview could not start. Try again or choose another photo option.';
  }
}

type Props = {
  onClose: () => void;
  onCapture: (image: string, event: Event) => void;
  onDeviceCamera: () => void;
  onGallery: () => void;
};

export function AvatarCameraDialog({ onClose, onCapture, onDeviceCamera, onGallery }: Props) {
  const webcam = useRef<Webcam>(null);
  const [useAnyCamera, setUseAnyCamera] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const unavailable = getCameraBlockReason();
  const message = unavailable || error;

  const handleMediaError = (failure: string | DOMException) => {
    const name = typeof failure === 'string' ? undefined : failure?.name;
    setReady(false);
    if (!useAnyCamera && name && cameraSelectionErrors.has(name)) {
      setUseAnyCamera(true);
      return;
    }
    setError(getCameraErrorMessage(name));
  };

  const retry = () => {
    setReady(false);
    setUseAnyCamera(false);
    setError('');
  };

  const capture = (event: MouseEvent<HTMLButtonElement>) => {
    try {
      const image = webcam.current?.getScreenshot();
      if (image) {
        onCapture(image, event.nativeEvent);
        return;
      }
    } catch {
      // A browser or device can interrupt a previously playable camera stream.
    }
    setReady(false);
    setError('The photo could not be captured. Retry the camera or choose another photo option.');
  };

  return (
    <CustomDialog
      open
      hasForm={false}
      title="Take a Photo"
      maxWidth="sm"
      titleInfo="Position the student in the camera preview, then capture the photo and adjust its framing."
      handleClose={onClose}
      guardUnsavedChanges={false}
      closeOnBackdropClick
    >
      <DialogScrollContent>
        <Stack spacing={2}>
          {message ? (
            <Alert severity="info" variant="outlined">
              {message}
            </Alert>
          ) : (
            <Box
              sx={{
                borderRadius: 2,
                overflow: 'hidden',
                aspectRatio: '4 / 3',
                maxHeight: '50dvh',
                position: 'relative',
                bgcolor: 'background.neutral',
              }}
            >
              {!ready && (
                <>
                  <Skeleton
                    variant="rectangular"
                    width="100%"
                    height="100%"
                    sx={{ position: 'absolute', inset: 0 }}
                  />
                  <Typography
                    role="status"
                    variant="body2"
                    sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}
                  >
                    Starting camera…
                  </Typography>
                </>
              )}
              <Webcam
                key={String(useAnyCamera)}
                ref={webcam}
                audio={false}
                screenshotFormat="image/jpeg"
                videoConstraints={useAnyCamera ? true : preferredCamera}
                onUserMediaError={handleMediaError}
                onCanPlay={() => setReady(true)}
                onError={() => {
                  setReady(false);
                  setError(getCameraErrorMessage());
                }}
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
              />
            </Box>
          )}
          <Stack direction="row" gap={1} flexWrap="wrap">
            {error && !unavailable && (
              <Button
                size="small"
                variant="outlined"
                onClick={retry}
                startIcon={<Iconify icon="mdi:refresh" />}
              >
                Retry camera
              </Button>
            )}
            <Button
              size="small"
              variant="outlined"
              onClick={onDeviceCamera}
              startIcon={<Iconify icon="mdi:camera-outline" />}
            >
              Use device camera
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={onGallery}
              startIcon={<Iconify icon="mdi:image-outline" />}
            >
              Select from gallery
            </Button>
          </Stack>
        </Stack>
      </DialogScrollContent>
      <DialogActions>
        <Button
          size="small"
          variant="outlined"
          onClick={onClose}
          startIcon={<Iconify icon="mdi:close" />}
        >
          Cancel
        </Button>
        <Button
          size="small"
          variant="contained"
          onClick={capture}
          disabled={!ready || Boolean(message)}
          startIcon={<Iconify icon="mdi:camera" />}
        >
          Capture
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
