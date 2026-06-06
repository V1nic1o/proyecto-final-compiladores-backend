import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma, Vacancy } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import type { CreateVacancyDto } from './dto/create-vacancy.dto';
import type { UpdateVacancyDto } from './dto/update-vacancy.dto';

@Injectable()
export class VacanciesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateVacancyDto): Promise<Vacancy> {
    return this.prisma.vacancy.create({
      data: {
        title: dto.title.trim(),
        description: dto.description.trim(),
        requiredSkills: dto.requiredSkills.map((s) => s.trim()).filter(Boolean),
        requiredLanguages: (dto.requiredLanguages ?? []).map((s) => s.trim()).filter(Boolean),
        incompatibleSkills: (dto.incompatibleSkills ?? []).map((s) => s.trim()).filter(Boolean),
        minYearsExperience: dto.minYearsExperience,
        requiredDegree: dto.requiredDegree?.trim() || null,
      },
    });
  }

  async findAll(): Promise<Vacancy[]> {
    return this.prisma.vacancy.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async findById(id: string): Promise<Vacancy | null> {
    return this.prisma.vacancy.findUnique({ where: { id } });
  }

  async findByIdOrThrow(id: string): Promise<Vacancy> {
    const row = await this.findById(id);
    if (!row) {
      throw new NotFoundException(`Vacante ${id} no encontrada`);
    }
    return row;
  }

  async update(id: string, dto: UpdateVacancyDto): Promise<Vacancy> {
    const data: Prisma.VacancyUpdateInput = {};

    if (dto.title !== undefined) {
      data.title = dto.title.trim();
    }
    if (dto.description !== undefined) {
      data.description = dto.description.trim();
    }
    if (dto.requiredSkills !== undefined) {
      data.requiredSkills = dto.requiredSkills.map((s) => s.trim()).filter(Boolean);
    }
    if (dto.minYearsExperience !== undefined) {
      data.minYearsExperience = dto.minYearsExperience;
    }
    if (dto.requiredDegree !== undefined) {
      data.requiredDegree = dto.requiredDegree?.trim() || null;
    }
    if (dto.requiredLanguages !== undefined) {
      data.requiredLanguages = dto.requiredLanguages.map((s) => s.trim()).filter(Boolean);
    }
    if (dto.incompatibleSkills !== undefined) {
      data.incompatibleSkills = dto.incompatibleSkills.map((s) => s.trim()).filter(Boolean);
    }

    return this.prisma.vacancy.update({
      where: { id },
      data,
    });
  }

  async removeApplicantFromVacancy(vacancyId: string, candidateId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const app = await tx.application.findUnique({
        where: {
          vacancyId_candidateId: { vacancyId, candidateId },
        },
      });
      if (!app) {
        throw new NotFoundException(
          `No hay postulación del candidato ${candidateId} en la vacante ${vacancyId}.`,
        );
      }

      await tx.matchResult.deleteMany({ where: { vacancyId, candidateId } });
      await tx.application.delete({
        where: { vacancyId_candidateId: { vacancyId, candidateId } },
      });

      const remaining = await tx.application.count({ where: { candidateId } });
      if (remaining === 0) {
        await tx.candidate.delete({ where: { id: candidateId } });
      }
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.vacancy.delete({ where: { id } });
  }
}
