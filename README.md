# Frontend del Proyecto 3

MVP de entrenamiento físico desarrollado para el Proyecto 3 de Ingeniería y Calidad de Software y Programación Avanzada, de Ingeniería en Sistemas de Información de la Universidad Tecnológica Nacional, Facultad Regional Villa María.

La aplicación web permite al entrenador planificar y revisar el entrenamiento de sus alumnos y al alumno consultar su rutina y registrar lo realizado.

## Aplicación y repositorios

| Recurso | Enlace |
| --- | --- |
| Frontend desplegado | [Aplicación web](https://frontend-proyecto3.onrender.com) |
| Backend desplegado | [Servicio NestJS](https://backend-proyecto3-4mms.onrender.com) |
| Código del frontend | [frontend-proyecto3](https://github.com/gabrieldiaz8/frontend-proyecto3) |
| Código del backend | [backend-proyecto3](https://github.com/gabrieldiaz8/backend-proyecto3) |

## Circuitos de uso

- **Entrenador.** Inicia sesión, consulta sus alumnos y busca ejercicios en el banco. Puede armar y editar rutinas, configurar series, repeticiones y RIR por semana, copiar la configuración semanal y publicar. También consulta el historial, el detalle y la progresión de sus alumnos.
- **Alumno.** Puede crear su cuenta si ya fue dado de alta, iniciar sesión y consultar su rutina vigente. Desde allí selecciona el día de entrenamiento y la fecha, abre el formulario, guarda o corrige pesos, repeticiones y observaciones, y consulta su historial, detalle y progresión.

## Tecnologías y organización

La SPA usa React, TypeScript, Vite, React Router y CSS propio. Recharts representa la progresión y se carga bajo demanda desde la página de consulta. Las pruebas usan Vitest, React Testing Library y jsdom. ESLint verifica el código, Git y GitHub se usan para revisión y Render aloja la aplicación.

```text
src/
├── App.tsx
├── auth/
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
└── test/
```

Cada funcionalidad agrupa las páginas de su circuito y, según el módulo, sus componentes, servicios HTTP, tipos, adaptadores de rutas, utilidades y pruebas. `shared/` concentra código reutilizado, con el cliente HTTP, los layouts, los hooks, los tipos y las utilidades de parámetros de ruta. `src/test/setup.ts` configura las pruebas.

`App.tsx` compone las rutas. `SessionProvider` mantiene la sesión y `RequireRole` controla qué rutas pueden abrir el alumno y el entrenador. El cliente HTTP envía el token en las llamadas autenticadas y el backend comprueba los permisos sobre cada recurso.

## Requisitos e instalación

Usá **Node.js 22.14.0 y npm 10.9.2** para reproducir el entorno verificado. En la línea Node.js 22, las herramientas fijadas en el lockfile requieren al menos 22.13.0. Para recorrer las funcionalidades en local necesitás el backend configurado y accesible.

```bash
git clone https://github.com/gabrieldiaz8/frontend-proyecto3.git
cd frontend-proyecto3
npm ci
cp .env.example .env
```

En PowerShell, usá `Copy-Item .env.example .env` para copiar el ejemplo.

## Configuración

| Variable | Uso | Desarrollo local | Render |
| --- | --- | --- | --- |
| `VITE_API_URL` | Base HTTP, sin barra final | `/api` | `https://backend-proyecto3-4mms.onrender.com/api` |
| `VITE_API_PROXY_TARGET` | Origen al que apunta el proxy de desarrollo | `http://localhost:3000` | Solo se usa en desarrollo |

`VITE_API_URL` debe incluir **`/api`**. El cliente agrega rutas como `/auth/login` a esa base. En desarrollo, Vite recibe las peticiones a `/api` y las envía al backend conservando el prefijo. Configurá el destino del proxy con el origen del backend, sin `/api`. Las variables `VITE_*` son visibles en la aplicación compilada y deben contener valores públicos.

## Ejecución y pruebas

| Comando | Uso |
| --- | --- |
| `npm run dev` | Iniciar Vite con recarga en `http://localhost:5173`, si el puerto está disponible. |
| `npm run build` | Comprobar tipos y generar `dist/`. |
| `npm run preview` | Previsualizar el build en `http://localhost:4173`, si el puerto está disponible. |
| `npm run test:run` | Ejecutar Vitest una vez. |
| `npm test` | Ejecutar Vitest en modo interactivo. |
| `npm run typecheck` | Verificar tipos con TypeScript. |
| `npm run lint` | Revisar el código con ESLint. |

La previsualización sirve el build local. Para verificar el consumo de la API, podés compilar con `VITE_API_URL=http://localhost:3000/api` y permitir `http://localhost:4173` con `FRONTEND_ORIGIN` en el backend. Volvé a compilar cuando cambie la URL de la API.

Las pruebas de componentes y funcionalidades pueden simular las respuestas HTTP. Para verificar el circuito completo usá la aplicación web, un backend real y PostgreSQL aislado con datos sintéticos.

## Render y limitaciones

El frontend se publica como sitio estático. El comando de compilación es `npm run build`, el directorio de publicación es `dist/` y `VITE_API_URL` se configura al compilar. El backend debe permitir el origen del sitio en CORS. La navegación directa a rutas de la SPA requiere que el alojamiento sirva `index.html` como entrada de esas rutas.

Al restaurar una página desde el historial de Chrome, el DOM y la sesión se concilian. Chrome puede mostrar transitoriamente un fotograma anterior del compositor antes de presentar el estado actualizado.

## Equipo y flujo de trabajo

Imanol Barrionuevo Halavacs, Mateo Broilo, Gabriel Díaz, Tomás Gambino y Lorenzo González Meyer.

Cada integrante trabaja en su rama personal y abre un Pull Request hacia `develop` para revisión e integración. Las versiones estables destinadas al despliegue pasan de `develop` a `main` mediante un Pull Request acordado por el equipo.
