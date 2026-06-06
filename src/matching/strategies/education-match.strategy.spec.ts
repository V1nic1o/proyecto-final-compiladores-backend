import { computeEducationAxisScore } from './education-match.strategy';

describe('computeEducationAxisScore', () => {
  it('sin requisito → 100', () => {
    expect(computeEducationAxisScore(['Licenciatura en X'], null)).toBe(100);
    expect(computeEducationAxisScore(['Licenciatura en X'], '  ')).toBe(100);
  });

  it('coincidencia exacta o substring clásica → 100', () => {
    expect(computeEducationAxisScore(['Licenciatura en Informática'], 'Informática')).toBe(100);
    expect(
      computeEducationAxisScore(['Licenciatura en Informática'], 'Licenciatura en Informática'),
    ).toBe(100);
  });

  it('mismo campo con redacción distinta (computación) → 100', () => {
    const cv = ['Licenciatura en Ciencias de la Computación | Universidad Tecnológica Nacional'];
    expect(computeEducationAxisScore(cv, 'Ingeniería en Computación')).toBe(100);
    expect(computeEducationAxisScore(cv, 'Ingeniería en Ciencias de la Computación')).toBe(100);
    expect(computeEducationAxisScore(cv, 'Ing. en Computación')).toBe(100);
  });

  it('anglicismos y abreviaturas en el requisito → 100', () => {
    const cv = ['Licenciatura en Ciencias de la Computación'];
    expect(computeEducationAxisScore(cv, 'BS in Computer Science')).toBe(100);
  });

  it('misma familia «sistemas» con distinto nivel formal → 100', () => {
    expect(
      computeEducationAxisScore(
        ['Licenciatura en Ingeniería de Sistemas'],
        'Ingeniería en Sistemas Computacionales',
      ),
    ).toBe(100);
  });

  it('informática vs computación (familia ICT afín) → 100', () => {
    expect(
      computeEducationAxisScore(
        ['Licenciatura en Ciencias de la Computación'],
        'Licenciatura en Informática',
      ),
    ).toBe(100);
  });

  it('requisito con varias cláusulas (OR): basta una', () => {
    const cv = ['Licenciatura en Ciencias de la Computación'];
    const req = 'Ingeniería en Química\nIngeniería en Computación';
    expect(computeEducationAxisScore(cv, req)).toBe(100);
  });

  it('comillas envolventes en la vacante no rompen el match', () => {
    const cv = ['Licenciatura en Ciencias de la Computación'];
    expect(computeEducationAxisScore(cv, '"Ingeniería en Computación"')).toBe(100);
  });

  it('titulaciones claramente distintas → 35', () => {
    expect(
      computeEducationAxisScore(['Licenciatura en Derecho'], 'Licenciatura en Psicología'),
    ).toBe(35);
    expect(
      computeEducationAxisScore(['Licenciatura en Música'], 'Ingeniería en Sistemas'),
    ).toBe(35);
  });

  it('sin estudios declarados → 0', () => {
    expect(computeEducationAxisScore([], 'Ingeniería')).toBe(0);
  });

  it('placeholder «Por definir» del CV sintético no cuenta como estudio → 0', () => {
    expect(computeEducationAxisScore(['Por definir. | Sin institución'], 'Ingeniería en Sistemas')).toBe(0);
  });

  it('fila solo «sin título | sin institución» del mapper → 0', () => {
    expect(computeEducationAxisScore(['Sin título | Sin institución'], 'Ingeniería en Sistemas')).toBe(0);
  });

  it('regresión: título «Por» e institución «definir.» (lexer partido) → 0', () => {
    expect(computeEducationAxisScore(['Por | definir.'], 'Ingeniería en Sistemas')).toBe(0);
  });
});
