import type { Prisma } from '@prisma/client';
import { BadRequestException, Injectable } from '@nestjs/common';
import { AstNodeKind, type AstNode } from './interfaces/ast-node.interface';
import type { SymbolTable } from './interfaces/symbol-table.interface';
import {
  collectLines,
  collectSkillLexemesFromBlob,
  extractFirstEmailFromText,
  findBranch,
  normalizeWhitespace,
  parseRangeFromLine,
  splitExperienceParagraphs,
} from './ast-mapper.helpers';
import type { ExperienceMappedRow, MappedCvPayload } from './ast-mapper.types';

@Injectable()
export class AstMapperService {
  mapCvAst(root: AstNode, rawText: string, symbolTable?: SymbolTable): MappedCvPayload {
    if (root.kind !== AstNodeKind.CV) {
      throw new BadRequestException('La raíz del AST debe ser de tipo CV.');
    }

    const datos = findBranch(root, AstNodeKind.DATOS_PERSONALES);
    const email = this.extractEmail(datos);
    if (!email) {
      throw new BadRequestException(
        'No se encontró un correo electrónico válido en el CV (requerido y único).',
      );
    }

    const name = this.extractName(datos) ?? 'Sin nombre';
    const phone = this.extractPhone(datos);

    const experiencia = findBranch(root, AstNodeKind.EXPERIENCIA);
    const educacion = findBranch(root, AstNodeKind.EDUCACION);
    const habilidades = findBranch(root, AstNodeKind.HABILIDADES);
    const idiomas = findBranch(root, AstNodeKind.IDIOMAS);

    const experiences = this.mapExperiences(experiencia);
    const experienceBlob = experiences
      .map((e) => [e.role, e.company, e.description].filter(Boolean).join('\n'))
      .join('\n');
    const skillsFromExperience = collectSkillLexemesFromBlob(experienceBlob);

    return {
      name: normalizeWhitespace(name),
      email: email.trim().toLowerCase(),
      phone: phone ? normalizeWhitespace(phone) : null,
      languages: this.mapLanguages(idiomas),
      experiences,
      education: this.mapEducation(educacion),
      skills: this.mergeSkillRows(this.mapSkills(habilidades), skillsFromExperience),
      analysis: {
        rawText: rawText.trim(),
        astJson: this.astToJson(root),
        compatibilityScore: null,
        semanticErrors: this.packSemanticDiagnostics(symbolTable),
      },
    };
  }

