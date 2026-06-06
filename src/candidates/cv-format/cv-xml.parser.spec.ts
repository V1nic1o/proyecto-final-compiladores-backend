import { normalizedCvFromXml } from './cv-xml.parser';

describe('normalizedCvFromXml', () => {
  const marcosXml = `<?xml version="1.0" encoding="UTF-8"?>
<curriculum_vitae>
    <encabezado>
        <nombre>Marcos Valenzuela</nombre>
        <especialidad>Senior Full Stack (React Focus)</especialidad>
        <contacto>marcos.val.dev@testmail.org</contacto>
    </encabezado>
    <competencias>
        <tecnologia>React</tecnologia>
        <tecnologia>NestJS</tecnologia>
        <tecnologia>PostgreSQL</tecnologia>
        <tecnologia>Jest</tecnologia>
        <tecnologia>TypeScript</tecnologia>
    </competencias>
    <idiomas>
        <ingles_tecnico>B2</ingles_tecnico>
        <lengua_materna>Español</lengua_materna>
    </idiomas>
    <resumen_ejecutivo>Desarrollador con fuerte énfasis en interfaces de usuario dinámicas y APIs RESTful seguras.</resumen_ejecutivo>
</curriculum_vitae>`;

  it('acepta curriculum_vitae + encabezado (correo en contacto) + tecnologia + idiomas', () => {
    const n = normalizedCvFromXml(marcosXml);
    expect(n.datosPersonales?.email).toBe('marcos.val.dev@testmail.org');
    expect(n.datosPersonales?.nombre).toBe('Marcos Valenzuela');
    expect(n.habilidades).toEqual(['React', 'NestJS', 'PostgreSQL', 'Jest', 'TypeScript']);
    expect(n.idiomas).toEqual(['Inglés B2', 'Español']);
    expect(n.experiencia?.[0]?.rol).toBe('Senior Full Stack (React Focus)');
    expect(n.experiencia?.[0]?.descripcion).toContain('RESTful');
  });

  it('sigue aceptando esquema canónico cv + datosPersonales', () => {
    const xml = `<cv><datosPersonales email="a@b.com" nombre="Ana"/><habilidades><item>Go</item></habilidades></cv>`;
    const n = normalizedCvFromXml(xml);
    expect(n.datosPersonales?.email).toBe('a@b.com');
    expect(n.habilidades).toEqual(['Go']);
  });
});
