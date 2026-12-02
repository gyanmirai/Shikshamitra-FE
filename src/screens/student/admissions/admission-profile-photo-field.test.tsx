import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { fileToBase64 } from 'src/utils/file-to-base64';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';
import { it, vi, expect, describe, afterEach, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';

import { AdmissionProfilePhotoField } from './admission-profile-photo-field';

const { requestCamera } = vi.hoisted(() => ({
  requestCamera: vi.fn<(constraints: MediaStreamConstraints['video']) => DOMException | void>(),
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));
vi.mock('src/utils/file-to-base64', () => ({ fileToBase64: vi.fn() }));
vi.mock('react-webcam', async () => {
  const { forwardRef, useEffect, useRef, useImperativeHandle } = await import('react');
  return {
    default: forwardRef<
      { getScreenshot: () => string },
      {
        videoConstraints?: MediaStreamConstraints['video'];
        onUserMedia?: () => void;
        onUserMediaError?: (error: DOMException) => void;
        onCanPlay?: () => void;
      }
    >((props, ref) => {
      const initialProps = useRef(props);
      useImperativeHandle(ref, () => ({
        getScreenshot: () => 'data:image/jpeg;base64,/9j/',
      }));
      useEffect(() => {
        const { videoConstraints, onUserMedia, onUserMediaError } = initialProps.current;
        const error = requestCamera(videoConstraints);
        if (error) onUserMediaError?.(error);
        else onUserMedia?.();
      }, []);
      return <video aria-label="Test camera" muted onCanPlay={props.onCanPlay} />;
    }),
  };
});
vi.mock('src/components/image-frame/image-frame', async (importOriginal) => ({
  ...(await importOriginal<typeof import('src/components/image-frame/image-frame')>()),
  loadFrameImage: async () => ({ naturalWidth: 640, naturalHeight: 480 }),
  renderImageFrame: async () => new File(['framed'], 'framed.png', { type: 'image/png' }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  requestCamera.mockReset();
});

afterEach(() => vi.unstubAllGlobals());

function renderPhoto(enableNativeCameraCapture = false) {
  const onChange = vi.fn();
  const onBusyChange = vi.fn();
  const store = configureStore({ reducer: { confirmPopup } });
  const view = render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AdmissionProfilePhotoField
          field={{ label: 'Student photo', required: false }}
          value=""
          disabled={false}
          enableNativeCameraCapture={enableNativeCameraCapture}
          onChange={onChange}
          onBusyChange={onBusyChange}
        />
      </ThemeProvider>
    </Provider>
  );
  const input = view.container.querySelector<HTMLInputElement>('input[type="file"]')!;
  return { ...view, input, onChange, onBusyChange };
}

describe('admission photo upload', () => {
  it('exposes a named keyboard control and reports the whole asynchronous read to the form', async () => {
    const user = userEvent.setup();
    let finishRead!: (value: string) => void;
    vi.mocked(fileToBase64).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishRead = resolve;
        })
    );
    const { input, onChange, onBusyChange } = renderPhoto();
    expect(screen.getByRole('button', { name: 'Choose student photo' })).toHaveAttribute(
      'tabindex',
      '0'
    );
    await user.upload(input, new File(['image'], 'photo.png', { type: 'image/png' }));
    await waitFor(() => expect(onBusyChange).toHaveBeenCalledWith(true));
    const usePhoto = await screen.findByRole('button', { name: 'Use framed photo' });
    expect(usePhoto).toBeVisible();
    expect(fileToBase64).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    await user.click(usePhoto);
    await act(async () => {
      finishRead('data:image/png;base64,iVBORw0KGgo=');
    });
    expect(onChange).toHaveBeenCalledWith('data:image/png;base64,iVBORw0KGgo=');
    expect(onBusyChange).toHaveBeenLastCalledWith(false);
  }, 15000);

  it('retains the current answer and unlocks the form when reading fails', async () => {
    const user = userEvent.setup();
    vi.mocked(fileToBase64).mockRejectedValueOnce(new Error('Cannot read file'));
    const { input, onChange, onBusyChange } = renderPhoto();
    await user.upload(input, new File(['image'], 'photo.png', { type: 'image/png' }));
    await user.click(await screen.findByRole('button', { name: 'Use framed photo' }));
    await waitFor(() =>
      expect(screen.getByText('Choose the file again', { exact: false })).toBeVisible()
    );
    expect(onChange).not.toHaveBeenCalled();
    expect(onBusyChange).toHaveBeenLastCalledWith(false);
  });

  it('does not update an unmounted form after a pending read completes', async () => {
    const user = userEvent.setup();
    let finishRead!: (value: string) => void;
    vi.mocked(fileToBase64).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishRead = resolve;
        })
    );
    const { input, onChange, onBusyChange, unmount } = renderPhoto();
    await user.upload(input, new File(['image'], 'photo.png', { type: 'image/png' }));
    await waitFor(() => expect(onBusyChange).toHaveBeenCalledWith(true));
    await user.click(await screen.findByRole('button', { name: 'Use framed photo' }));
    unmount();
    await act(async () => {
      finishRead('data:image/png;base64,iVBORw0KGgo=');
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(onBusyChange).toHaveBeenLastCalledWith(false);
  });

  it('keeps the form answer unchanged when framing is cancelled', async () => {
    const user = userEvent.setup();
    const { input, onChange, onBusyChange } = renderPhoto();
    await user.upload(input, new File(['image'], 'photo.png', { type: 'image/png' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(fileToBase64).not.toHaveBeenCalled();
    expect(onBusyChange).toHaveBeenLastCalledWith(false);
  });

  it('opens the same frame before accepting a camera capture', async () => {
    const user = userEvent.setup();
    const { onChange, container } = renderPhoto();
    expect(container.querySelector('input[capture]')).toBeNull();
    vi.mocked(fileToBase64).mockResolvedValueOnce('data:image/png;base64,iVBORw0KGgo=');
    await user.click(screen.getByRole('button', { name: 'Choose student photo' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Take Photo' }));
    await user.click(await screen.findByRole('button', { name: 'Capture' }));
    const usePhoto = await screen.findByRole('button', { name: 'Use framed photo' });
    expect(onChange).not.toHaveBeenCalled();
    await user.click(usePhoto);
    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith('data:image/png;base64,iVBORw0KGgo=')
    );
  });
});

describe('public inquiry camera options', () => {
  const mockCameraSupport = (https = true) => {
    vi.stubGlobal('isSecureContext', https);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn() } });
  };

  it('opens the camera and gallery options from the keyboard and frames a device capture', async () => {
    const user = userEvent.setup();
    const { container, onChange } = renderPhoto(true);
    const nativeInput = container.querySelector<HTMLInputElement>('input[capture="environment"]')!;
    expect(nativeInput).toHaveAttribute('accept', 'image/*');
    const clickNativeInput = vi.spyOn(nativeInput, 'click');
    const button = screen.getByRole('button', { name: 'Choose student photo' });
    button.focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('menuitem', { name: 'Select from Gallery' })).toBeVisible();
    await user.click(screen.getByRole('menuitem', { name: 'Use device camera' }));
    expect(clickNativeInput).toHaveBeenCalledOnce();

    vi.mocked(fileToBase64).mockResolvedValueOnce('data:image/png;base64,iVBORw0KGgo=');
    await user.upload(nativeInput, new File(['camera'], 'photo.jpg', { type: 'image/jpeg' }));
    const apply = await screen.findByRole('button', { name: 'Use framed photo' });
    expect(onChange).not.toHaveBeenCalled();
    await user.click(apply);
    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith('data:image/png;base64,iVBORw0KGgo=')
    );
  });

  it('reports an oversized device photo through the existing field validation', async () => {
    const user = userEvent.setup();
    const { container, onChange } = renderPhoto(true);
    const nativeInput = container.querySelector<HTMLInputElement>('input[capture="environment"]')!;
    const oversized = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'photo.jpg', {
      type: 'image/jpeg',
    });

    await user.upload(nativeInput, oversized);

    expect(await screen.findByText('Photo must be 2 MB or smaller.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Use framed photo' })).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('tries any available camera when the preferred camera cannot open and waits for a playable preview', async () => {
    const user = userEvent.setup();
    mockCameraSupport();
    requestCamera.mockReturnValueOnce(
      new DOMException('Constraint failed', 'OverconstrainedError')
    );
    renderPhoto(true);
    await user.click(screen.getByRole('button', { name: 'Choose student photo' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Take Photo' }));
    const capture = await screen.findByRole('button', { name: 'Capture' });
    expect(requestCamera.mock.calls).toEqual([[{ facingMode: { ideal: 'environment' } }], [true]]);
    expect(capture).toBeDisabled();
    fireEvent.canPlay(screen.getByLabelText('Test camera'));
    expect(capture).toBeEnabled();
    await user.click(capture);
    expect(await screen.findByRole('button', { name: 'Use framed photo' })).toBeVisible();
  });

  it.each([
    ['NotAllowedError', 'Camera access was denied', 1],
    ['NotReadableError', 'The camera may be in use', 2],
    ['NotFoundError', 'No camera was found', 2],
  ])('explains %s and lets the user choose to retry', async (errorName, errorMessage, attempts) => {
    const user = userEvent.setup();
    mockCameraSupport();
    requestCamera.mockReturnValue(new DOMException('Camera failed to open', errorName));
    renderPhoto(true);
    await user.click(screen.getByRole('button', { name: 'Choose student photo' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Take Photo' }));
    expect(await screen.findByText(errorMessage, { exact: false })).toBeVisible();
    expect(screen.getByRole('alert')).toHaveClass('MuiAlert-colorInfo', 'MuiAlert-outlined');
    expect(requestCamera).toHaveBeenCalledTimes(attempts);
    expect(screen.getByRole('button', { name: 'Use device camera' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Select from gallery' })).toBeVisible();
    requestCamera.mockReset();
    await user.click(screen.getByRole('button', { name: 'Retry camera' }));
    expect(requestCamera).toHaveBeenCalledOnce();
    expect(screen.queryByText(errorMessage, { exact: false })).toBeNull();
  });

  it('explains the HTTPS requirement and keeps capture alternatives on insecure origins', async () => {
    const user = userEvent.setup();
    mockCameraSupport(false);
    renderPhoto(true);
    await user.click(screen.getByRole('button', { name: 'Choose student photo' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Take Photo' }));
    expect(await screen.findByText('HTTPS version', { exact: false })).toBeVisible();
    expect(requestCamera).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Use device camera' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Select from gallery' })).toBeVisible();
  });

  it('explains when the page policy blocks camera permission before requesting a stream', async () => {
    const user = userEvent.setup();
    mockCameraSupport();
    Object.defineProperty(document, 'featurePolicy', {
      configurable: true,
      value: { allowsFeature: (feature: string) => feature !== 'camera' },
    });

    try {
      renderPhoto(true);
      await user.click(screen.getByRole('button', { name: 'Choose student photo' }));
      await user.click(await screen.findByRole('menuitem', { name: 'Take Photo' }));
      expect(await screen.findByText('Camera access is blocked', { exact: false })).toBeVisible();
      expect(requestCamera).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'Use device camera' })).toBeVisible();
    } finally {
      Reflect.deleteProperty(document, 'featurePolicy');
    }
  });
});
