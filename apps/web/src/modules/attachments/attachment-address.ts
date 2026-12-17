export const attachmentAddress = ({
  account,
  folder,
  part,
  uid,
}: {
  readonly account: string;
  readonly folder: string;
  readonly part: string;
  readonly uid: number;
}) =>
  `/api/mail/messages/${uid}/attachments/${part}?${new URLSearchParams({ account, folder }).toString()}`;
