# Manual técnico — Backend (ATS + compilador)

Este documento cubre lo solicitado en el **manual técnico** del proyecto: gramática, tokens, expresiones regulares, reglas sintácticas, AST, tabla de símbolos y arquitectura. **No** incluye la guía de uso final (ver [MANUAL_USUARIO.md](./MANUAL_USUARIO.md) en este mismo repositorio).

Las rutas de código son relativas a la carpeta `src/` de este proyecto.

---

## 1. Arquitectura del sistema

### 1.1 Vista general

```
Cliente (frontend) ──HTTPS/JWT──► NestJS AppModule
                                      │
          ┌───────────────────────────┼───────────────────────────┐
          ▼                           ▼                           ▼
      auth/                      vacancies/                  candidates/
          │                           │                           │
          └───────────┬───────────────┴───────────────┬───────────┘
                      ▼                               ▼
                 PrismaService ◄────────────── matching/ stats/ reports/
                      │
                 PostgreSQL
```

- **`compiler/`:** pipeline del compilador (sin I/O de red; recibe `string`).
- **`candidates/`:** orquesta compilación + `AstMapperService` + persistencia transaccional.
- **`matching/`:** lee candidatos postulados a una vacante y `Vacancy`; devuelve breakdown y ordena ranking.
- **`reports/`:** PDF con datos de candidato o listados de cumplimiento.
- **`stats/`:** agregados para dashboard.

### 1.2 Pipeline del compilador (orden)

Implementado en `compiler/compiler.service.ts`:

1. Validación léxica de entrada bruta (`lexical/lexical-post-validator.ts`).
2. **Lexer** → `Token[]` (`lexer/lexer.service.ts`).
3. Post-validación de tokens `EMAIL` (`assertEmailTokensLexicallyValid`).
4. **Parser** → AST raíz `CV` (`parser/parser.service.ts`).
5. `coalesceDuplicateMainSections` + `normalizeCanonicalMainSectionOrder`.
6. `assertStrictSectionOrder` (reglas sintácticas del esqueleto).
7. Opcional: `assertSubstantiveCvContent` (`parser/cv-substance.validator.ts`).
8. **Semántica** → `SymbolTable` (`semantic/semantic-checker.service.ts`).

### 1.3 Formato de error estándar

`common/errors/compiler-error.ts`: excepciones con `phase` (`LEXICAL` | `SYNTACTIC` | `SEMANTIC`), `code`, `message` y opcionalmente `line` / columna vía `toPayload()` para la API.

---

## 2. Gramática utilizada

El CV en **texto plano** se modela como secuencia de bloques delimitados por líneas reconocidas como **título de sección** (`SECTION_TITLE` en el lexer). El parser agrupa tokens hasta el siguiente título.

### 2.1 EBNF (documentada en código)

Fuente canónica: comentarios en `compiler/parser/strict-section-order.validator.ts`.

```ebnf
CV              ::= MainSection+ ExtraSection*
MainSection     ::= DatosPersonales | Experiencia | Educacion | Habilidades
DatosPersonales ::= sinónimos → rama DATOS_PERSONALES  (* preámbulo sin título cuenta como datos *)
Experiencia     ::= sinónimos → rama EXPERIENCIA
Educacion       ::= sinónimos → rama EDUCACION
Habilidades     ::= sinónimos → rama HABILIDADES
ExtraSection    ::= p. ej. Idiomas (* no sustituyen las cuatro principales *)
```

**Restricción obligatoria:** tras normalización en `CompilerService`, deben existir **exactamente una vez cada una** de las cuatro ramas principales, en orden canónico en el AST: `DATOS_PERSONALES` → `EXPERIENCIA` → `EDUCACION` → `HABILIDADES`.

JSON/XML/PDF se convierten primero a texto canónico (`candidates/cv-format/`) y reutilizan el mismo pipeline.

---

## 3. Tokens definidos

Enum `TokenType` en `compiler/interfaces/token.interface.ts`:

| Token | Rol |
|-------|-----|
| `SECTION_TITLE` | Línea que coincide con sinónimos de sección (`SECTION_SYNONYMS`). |
| `EMAIL` | Correo electrónico. |
| `PHONE` | Teléfono. |
| `URL` | URL http(s) o www. |
| `DATE` | Fechas diversas (ver regex abajo). |
| `AGE_DECLARATION` | Patrón "Edad: N" / "Age: N". |
| `CERTIFICATION_KEYWORD` | Palabras clave de certificación. |
| `UNIVERSITY` | Línea tipo institución universitaria. |
| `CAREER_DEGREE` | Grado / carrera típica. |
| `YEARS_EXPERIENCE_PHRASE` | Frase "N años de experiencia". |
| `NAME` | Nombre propio heurístico (líneas iniciales priorizadas en el lexer). |
| `SKILL_TAG` | Tecnología de lista cerrada (ver `SKILL_LEXEMES_ORDERED`). |
| `TEXT` | Lexema genérico si no aplica otra regla. |
| `NEWLINE`, `BULLET` | Estructura de línea y viñetas. |
| `UNKNOWN` | Reservado en el enum; el flujo principal usa `TEXT` para el resto. |

**Nota:** “Lenguajes de programación” del enunciado comparten reconocimiento con habilidades técnicas vía `SKILL_TAG`. Idiomas humanos se tratan en rama `IDIOMAS` del AST y en la tabla de símbolos más que como token dedicado por línea.

---

## 4. Expresiones regulares y orden léxico

Definidas en `compiler/shared/grammar.constants.ts`, aplicadas en el orden **`LEX_RULE_ORDER`** (salvo reorden local NAME/SKILL en las primeras líneas en `LexerService`):

