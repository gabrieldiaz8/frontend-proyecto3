# Frontend — Proyecto 3

Aplicación web (SPA) para la gestión de entrenamiento, desarrollada como frontend del Proyecto 3 de Programación Avanzada (UTN).

El **entrenador** inicia sesión, consulta sus alumnos y usa el banco de ejercicios para armar, editar y publicar rutinas. También puede consultar el historial y la progresión de sus alumnos.

El **alumno** puede crear su cuenta, consultar la rutina vigente, elegir un día de entrenamiento y su fecha, guardar o corregir un registro y consultar su historial, detalle y progresión.

## Requisitos

- Node.js 22.14.0, versión verificada con Vite, Vitest y jsdom del proyecto. En la rama 22, el mínimo combinado declarado por estas herramientas es 22.13.0.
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
| `VITE_API_URL` | URL base que usa el cliente HTTP. Con `/api` se aprovecha el proxy de Vite. En otros entornos, usá la URL base de API definida para ese entorno, sin barra final. | `/api` |
| `VITE_API_PROXY_TARGET` | Destino del proxy de Vite en desarrollo. Solo lo lee `vite.config.ts`. | `http://localhost:3000` |

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Levanta el servidor de desarrollo de Vite con HMR. |
| `npm run build` | Verifica tipos y genera el build de producción en `dist/`. |
| `npm run lint` | Ejecuta ESLint sobre todo el proyecto. |
| `npm run test:run` | Corre la suite de tests con Vitest una sola vez. |
| `npm run typecheck` | Verifica los tipos con TypeScript (`tsc -b`). |

Para ejecutar las pruebas con un máximo de dos workers, usá `npm run test:run -- --maxWorkers=2`. Se mantienen el entorno jsdom y el setup de Vitest del proyecto.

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

```text
src/
├── features/
│   ├── identidad/
│   ├── banco/
│   ├── planificacion/
│   ├── registro/
│   └── seguimiento/
├── shared/
│   ├── api/
│   ├── components/
│   ├── hooks/
│   ├── layouts/
│   ├── routes/
│   └── types/
├── auth/
├── test/
├── App.tsx
├── main.tsx
└── index.css
```

Las funcionalidades agrupan servicios, páginas, componentes, adaptadores de rutas, estilos y pruebas relacionados. El buscador de ejercicios pertenece a Banco. El gráfico de progresión pertenece a Seguimiento y se carga bajo demanda. El formulario de Registro conserva sus tipos y estilos específicos.

El código transversal de sesión permanece en `auth/`. `SessionProvider` y `RequireRole` acompañan la navegación según rol. La API aplica los permisos del usuario sobre cada recurso. Los layouts, hooks y parámetros de ruta reutilizados entre funcionalidades están en `shared/`.

El cliente HTTP y los tipos mixtos se agrupan en shared. `App.tsx` conserva la composición de rutas y `src/test/setup.ts` la configuración global de Vitest.

## Convenciones

- **Voseo**: los textos de la interfaz están en español rioplatense (por ejemplo, "Todavía no tenés alumnos.", "Revisá los datos enviados.").
- **Lenguaje ubicuo**: se usan los mismos términos que el backend (`alumno`, `rutina`, `ejercicio`, `grupo muscular`, `situación`) para evitar ambigüedades entre código, API y UI.
- **Mobile-first**: las pantallas deben ser usables a 375 px de ancho.
- **Una acción principal por pantalla**, con mensajes de carga, error y vacío claros.
