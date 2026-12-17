const HARMLESS_IMAGE = /^image\/(?:avif|gif|jpeg|png|webp)$/u;

/** Whether a file of this type is an image the server serves as one, and the app shows: no script can run in it. */
export const isHarmlessImage = (type: string) => HARMLESS_IMAGE.test(type);
