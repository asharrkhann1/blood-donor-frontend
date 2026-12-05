import { BrowserRouter, Route, Routes } from 'react-router-dom'
import {
  GuestOnly,
  RequireAdmin,
  RequireNonAdmin,
  RequireNotDonor,
  RequireNotOnboarded,
  RequireOnboarding,
} from './components/RouteGuards'
import { AuthProvider } from './context/AuthContext'
import { ChatProvider } from './context/ChatContext'
import ChatDock from './components/ChatDock'
import AdminDashboardPage from './pages/AdminDashboardPage'
import ChatPage from './pages/ChatPage'
import DonorApplicationPage from './pages/DonorApplicationPage'
import DonorsPage from './pages/DonorsPage'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import NotFoundPage from './pages/NotFoundPage'
import OnboardingPage from './pages/OnboardingPage'
import ProfilePage from './pages/ProfilePage'
import RegisterPage from './pages/RegisterPage'
import RequestBloodPage from './pages/RequestBloodPage'
import RequestsPage from './pages/RequestsPage'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ChatProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/requests" element={<RequestsPage />} />
            <Route path="/donors" element={<DonorsPage />} />

            <Route element={<RequireAdmin />}>
              <Route path="/admin" element={<AdminDashboardPage />} />
            </Route>

            <Route element={<GuestOnly />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>

            <Route element={<RequireNotOnboarded />}>
              <Route path="/onboarding" element={<OnboardingPage />} />
            </Route>

            <Route element={<RequireOnboarding />}>
              <Route path="/request-blood" element={<RequestBloodPage />} />
              <Route path="/messages" element={<ChatPage />} />
              <Route element={<RequireNonAdmin />}>
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/donor/apply" element={<RequireNotDonor />}>
                  <Route path="/donor/apply" element={<DonorApplicationPage />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          <ChatDock />
        </ChatProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
