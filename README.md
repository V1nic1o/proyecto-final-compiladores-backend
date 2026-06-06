# ATS — Backend (NestJS)

API del **Applicant Tracking System** del proyecto final de **Compiladores**: procesa currículums como documentos estructurados (léxico → sintaxis → AST → semántica), persiste candidatos y vacantes, calcula **compatibilidad** y **ranking**, y expone reportes en PDF y métricas de dashboard.

## Documentación del entregable

| Documento | Contenido |
|-----------|-----------|
| [MANUAL_TECNICO.md](./MANUAL_TECNICO.md) | Gramática, tokens, regex, reglas sintácticas, AST, tabla de símbolos, arquitectura del servidor y compilador. |
| [MANUAL_USUARIO.md](./MANUAL_USUARIO.md) | Instalación y uso de **este** API; integración con el frontend en otro repositorio. |

La **presentación final** debe cubrir: funcionamiento, arquitectura, fases del compilador, AST, manejo de errores y demostración en vivo (ver criterios en el enunciado del curso). Los módulos del compilador, con enlaces al código, están en [Compilador — archivos principales](#compilador--archivos-principales).

## Alineación con el enunciado (resumen)

- **Carga de CV:** texto, JSON, XML, PDF (extracción con `pdf-parse`).
- **Compilador:** analizador léxico, sintáctico, AST, tabla de símbolos, validaciones semánticas, errores por fase (`LEXICAL` / `SYNTACTIC` / `SEMANTIC`).
- **Compatibilidad:** comparación candidato–vacante, porcentaje, faltantes, ranking.
- **Requisitos técnicos adicionales:** reportes PDF, dashboard `/stats/dashboard`, visualización del AST vía API `GET /candidates/:id/analysis-ast`.
- **“IA”:** clasificación **ALTO / MEDIO / BAJO** por **reglas deterministas** sobre scores y requisitos (`matching/candidate-potential.heuristic.ts`), sin modelo de lenguaje externo.

## Stack tecnológico

| Capa | Tecnologías |
|------|-------------|
| Runtime | **Node.js** 20.x (ver `engines` en `package.json`) |
| Framework API | **NestJS** 11 |
| Lenguaje | **TypeScript** |
| Datos | **PostgreSQL** + **Prisma** ORM (`@prisma/client`) |
| Auth | **JWT** (`@nestjs/jwt`), **Passport** (`passport-jwt`), **bcrypt** |
| Validación API | **class-validator**, **class-transformer** |
| Documentación API | **Swagger** (`@nestjs/swagger`) — `/api` |
| CV XML | **fast-xml-parser** |
| PDF | **pdf-parse** (texto embebido), **pdfkit** (reportes) |
| Calidad | **Jest**, **ESLint**, **Prettier** (según scripts del proyecto) |

Roles de aplicación: `ADMIN`, `RECRUITER`, `CANDIDATE`.

## Puesta en marcha rápida

```bash
cd ats-backend
npm install
cp .env.example .env   # completar DATABASE_URL, JWT_SECRET, etc.
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```

- API: `http://localhost:3000` (o el `PORT` definido).
- Swagger: `http://localhost:3000/api`.

Variables mínimas: ver [.env.example](./.env.example) (`DATABASE_URL`, `JWT_SECRET`, `FRONTEND_ORIGINS`).

## Scripts

| Comando | Uso |
|---------|-----|
| `npm run start:dev` | Desarrollo |
| `npm run build` | Compilación |
| `npm test` | Pruebas Jest |
| `npm run lint` | ESLint |
| `npx prisma studio` | Inspección de datos |

## Organización del código

| Carpeta | Rol |
|---------|-----|
| `src/compiler/` | Lexer, parser, validadores, AST, semántica, tabla de símbolos |
| `src/candidates/` | Upload CV, mapeo AST → entidades, Prisma |
| `src/vacancies/` | CRUD vacantes y requisitos |
| `src/matching/` | Scores, ranking, heurística de potencial |
| `src/stats/` | Métricas agregadas |
| `src/reports/` | Generación PDF |
| `src/auth/` | Login, JWT, roles |

## Compilador — archivos principales

Índice del **pipeline de compilación** en `src/compiler/`. Recorrer en orden **1 → 11** (el **12** es opcional).

```
Texto del CV → Léxico → Sintaxis → AST → Semántica (+ tabla de símbolos) → Matching (ATS)
```

**Cómo revisar:** en el IDE, **Cmd/Ctrl + clic** en el archivo de la fila → mostrar el código indicado en *Revisar en el código* → volver a esta tabla para la siguiente fila.

| # | Archivo | Qué hace | Revisar en el código |
|---|---------|----------|----------------------|
| **1** | [compiler.service.ts](./src/compiler/compiler.service.ts) | Orquesta todo el pipeline | Método `process` (~L28–44): validación léxica → `tokenize` → `parse` → normalizar secciones → `assertStrictSectionOrder` → `semantic.analyze` → `{ ast, symbolTable }` |
| **2** | [token.interface.ts](./src/compiler/interfaces/token.interface.ts) | Tokens del enunciado | Enum `TokenType` e interfaz `Token` (tipo, lexema, línea, columna) |
| **3** | [grammar.constants.ts](./src/compiler/shared/grammar.constants.ts) | Regex y sinónimos de sección | `SECTION_SYNONYMS` y `LEX_RULE_ORDER` (orden de las regex) |
| **4** | [lexer.service.ts](./src/compiler/lexer/lexer.service.ts) | Analizador léxico | `tokenize`: recorrido por líneas; títulos → `SECTION_TITLE`; resto → reglas léxicas |
| **5** | [strict-section-order.validator.ts](./src/compiler/parser/strict-section-order.validator.ts) | Gramática EBNF + reglas | Comentario EBNF al inicio; cuatro secciones obligatorias y orden canónico (`SYN_STRICT_*`) |
| **6** | [parser.service.ts](./src/compiler/parser/parser.service.ts) | Sintaxis + construcción del AST | `parse` y agrupación por segmentos entre `SECTION_TITLE`; comentario de gramática al inicio |
| **7** | [ast-node.interface.ts](./src/compiler/interfaces/ast-node.interface.ts) | Estructura del árbol | `AstNodeKind` y `AstNode` (ramas del CV, hijos, `SourceSpan`) |
| **8** | [symbol-table.interface.ts](./src/compiler/interfaces/symbol-table.interface.ts) | Tabla de símbolos | `SymbolKind` y `SymbolTable` (mapa de símbolos del documento) |
| **9** | [semantic-checker.service.ts](./src/compiler/semantic/semantic-checker.service.ts) | Validaciones semánticas | `analyze(ast)`: registra símbolos; valida edad, fechas, certificaciones, experiencia |
| **10** | [compiler-error.ts](./src/common/errors/compiler-error.ts) | Errores por fase | `CompilerError`: `phase` (`LEXICAL` \| `SYNTACTIC` \| `SEMANTIC`), `code`, `message`, `toPayload()` |
| **11** | [matching.service.ts](./src/matching/matching.service.ts) | Compatibilidad / ranking | `computeCompatibility`: skills, años, educación, idiomas → % y faltantes |
| *12* | [compiler-defense.spec.ts](./src/compiler/compiler-defense.spec.ts) | Pruebas del compilador *(opc.)* | Casos Jest válidos/inválidos; ejecutar con `npm test` |

Detalle de gramática, tokens y arquitectura: [MANUAL_TECNICO.md](./MANUAL_TECNICO.md).

## Licencia

Definir según la asignatura o el equipo.
