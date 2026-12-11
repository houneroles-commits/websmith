import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext.jsx';
import { Layout } from './components/Layout.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import {
  HowItWorksPage,
  ForClientsPage,
  ForDevelopersPage,
  FeaturesPage,
  PricingPage,
  FaqPage,
} from './pages/MarketingPages.jsx';
import { LoginPage, SignupPage, ResetPasswordPage } from './pages/AuthPages.jsx';
import { BrowseJobsPage, DevelopersPage, DeveloperPublicProfilePage } from './pages/BrowseJobsPage.jsx';
import { MessagesPage } from './pages/MessagesPage.jsx';
import {
  ClientDashboard,
  ClientProfilePage,
  PostJobPage,
  ClientJobsPage,
  ClientJobDetailPage,
  CheckoutPage,
  JobApprovalPage,
} from './pages/ClientPages.jsx';
import {
  DeveloperDashboard,
  DeveloperProfilePage,
  DeveloperApplicationsPage,
  DeveloperJobDetailPage,
  DeveloperPaymentsPage,
} from './pages/DeveloperPages.jsx';
import {
  AdminOverviewPage,
  AdminUsersPage,
  AdminDisputesPage,
  AdminCatalogPage,
  AdminHealthAuditPage,
} from './pages/AdminPages.jsx';
import { SkeletonCard } from './components/UI.jsx';
import { PostLoginLoader } from './components/PostLoginLoader.jsx';

function RequireAuth({ roles, children }) {
  const { user, loadingAuth } = useApp();
  if (loadingAuth) return <PostLoginLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/for-clients" element={<ForClientsPage />} />
            <Route path="/for-developers" element={<ForDevelopersPage />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/browse" element={<BrowseJobsPage />} />
            <Route path="/developers" element={<DevelopersPage />} />
            <Route path="/developers/:id" element={<DeveloperPublicProfilePage />} />
            <Route path="/jobs/:id" element={<DeveloperJobDetailPage />} />
            <Route path="/jobs/:id/:slug" element={<DeveloperJobDetailPage />} />

            {/* Shared Messaging */}
            <Route
              path="/messages"
              element={
                <RequireAuth>
                  <MessagesPage />
                </RequireAuth>
              }
            />
            <Route
              path="/messages/:conversationId"
              element={
                <RequireAuth>
                  <MessagesPage />
                </RequireAuth>
              }
            />

            {/* Client Routes */}
            <Route
              path="/client/dashboard"
              element={
                <RequireAuth roles={['client']}>
                  <ClientDashboard />
                </RequireAuth>
              }
            />
            <Route
              path="/client/profile"
              element={
                <RequireAuth roles={['client']}>
                  <ClientProfilePage />
                </RequireAuth>
              }
            />
            <Route
              path="/client/post-job"
              element={
                <RequireAuth roles={['client']}>
                  <PostJobPage />
                </RequireAuth>
              }
            />
            <Route
              path="/client/jobs"
              element={
                <RequireAuth roles={['client']}>
                  <ClientJobsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/client/jobs/:id"
              element={
                <RequireAuth roles={['client']}>
                  <ClientJobDetailPage />
                </RequireAuth>
              }
            />
            <Route
              path="/client/jobs/:id/checkout"
              element={
                <RequireAuth roles={['client']}>
                  <CheckoutPage />
                </RequireAuth>
              }
            />
            <Route
              path="/client/jobs/:id/approve"
              element={
                <RequireAuth roles={['client']}>
                  <JobApprovalPage />
                </RequireAuth>
              }
            />

            {/* Developer Routes */}
            <Route
              path="/developer/dashboard"
              element={
                <RequireAuth roles={['developer']}>
                  <DeveloperDashboard />
                </RequireAuth>
              }
            />
            <Route
              path="/developer/profile"
              element={
                <RequireAuth roles={['developer']}>
                  <DeveloperProfilePage />
                </RequireAuth>
              }
            />
            <Route
              path="/developer/jobs"
              element={
                <RequireAuth roles={['developer']}>
                  <BrowseJobsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/developer/jobs/:id"
              element={
                <RequireAuth roles={['developer']}>
                  <DeveloperJobDetailPage />
                </RequireAuth>
              }
            />
            <Route
              path="/developer/applications"
              element={
                <RequireAuth roles={['developer']}>
                  <DeveloperApplicationsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/developer/payments"
              element={
                <RequireAuth roles={['developer']}>
                  <DeveloperPaymentsPage />
                </RequireAuth>
              }
            />

            {/* Admin Routes */}
            <Route
              path="/admin/overview"
              element={
                <RequireAuth roles={['admin']}>
                  <AdminOverviewPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/users"
              element={
                <RequireAuth roles={['admin']}>
                  <AdminUsersPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/disputes"
              element={
                <RequireAuth roles={['admin']}>
                  <AdminDisputesPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/catalog"
              element={
                <RequireAuth roles={['admin']}>
                  <AdminCatalogPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/health"
              element={
                <RequireAuth roles={['admin']}>
                  <AdminHealthAuditPage />
                </RequireAuth>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </AppProvider>
    </BrowserRouter>
  );
}
