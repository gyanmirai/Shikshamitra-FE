import { useState, useEffect } from 'react';
import { Box, Stack, Button, Typography } from '@mui/material';

export function InquiryLinkQrCode({ address }: { address: string }) {
  const [imageUrl, setImageUrl] = useState<string | null>();

  useEffect(() => {
    let current = true;
    import('qrcode')
      .then(({ default: qr }) => qr.toString(address, { type: 'svg', width: 256, margin: 4 }))
      .then((svg) => {
        if (current) setImageUrl(`data:image/svg+xml;charset=utf-8,${  encodeURIComponent(svg)}`);
      })
      .catch(() => {
        if (current) setImageUrl(null);
      });
    return () => {
      current = false;
    };
  }, [address]);

  if (!imageUrl) {
    return (
      <Typography variant="body2" color="text.secondary" role="status">
        {imageUrl === null
          ? 'QR code unavailable. Share the inquiry link instead.'
          : 'Generating QR code…'}
      </Typography>
    );
  }

  return (
    <Stack alignItems="flex-start" spacing={1}>
      <Box
        component="img"
        src={imageUrl}
        alt="QR code for the inquiry link"
        width={160}
        height={160}
        sx={{ borderRadius: 1, maxWidth: 1, height: 'auto' }}
      />
      <Button
        component="a"
        href={imageUrl}
        download="inquiry-link-qr.svg"
        size="small"
        variant="outlined"
        color="inherit"
      >
        Download QR Code
      </Button>
    </Stack>
  );
}
