import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { LoadingSpinner, OfflineIndicator, TopBar } from '../components/common';
import { ProtectedRoute } from '../components/auth/index.js';
import Navigation from './Navigation';

// Lazy loading de pantallas para optimizar carga inicial
const HomeScreen = lazy(() => import('../screens/HomeScreen'));
const GradeRegistrationScreen = lazy(() => import('../screens/GradeRegistrationScreen'));
const AnalisisScreen = lazy(() => import('../screens/AnalisisScreen'));
const FeedbackScreen = lazy(() => import('../screens/FeedbackScreen'));
const GroupManagementScreen = lazy(() => import('../screens/GroupManagementScreen'));
const TopicManagementScreen = lazy(() => import('../screens/TopicManagementScreen'));
const AttendanceScreen = lazy(() => import('../screens/AttendanceScreen'));
const CalendarScreen = lazy(() => import('../screens/CalendarScreen'));
const ConductaScreen = lazy(() => import('../screens/ConductaScreen'));
const PlaneacionSemanalScreen = lazy(() => import('../screens/PlaneacionSemanalScreen'));
const ReportePadreScreen = lazy(() => import('../screens/ReportePadreScreen'));
const RubricaScreen = lazy(() => import('../screens/RubricaScreen'));
const ListaCotejoScreen = lazy(() => import('../screens/ListaCotejoScreen'));

const HeatmapScreen = lazy(() => import('../screens/HeatmapScreen'));
const ReportesScreen = lazy(() => import('../screens/ReportesScreen'));
const BAPScreen = lazy(() => import('../screens/BAPScreen'));
const ImportacionScreen = lazy(() => import('../screens/ImportacionScreen'));
const ModoClaseVivoScreen = lazy(() => import('../screens/ModoClaseVivoScreen'));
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
                      <Route path="/calificaciones" element={<GradeRegistrationScreen />} />
                      <Route path="/calificaciones-spreadsheet" element={<CalificacionesScreen />} />
                      <Route path="/analisis" element={<AnalisisScreen />} />
                      <Route path="/retroalimentacion" element={<FeedbackScreen />} />
                      <Route path="/grupos/:groupId/alumnos" element={<GroupManagementScreen />} />
                      <Route path="/grupos" element={<Navigate to="/configuracion" replace />} />
                      <Route path="/temas" element={<TopicManagementScreen />} />
                      <Route path="/asistencia" element={<AttendanceScreen />} />
                      <Route path="/calendario" element={<CalendarScreen />} />
                      <Route path="/configuracion/periodos" element={<Navigate to="/configuracion" replace />} />
                      <Route path="/configuracion/ponderaciones" element={<Navigate to="/configuracion" replace />} />
                      <Route path="/configuracion" element={<CentroConfiguracionScreen />} />
                      <Route path="/conducta" element={<ConductaScreen />} />
                      <Route path="/planeacion" element={<PlaneacionSemanalScreen />} />
                      <Route path="/reportes-padres" element={<ReportePadreScreen />} />
                      <Route path="/rubricas" element={<RubricaScreen />} />
                      <Route path="/listas-cotejo" element={<ListaCotejoScreen />} />
                      <Route path="/bap/:estudianteId" element={<BAPScreen />} />
                      <Route path="/importacion" element={<ImportacionScreen />} />
                      <Route path="/clase-vivo" element={<ModoClaseVivoScreen />} />
                      <Route path="/nuevo-ciclo" element={<WizardCicloScreen />} />
                      <Route path="/mapa-calor" element={<HeatmapScreen />} />
                      <Route path="/reportes" element={<ReportesScreen />} />
                      {/* Redirecciones de rutas antiguas hacia Centro de Configuración */}
                      <Route path="/config-ponderaciones" element={<Navigate to="/configuracion" replace />} />
                      <Route path="/periodo-config" element={<Navigate to="/configuracion" replace />} />
                      <Route path="/wizard-ciclo" element={<Navigate to="/configuracion" replace />} />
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
