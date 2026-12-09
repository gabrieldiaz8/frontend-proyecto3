# Frontend — Proyecto 3

Aplicación web (SPA) para la gestión de entrenamiento, desarrollada como frontend del Proyecto 3 de Programación Avanzada (UTN).

Permite a un **entrenador** ingresar, crear su cuenta, ver sus **alumnos** y las **rutinas** de cada uno, y buscar/filtrar **ejercicios** por nombre y grupo muscular. Consume una API backend (NestJS) que corre en el puerto `3000`.

## Requisitos

- Node.js 20 o superior
- npm

El stack principal es React 19, react-router-dom 7, TypeScript y Vite.

## Instalación

Instalá las dependencias exactas del `package-lock.json`:

```bash
npm ci
```

### Variables de entorno

Creá tu archivo `.env` a partir del ejemplo:

```bash
cp .env.example .env
```

En Windows (PowerShell):

```powershell
Copy-Item .env.example .env
```

Variables disponibles:

| Variable | Descripción | Valor sugerido en desarrollo |
| --- | --- | --- |
| `VITE_API_URL` | URL base que usa el cliente HTTP. Con `/api` se aprovecha el proxy de Vite. En producción, indicá la URL absoluta del backend (sin barra final). | `/api` |
| `VITE_API_PROXY_TARGET` | Destino del proxy de Vite en desarrollo. Solo lo lee `vite.config.ts`. | `http://localhost:3000` |

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Levanta el servidor de desarrollo de Vite con HMR. |
| `npm run build` | Verifica tipos y genera el build de producción en `dist/`. |
| `npm run lint` | Ejecuta ESLint sobre todo el proyecto. |
| `npm run test:run` | Corre la suite de tests con Vitest una sola vez. |
| `npm run typecheck` | Verifica los tipos con TypeScript (`tsc -b`). |

## Proxy de Vite

En desarrollo, Vite proxea las peticiones que empiezan con `/api` hacia el backend en `http://localhost:3000` (configurable con `VITE_API_PROXY_TARGET`). Esto evita problemas de CORS y permite usar `VITE_API_URL=/api` en el cliente.

La configuración vive en `vite.config.ts`:

```ts
server: {
  proxy: {
    '/api': {
      target: env.VITE_API_PROXY_TARGET || 'http://localhost:3000',
      changeOrigin: true,
    },
  },
}
```

## Paleta

El tema es negro, blanco y dorado. Las variables están definidas en `src/index.css`:

| Variable | Valor | Uso |
| --- | --- | --- |
| `--color-fondo` | `#0d0d0d` | Fondo de la aplicación |
| `--color-superficie` | `#1a1a1a` | Tarjetas y superficies elevadas |
| `--color-borde` | `#333333` | Bordes y separadores |
| `--color-texto` | `#ffffff` | Texto principal |
| `--color-texto-suave` | `#b3b3b3` | Texto secundario |
| `--color-primario` | `#d4af37` | Dorado de marca y acentos |
| `--color-primario-hover` | `#e6c65c` | Dorado en hover |
| `--color-sobre-primario` | `#0d0d0d` | Texto sobre el dorado |
| `--color-error` | `#ff6b6b` | Errores y mensajes de alerta |

Además se definen `--fuente`, `--radio` (`8px`) y `--transicion` (`150ms ease`).

## Estructura de carpetas

```
src/
├── api/          Cliente HTTP (apiFetch, ApiError) y sus tests
├── auth/         Sesión, contexto y guard por rol
├── components/   Componentes reutilizables (Layout, estados asíncronos)
├── hooks/        Hooks reutilizables (por ejemplo, useDebouncedValue)
├── pages/        Pantallas por ruta y sus tests
├── types/        Tipos compartidos de la API
├── index.css     Tema global y clases de utilidad
├── App.tsx       Definición de rutas
└── main.tsx      Punto de entrada
```

## Convenciones

- **Voseo**: los textos de la interfaz están en español rioplatense (por ejemplo, "Todavía no tenés alumnos.", "Revisá los datos enviados.").
- **Lenguaje ubicuo**: se usan los mismos términos que el backend (`alumno`, `rutina`, `ejercicio`, `grupo muscular`, `situación`) para evitar ambigüedades entre código, API y UI.
- **Mobile-first**: las pantallas deben ser usables a 375 px de ancho.
- **Una acción principal por pantalla**, con mensajes de carga, error y vacío claros.
