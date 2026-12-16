const MAX_RETRIES = 3;

const FINAL = new Set([
  "ConversationNotFound",
  "FolderNotFound",
  "MailCredentialsRefused",
  "MailNotConnected",
]);

/** Retries a read of the mail, unless asking again gives the same answer: each refused try is a failed login at Google. */
export const retryRead = (failures: number, error: { readonly _tag: string }) =>
  failures < MAX_RETRIES && !FINAL.has(error._tag);
