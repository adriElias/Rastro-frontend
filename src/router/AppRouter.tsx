import { Link, Route, Routes } from "react-router";
import { AuthLayout } from "@/layouts/AuthLayout";
import { MainLayout } from "@/layouts/MainLayout";
import { HomePage } from "@/pages/HomePage";
import { LoginPage } from "@/pages/LoginPage";
import { LostReportPage } from "@/pages/LostReportPage";
import { LostReportsPage } from "@/pages/LostReportsPage";
import { LostReportDetailPage } from "@/pages/LostReportDetailPage";
import { FoundReportPage } from "@/pages/FoundReportPage";
import { FoundReportsPage } from "@/pages/FoundReportsPage";
import { FoundReportDetailPage } from "@/pages/FoundReportDetailPage";
import { ReportPage } from "@/pages/ReportPage";
import { RegisterPage } from "@/pages/RegisterPage";
import { RequireAuth } from "@/router/RequireAuth";
import { FoundReportEditPage } from "@/pages/FoundReportEditPage";
import { ProfilePage } from "@/pages/ProfilePage";
import { MyReportsPage } from "@/pages/MyReportsPage";
import { CommunityMapPage } from "@/pages/CommunityMapPage";
import { RequireAdmin } from "@/router/RequireAdmin";
import { AdminLayout } from "@/layouts/AdminLayout";
import { AdminDashboardPage } from "@/pages/AdminDashboardPage";
import { UserManagementPage } from "@/pages/UserManagementPage";
import { UserDetailsPage } from "@/pages/UserDetailsPage";

function PageNotAvailable() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-20">
      <h1 className="text-3xl font-bold">
        Página todavía no disponible
      </h1>
      <p className="mt-4">
        Estamos trabajando en esta funcionalidad de Rastro.
      </p>
      <Link to="/" className="mt-6 inline-block underline">
        Volver al inicio
      </Link>
    </section>
  );
}

export function AppRouter() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="/map" element={<CommunityMapPage />} />
        <Route path="/lost" element={<LostReportsPage />} />
        <Route path="/found" element={<FoundReportsPage />} />
        <Route path="/found/:id" element={<FoundReportDetailPage />} />
        <Route path="/pets/:id" element={<LostReportDetailPage />} />
        <Route path="/report" element={<ReportPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/my-reports" element={<MyReportsPage />} />
          <Route path="/pets/:id/edit" element={<LostReportPage mode="edit" />} />
          <Route path="/found/:id/edit" element={<FoundReportEditPage />} />
          <Route path="/report/lost" element={<LostReportPage />} />
          <Route path="/report/found" element={<FoundReportPage />} />
        </Route>
        <Route path="*" element={<PageNotAvailable />} />
      </Route>

      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route path="/admin" element={<RequireAdmin />}>
        <Route element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="users" element={<UserManagementPage />} />
          <Route path="users/:id" element={<UserDetailsPage />} />
          <Route path="*" element={<PageNotAvailable />} />
        </Route>
      </Route>
    </Routes>
    
  );
}
