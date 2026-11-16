import { LibraryEntry } from '../models/book.model';
import { Profile } from '../models/social.model';
import { decodeProfile, encodeProfile } from './share-codec';

describe('share-codec', () => {
  const profile: Profile = { id: 'abc-123', name: 'Ana Lima', bio: 'Leio de tudo', goals: {} };
  const entries: LibraryEntry[] = [
    {
      book: { id: 'OL1W', title: 'Grande Sertão: Veredas', authors: ['Guimarães Rosa'], coverId: 42, year: 1956, pages: 600 },
      status: 'lido',
      rating: 3.5,
      liked: true,
      spice: 3,
      review: 'Nonada.\nViver é muito perigoso…',
      dateRead: '2026-03-10',
      addedAt: '2026-03-01T00:00:00.000Z',
      updatedAt: '2026-03-10T12:00:00.000Z',
    },
    {
      book: { id: 'OL2W', title: 'Torto Arado', authors: [] },
      status: 'quero-ler',
      rating: 0,
      liked: false,
      review: '',
      dateRead: null,
      addedAt: '2026-04-01T00:00:00.000Z',
      updatedAt: '2026-04-01T00:00:00.000Z',
    },
  ];

  it('codifica e decodifica o perfil sem perder dados', async () => {
    const code = await encodeProfile(profile, entries);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/); // seguro para URL

    const shared = await decodeProfile(code);
    expect(shared.id).toBe('abc-123');
    expect(shared.name).toBe('Ana Lima');
    expect(shared.entries.length).toBe(2);

    const [a, b] = shared.entries;
    expect(a.book).toEqual(entries[0].book);
    expect(a.status).toBe('lido');
    expect(a.rating).toBe(3.5);
    expect(a.liked).toBeTrue();
    expect(a.spice).toBe(3);
    expect(a.review).toBe(entries[0].review);
    expect(a.dateRead).toBe('2026-03-10');
    expect(b.status).toBe('quero-ler');
    expect(b.book.authors).toEqual([]);
    expect(b.dateRead).toBeNull();
    expect(b.spice).toBe(0);
  });

  it('rejeita links corrompidos', async () => {
    await expectAsync(decodeProfile('isso-nao-e-um-perfil')).toBeRejectedWithError(/inválido/);
  });
});
