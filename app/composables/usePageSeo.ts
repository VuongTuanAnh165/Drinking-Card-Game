import type { MaybeRefOrGetter } from 'vue'

/** Per-page title/description/OG + canonical. Site-wide OG image, locale and Twitter card live in app.vue. */
export function usePageSeo(opts: {
  title: MaybeRefOrGetter<string>
  description: MaybeRefOrGetter<string>
  /** Private/ephemeral screens (room, TV, a game in progress) stay out of search results. */
  noindex?: boolean
}) {
  const route = useRoute()
  const siteUrl = useRuntimeConfig().public.siteUrl.replace(/\/+$/, '')
  const url = () => `${siteUrl}${route.path}`

  useSeoMeta({
    title: opts.title,
    ogTitle: opts.title,
    twitterTitle: opts.title,
    description: opts.description,
    ogDescription: opts.description,
    twitterDescription: opts.description,
    ogUrl: url,
    robots: opts.noindex ? 'noindex, nofollow' : 'index, follow',
  })
  useHead({
    link: () => (opts.noindex ? [] : [{ rel: 'canonical', href: url() }]),
  })
}

export const SITE_DESCRIPTION =
  "Game bài party & drinking card 3D tiếng Việt: 320+ lá bài độc bản, King's Cup 52 lá, chơi 1 máy offline hoặc nhiều máy realtime qua mã phòng."
