import { describe, expect, it } from 'vitest'
import { isInAppBrowser } from '~/utils/inAppBrowser'

describe('Nhận diện trình duyệt trong Zalo/Messenger', () => {
  it('bắt đúng WebView của Zalo, Messenger, Facebook; bỏ qua Chrome/Safari thường', () => {
    expect(isInAppBrowser('Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile Safari/537.36 Zalo android/12345')).toBe(true)
    expect(isInAppBrowser('Mozilla/5.0 (iPhone) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/450.0]')).toBe(true)
    expect(isInAppBrowser('Mozilla/5.0 (Linux; Android 14) Chrome/124.0 Mobile Safari/537.36')).toBe(false)
    expect(isInAppBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Version/17.0 Mobile/15E148 Safari/604.1')).toBe(false)
  })
})
