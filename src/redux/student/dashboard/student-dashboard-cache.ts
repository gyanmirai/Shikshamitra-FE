// RTK Query durations are in seconds, while polling intervals are in milliseconds.
export const dashboardTabCacheSeconds = 60;

// A warm tab can reuse a recent response for five seconds; polling still keeps
// that response within the dashboard's 30-second refresh target after reopening.
export const dashboardLiveQueryOptions = {
  refetchOnMountOrArgChange: 5,
  pollingInterval: 25000,
  skipPollingIfUnfocused: true,
  refetchOnFocus: true,
  refetchOnReconnect: true,
} as const;
