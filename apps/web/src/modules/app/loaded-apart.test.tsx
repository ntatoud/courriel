import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { Effect } from "effect";
import { describe, expect, it, onTestFinished } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-react";

import { loadedApart } from "#/modules/app/loaded-apart.tsx";

const Fruit = ({ name }: { readonly name: string }) => <p>{name}</p>;

const refusal = "Could not load the fruits.";

const renderParts = async (failures: number) => {
  let asked = 0;

  const { Part, load } = loadedApart(
    async () => {
      asked += 1;

      return await Effect.runPromise(
        asked > failures
          ? Effect.succeed(Fruit)
          : Effect.fail(new Error("no network"))
      );
    },
    {
      messages: {
        loadFailed: () => refusal,
        loading: () => "Loading the fruits",
      },
    }
  );

  await load();
  await render(
    <QueryClientProvider client={new QueryClient()}>
      <Part name="Apple" />
      <Part name="Pear" />
    </QueryClientProvider>
  );

  return () => asked;
};

const retries = page.getByRole("button", { name: "Try again" });

describe(loadedApart, () => {
  it.each([
    ["loaded ahead", 0, 1],
    ["loaded ahead in vain", 1, 2],
  ])("shows every part at once, %s", async (_when, failures, loads) => {
    const asked = await renderParts(failures);

    await expect.element(page.getByText("Apple")).toBeVisible();
    await expect.element(page.getByText("Pear")).toBeVisible();
    expect(asked()).toBe(loads);
  });

  it.each([
    [
      "Try again",
      async () => {
        await userEvent.click(retries.first());
      },
    ],
    [
      "the network is back",
      async () => {
        window.dispatchEvent(new Event("online"));
        await Promise.resolve();
      },
    ],
  ])("loads every part again on %s", async (_way, retry) => {
    const asked = await renderParts(2);
    await expect.element(page.getByText(refusal)).toHaveLength(2);

    await retry();

    await expect.element(page.getByText("Apple")).toBeVisible();
    await expect.element(page.getByText("Pear")).toBeVisible();
    expect(asked()).toBe(3);
  });

  it("offers to load the page again once trying again failed, and still loads when the network is back", async () => {
    await renderParts(3);

    await userEvent.click(retries.first());
    await expect
      .element(page.getByRole("button", { name: "Load the page again" }))
      .toHaveLength(2);
    window.dispatchEvent(new Event("online"));

    await expect.element(page.getByText("Apple")).toBeVisible();
  });

  it("only tries again while offline, however often", async () => {
    onlineManager.setOnline(false);
    onTestFinished(() => {
      onlineManager.setOnline(true);
    });
    const asked = await renderParts(4);

    await expect
      .element(page.getByText("Not available offline").first())
      .toBeVisible();
    await userEvent.click(retries.first());
    await expect.poll(asked).toBe(3);
    await expect.element(retries).toHaveLength(2);
  });
});
