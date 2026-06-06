import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { CompilerService } from './compiler.service';

const SAMPLE_CV = `
María Gómez López
maria.gomez@email.com
+52 55 1234 5678
https://linkedin.com/in/mariagl

Experiencia
Desarrolladora Backend — Empresa X — 2021 - Presente
• NestJS y PostgreSQL en microservicios

Educación
Licenciatura en Informática — UNAM — 2017 - 2021

Habilidades
• Python
• SQL
• Docker
`.trim();

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: false,
  });
  try {
    const compiler = app.get(CompilerService);
    const { ast } = compiler.process(SAMPLE_CV);
    console.log(JSON.stringify(ast, null, 2));
  } finally {
    await app.close();
  }
}

void main();
