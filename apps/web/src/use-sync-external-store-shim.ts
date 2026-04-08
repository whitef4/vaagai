import { withSelectorPolyfill } from 'react-scan';
import React from 'react';
import { useCallback, useRef } from 'react';

const useSyncExternalStore =
  (React as { __INTERNAL_DO_NOT_USE__?: { useSyncExternalStoreStore?: unknown } }).__INTERNAL_DO_NOT_USE__?.useSyncExternalStoreStore ??
  React.useSyncExternalStore;

export default useSyncExternalStore;
