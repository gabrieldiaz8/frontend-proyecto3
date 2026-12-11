import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireRole, SinAcceso } from './auth/RequireRole'
import { useSession } from './auth/SessionContext'
import { Layout } from './components/Layout'
import { AlumnosPage } from './pages/AlumnosPage'
import { CrearCuentaPage } from './pages/CrearCuentaPage'
import { EjerciciosPage } from './pages/EjerciciosPage'
import { LoginPage } from './pages/LoginPage'
import {
  RutaDetalleRegistroAlumno,
  RutaProgresionAlumno,
  RutaRegistrosAlumno,
} from './pages/rutas-seguimiento-entrenador'
import { RutinasPage } from './pages/RutinasPage'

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

function App() {
  return (
    <Routes>
      <Route path="/ingresar" element={<LoginPage />} />
      <Route path="/crear-cuenta" element={<CrearCuentaPage />} />

      <Route
        element={
          <RequireRole roles={['ENTRENADOR']}>
            <Layout />
          </RequireRole>
        }
      >
        <Route path="alumnos" element={<AlumnosPage />} />
        <Route path="alumnos/:id/rutinas" element={<RutinasPage />} />
        <Route path="alumnos/:id/registros" element={<RutaRegistrosAlumno />} />
        <Route path="alumnos/:id/registros/:registroId" element={<RutaDetalleRegistroAlumno />} />
        <Route path="alumnos/:id/progresion" element={<RutaProgresionAlumno />} />
        <Route path="ejercicios" element={<EjerciciosPage />} />
      </Route>

      <Route path="/" element={<Inicio />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
