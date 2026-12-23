import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { getAuthSessionCacheRevision } from 'src/redux/session-cache';
import { useState, useEffect, useContext, createContext } from 'react';
import { usePreviewEmployeePhotoMutation } from 'src/redux/hr/employee-photo-api';

type Preview = { scope: string; url?: string; failed?: boolean };

// The profile header and the Information tab share a single short-lived preview.
export const EmployeePhotoContext = createContext<Preview | undefined>(undefined);

export function useEmployeePhoto(employeeId?: string | null, hasPhoto = false, version?: string) {
  const user = useSelector((state: RootState) => state.auth?.user);
  const owner = user?.tenantid && user.sub ? `${user.tenantid}:${user.sub}` : undefined;
  const scope = `${getAuthSessionCacheRevision()}:${owner}:${employeeId}`;
  const inherited = useContext(EmployeePhotoContext);
  const shared = inherited?.scope === scope ? inherited : undefined;
  const [load] = usePreviewEmployeePhotoMutation();
  const [preview, setPreview] = useState<Preview>();
  const key = `${scope}:${version ?? ''}`;
  const shouldLoad = !!owner && !!employeeId && hasPhoto && !shared;

  useEffect(() => {
    if (!shouldLoad || !owner || !employeeId) return undefined;
    let active = true;
    let url: string | undefined;
    const request = load({
      employeeId,
      owner,
      receive: (photo) => {
        if (!active) return;
        url = URL.createObjectURL(photo);
        setPreview({ scope: key, url });
      },
    });
    request.unwrap().catch(() => {
      if (active) setPreview({ scope: key, failed: true });
    });
    return () => {
      active = false;
      request.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [employeeId, key, load, owner, shouldLoad]);

  if (shared) return shared;
  return { ...(shouldLoad && preview?.scope === key ? preview : {}), scope };
}
