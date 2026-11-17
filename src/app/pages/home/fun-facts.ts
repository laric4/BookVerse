import { Lang } from '../../i18n/dictionary';

type Text = Record<Lang, string>;

/** Curiosidades do mundo dos livros (seção "Você sabia?" da página inicial). */
export interface FunFact {
  icon: string;
  title: Text;
  text: Text;
}

/** Livros que viraram filme. */
export interface Adaptation {
  title: Text;
  author: string;
  bookYear: number;
  filmYear: string;
  /** Busca usada no link para o livro */
  query: string;
  note: Text;
  /** Cores da capa desenhada */
  colors: [string, string];
}

export const FUN_FACTS: FunFact[] = [
  {
    icon: '📚',
    title: { pt: 'Tsundoku', en: 'Tsundoku' },
    text: {
      pt: 'Existe uma palavra japonesa para o hábito de comprar livros e deixá-los empilhados sem ler. Alguém aí se identifica?',
      en: "There's a Japanese word for buying books and letting them pile up unread. Sound familiar?",
    },
  },
  {
    icon: '👃',
    title: { pt: 'Cheiro de livro velho', en: 'Old book smell' },
    text: {
      pt: 'Aquele aroma vem da decomposição do papel: a lignina libera compostos como a vanilina, parecida com baunilha.',
      en: 'That aroma comes from paper breaking down: lignin releases compounds like vanillin, close to vanilla.',
    },
  },
  {
    icon: '🔍',
    title: { pt: 'A rainha do crime', en: 'Queen of Crime' },
    text: {
      pt: 'Agatha Christie é a romancista mais vendida de todos os tempos segundo o Guinness, com cerca de 2 bilhões de exemplares.',
      en: 'Agatha Christie is the best-selling novelist of all time according to Guinness, with around 2 billion copies.',
    },
  },
  {
    icon: '⚡',
    title: { pt: 'Doze “nãos”', en: 'Twelve rejections' },
    text: {
      pt: 'O primeiro Harry Potter foi recusado por 12 editoras antes de ser aceito pela Bloomsbury, em 1997.',
      en: 'The first Harry Potter book was turned down by 12 publishers before Bloomsbury accepted it in 1997.',
    },
  },
  {
    icon: '🧟',
    title: { pt: 'Escrito aos 18', en: 'Written at 18' },
    text: {
      pt: 'Mary Shelley começou a escrever Frankenstein aos 18 anos, durante um desafio de histórias de terror entre amigos.',
      en: 'Mary Shelley started writing Frankenstein at 18, during a ghost-story challenge among friends.',
    },
  },
  {
    icon: '📏',
    title: { pt: 'O romance mais longo', en: 'The longest novel' },
    text: {
      pt: 'Em Busca do Tempo Perdido, de Marcel Proust, tem cerca de 1,2 milhão de palavras e está no Guinness.',
      en: "Marcel Proust's In Search of Lost Time runs about 1.2 million words and holds a Guinness record.",
    },
  },
  {
    icon: '🥚',
    title: { pt: 'Uma aposta de 50 palavras', en: 'A 50-word bet' },
    text: {
      pt: 'Dr. Seuss escreveu Green Eggs and Ham usando só 50 palavras diferentes, por causa de uma aposta com seu editor.',
      en: 'Dr. Seuss wrote Green Eggs and Ham using only 50 different words, on a bet with his publisher.',
    },
  },
  {
    icon: '🏛️',
    title: { pt: 'Machado fundador', en: 'Founding father' },
    text: {
      pt: 'Machado de Assis foi um dos fundadores e o primeiro presidente da Academia Brasileira de Letras, em 1897.',
      en: 'Machado de Assis co-founded the Brazilian Academy of Letters in 1897 and was its first president.',
    },
  },
];

