import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireRole, SinAcceso } from './auth/RequireRole'
import { useSession } from './auth/SessionContext'
import { AlumnoLayout } from './shared/layouts/AlumnoLayout'
import { AlumnoSecciones } from './shared/layouts/AlumnoSecciones'
import { Layout } from './shared/layouts/Layout'
import { AlumnosPage } from './features/identidad/pages/AlumnosPage'
import { CrearCuentaPage } from './features/identidad/pages/CrearCuentaPage'
import { EjerciciosPage } from './features/banco/pages/EjerciciosPage'
import { LoginPage } from './features/identidad/pages/LoginPage'
import { RutaMiRutina, RutaRegistroEntrenamiento } from './features/registro/routes/rutas-registro-alumno'
import { ProgresionPage } from './features/seguimiento/pages/ProgresionPage'
import { RutaEditorRutina, RutaNuevaRutina } from './features/planificacion/routes/rutas-rutinas-entrenador'
import { RutaDetalleMiRegistro, RutaMisRegistros } from './features/seguimiento/routes/rutas-seguimiento-alumno'
import {
  RutaDetalleRegistroAlumno,
  RutaProgresionAlumno,
  RutaRegistrosAlumno,
} from './features/seguimiento/routes/rutas-seguimiento-entrenador'
import { RutinasPage } from './features/planificacion/pages/RutinasPage'

function Inicio() {
  const { token, rol } = useSession()

  if (token === null) {
    return <Navigate to="/ingresar" replace />
  }

  if (rol === 'ENTRENADOR') {
    return <Navigate to="/alumnos" replace />
  }

  if (rol === 'ALUMNO') {
    return <Navigate to="/mi-rutina" replace />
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
        <Route element={<AlumnoSecciones />}>
          <Route path="alumnos/:id/rutinas" element={<RutinasPage />} />
          <Route path="alumnos/:id/rutinas/nueva" element={<RutaNuevaRutina />} />
          <Route path="alumnos/:id/rutinas/:rutinaId" element={<RutaEditorRutina />} />
          <Route path="alumnos/:id/registros" element={<RutaRegistrosAlumno />} />
          <Route path="alumnos/:id/registros/:registroId" element={<RutaDetalleRegistroAlumno />} />
          <Route path="alumnos/:id/progresion" element={<RutaProgresionAlumno />} />
        </Route>
        <Route path="ejercicios" element={<EjerciciosPage />} />
      </Route>

      <Route
        element={
          <RequireRole roles={['ALUMNO']}>
            <AlumnoLayout />
          </RequireRole>
        }
      >
        <Route path="mi-rutina" element={<RutaMiRutina />} />
        <Route path="registro/:diaId" element={<RutaRegistroEntrenamiento />} />
        <Route path="mis-registros" element={<RutaMisRegistros />} />
        <Route path="mis-registros/:registroId" element={<RutaDetalleMiRegistro />} />
        <Route path="mi-progresion" element={<ProgresionPage />} />
      </Route>

      <Route path="/" element={<Inicio />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
