import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireRole, SinAcceso } from './auth/RequireRole'
import { useSession } from './auth/SessionContext'
import { Layout } from './components/Layout'

function Inicio() {
  const { token, rol } = useSession()

  if (token === null) {
    return <Navigate to="/ingresar" replace />
  }

  if (rol === 'ENTRENADOR') {
    return <Navigate to="/alumnos" replace />
  }

  return <SinAcceso />
}

function IngresarPlaceholder() {
  return (
    <main className="contenido">
      <h1>Ingresar</h1>
      <p>Pantalla de ingreso en construcción.</p>
    </main>
  )
}

function CrearCuentaPlaceholder() {
  return (
    <main className="contenido">
      <h1>Crear cuenta</h1>
      <p>Pantalla de creación de cuenta en construcción.</p>
    </main>
  )
}

function AlumnosPlaceholder() {
  return (
    <>
      <h1>Mis alumnos</h1>
      <p>Listado de alumnos en construcción.</p>
    </>
  )
}

function RutinasPlaceholder() {
  return (
    <>
      <h1>Rutinas del alumno</h1>
      <p>Detalle de rutinas en construcción.</p>
    </>
  )
}

function EjerciciosPlaceholder() {
  return (
    <>
      <h1>Ejercicios</h1>
      <p>Búsqueda de ejercicios en construcción.</p>
    </>
  )
}

function App() {
  return (
    <Routes>
      <Route path="/ingresar" element={<IngresarPlaceholder />} />
      <Route path="/crear-cuenta" element={<CrearCuentaPlaceholder />} />

      <Route
        element={
          <RequireRole roles={['ENTRENADOR']}>
            <Layout />
          </RequireRole>
        }
      >
        <Route path="alumnos" element={<AlumnosPlaceholder />} />
        <Route path="alumnos/:id/rutinas" element={<RutinasPlaceholder />} />
        <Route path="ejercicios" element={<EjerciciosPlaceholder />} />
      </Route>

      <Route path="/" element={<Inicio />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
