import {
  collectSkillLexemesFromBlob,
  extractFirstEmailFromText,
  parseRangeFromLine,
  splitExperienceParagraphs,
} from './ast-mapper.helpers';

describe('ast-mapper.helpers — fechas y habilidades reales de CV', () => {
  it('parseRangeFromLine: año–presente y mes + año – presente', () => {
    expect(parseRangeFromLine('Dev — ACME — 2020–present')).toEqual({
      start: new Date(Date.UTC(2020, 0, 1)),
      end: null,
    });
    expect(parseRangeFromLine('Senior — Hub — Enero 2020 – Presente')).toEqual({
      start: new Date(Date.UTC(2020, 0, 1)),
      end: null,
    });
    expect(parseRangeFromLine('Rol — Co — Enero 2016 – 2019')).toEqual({
      start: new Date(Date.UTC(2016, 0, 1)),
      end: new Date(Date.UTC(2019, 11, 31)),
    });
    expect(parseRangeFromLine('Marzo 2016 – Diciembre 2019')).toEqual({
      start: new Date(Date.UTC(2016, 0, 1)),
      end: new Date(Date.UTC(2019, 11, 31)),
    });
  });

  it('collectSkillLexemesFromBlob: detecta REST APIs y Jest', () => {
    const s = collectSkillLexemesFromBlob('Stack: TypeScript, React, REST APIs, Jest');
    expect(s).toEqual(expect.arrayContaining(['TypeScript', 'React', 'REST APIs', 'Jest']));
  });

  it('splitExperienceParagraphs: fechas en línea siguiente a «Rol | Empresa» no parten bloque huérfano', () => {
    const lines = [
      'Senior Full Stack | ACME Labs',
      'Enero 2020 – Presente',
      'APIs REST con NestJS.',
      'Developer | Otra SA',
      '2018 – 2019',
    ];
    const paras = splitExperienceParagraphs(lines);
    expect(paras).toHaveLength(2);
    expect(paras[0]?.join('\n')).toContain('ACME');
    expect(paras[0]?.join('\n')).toContain('2020');
    expect(paras[1]?.[0]).toContain('Otra SA');
    expect(paras[1]?.join('\n')).toContain('2018');
  });

  it('extractFirstEmailFromText: encuentra correo en texto libre', () => {
    expect(extractFirstEmailFromText('Contacto r.alarcon.dev@email.com fin')).toBe(
      'r.alarcon.dev@email.com',
    );
  });
});
