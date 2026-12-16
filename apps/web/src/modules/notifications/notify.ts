export const permissionNow = () =>
  "Notification" in globalThis
    ? Notification.permission
    : ("unsupported" as const);

interface Notice {
  readonly body: string;
  readonly path: string;
  readonly title: string;
}

/**
 * Shows a notification, through the service worker where there is one: a phone refuses it from a page. `onOpen` runs on
 * a click there; the service worker posts the tag, `path`, to the page instead.
 */
export const notify = async (
  { body, path, title }: Notice,
  onOpen: (path: string) => void
) => {
  const worker = await navigator.serviceWorker?.getRegistration();
  const options = { body, icon: "/icons/icon.svg", tag: path };

  if (worker?.active) {
    await worker.showNotification(title, options);

    return;
  }

  const notice = new Notification(title, options);

  notice.addEventListener("click", () => {
    window.focus();
    notice.close();
    onOpen(path);
  });
};
