import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { Skeleton } from "@courriel/ui/skeleton";

const AHEAD = "600px";

/** Loads what follows as the User comes near the end of the list; after a failure, only when asked. */
export const MoreConversations = ({
  hasFailed,
  isLoading,
  onLoad,
}: {
  readonly hasFailed: boolean;
  readonly isLoading: boolean;
  readonly onLoad: () => Promise<void>;
}) => {
  if (hasFailed) {
    return (
      <div className="text-muted-foreground flex items-center justify-between gap-2 px-4 py-3 text-sm">
        <p>{m.mail_more_failed()}</p>
        <Button
          disabled={isLoading}
          onClick={onLoad}
          size="sm"
          variant="outline"
        >
          {m.common_try_again()}
        </Button>
      </div>
    );
  }

  const watch = (node: HTMLElement | null) => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          void onLoad();
        }
      },
      { root: node?.closest("section[aria-label]"), rootMargin: AHEAD }
    );

    if (node !== null) {
      observer.observe(node);
    }

    return () => {
      observer.disconnect();
    };
  };

  return (
    <div className="flex flex-col gap-2 px-4 py-3" ref={watch}>
      {isLoading ? (
        <output className="sr-only">{m.mail_more_loading()}</output>
      ) : null}
      <Skeleton aria-hidden="true" className="h-4 w-2/5" />
      <Skeleton aria-hidden="true" className="h-3.5 w-4/5" />
    </div>
  );
};
