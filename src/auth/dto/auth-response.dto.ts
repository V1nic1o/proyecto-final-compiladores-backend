import { ApiProperty } from '@nestjs/swagger';

export class AuthResponseDto {
  @ApiProperty({
    description: 'JWT de acceso (Bearer)',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  access_token!: string;

  @ApiProperty({
    description: 'Usuario sin campo password',
    example: {
      id: 'uuid',
      email: 'user@test.com',
      role: 'RECRUITER',
      candidateId: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  })
  user!: {
    id: string;
    email: string;
    role: string;
    candidateId: string | null;
    createdAt: Date;
    updatedAt: Date;
  };
}
