import { StarsPipe } from './stars.pipe';

describe('StarsPipe', () => {
  const pipe = new StarsPipe();

  it('converte notas em estrelas', () => {
    expect(pipe.transform(0)).toBe('');
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(0.5)).toBe('½');
    expect(pipe.transform(3)).toBe('★★★');
    expect(pipe.transform(4.5)).toBe('★★★★½');
  });
});