export const ADAPTATIONS: Adaptation[] = [
  {
    title: { pt: 'O Senhor dos Anéis', en: 'The Lord of the Rings' },
    author: 'J.R.R. Tolkien',
    bookYear: 1954,
    filmYear: '2001–2003',
    query: 'The Lord of the Rings Tolkien',
    note: {
      pt: 'O Retorno do Rei ganhou 11 Oscars, empatando o recorde da história.',
      en: 'The Return of the King won 11 Oscars, tying the all-time record.',
    },
    colors: ['#c79a3b', '#3a2410'],
  },
  {
    title: { pt: 'Duna', en: 'Dune' },
    author: 'Frank Herbert',
    bookYear: 1965,
    filmYear: '2021',
    query: 'Dune Frank Herbert',
    note: {
      pt: 'Considerado “infilmável” por décadas, virou duas partes nas mãos de Denis Villeneuve.',
      en: 'Long called "unfilmable", it became a two-part epic under Denis Villeneuve.',
    },
    colors: ['#e0a458', '#5b2a12'],
  },
  {
    title: { pt: 'Jogos Vorazes', en: 'The Hunger Games' },
    author: 'Suzanne Collins',
    bookYear: 2008,
    filmYear: '2012',
    query: 'The Hunger Games Suzanne Collins',
    note: {
      pt: 'A saudação de três dedos do filme virou símbolo de protestos reais pelo mundo.',
      en: "The film's three-finger salute became a symbol in real protests around the world.",
    },
    colors: ['#e2683c', '#2a0d08'],
  },
  {
    title: { pt: 'Orgulho e Preconceito', en: 'Pride and Prejudice' },
    author: 'Jane Austen',
    bookYear: 1813,
    filmYear: '2005',
    query: 'Pride and Prejudice Jane Austen',
    note: {
      pt: 'Quase 200 anos depois, Elizabeth e Darcy ganharam a versão com Keira Knightley.',
      en: 'Nearly 200 years later, Elizabeth and Darcy got the Keira Knightley version.',
    },
    colors: ['#d9a0b8', '#4a1f3a'],
  },
  {
    title: { pt: 'O Poderoso Chefão', en: 'The Godfather' },
    author: 'Mario Puzo',
    bookYear: 1969,
    filmYear: '1972',
    query: 'The Godfather Mario Puzo',
    note: {
      pt: 'O próprio Puzo coescreveu o roteiro, que levou o Oscar de melhor roteiro adaptado.',
      en: 'Puzo co-wrote the screenplay himself, which won the Oscar for Best Adapted Screenplay.',
    },
    colors: ['#9b9b9b', '#111111'],
  },
  {
    title: { pt: 'Garota Exemplar', en: 'Gone Girl' },
    author: 'Gillian Flynn',
    bookYear: 2012,
    filmYear: '2014',
    query: 'Gone Girl Gillian Flynn',
    note: {
      pt: 'Gillian Flynn adaptou o próprio livro para o filme de David Fincher.',
      en: "Gillian Flynn adapted her own novel for David Fincher's film.",
    },
    colors: ['#8fb3c9', '#16242e'],
  },
  {
    title: { pt: 'Me Chame Pelo Seu Nome', en: 'Call Me by Your Name' },
    author: 'André Aciman',
    bookYear: 2007,
    filmYear: '2017',
    query: 'Call Me by Your Name Aciman',
    note: {
      pt: 'O roteiro de James Ivory ganhou o Oscar, tornando-o o vencedor mais velho da categoria.',
      en: "James Ivory's script won the Oscar, making him the category's oldest winner.",
    },
    colors: ['#f0c27a', '#6b3b1f'],
  },
  {
    title: { pt: 'O Silêncio dos Inocentes', en: 'The Silence of the Lambs' },
    author: 'Thomas Harris',
    bookYear: 1988,
    filmYear: '1991',
    query: 'The Silence of the Lambs Thomas Harris',
    note: {
      pt: 'Um dos três filmes a levar os cinco principais Oscars, incluindo melhor filme.',
      en: 'One of only three films to win all five major Oscars, including Best Picture.',
    },
    colors: ['#c58f8f', '#1c0d14'],
  },
];
