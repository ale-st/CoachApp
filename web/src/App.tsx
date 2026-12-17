import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import {
  AdminRoute,
  AuthProvider,
  ProtectedRoute,
  UserOnlyRoute,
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
                <UserOnlyRoute>
                  <DashboardPage />
                </UserOnlyRoute>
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
                <UserOnlyRoute>
                  <RotinasPage />
                </UserOnlyRoute>
              </ProtectedLayout>
            }
          />
          <Route
            path="/rotinas/:id"
            element={
              <ProtectedLayout>
                <UserOnlyRoute>
                  <RotinaDetalhePage />
                </UserOnlyRoute>
              </ProtectedLayout>
            }
          />
          <Route
            path="/treinos"
            element={
              <ProtectedLayout>
                <UserOnlyRoute>
                  <TreinosPage />
                </UserOnlyRoute>
              </ProtectedLayout>
            }
          />
          <Route
            path="/treinos/:id"
            element={
              <ProtectedLayout>
                <UserOnlyRoute>
                  <TreinoDetalhePage />
                </UserOnlyRoute>
              </ProtectedLayout>
            }
          />
          <Route
            path="/perfil"
            element={
              <ProtectedLayout>
                <UserOnlyRoute>
                  <PerfilPage />
                </UserOnlyRoute>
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
