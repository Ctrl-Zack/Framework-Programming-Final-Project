import { describe, expect, it } from 'vitest';
import { mixtapeSchema, passwordRule, profileSchema, registerSchema } from './schemas';

const valid = {
  email: 'fan@example.com',
  username: 'tape_fan',
  displayName: 'Tape Fan',
  password: 'Str0ng#Pass',
  artistName: '',
};

describe('form schemas (mirror the backend DTOs)', () => {
  it('accepts a valid listener registration', () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ['short', 'Ab1#'],
    ['no uppercase', 'str0ng#pass'],
    ['no lowercase', 'STR0NG#PASS'],
    ['no digit', 'Strong#Pass'],
    ['no symbol', 'Str0ngPass1'],
    ['too long', `Aa1#${'x'.repeat(61)}`],
  ])('rejects a password that is %s', (_, password) => {
    expect(passwordRule.safeParse(password).success).toBe(false);
  });

  it('uses the same symbol set as the backend: € is not a symbol there', () => {
    expect(passwordRule.safeParse('Str0ngPass€').success).toBe(false);
    expect(passwordRule.safeParse('Str0ng Pass').success).toBe(true); // space counts
  });

  it.each(['ab', 'has space', 'x'.repeat(21), 'dash-name'])(
    'rejects the username "%s"',
    (username) => {
      expect(registerSchema.safeParse({ ...valid, username }).success).toBe(false);
    },
  );

  it('artist name is optional, but 2-60 characters when given', () => {
    expect(registerSchema.safeParse({ ...valid, artistName: 'Tape Band' }).success).toBe(true);
    expect(registerSchema.safeParse({ ...valid, artistName: 'X' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, artistName: 'x'.repeat(61) }).success).toBe(false);
  });
});

describe('mixtape and profile schemas', () => {
  const mixtape = {
    title: 'Late Night',
    description: '',
    visibility: 'PRIVATE',
    cassetteColor: '#2E86AB',
    allowDuplicates: false,
  };

  it('accepts a valid mixtape and trims the title', () => {
    expect(mixtapeSchema.parse({ ...mixtape, title: '  Late Night ' }).title).toBe('Late Night');
  });

  it('refuses an empty title, a long description and a colour that is not #RRGGBB', () => {
    expect(mixtapeSchema.safeParse({ ...mixtape, title: '   ' }).success).toBe(false);
    expect(mixtapeSchema.safeParse({ ...mixtape, description: 'x'.repeat(501) }).success).toBe(
      false,
    );
    expect(mixtapeSchema.safeParse({ ...mixtape, cassetteColor: 'blue' }).success).toBe(false);
  });

  it('limits the display name to 1-50 and the bio to 300 characters', () => {
    expect(profileSchema.safeParse({ displayName: 'Ana', bio: '' }).success).toBe(true);
    expect(profileSchema.safeParse({ displayName: '', bio: '' }).success).toBe(false);
    expect(profileSchema.safeParse({ displayName: 'Ana', bio: 'x'.repeat(301) }).success).toBe(
      false,
    );
  });
});
