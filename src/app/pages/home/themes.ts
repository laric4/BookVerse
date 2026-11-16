/** Temas que a pessoa pode escolher na página inicial. `subject` é o assunto na Open Library. */
export interface BookTheme {
  id: string;
  subject: string;
}

export const BOOK_THEMES: BookTheme[] = [
  { id: 'romance', subject: 'contemporary romance' },
  { id: 'dark-romance', subject: 'dark romance' },
  { id: 'romantasy', subject: 'romantasy' },
  { id: 'fantasia', subject: 'fantasy' },
  { id: 'suspense', subject: 'thriller' },
  { id: 'terror', subject: 'horror' },
  { id: 'misterio', subject: 'mystery' },
  { id: 'ficcao-cientifica', subject: 'science fiction' },
  { id: 'jovem-adulto', subject: 'young adult fiction' },
  { id: 'lgbt', subject: 'lgbtq' },
  { id: 'historico', subject: 'historical fiction' },
  { id: 'classicos', subject: 'classic literature' },
  { id: 'poesia', subject: 'poetry' },
  { id: 'autoajuda', subject: 'self-help' },
  { id: 'biografia', subject: 'biography' },
];

/** Escolha inicial, até a pessoa mudar */
export const DEFAULT_THEMES = ['romance', 'dark-romance', 'fantasia'];
