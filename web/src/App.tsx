import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import {
  AdminRoute,
  AuthProvider,
  ProtectedRoute,
} from "@/contexts/AuthContext";
import { AppLayout } from "@/components/layout/AppLayout";
import { LoginPage } from "@/pages/LoginPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { ExerciciosPage } from "@/pages/ExerciciosPage";
import { RotinasPage } from "@/pages/RotinasPage";
import { RotinaDetalhePage } from "@/pages/RotinaDetalhePage";
import { TreinosPage } from "@/pages/TreinosPage";
import { TreinoDetalhePage } from "@/pages/TreinoDetalhePage";
import { UsuariosPage } from "@/pages/UsuariosPage";
import { PerfilPage } from "@/pages/PerfilPage";

function ProtectedLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedLayout>
                <DashboardPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/exercicios"
            element={
              <ProtectedLayout>
                <ExerciciosPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/rotinas"
            element={
              <ProtectedLayout>
                <RotinasPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/rotinas/:id"
            element={
              <ProtectedLayout>
                <RotinaDetalhePage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/treinos"
            element={
              <ProtectedLayout>
                <TreinosPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/treinos/:id"
            element={
              <ProtectedLayout>
                <TreinoDetalhePage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/perfil"
            element={
              <ProtectedLayout>
                <PerfilPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/usuarios"
            element={
              <ProtectedLayout>
                <AdminRoute>
                  <UsuariosPage />
                </AdminRoute>
              </ProtectedLayout>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
