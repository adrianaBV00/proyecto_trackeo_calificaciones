import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { LoadingSpinner, OfflineIndicator, TopBar } from '../components/common';
import { ProtectedRoute } from '../components/auth/index.js';
import Navigation from './Navigation';

// Lazy loading de pantallas para optimizar carga inicial
const HomeScreen = lazy(() => import('../screens/HomeScreen'));
const AnalisisScreen = lazy(() => import('../screens/AnalisisScreen'));
const GroupManagementScreen = lazy(() => import('../screens/GroupManagementScreen'));
const TopicManagementScreen = lazy(() => import('../screens/TopicManagementScreen'));
const AttendanceScreen = lazy(() => import('../screens/AttendanceScreen'));
const CalendarScreen = lazy(() => import('../screens/CalendarScreen'));
const PlaneacionSemanalScreen = lazy(() => import('../screens/PlaneacionSemanalScreen'));
const ReportePadreScreen = lazy(() => import('../screens/ReportePadreScreen'));


const HeatmapScreen = lazy(() => import('../screens/HeatmapScreen'));
const ReportesScreen = lazy(() => import('../screens/ReportesScreen'));
const WizardCicloScreen = lazy(() => import('../screens/WizardCicloScreen'));
const CentroConfiguracionScreen = lazy(() => import('../screens/CentroConfiguracionScreen'));
const CalificacionesScreen = lazy(() => import('../screens/CalificacionesScreen'));

// Pantallas de autenticación (fuera de ProtectedRoute)
const LoginScreen = lazy(() => import('../screens/LoginScreen'));
const RegisterScreen = lazy(() => import('../screens/RegisterScreen'));

/**
 * Configuración principal de rutas con React Router v6.
 * Incluye navegación responsive (sidebar desktop / bottom tab mobile).
 * Las rutas de login y registro son públicas.
 * Todas las demás rutas están protegidas con ProtectedRoute.
 */
export default function AppRouter() {
  return (
    <Suspense fallback={<LoadingSpinner size="large" label="Cargando pantalla..." />}>
      <Routes>
        {/* Rutas públicas de autenticación */}
        <Route path="/login" element={<LoginScreen />} />
        <Route path="/registro" element={<RegisterScreen />} />

        {/* Rutas protegidas */}
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <div className="app-layout">
                <Navigation />
                <main className="app-main">
                  <TopBar />
                  <OfflineIndicator />
                  <Suspense fallback={<LoadingSpinner size="large" label="Cargando pantalla..." />}>
                    <Routes>
                      <Route path="/" element={<HomeScreen />} />
                      <Route path="/calificaciones" element={<CalificacionesScreen />} />
                      <Route path="/calificaciones-spreadsheet" element={<Navigate to="/calificaciones" replace />} />
                      <Route path="/analisis" element={<AnalisisScreen />} />
                      <Route path="/grupos/:groupId/alumnos" element={<GroupManagementScreen />} />
                      <Route path="/grupos" element={<Navigate to="/configuracion" replace />} />
                      <Route path="/mis-actividades" element={<TopicManagementScreen />} />
                      <Route path="/temas" element={<Navigate to="/mis-actividades" replace />} />
                      <Route path="/asistencia" element={<AttendanceScreen />} />
                      <Route path="/calendario" element={<CalendarScreen />} />
                      <Route path="/configuracion/periodos" element={<Navigate to="/configuracion" replace />} />
                      <Route path="/configuracion/ponderaciones" element={<Navigate to="/configuracion" replace />} />
                      <Route path="/configuracion" element={<CentroConfiguracionScreen />} />
                      <Route path="/planeacion" element={<PlaneacionSemanalScreen />} />
                      <Route path="/reportes-padres" element={<ReportePadreScreen />} />
                      <Route path="/nuevo-ciclo" element={<WizardCicloScreen />} />
                      <Route path="/mapa-calor" element={<HeatmapScreen />} />
                      <Route path="/reportes" element={<ReportesScreen />} />
                      {/* Redirecciones de rutas antiguas */}
                      <Route path="/config-ponderaciones" element={<Navigate to="/configuracion" replace />} />
                      <Route path="/periodo-config" element={<Navigate to="/configuracion" replace />} />
                      <Route path="/wizard-ciclo" element={<Navigate to="/configuracion" replace />} />
                      <Route path="/importacion" element={<Navigate to="/configuracion" replace />} />
                      <Route path="/retroalimentacion" element={<Navigate to="/analisis" replace />} />
                    </Routes>
                  </Suspense>
                </main>
              </div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </Suspense>
  );
}