| Orden | Tipo | Patrón (resumen; ver archivo fuente para la regex exacta) |
|-------|------|--------------------------------------------------------------|
| 1 | EMAIL | `\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b` |
| 2 | URL | `https?://...` o `www....` |
| 3 | PHONE | Variantes internacionales y locales |
| 4 | AGE_DECLARATION | `(edad\|age)\s*:\s*\d{1,3}` |
| 5 | DATE | ISO, numéricas, mes+año ES/EN, etc. |
| 6 | CERTIFICATION_KEYWORD | certificación, certificate, … |
| 7 | UNIVERSITY | `Universidad de …` / `Universidad …` |
| 8 | CAREER_DEGREE | Ingeniería, Licenciatura, MBA, Bachelor, … |
| 9 | YEARS_EXPERIENCE_PHRASE | `\d{1,2}` años … experiencia |
| 10 | SKILL_TAG | Unión de lexemas tecnológicos escapados para regex |
| 11 | NAME | Mayúscula inicial por palabra (heurística de nombre) |

Validaciones adicionales no-regex: longitud máxima de línea, caracteres de control prohibidos, correos “tipo email” en texto libre que no pasen forma estricta (`lexical-post-validator.ts`).

---

## 5. Reglas sintácticas

| Área | Archivo / función | Comportamiento |
|------|-------------------|----------------|
| Título desconocido | `parser.service.ts` | `SYN_UNKNOWN_SECTION_TITLE` |
| Entrada vacía / sin secciones | `parser.service.ts` | `SYN_EMPTY_INPUT`, `SYN_NO_VALID_SECTIONS` |
| Orden y unicidad de secciones principales | `strict-section-order.validator.ts` | Faltantes, duplicados, orden canónico en AST (`SYN_STRICT_*`) |
| Token inválido al inicio de datos personales | `section-syntax.validator.ts` | p. ej. fecha como primer token |
| Contenido mínimo (opcional) | `cv-substance.validator.ts` | `SYN_CV_INSUFFICIENT_SUBSTANCE` si `requireSubstantiveContent` |

---

## 6. Estructura del AST

Tipos en `compiler/interfaces/ast-node.interface.ts`:

| `AstNodeKind` | Uso |
|---------------|-----|
| `CV` | Raíz; `children` = ramas de sección. |
| `DATOS_PERSONALES`, `EXPERIENCIA`, `EDUCACION`, `HABILIDADES`, `IDIOMAS` | Ramas principales o extra. |
| `TEXT_LINE` | Línea de texto en una sección. |
| `IDENTIFIER` | Correo reconocido en contenido. |
| `SKILL_ITEM` | Skill explícita en habilidades. |
| `DATE_RANGE` | (si aplica según parser) |

Cada nodo puede llevar `value`, `span` (línea/columna) y `meta` (p. ej. tipo de token original).

Serialización JSON para persistencia: `AstMapperService.astToJson` → campo `astJson` en modelo `Analysis` (Prisma).

---

## 7. Tabla de símbolos

Definición: `compiler/interfaces/symbol-table.interface.ts`.

- **`SymbolKind`:** `CONTACT`, `SKILL`, `EXPERIENCE`, `EDUCATION`, `LANGUAGE`, `DATE`, `IDENTIFIER`.
- **`SymbolEntry`:** `kind`, `key`, `definingNode?`.
- Construcción: `SemanticCheckerService.analyze(ast)` recorre el AST y llena `entries` (Map), además de lanzar errores semánticos.

---

## 8. Validaciones semánticas (coherencia lógica)

Implementadas en `semantic/semantic-checker.service.ts`, entre otras:

- Edad declarada en rango plausible; coherencia edad vs años de educación.
- Rangos de años en experiencia (inicio ≤ fin); solapes entre rangos cerrados; suma acumulada plausible.
- Experiencia no anterior al menor año citado en educación (heurística).
- Años de educación no claramente futuros.
- Certificaciones duplicadas en el documento.
- Skills duplicadas en la sección de habilidades.

---

## 9. Matching y ranking

- **Entrada:** `Vacancy` (skills, idiomas, años mínimos, título requerido, skills incompatibles) + candidato con relaciones cargadas.
- **Salida:** `CompatibilityBreakdown` (`matching/matching.types.ts`): scores por eje, `compatibilityScore`, listas de faltantes, flags de cumplimiento, `potentialTier` / `potentialRationaleEs` (heurística sin ML).
- **Persistencia:** resultados por vacante en `MatchResult` (ver Prisma).

---

## 10. PDF y dashboard

- **PDF:** `reports/reports.service.ts` — informe de candidato y listado de postulantes en cumplimiento integral.
- **Dashboard:** `stats/stats.service.ts` — conteos, promedio de compatibilidad, top candidatos y skills frecuentes.

---

## 11. Procesamiento de PDF

`common/services/pdf-extractor.service.ts`: lee buffer con `pdf-parse`, normaliza saltos y guiones suaves; no es OCR. PDF protegido o corrupto → error HTTP documentado.

---

## 12. Referencia rápida de archivos clave

| Tema | Ruta |
|------|------|
| Lexer | `compiler/lexer/lexer.service.ts` |
| Gramática / regex | `compiler/shared/grammar.constants.ts` |
| Parser | `compiler/parser/parser.service.ts` |
| Orden estricto | `compiler/parser/strict-section-order.validator.ts` |
| Semántica | `compiler/semantic/semantic-checker.service.ts` |
| Orquestación | `compiler/compiler.service.ts` |
| Upload y persistencia | `candidates/candidates.service.ts` |
| AST expuesto | `candidates/candidates.controller.ts` → `analysis-ast` |
