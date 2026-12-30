/**
 * Serializes asynchronous work.
 *
 * A later task waits until the previous task settles. A failed task does not
 * prevent later tasks from running.
 */
export function createAsyncQueue(): <T>(task: () => Promise<T>) => Promise<T> {
  let tail: Promise<void> = Promise.resolve();

  return async function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const previous = tail;
    let release: () => void = () => undefined;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });

    tail = previous.then(
      () => current,
      () => current,
    );

    await previous.catch(() => undefined);

    try {
      return await task();
    } finally {
      release();
    }
  };
}
