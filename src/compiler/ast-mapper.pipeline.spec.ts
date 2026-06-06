import { AstNodeKind } from './interfaces/ast-node.interface';
import { AstMapperService } from './ast-mapper.service';
import { CompilerService } from './compiler.service';
import { LexerService } from './lexer/lexer.service';
import { ParserService } from './parser/parser.service';
import { SemanticCheckerService } from './semantic/semantic-checker.service';

/** CV estilo plantilla: rol|empresa y fechas en línea aparte (regresión ranking 0 %). */
const ricardoLikeCv = [
  'RICARDO ALARCÓN',
  'r.alarcon.dev@email.com',
  '+54 11 0000-0000',
  '',
  'Experiencia',
  'Senior Full Stack Developer | Tech Solutions SA',
  'Enero 2020 – Presente',
  'TypeScript, React, Node.js, NestJS, PostgreSQL, Jest, REST APIs.',
  'Software Engineer | Previous Corp',
  '2016 – 2019',
  '',
  'Educación',
  'Licenciatura en Informática',
  'Universidad Nacional',
  '2012 – 2016',
  '',
  'Habilidades',
  'Git, Docker, Kubernetes',
  '',
  'Idiomas',
  'Inglés técnico B2',
  'Español nativo',
].join('\n');

/** Texto entregado por el usuario (RESUMEN + bullets + «Marzo – Diciembre» + educación con |). */
const ricardoUserPlainCv = `RICARDO ALARCÓN
Desarrollador Full Stack Senior
Ciudad de México | +52 55 9876 5432 | r.alarcon.dev@email.com
LinkedIn: linkedin.com/in/ricardo-dev-senior

RESUMEN PROFESIONAL
Ingeniero de Software con más de 8 años de experiencia especializado en el ecosistema JavaScript/TypeScript. Experto en el diseño y mantenimiento de APIs REST escalables con Node.js y NestJS, así como en el desarrollo de interfaces modernas y eficientes utilizando React. Sólida experiencia en pruebas unitarias y de integración con Jest, gestión de bases de datos PostgreSQL y metodologías ágiles, colaborando estrechamente con equipos de Producto y QA.

EXPERIENCIA LABORAL

Senior Full Stack Developer | TechSolutions Hub
Enero 2020 – Presente
• Arquitectura y desarrollo de microservicios utilizando NestJS y TypeScript, mejorando la escalabilidad del sistema en un 50%.
• Liderazgo del frontend migrando vistas legacy a componentes funcionales en React con hooks avanzados y Context API.
• Implementación de una estrategia de testing robusta con Jest, alcanzando una cobertura de código del 90%.
• Diseño y optimización de esquemas en PostgreSQL para manejar grandes volúmenes de transacciones diarias.
• Colaboración activa en revisiones de código (Code Reviews) y mentoría técnica para asegurar las mejores prácticas de desarrollo.

Full Stack Developer | InnovaSoft Global
Marzo 2016 – Diciembre 2019
• Desarrollo de APIs REST con Node.js y Express, integrando servicios de terceros y pasarelas de pago.
• Mantenimiento y despliegue de aplicaciones utilizando Git para el control de versiones y flujos de trabajo en equipo.
• Participación constante en reuniones de planificación con el equipo de QA para la definición de criterios de aceptación y resolución de bugs críticos.

HABILIDADES TÉCNICAS
• Lenguajes y Frameworks: TypeScript, JavaScript, Node.js, NestJS, React, Next.js.
• Bases de Datos: PostgreSQL, MongoDB, Redis.
• Herramientas y Otros: Git, REST APIs, Jest, Docker, Microservicios, CI/CD.

IDIOMAS
• Inglés: Nivel B2 (Competencia técnica completa, lectura y escritura de documentación).
• Español: Nativo.

EDUCACIÓN
Licenciatura en Ciencias de la Computación | Universidad Tecnológica Nacional`;

describe('Pipeline compilador → AstMapper (CV realistas)', () => {
  let compiler: CompilerService;
  let mapper: AstMapperService;

  beforeEach(() => {
    compiler = new CompilerService(
      new LexerService(),
      new ParserService(),
      new SemanticCheckerService(),
    );
    mapper = new AstMapperService();
  });

  it('mapea experiencias con fechas en segunda línea, skills e idiomas', () => {
    const { ast, symbolTable } = compiler.process(ricardoLikeCv);
    expect(ast.kind).toBe(AstNodeKind.CV);

    const mapped = mapper.mapCvAst(ast, ricardoLikeCv, symbolTable);
    expect(mapped.email).toBe('r.alarcon.dev@email.com');
    expect(mapped.experiences.length).toBeGreaterThanOrEqual(2);
    expect(mapped.experiences[0]?.startDate).not.toBeNull();
    expect(mapped.experiences[0]?.startDate?.getUTCFullYear()).toBe(2020);
    expect(mapped.experiences[1]?.startDate?.getUTCFullYear()).toBe(2016);

    const skillNames = mapped.skills.map((s) => s.name.toLowerCase());
    expect(skillNames.some((n) => n.includes('typescript'))).toBe(true);
    expect(skillNames.some((n) => n.includes('nestjs'))).toBe(true);

    expect(mapped.languages.length).toBeGreaterThanOrEqual(1);
    const langs = mapped.languages.join(' ').toLowerCase();
    expect(langs).toMatch(/ingl|españ|espanol/);
  });

  it('CV usuario: RESUMEN PROFESIONAL no rompe compile; 2 experiencias; educación con |; skills', () => {
    expect(() => compiler.process(ricardoUserPlainCv)).not.toThrow();
    const { ast, symbolTable } = compiler.process(ricardoUserPlainCv);
    const mapped = mapper.mapCvAst(ast, ricardoUserPlainCv, symbolTable);

    expect(mapped.email).toBe('r.alarcon.dev@email.com');
    expect(mapped.experiences.length).toBe(2);
    expect(mapped.experiences[0]?.startDate?.getUTCFullYear()).toBe(2020);
    expect(mapped.experiences[1]?.startDate?.getUTCFullYear()).toBe(2016);
    expect(mapped.experiences[1]?.endDate?.getUTCFullYear()).toBe(2019);

    expect(mapped.education[0]?.degree).toContain('Licenciatura');
    expect(mapped.education[0]?.institution).toMatch(/Universidad Tecnológica Nacional/);

    const skillNames = mapped.skills.map((s) => s.name.toLowerCase()).join(' ');
    expect(skillNames).toContain('typescript');
    expect(skillNames).toContain('nestjs');
  });

  it('«Por definir.» partido en dos líneas léxicas (Por / definir) se fusiona en un título coherente', () => {
    const plain = [
      'Datos personales',
      'Test User',
      'test.user@example.com',
      '',
      'Experiencia',
      'Senior Developer | ACME',
      '2020 – Presente',
      '',
      'Educación',
      'Por definir.',
      '',
      'Habilidades',
      '• TypeScript',
      '',
      'Idiomas',
      'Inglés B2',
    ].join('\n');
    const { ast, symbolTable } = compiler.process(plain);
    const mapped = mapper.mapCvAst(ast, plain, symbolTable);
    expect(mapped.education.length).toBe(1);
    expect(mapped.education[0]?.degree).toMatch(/por definir/i);
    expect(mapped.education[0]?.institution).toMatch(/sin instituci/i);
  });
});
