import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import {
  createSqliteRepositories,
  ExpoSqliteTransactionRunner,
  initializeLoggerDatabase,
} from '@/data/sqlite';
import type { IdGenerator } from '@/domain/ports';
import { ExpoCryptoIdGenerator } from '@/platform/shared';
import type { Repositories, TransactionRunner } from '@/services/application';

export interface AppDependencies {
  readonly repositories: Repositories;
  readonly transactions: TransactionRunner;
  readonly idGenerator: IdGenerator;
  readonly schemaVersion: number;
}

export type AppDependenciesState =
  | {
      readonly status: 'initializing';
      readonly dependencies: null;
      readonly error: null;
      readonly retry: () => void;
    }
  | {
      readonly status: 'ready';
      readonly dependencies: AppDependencies;
      readonly error: null;
      readonly retry: () => void;
    }
  | {
      readonly status: 'error';
      readonly dependencies: null;
      readonly error: string;
      readonly retry: () => void;
    };

export interface AppDependenciesProviderProps {
  readonly children: ReactNode;
  /** Optional override for tests; defaults to SQLite + Expo Crypto wiring. */
  readonly initialize?: () => Promise<AppDependencies>;
}

const AppDependenciesContext = createContext<AppDependenciesState | null>(null);

async function createProductionDependencies(): Promise<AppDependencies> {
  const { database, schemaVersion } = await initializeLoggerDatabase();

  return {
    repositories: createSqliteRepositories(database),
    transactions: new ExpoSqliteTransactionRunner(),
    idGenerator: new ExpoCryptoIdGenerator(),
    schemaVersion,
  };
}

function formatErrorMessage(error: unknown): string {
  return error instanceof Error && error.message.trim().length > 0
    ? error.message
    : 'Unable to initialize the local database.';
}

/**
 * Application composition root.
 *
 * Initializes SQLite safely on mount, exposes repository/transaction/ID
 * dependencies via React Context, and supports retrying after a failure
 * without leaving partial state.
 */
export function AppDependenciesProvider({
  children,
  initialize = createProductionDependencies,
}: AppDependenciesProviderProps) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    status: 'initializing' | 'ready' | 'error';
    dependencies: AppDependencies | null;
    error: string | null;
  }>({
    status: 'initializing',
    dependencies: null,
    error: null,
  });

  const activeRequestId = useRef(0);

  const retry = useCallback(() => {
    setState({
      status: 'initializing',
      dependencies: null,
      error: null,
    });
    setAttempt((current) => current + 1);
  }, []);

  useEffect(() => {
    const requestId = activeRequestId.current + 1;
    activeRequestId.current = requestId;
    let isMounted = true;

    void initialize()
      .then((dependencies) => {
        if (!isMounted || activeRequestId.current !== requestId) {
          return;
        }

        setState({
          status: 'ready',
          dependencies,
          error: null,
        });
      })
      .catch((error: unknown) => {
        if (!isMounted || activeRequestId.current !== requestId) {
          return;
        }

        setState({
          status: 'error',
          dependencies: null,
          error: formatErrorMessage(error),
        });
      });

    return () => {
      isMounted = false;
    };
  }, [attempt, initialize]);

  const value = useMemo<AppDependenciesState>(() => {
    if (state.status === 'ready' && state.dependencies !== null) {
      return {
        status: 'ready',
        dependencies: state.dependencies,
        error: null,
        retry,
      };
    }

    if (state.status === 'error') {
      return {
        status: 'error',
        dependencies: null,
        error: state.error ?? 'Unable to initialize the local database.',
        retry,
      };
    }

    return {
      status: 'initializing',
      dependencies: null,
      error: null,
      retry,
    };
  }, [retry, state]);

  return (
    <AppDependenciesContext.Provider value={value}>{children}</AppDependenciesContext.Provider>
  );
}

export function useAppDependencies(): AppDependenciesState {
  const context = useContext(AppDependenciesContext);

  if (context === null) {
    throw new Error('useAppDependencies must be used within an AppDependenciesProvider.');
  }

  return context;
}