  private astToJson(node: AstNode): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(node)) as Prisma.InputJsonValue;
  }

  private packSemanticDiagnostics(symbolTable?: SymbolTable): Prisma.InputJsonValue | null {
    if (!symbolTable || symbolTable.entries.size === 0) {
      return null;
    }
    return {
      symbolKeys: [...symbolTable.entries.keys()],
    };
  }

  private extractEmail(node: AstNode | undefined): string | null {
    const emailChild = node?.children?.find(
      (c) =>
        c.kind === AstNodeKind.IDENTIFIER &&
        (c.meta as { contactKind?: string } | undefined)?.contactKind === 'email',
    );
    const fromAst = emailChild?.value?.trim() ?? null;
    if (fromAst) {
      return fromAst;
    }
    const blob = collectLines(node?.children).join('\n');
    return extractFirstEmailFromText(blob);
  }

  private extractName(node: AstNode | undefined): string | null {
    const named = node?.children?.find(
      (c) =>
        c.kind === AstNodeKind.TEXT_LINE &&
        (c.meta as { tokenType?: string } | undefined)?.tokenType === 'NAME',
    );
    if (named?.value) {
      return normalizeWhitespace(named.value);
    }
    const lines = collectLines(node?.children);
    return lines[0] ?? null;
  }

  private extractPhone(node: AstNode | undefined): string | null {
    const phoneLine = node?.children?.find(
      (c) =>
        c.kind === AstNodeKind.TEXT_LINE &&
        (c.meta as { tokenType?: string } | undefined)?.tokenType === 'PHONE',
    );
    if (phoneLine?.value) {
      return normalizeWhitespace(phoneLine.value);
    }
    const lines = collectLines(node?.children);
    return lines.find((l) => /^\+?[\d\s().-]{8,}$/.test(l)) ?? null;
  }

  private mergeSkillRows(
    primary: MappedCvPayload['skills'],
    extraLexemes: string[],
  ): MappedCvPayload['skills'] {
    const seen = new Set(primary.map((s) => s.name.toLowerCase()));
    const out = [...primary];
    for (const raw of extraLexemes) {
      const name = normalizeWhitespace(raw);
      const k = name.toLowerCase();
      if (!name || seen.has(k)) {
        continue;
      }
      seen.add(k);
      out.push({ name });
    }
    return out;
  }

  private mapExperiences(section: AstNode | undefined): ExperienceMappedRow[] {
    if (!section?.children?.length) {
      return [];
    }
    const lines = collectLines(section.children);
    const paragraphs = splitExperienceParagraphs(lines);
    const rows: ExperienceMappedRow[] = [];

    for (const para of paragraphs) {
      const joined = para.join(' ');
      let { start, end } = parseRangeFromLine(joined);
      if (!start) {
        for (const ln of para) {
          const r = parseRangeFromLine(ln);
          if (r.start) {
            start = r.start;
            end = r.end;
            break;
          }
        }
      }

      const header = para[0] ?? joined;
      let role = 'Sin rol';
      let company = 'Sin empresa';
      const pipeParts = header
        .split('|')
        .map((p) => normalizeWhitespace(p))
        .filter(Boolean);
      if (pipeParts.length >= 2) {
        role = pipeParts[0] ?? 'Sin rol';
        company = pipeParts[1] ?? 'Sin empresa';
      } else {
        const parts = header.split(/[—–-]/).map((p) => normalizeWhitespace(p));
        role = parts[0] ?? 'Sin rol';
        company = parts[1] ?? 'Sin empresa';
      }

      const description =
        para.length > 1 ? normalizeWhitespace(para.slice(1).join('\n')) : null;

      rows.push({
        role,
        company,
        startDate: start,
        endDate: end,
        description,
      });
    }

    return rows;
  }

  private mapEducation(section: AstNode | undefined): MappedCvPayload['education'] {
    if (!section?.children?.length) {
      return [];
    }
    let lines = collectLines(section.children);
    if (
      lines.length === 2 &&
      normalizeWhitespace(lines[0] ?? '').toLowerCase() === 'por' &&
      /^definir\.?$/i.test(normalizeWhitespace(lines[1] ?? ''))
    ) {
      lines = ['Por definir.'];
    }
    if (lines.length === 0) {
      return [];
    }
    const joined = lines.join(' ');
    let { start, end } = parseRangeFromLine(joined);
    if (!start) {
      for (const ln of lines) {
        const r = parseRangeFromLine(ln);
        if (r.start) {
          start = r.start;
          end = r.end;
          break;
        }
      }
    }

    let degree = 'Sin título';
    let institution = 'Sin institución';
    if (lines.length >= 2) {
      degree = lines[0] ?? degree;
      institution = lines[1] ?? institution;
    } else if (/\|/.test(joined)) {
      const pp = joined
        .split('|')
        .map((p) => normalizeWhitespace(p))
        .filter(Boolean);
      degree = pp[0] ?? degree;
      institution = pp.slice(1).join(' · ') || institution;
    } else {
      const parts = joined.split(/[—–-]/).map((p) => normalizeWhitespace(p));
      degree = parts[0] ?? degree;
      institution = parts[1] ?? institution;
    }

    return [
      {
        degree,
        institution,
        startDate: start,
        endDate: end,
      },
    ];
  }

  private mapSkills(section: AstNode | undefined): MappedCvPayload['skills'] {
    const items =
      section?.children?.filter((c) => c.kind === AstNodeKind.SKILL_ITEM && c.value) ?? [];
    const blob = collectLines(section?.children).join('\n');
    const fromBlob = collectSkillLexemesFromBlob(blob);
    const seen = new Set<string>();
    const out: MappedCvPayload['skills'] = [];
    for (const it of items) {
      const name = normalizeWhitespace(it.value ?? '');
      const key = name.toLowerCase();
      if (!name || seen.has(key)) {
        continue;
      }
      seen.add(key);
      out.push({ name });
    }
    for (const name of fromBlob) {
      const key = name.toLowerCase();
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      out.push({ name });
    }
    return out;
  }

  private mapLanguages(section: AstNode | undefined): string[] {
    if (!section?.children?.length) {
      return [];
    }
    const lines = collectLines(section.children);
    const out: string[] = [];
    const seen = new Set<string>();
    for (const line of lines) {
      const t = normalizeWhitespace(line);
      if (!t) {
        continue;
      }
      const key = t.toLowerCase();
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      out.push(t);
    }
    return out;
  }
}
