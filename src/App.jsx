import React, { createContext, useContext, useEffect, useState, lazy, Suspense } from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { api } from "./api";
const Login = lazy(() => import("./pages/Login"));
import Layout from "./components/Layout";
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Interviews = lazy(() => import("./pages/Interviews"));
const InterviewForm = lazy(() => import("./pages/InterviewForm"));
const Users = lazy(() => import("./pages/Users"));
const Audit = lazy(() => import("./pages/Audit"));
const ChangePassword = lazy(() => import("./pages/ChangePassword"));
const BookingRequests = lazy(() => import("./pages/BookingRequests"));
const InterviewQuestions = lazy(() => import("./pages/InterviewQuestions"));
const GoogleSheet = lazy(() => import("./pages/GoogleSheet"));
const Auth = createContext();
export const useAuth = () => useContext(Auth);
function Guard({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading)
    return (
      <div className="center">
        <span className="loader" />
      </div>
    );
  if (!user) return <Navigate to="/login" />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" />;
  return children;
}
function PermissionGuard({ children, permission }) {
  const { user } = useAuth();
  if (user?.role === "staff" && user.permissions?.[permission] === false)
    return (
      <Navigate
        to={
          user.permissions?.dashboard !== false
            ? "/"
            : user.permissions?.interviews !== false
              ? "/interviews"
              : "/no-access"
        }
        replace
      />
    );
  return children;
}
export default function App() {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    localStorage.getItem("token")
      ? api("/auth/me")
          .then((r) => setUser(r.user))
          .catch(() => localStorage.removeItem("token"))
          .finally(() => setLoading(false))
      : setLoading(false);
  }, []);
  const logout = async () => {
    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      const subscription = await registration?.pushManager?.getSubscription();
      await subscription?.unsubscribe();
    } catch { /* Continue sign-out if the browser service is unavailable. */ }
    localStorage.removeItem("token");
    setUser(null);
  };
  return (
    <Auth.Provider value={{ user, setUser, loading, logout }}>
      <Suspense fallback={<div className="center"><span className="loader" /></div>}><Routes>
        <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} />
        <Route
          path="/"
          element={
            <Guard>
              <Layout />
            </Guard>
          }
        >
          <Route
            index
            element={
              <PermissionGuard permission="dashboard">
                <Dashboard />
              </PermissionGuard>
            }
          />
          <Route
            path="interviews"
            element={
              <PermissionGuard permission="interviews">
                <Interviews />
              </PermissionGuard>
            }
          />
          <Route
            path="interviews/new"
            element={
              <Guard roles={["user", "staff"]}>
                <PermissionGuard permission="createInterview">
                  <InterviewForm />
                </PermissionGuard>
              </Guard>
            }
          />
          <Route path="questions" element={user?.role === "admin" || user?.permissions?.questions ? <InterviewQuestions/> : <Navigate to="/" replace/>}/>
          <Route path="booking-requests" element={<Guard roles={["admin", "staff"]}><BookingRequests /></Guard>} />
          <Route
            path="google-sheet"
            element={
              <PermissionGuard permission="googleSheet">
                <GoogleSheet />
              </PermissionGuard>
            }
          />
          <Route
            path="change-password"
            element={
              <Guard roles={["admin", "user", "staff"]}>
                <ChangePassword />
              </Guard>
            }
          />
          <Route
            path="users"
            element={
              <Guard roles={["admin"]}>
                <Users />
              </Guard>
            }
          />
          <Route
            path="audit"
            element={
              <Guard roles={["admin"]}>
                <Audit />
              </Guard>
            }
          />
          <Route
            path="no-access"
            element={
              <div className="panel empty">
                No workspace sections are enabled for this staff account.
                Contact an administrator.
              </div>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/" />} />
      </Routes></Suspense>
    </Auth.Provider>
  );
}
