const MARK = /^\(\d+\) /u;

const write = (prefix: string) => {
  const title = `${prefix}${document.title.replace(MARK, "")}`;

  if (title !== document.title) {
    document.title = title;
  }
};

/** Puts the unread count before the title of the tab, whatever the page names it meanwhile, until what it returns is called. */
export const markTitle = (count: number) => {
  const mark = () => {
    write(count === 0 ? "" : `(${count}) `);
  };

  const observer = new MutationObserver(mark);
  observer.observe(document.head, {
    characterData: true,
    childList: true,
    subtree: true,
  });
  mark();

  return () => {
    observer.disconnect();
    write("");
  };
};
