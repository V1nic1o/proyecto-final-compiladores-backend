import { extractCandidateIdentityFromRawText } from './extract-candidate-identity';

describe('extractCandidateIdentityFromRawText', () => {
  it('extrae el primer correo válido y un nombre heurístico', () => {
    const raw = ['Juan Pérez', 'juan.perez@example.com', '', 'Experiencia', 'X'].join('\n');
    const id = extractCandidateIdentityFromRawText(raw);
    expect(id?.email).toBe('juan.perez@example.com');
    expect(id?.displayName).toBe('Juan Pérez');
  });

  it('devuelve null si no hay correo reconocible', () => {
    expect(extractCandidateIdentityFromRawText('solo texto sin arroba')).toBeNull();
  });

  it('texto tipo extracción PDF (CRLF, espacios): sigue detectando correo', () => {
    const raw = 'Nombre: Ana López\r\n\r\n  ana.lopez@empresa.co.uk  \r\nResumen breve sin estructura.';
    const id = extractCandidateIdentityFromRawText(raw);
    expect(id?.email).toBe('ana.lopez@empresa.co.uk');
    expect(id?.displayName).toContain('Nombre');
  });
});
