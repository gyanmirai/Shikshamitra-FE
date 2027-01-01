import Box from '@mui/material/Box';
import { Logo } from 'src/components/logo';
import { useState, useEffect } from 'react';
import { useGetSchoolBrandingImageQuery } from 'src/redux/InstituteSetup/schoolIdentityApi';
import { useWorkspaceReadsDeferred } from 'src/components/auth-route-layout/initial-workspace-reads';

export function SchoolBrandingLogo({
  tenantId,
  disableLink = false,
}: {
  tenantId?: string;
  disableLink?: boolean;
}) {
  const deferred = useWorkspaceReadsDeferred();
  const image = useGetSchoolBrandingImageQuery(
    { kind: 'logo', tenantId: tenantId ?? '', navigation: true },
    { skip: !tenantId || deferred }
  );
  const [source, setSource] = useState<{ blob: Blob; url: string } | null>(null);
  const [failedSource, setFailedSource] = useState('');
  useEffect(() => {
    if (!image.currentData) return undefined;
    const url = URL.createObjectURL(image.currentData);
    setSource({ blob: image.currentData, url });
    return () => URL.revokeObjectURL(url);
  }, [image.currentData]);

  // currentData and the blob identity prevent a previous tenant/image from flashing during a switch.
  if (
    !tenantId ||
    image.isFetching ||
    !image.currentData ||
    source?.blob !== image.currentData ||
    source.url === failedSource ||
    image.isError
  )
    return <Logo data-slot="logo" disableLink={disableLink} />;
  return (
    <Box
      component="img"
      src={source.url}
      alt="School logo"
      onError={() => setFailedSource(source.url)}
      data-slot="logo"
      sx={{ width: 40, height: 40, objectFit: 'contain', flexShrink: 0 }}
    />
  );
}
