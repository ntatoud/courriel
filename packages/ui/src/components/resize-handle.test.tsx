import { useState } from "react";
import { describe, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-react";

import { ResizeHandle } from "@courriel/ui/resize-handle";

const START = 300;

const setup = async () => {
  const onPress = vi.fn<() => void>();
  const onResize = vi.fn<(width: number) => void>();

  const Panel = () => {
    const [width, setWidth] = useState<number | null>(START);

    return (
      <div className="relative h-40 w-(--panel-width)">
        <ResizeHandle
          label="Resize"
          max={400}
          min={200}
          onPress={onPress}
          onResize={(next) => {
            onResize(next);
            setWidth(next);
          }}
          width={width}
        />
      </div>
    );
  };

  await render(<Panel />);
  const handle = page.getByRole("separator", { name: "Resize" });

  const point = (type: string, clientX: number) => {
    handle.element().dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        clientX,
        pointerId: 1,
      })
    );
  };

  return {
    handle,
    onPress,
    onResize,
    point,
    width: () => handle.element().parentElement?.offsetWidth,
  };
};

describe(ResizeHandle, () => {
  it("follows the pointer within its bounds, and gives the width once let go", async () => {
    const { handle, onPress, onResize, point, width } = await setup();

    point("pointerdown", START);
    point("pointermove", START + 50);
    expect(width()).toBe(START + 50);
    expect(onResize).not.toHaveBeenCalled();

    point("pointermove", START + 900);
    point("pointerup", START + 900);

    expect(onResize.mock.calls).toStrictEqual([[400]]);
    expect(onPress).not.toHaveBeenCalled();
    await expect.element(handle).toHaveAttribute("aria-valuenow", "400");
  });

  it("steps from the width shown before it has measured it", async () => {
    const { handle, onResize } = await setup();

    handle
      .element()
      .dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "ArrowRight" })
      );

    expect(onResize.mock.calls).toStrictEqual([[START + 16]]);
  });

  it("goes back to its width on Escape", async () => {
    const { handle, onResize, point, width } = await setup();

    handle.element().focus();
    point("pointerdown", START);
    point("pointermove", START - 60);
    await userEvent.keyboard("{Escape}");
    point("pointerup", START - 60);

    expect(width()).toBe(START);
    expect(onResize).not.toHaveBeenCalled();
  });

  it("is pressed without a drag, or with Enter", async () => {
    const { handle, onPress, onResize, point } = await setup();

    point("pointerdown", START);
    point("pointerup", START);
    handle.element().focus();
    await userEvent.keyboard("{Enter}");

    expect(onPress).toHaveBeenCalledTimes(2);
    expect(onResize).not.toHaveBeenCalled();
  });
});
