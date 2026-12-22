import crop from '@/assets/editorial/textured-crop.webp'
import taper from '@/assets/editorial/taper-detail.webp'
import curls from '@/assets/editorial/natural-curls.webp'

export const haircutStyles = [
  {
    slug: 'textured-crop',
    name: 'Textured crop',
    detail: 'Short sides, natural movement on top.',
    image: crop,
    alt: 'Short textured haircut in a barbershop',
    discuss: [
      'How much length to leave on top',
      'A soft or defined fringe',
      'How you usually dry and style your hair',
    ],
  },
  {
    slug: 'taper-detail',
    name: 'Taper detail',
    detail: 'A clean finish around the sides and neckline.',
    image: taper,
    alt: 'Barber blending a tapered neckline',
    discuss: [
      'How close to go around the edges',
      'A natural or defined neckline',
      'When to return for a touch-up',
    ],
  },
  {
    slug: 'natural-curls',
    name: 'Natural curls',
    detail: 'Shape that keeps the curl’s character.',
    image: curls,
    alt: 'Portrait showing natural curly hair',
    discuss: [
      'How your curls sit when dry',
      'The shape and length you want to keep',
      'Your everyday styling routine',
    ],
  },
] as const

export function findStyle(slug: string) {
  return haircutStyles.find((style) => style.slug === slug)
}
