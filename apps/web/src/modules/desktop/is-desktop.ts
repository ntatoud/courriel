export const isDesktop = (userAgent = navigator.userAgent) =>
  userAgent.includes("Electron/");
