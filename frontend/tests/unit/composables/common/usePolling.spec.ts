import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { effectScope, nextTick, ref } from "vue";

import { usePolling } from "@/composables/common/usePolling";

const INTERVAL_MS = 1_000;

function startPolling(
  poll: () => Promise<void>,
  interval: () => number | false,
  options: { immediate?: boolean } = {}
) {
  const scope = effectScope();
  scope.run(() => {
    usePolling(poll, interval, options);
  });
  return scope;
}

function setVisibility(hidden: MockInstance<() => boolean>, isHidden: boolean): void {
  hidden.mockReturnValue(isHidden);
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 10, 18, 15, 30) });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("usePolling", () => {
  it("calls poll once per interval", async () => {
    const poll = vi.fn(() => Promise.resolve());
    startPolling(poll, () => INTERVAL_MS);

    await vi.advanceTimersByTimeAsync(INTERVAL_MS * 3);

    expect(poll).toHaveBeenCalledTimes(3);
  });

  it("does not poll before the first interval has passed", async () => {
    const poll = vi.fn(() => Promise.resolve());
    startPolling(poll, () => INTERVAL_MS);

    await vi.advanceTimersByTimeAsync(INTERVAL_MS - 1);

    expect(poll).not.toHaveBeenCalled();
  });

  it("polls right away with immediate and then once per interval", async () => {
    const poll = vi.fn(() => Promise.resolve());
    startPolling(poll, () => INTERVAL_MS, { immediate: true });

    await vi.advanceTimersByTimeAsync(INTERVAL_MS);

    expect(poll).toHaveBeenCalledTimes(2);
  });

  it("polls once with immediate while the interval is false", async () => {
    const poll = vi.fn(() => Promise.resolve());
    startPolling(poll, () => false, { immediate: true });

    await vi.advanceTimersByTimeAsync(INTERVAL_MS * 3);

    expect(poll).toHaveBeenCalledOnce();
  });

  it("does not poll while the interval is false", async () => {
    const poll = vi.fn(() => Promise.resolve());
    startPolling(poll, () => false);

    await vi.advanceTimersByTimeAsync(INTERVAL_MS * 10);

    expect(poll).not.toHaveBeenCalled();
  });

  it("starts polling when the interval changes from false to a delay", async () => {
    const poll = vi.fn(() => Promise.resolve());
    const isActive = ref(false);
    startPolling(poll, () => (isActive.value ? INTERVAL_MS : false));

    isActive.value = true;
    await nextTick();
    await vi.advanceTimersByTimeAsync(INTERVAL_MS);

    expect(poll).toHaveBeenCalledOnce();
  });

  it("stops polling when poll makes the interval false", async () => {
    const isActive = ref(true);
    const poll = vi.fn(() => {
      isActive.value = false;
      return Promise.resolve();
    });
    startPolling(poll, () => (isActive.value ? INTERVAL_MS : false));

    await vi.advanceTimersByTimeAsync(INTERVAL_MS * 5);

    expect(poll).toHaveBeenCalledOnce();
  });

  it("skips ticks while the document is hidden", async () => {
    const poll = vi.fn(() => Promise.resolve());
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    startPolling(poll, () => INTERVAL_MS);

    await vi.advanceTimersByTimeAsync(INTERVAL_MS * 3);

    expect(poll).not.toHaveBeenCalled();
  });

  it("polls immediately when the document becomes visible again", async () => {
    const poll = vi.fn(() => Promise.resolve());
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    startPolling(poll, () => INTERVAL_MS);
    await vi.advanceTimersByTimeAsync(INTERVAL_MS * 2);

    setVisibility(hidden, false);
    await vi.advanceTimersByTimeAsync(0);

    expect(poll).toHaveBeenCalledOnce();
  });

  it("keeps polling on the interval after becoming visible again", async () => {
    const poll = vi.fn(() => Promise.resolve());
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    startPolling(poll, () => INTERVAL_MS);
    setVisibility(hidden, false);

    await vi.advanceTimersByTimeAsync(INTERVAL_MS * 2);

    expect(poll).toHaveBeenCalledTimes(3);
  });

  it("pauses the timer when the document becomes hidden", async () => {
    const poll = vi.fn(() => Promise.resolve());
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    startPolling(poll, () => INTERVAL_MS);
    await vi.advanceTimersByTimeAsync(INTERVAL_MS);

    setVisibility(hidden, true);
    await vi.advanceTimersByTimeAsync(INTERVAL_MS * 3);

    expect(poll).toHaveBeenCalledOnce();
  });

  it("does not poll on becoming visible while the interval is false", async () => {
    const poll = vi.fn(() => Promise.resolve());
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    startPolling(poll, () => false);

    setVisibility(hidden, false);
    await vi.advanceTimersByTimeAsync(INTERVAL_MS);

    expect(poll).not.toHaveBeenCalled();
  });

  it("does not start a second poll on becoming visible while one is in flight", async () => {
    let finishPoll!: () => void;
    const poll = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishPoll = resolve;
        })
    );
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    startPolling(poll, () => INTERVAL_MS);
    await vi.advanceTimersByTimeAsync(INTERVAL_MS);

    setVisibility(hidden, true);
    setVisibility(hidden, false);

    expect(poll).toHaveBeenCalledOnce();
    finishPoll();
    await vi.advanceTimersByTimeAsync(INTERVAL_MS);
    expect(poll).toHaveBeenCalledTimes(2);
  });

  it("stops reacting to visibility changes when its scope is disposed", async () => {
    const poll = vi.fn(() => Promise.resolve());
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    const scope = startPolling(poll, () => INTERVAL_MS);

    scope.stop();
    setVisibility(hidden, false);
    await vi.advanceTimersByTimeAsync(INTERVAL_MS);

    expect(poll).not.toHaveBeenCalled();
  });

  it("keeps polling and logs the error when poll rejects", async () => {
    const error = new Error("Network down");
    const poll = vi.fn(() => Promise.reject(error));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    startPolling(poll, () => INTERVAL_MS);

    await vi.advanceTimersByTimeAsync(INTERVAL_MS * 2);

    expect(poll).toHaveBeenCalledTimes(2);
    expect(consoleError).toHaveBeenCalledWith("[Polling]", error);
  });

  it("stops polling when its scope is disposed", async () => {
    const poll = vi.fn(() => Promise.resolve());
    const scope = startPolling(poll, () => INTERVAL_MS);

    scope.stop();
    await vi.advanceTimersByTimeAsync(INTERVAL_MS * 3);

    expect(poll).not.toHaveBeenCalled();
  });

  it("does not schedule another tick when disposed while a poll is in flight", async () => {
    let finishPoll!: () => void;
    const poll = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishPoll = resolve;
        })
    );
    const scope = startPolling(poll, () => INTERVAL_MS);
    await vi.advanceTimersByTimeAsync(INTERVAL_MS);

    scope.stop();
    finishPoll();
    await vi.advanceTimersByTimeAsync(INTERVAL_MS * 3);

    expect(poll).toHaveBeenCalledOnce();
  });
});
