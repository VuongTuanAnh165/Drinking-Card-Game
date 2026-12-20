/** Zalo / Facebook / Messenger / Instagram / LINE in-app WebViews: file downloads are usually ignored there. */
export function isInAppBrowser(userAgent: string = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  return /Zalo|FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\//i.test(userAgent)
}
