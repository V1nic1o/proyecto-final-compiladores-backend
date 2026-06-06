import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ApplicationConfigService {
  constructor(private readonly nestConfig: ConfigService) {}

  get nodeEnv(): string {
    return this.nestConfig.get<string>('NODE_ENV', 'development');
  }

  get port(): number {
    return Number(this.nestConfig.get<string>('PORT', '3000'));
  }

  /** Orígenes CORS permitidos (coma-separados). Por defecto: dev típico del frontend React Router. */
  get corsOrigins(): string[] {
    const raw = this.nestConfig.get<string>('FRONTEND_ORIGINS');
    if (raw?.trim()) {
      return raw.split(',').map((o) => o.trim()).filter(Boolean);
    }
    return ['http://localhost:5173', 'http://127.0.0.1:5173'];
  }

  get databaseUrl(): string {
    const url = this.nestConfig.get<string>('DATABASE_URL');
    if (!url) {
      throw new Error('DATABASE_URL no está definida');
    }
    return url;
  }
}
