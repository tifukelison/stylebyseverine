/**
 * Collections: groups of dresses, shared by the home teaser and the
 * /collections page. Text lives in i18n/locales/*.json under collections.<slug>;
 * photo alt text under photos.p<n>. Photos: /public/images/lookbook/web/<n>.webp.
 */
export type Collection = { slug: string; photos: number[] }

export const COLLECTIONS: Collection[] = [
  { slug: 'occasion', photos: [5, 2] },
  { slug: 'tailoring', photos: [4, 3] },
  { slug: 'professional', photos: [6, 7, 8] },
  { slug: 'milestones', photos: [1] },
]

export const photoSrc = (n: number) => asset(`/images/lookbook/web/${n}.webp`)
