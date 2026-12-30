import { useCallback, useEffect, useRef, useState } from 'react';

import { useAppDependencies } from '@/providers';
import { loadActivitiesOverview, type ActivitiesOverview } from '@/services/application';

export type ActivitiesOverviewState =
  | {
      readonly status: 'loading';
      readonly data: null;
      readonly error: null;
      readonly reload: () => void;
    }
  | {
      readonly status: 'error';
      readonly data: null;
      readonly error: string;
      readonly reload: () => void;
    }
  | {
      readonly status: 'ready';
      readonly data: ActivitiesOverview;
      readonly error: null;
      readonly reload: () => void;
    };

function formatErrorMessage(error: unknown): string {
  return error instanceof Error && error.message.trim().length > 0
    ? error.message
    : 'Unable to load activities.';
}

/**
 * Coordinates database readiness and `loadActivitiesOverview` for the
 * Activities tab without embedding repository calls in the screen.
 */
export function useActivitiesOverview(): ActivitiesOverviewState {
  const appDependencies = useAppDependencies();
  const [reloadCount, setReloadCount] = useState(0);
  const [queryState, setQueryState] = useState<{
    status: 'loading' | 'ready' | 'error';
    data: ActivitiesOverview | null;
    error: string | null;
  }>({
    status: 'loading',
    data: null,
    error: null,
  });

  const activeRequestId = useRef(0);

  const reload = useCallback(() => {
    if (appDependencies.status === 'error') {
      appDependencies.retry();
      return;
    }

    if (appDependencies.status === 'ready') {
      setQueryState({
        status: 'loading',
        data: null,
        error: null,
      });
      setReloadCount((current) => current + 1);
    }
  }, [appDependencies]);

  useEffect(() => {
    if (appDependencies.status !== 'ready') {
      return;
    }

    const requestId = activeRequestId.current + 1;
    activeRequestId.current = requestId;
    let isMounted = true;

    void loadActivitiesOverview(appDependencies.dependencies.repositories)
      .then((data) => {
        if (!isMounted || activeRequestId.current !== requestId) {
          return;
        }

        setQueryState({
          status: 'ready',
          data,
          error: null,
        });
      })
      .catch((error: unknown) => {
        if (!isMounted || activeRequestId.current !== requestId) {
          return;
        }

        setQueryState({
          status: 'error',
          data: null,
          error: formatErrorMessage(error),
        });
      });

    return () => {
      isMounted = false;
    };
  }, [appDependencies, reloadCount]);

  if (appDependencies.status === 'initializing') {
    return { status: 'loading', data: null, error: null, reload };
  }

  if (appDependencies.status === 'error') {
    return { status: 'error', data: null, error: appDependencies.error, reload };
  }

  if (queryState.status === 'ready' && queryState.data !== null) {
    return { status: 'ready', data: queryState.data, error: null, reload };
  }

  if (queryState.status === 'error') {
    return {
      status: 'error',
      data: null,
      error: queryState.error ?? 'Unable to load activities.',
      reload,
    };
  }

  return { status: 'loading', data: null, error: null, reload };
}
