# Manual de usuario — API ATS (backend)

Este repositorio contiene **solo el servidor** NestJS. La interfaz web vive en **otro repositorio**; ambos deben estar en ejecución y configurados para hablar entre sí (CORS + URL del API).

Documentación en este repo:

- [README.md](./README.md) — resumen y scripts.
- [MANUAL_TECNICO.md](./MANUAL_TECNICO.md) — compilador (gramática, tokens, AST, etc.).

---

## 1. Requisitos

- **Node.js 20.x**
- **PostgreSQL** accesible
- Navegador (opcional: para Swagger en `/api`)

---

## 2. Instalación

```bash
git clone <URL-de-este-repositorio>
cd <carpeta-del-clone>
npm install
cp .env.example .env
```

Editar `.env` como mínimo:

| Variable | Descripción |
|----------|-------------|
| `DATABASE_URL` | Conexión PostgreSQL (Prisma). |
| `JWT_SECRET` | Secreto para firmar JWT. |
| `FRONTEND_ORIGINS` | Orígenes permitidos por CORS, **separados por comas**. Debe incluir la URL exacta donde corre el frontend (ej. `http://localhost:5173` en desarrollo, o la URL de producción del otro repo). |

Aplicar migraciones:

```bash
npx prisma generate
npx prisma migrate deploy
```

---

## 3. Ejecución

```bash
npm run start:dev
```

- API: `http://localhost:3000` (o el `PORT` definido en `.env`).
- **Swagger:** `http://localhost:3000/api` — útil para probar login, vacantes y carga de CV sin la web.

---

## 4. Uso solo con API (sin interfaz)

1. Registrar o iniciar sesión vía `POST /auth/register` o `POST /auth/login`.
2. Crear vacante con `POST /vacancies` (JWT de recruiter/admin).
3. Subir CV con `POST /candidates/upload` (body: `vacancyId`, `text`) o JSON/XML/PDF según los endpoints del controlador.
4. Ranking: `GET /matching/vacancy/:vacancyId`.
5. AST persistido: `GET /candidates/:candidateId/analysis-ast`.

Consulta los esquemas en Swagger para cuerpos y códigos de error (`phase`: `LEXICAL` | `SYNTACTIC` | `SEMANTIC`).

---

## 5. Uso con la interfaz web (repositorio aparte)

1. Despliega o ejecuta este backend y anota la **URL pública** del API (ej. `https://api.tudominio.com` o `http://localhost:3000`).
2. En el repositorio del **frontend**, configura `VITE_API_URL` en `.env` con esa URL **sin barra final**.
3. En este backend, asegúrate de que `FRONTEND_ORIGINS` incluya el origen desde el que se sirve la SPA (puerto de Vite, dominio de Netlify/Vercel, etc.).
4. Sigue el **manual de usuario del repositorio del frontend** para el flujo en pantalla (vacantes, subida de CV, ranking, AST).

---

## 6. Problemas frecuentes (API)

| Síntoma | Revisar |
|---------|---------|
| CORS en el navegador | `FRONTEND_ORIGINS` coincide **exactamente** con el origen de la página (protocolo + host + puerto). |
| 401 | Token ausente o expirado; volver a login. |
| PDF no procesa | PDF encriptado, corrupto o solo imagen; el motor extrae texto, no OCR. |
| Error de base de datos | `DATABASE_URL`, PostgreSQL activo, migraciones aplicadas. |

---

## 7. Demostración / presentación

- Mostrar Swagger + un flujo mínimo (vacante → upload → ranking → `analysis-ast`).
- En paralelo o después, mostrar la misma API consumida desde el **otro repositorio** (frontend).
