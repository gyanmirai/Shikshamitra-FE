import { useRef, useState, useEffect } from 'react';

import { getGoogleStopRoadDistance } from './google-stop-maps';

import type { StopMapCoordinates } from './google-stop-maps';

type DistanceSource = 'empty' | 'manual' | 'map';

export function useStopRoadDistance(
  schoolOrigin: StopMapCoordinates | null | undefined,
  initialDistance: number | null | undefined,
  onDistanceChange: (value: number) => void
) {
  const [stop, setStop] = useState<StopMapCoordinates | null>(null);
  const latestStop = useRef<StopMapCoordinates | null>(null);
  const [source, setSource] = useState<DistanceSource>(
    initialDistance == null ? 'empty' : 'manual'
  );
  const latestSource = useRef(source);
  const [result, setResult] = useState<{
    stop: StopMapCoordinates;
    originKey: string;
    distance: number | null;
  }>();
  const originLatitude = schoolOrigin?.latitude;
  const originLongitude = schoolOrigin?.longitude;
  const originKey = `${originLatitude},${originLongitude}`;
  const current = result?.stop === stop && result.originKey === originKey ? result : undefined;

  function changeSource(next: DistanceSource) {
    latestSource.current = next;
    setSource(next);
  }

  useEffect(() => {
    if (!stop || originLatitude == null || originLongitude == null) return undefined;

    let active = true;
    const isCurrent = () => active && latestStop.current === stop;
    const fail = () => {
      if (isCurrent()) setResult({ stop, originKey, distance: null });
      active = false;
    };
    const timeout = window.setTimeout(fail, 12000);
    getGoogleStopRoadDistance({ latitude: originLatitude, longitude: originLongitude }, stop)
      .then((distance) => {
        if (!isCurrent()) return;
        setResult({ stop, originKey, distance });
        if (latestSource.current !== 'manual') {
          latestSource.current = 'map';
          setSource('map');
          onDistanceChange(distance);
        }
      })
      .catch(fail)
      .finally(() => window.clearTimeout(timeout));

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [onDistanceChange, originKey, originLatitude, originLongitude, stop]);

  return {
    calculating: Boolean(stop && schoolOrigin && !current),
    failed: current?.distance === null,
    source,
    suggestedDistance: source === 'manual' ? current?.distance : undefined,
    editManually: () => changeSource('manual'),
    useSuggested: () => {
      if (current?.distance == null) return;
      changeSource('map');
      onDistanceChange(current.distance);
    },
    changeStop: (next: StopMapCoordinates | null) => {
      latestStop.current = next;
      setStop(next);
      if (latestSource.current !== 'map') return false;
      changeSource('empty');
      return true;
    },
  };
}
