import { CompilerError } from '../common/errors/compiler-error';
import { CompilerPhase } from '../common/errors/compiler-phase.enum';
import { AstNodeKind } from './interfaces/ast-node.interface';
import { CompilerService } from './compiler.service';
import { LexerService } from './lexer/lexer.service';
import { ParserService } from './parser/parser.service';
import { SemanticCheckerService } from './semantic/semantic-checker.service';

describe('Defensa del compilador (casos mínimos)', () => {
  let compiler: CompilerService;

  beforeEach(() => {
    compiler = new CompilerService(
      new LexerService(),
      new ParserService(),
      new SemanticCheckerService(),
    );
  });

  const validCv = [
    'María García',
    'maria@example.com',
    '',
    'Experiencia',
    'Desarrolladora — ACME — 2022–present',
    '',
    'Educación',
    'Universidad Nacional — Ingeniería — 2020',
    '',
    'Habilidades',
    'Python',
  ].join('\n');

  it('acepta RESUMEN PROFESIONAL fusionado con datos (título en SECTION_SYNONYMS)', () => {
    const withSummary = [
      'Ricardo Test',
      'r.test@email.com',
      '',
      'RESUMEN PROFESIONAL',
      'Stack JavaScript y NestJS.',
      '',
      'Experiencia laboral',
      'Dev Senior | Labs — Enero 2020 – Presente',
      '',
      'Educación',
      'Universidad — Licenciatura — 2012 – 2016',
      '',
      'Habilidades técnicas',
      'TypeScript',
    ].join('\n');
    expect(() => compiler.process(withSummary)).not.toThrow();
  });

  it('acepta un CV mínimo válido', () => {
    expect(() => compiler.process(validCv)).not.toThrow();
    const result = compiler.process(validCv);
    expect(result.ast).toBeDefined();
    expect(result.symbolTable.entries.size).toBeGreaterThan(0);
  });

  it('fusiona preámbulo + «Datos personales» duplicado (típico en PDF)', () => {
    const preamblePlusTitled = [
      'Valdez Cruz',
      'ev207570@gmail.com',
      'Teléfono: 000',
      '',
      'Datos personales',
      'Ciudad: ejemplo',
      '',
      'Experiencia',
      'Dev — ACME — 2020–present',
      '',
      'Educación',
      'Universidad — Ing — 2018',
      '',
      'Habilidades',
      'Python',
    ].join('\n');
    expect(() => compiler.process(preamblePlusTitled)).not.toThrow();
    const { ast } = compiler.process(preamblePlusTitled);
    const main = ast.children?.filter((c) =>
      [AstNodeKind.DATOS_PERSONALES, AstNodeKind.EXPERIENCIA, AstNodeKind.EDUCACION, AstNodeKind.HABILIDADES].includes(
        c.kind,
      ),
    );
    expect(main?.filter((c) => c.kind === AstNodeKind.DATOS_PERSONALES)).toHaveLength(1);
  });

  it('acepta títulos de educación alternativos y prefijo numerado (plantillas CV)', () => {
    const estudiosHeading = [
      'Nombre Apellido',
      'mail@test.com',
      '',
      'Experiencia',
      'Dev — ACME — 2020–present',
      '',
      '3. Estudios universitarios',
      'Universidad Nacional — Ingeniería — 2018',
      '',
      'Habilidades',
      'Java',
    ].join('\n');
    expect(() => compiler.process(estudiosHeading)).not.toThrow();
  });

  it('acepta sección Educación vacía explícita (solo título)', () => {
    const emptyEdu = [
      'Ana Ruiz',
      'ana@test.com',
      '',
      'Experiencia',
      'Dev — Labs — 2019–present',
      '',
      'Educación',
      '',
      'Habilidades',
      'Go',
    ].join('\n');
    expect(() => compiler.process(emptyEdu)).not.toThrow();
  });

  it('reporta error léxico con formato estándar (phase, code, message)', () => {
    const bell = '\x07CV con carácter de control prohibido';
    expect(() => compiler.process(bell)).toThrow(CompilerError);
    try {
      compiler.process(bell);
    } catch (e) {
      expect(e).toBeInstanceOf(CompilerError);
      const payload = (e as CompilerError).toPayload();
      expect(payload.phase).toBe(CompilerPhase.LEXICAL);
      expect(payload.code).toBe('LEX_CONTROL_CHARACTER_FORBIDDEN');
      expect(typeof payload.message).toBe('string');
    }
  });

  it('rechaza CV sin las cuatro secciones principales reconocibles', () => {
    const bad = ['Luis', 'luis@test.com', '', 'Aficiones', 'Leer libros'].join('\n');
    expect(() => compiler.process(bad)).toThrow(CompilerError);
    try {
      compiler.process(bad);
    } catch (e) {
      expect(e).toBeInstanceOf(CompilerError);
      const payload = (e as CompilerError).toPayload();
      expect(payload.phase).toBe(CompilerPhase.SYNTACTIC);
      expect(payload.code).toBe('SYN_STRICT_MISSING_MAIN_SECTION');
      expect(typeof payload.message).toBe('string');
    }
  });

  it('reporta error semántico con formato estándar (edad vs educación)', () => {
    const inconsistent = [
      'Paula Ruiz',
      'Edad: 25',
      'paula@test.com',
      '',
      'Experiencia',
      'Analista — Firm — 2020–present',
      '',
      'Educación',
      'Universidad — Carrera — 1990',
      '',
      'Habilidades',
      'Git',
    ].join('\n');
    expect(() => compiler.process(inconsistent)).toThrow(CompilerError);
    try {
      compiler.process(inconsistent);
    } catch (e) {
      expect(e).toBeInstanceOf(CompilerError);
      const payload = (e as CompilerError).toPayload();
      expect(payload.phase).toBe(CompilerPhase.SEMANTIC);
      expect(payload.code).toBe('SEM_AGE_EDUCATION_INCONSISTENT');
      expect(typeof payload.message).toBe('string');
    }
  });

  it('acepta años en texto de habilidades (CV real: «desde 2020», CI/CD, etc.)', () => {
    const withYearInSkills = [
      'Ricardo Alarcon',
      'r.alarcon.dev@email.com',
      '',
      'Experiencia',
      'Senior Full Stack Developer | TechSolutions Hub — Enero 2020 – Presente',
      '',
      'Educacion',
      'Licenciatura en Ciencias de la Computacion — Universidad Tecnologica Nacional — 2012–2016',
      '',
      'Habilidades',
      'TypeScript, React, NestJS desde 2020, CI/CD con Git',
      '',
      'Idiomas',
      'Ingles B2 tecnico',
      'Espanol nativo',
    ].join('\n');
    expect(() => compiler.process(withYearInSkills)).not.toThrow();
    const { ast } = compiler.process(withYearInSkills);
    const hab = ast.children?.find((c) => c.kind === AstNodeKind.HABILIDADES);
    const skillLines = hab?.children?.filter((c) => c.kind === AstNodeKind.SKILL_ITEM || c.kind === AstNodeKind.TEXT_LINE) ?? [];
    expect(skillLines.length).toBeGreaterThan(0);
  });

  it('acepta secciones principales en orden distinto al canónico en el documento (AST normalizado)', () => {
    const wrongOrderInDoc = [
      'Ana López',
      'ana@example.com',
      '',
      'Educación',
      'Universidad — Ing — 2020',
      '',
      'Experiencia',
      'Dev — ACME — 2021–present',
      '',
      'Habilidades',
      'Python',
    ].join('\n');
    expect(() => compiler.process(wrongOrderInDoc)).not.toThrow();
    const { ast } = compiler.process(wrongOrderInDoc);
    const mainKinds =
      ast.children
        ?.filter((c) =>
          [
            AstNodeKind.DATOS_PERSONALES,
            AstNodeKind.EXPERIENCIA,
            AstNodeKind.EDUCACION,
            AstNodeKind.HABILIDADES,
          ].includes(c.kind),
        )
        .map((c) => c.kind) ?? [];
    expect(mainKinds).toEqual([
      AstNodeKind.DATOS_PERSONALES,
      AstNodeKind.EXPERIENCIA,
      AstNodeKind.EDUCACION,
      AstNodeKind.HABILIDADES,
    ]);
  });

  it('no trata cifras tipo teléfono como año académico en educación (solo 19xx/20xx para futuro implausible)', () => {
    const phoneInEdu = [
      'Ana Ruiz',
      'ana@test.com',
      '',
      'Experiencia',
      'Dev — ACME — 2020–2024',
      '',
      'Educación',
      'Tel. alterno 4526-8860 (referencia)',
      'Universidad Nacional — Ingeniería — 2019–2023',
      '',
      'Habilidades',
      'Python',
    ].join('\n');
    expect(() => compiler.process(phoneInEdu)).not.toThrow();
  });

  it('detecta solape de rangos de años en experiencia', () => {
    const overlap = [
      'Ana López',
      'ana@example.com',
      '',
      'Experiencia',
      'Dev — ACME — 2020–2024',
      'Lead — Otra — 2022–2023',
      '',
      'Educación',
      'Universidad — Ing — 2016–2020',
      '',
      'Habilidades',
      'Python',
    ].join('\n');
    expect(() => compiler.process(overlap)).toThrow(CompilerError);
    try {
      compiler.process(overlap);
    } catch (e) {
      expect((e as CompilerError).toPayload().code).toBe('SEM_EXP_OVERLAPPING_YEAR_RANGES');
    }
  });

  it('detecta suma acumulada de experiencia implausible', () => {
    const tooMuch = [
      'Bob',
      'bob@example.com',
      '',
      'Experiencia',
      'Contador — A — 1970–1980',
      'Contador — B — 1981–1991',
      'Contador — C — 1992–2002',
      'Contador — D — 2003–2013',
      'Contador — E — 2014–2024',
      'Contador — F — 2025–2035',
      'Contador — G — 2036–2046',
      'Contador — H — 2047–2050',
      '',
      'Educación',
      'Universidad — Ing — 1970',
      '',
      'Habilidades',
      'Go',
    ].join('\n');
    expect(() => compiler.process(tooMuch)).toThrow(CompilerError);
    try {
      compiler.process(tooMuch);
    } catch (e) {
      expect((e as CompilerError).toPayload().code).toBe('SEM_EXP_IMPLAUSIBLE_CUMULATIVE_YEARS');
    }
  });

  it('detecta experiencia con inicio anterior al menor año citado en educación', () => {
    const beforeEdu = [
      'Carla',
      'carla@example.com',
      '',
      'Experiencia',
      'Aux — X — 2008–2010',
      '',
      'Educación',
      'Universidad — Ing — 2012–2016',
      '',
      'Habilidades',
      'SQL',
    ].join('\n');
    expect(() => compiler.process(beforeEdu)).toThrow(CompilerError);
    try {
      compiler.process(beforeEdu);
    } catch (e) {
      expect((e as CompilerError).toPayload().code).toBe('SEM_EXP_YEAR_BEFORE_FIRST_EDUCATION_YEAR');
    }
  });
});
