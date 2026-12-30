import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Pressable, Text, View } from 'react-native';

import {
  AppDependenciesProvider,
  useAppDependencies,
  type AppDependencies,
} from '../AppDependenciesProvider';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));

function Consumer() {
  const state = useAppDependencies();

  return (
    <View>
      <Text>{`status:${state.status}`}</Text>
      {state.status === 'ready' ? (
        <Text>{`schema:${state.dependencies.schemaVersion}`}</Text>
      ) : null}
      {state.status === 'error' ? <Text>{`error:${state.error}`}</Text> : null}
      <Pressable accessibilityRole="button" onPress={state.retry}>
        <Text>Retry</Text>
      </Pressable>
    </View>
  );
}

const fakeDependencies: AppDependencies = {
  repositories: {} as AppDependencies['repositories'],
  transactions: { run: jest.fn() },
  idGenerator: { generate: () => '00000000-0000-4000-8000-000000000001' },
  schemaVersion: 2,
};

describe('AppDependenciesProvider', () => {
  it('transitions from initializing to ready when initialization succeeds', async () => {
    let resolveInit: (value: AppDependencies) => void = () => undefined;
    const initPromise = new Promise<AppDependencies>((resolve) => {
      resolveInit = resolve;
    });
    const initialize = jest.fn().mockReturnValue(initPromise);

    await render(
      <AppDependenciesProvider initialize={initialize}>
        <Consumer />
      </AppDependenciesProvider>,
    );

    expect(screen.getByText('status:initializing')).toBeTruthy();

    resolveInit(fakeDependencies);

    await waitFor(() => {
      expect(screen.getByText('status:ready')).toBeTruthy();
      expect(screen.getByText('schema:2')).toBeTruthy();
    });
    expect(initialize).toHaveBeenCalledTimes(1);
  });

  it('transitions to error on failure and recovers on retry', async () => {
    const initialize = jest
      .fn()
      .mockRejectedValueOnce(new Error('disk full'))
      .mockResolvedValueOnce(fakeDependencies);

    await render(
      <AppDependenciesProvider initialize={initialize}>
        <Consumer />
      </AppDependenciesProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('status:error')).toBeTruthy();
      expect(screen.getByText('error:disk full')).toBeTruthy();
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(screen.getByText('status:ready')).toBeTruthy();
      expect(screen.getByText('schema:2')).toBeTruthy();
    });
    expect(initialize).toHaveBeenCalledTimes(2);
  });
});
