import consult from '@/assets/editorial/journal-consult.webp'
import chair from '@/assets/editorial/journal-chair.webp'
import crop from '@/assets/editorial/textured-crop.webp'

export const articles = [
  {
    slug: 'choose-your-haircut',
    title: 'How to choose your next haircut',
    summary: 'A simple way to bring a clear idea to the chair.',
    image: consult,
    category: 'Style guide',
    sections: [
      {
        title: 'Start with your routine',
        text: 'Think about how much time you want to spend styling in the morning. A shorter cut can be easier to manage, while longer hair gives you more ways to wear it.',
      },
      {
        title: 'Bring a reference',
        text: 'Save one or two photos that show the front and sides. Tell your barber what you like about each one, and ask how the shape might work with your own hair.',
      },
      {
        title: 'Agree on the details',
        text: 'Before the cut starts, discuss the length on top, the finish around your ears and neckline, and how often you would like to return for a trim.',
      },
    ],
  },
  {
    slug: 'understanding-a-taper',
    title: 'What to know about a taper',
    summary: 'A closer look at the finish around the sides and neckline.',
    image: chair,
    category: 'Cut notes',
    sections: [
      {
        title: 'The shape',
        text: 'A taper gradually shortens the hair toward the edges. It can be subtle or more pronounced, depending on how much length you want to keep on the sides.',
      },
      {
        title: 'Talk about the neckline',
        text: 'A natural edge and a sharply defined edge give different finishes. Show your barber a reference and ask to see the back before the cut is finished.',
      },
      {
        title: 'Plan your next visit',
        text: 'The shorter the finish, the more visibly it changes as hair grows. Ask your barber when a touch-up might suit your preferred look.',
      },
    ],
  },
  {
    slug: 'working-with-texture',
    title: 'Working with natural texture',
    summary: 'What to discuss when you want to keep movement on top.',
    image: crop,
    category: 'Style guide',
    sections: [
      {
        title: 'Show your usual look',
        text: 'Let your barber know how your hair normally sits when it dries. If you wear curls or waves, a photo of your usual style can help describe the shape you want.',
      },
      {
        title: 'Choose the length together',
        text: 'Hair can appear shorter as it curls. Discuss how much movement you want to keep and start with a length you feel comfortable with.',
      },
      {
        title: 'Ask for a quick styling demo',
        text: 'Before you leave, ask how to recreate the finish at home. Mention the products and tools you already use so the advice fits your routine.',
      },
    ],
  },
] as const

export function findArticle(slug: string) {
  return articles.find((article) => article.slug === slug)
}
