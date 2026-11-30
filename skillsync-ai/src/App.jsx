import { useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Award, BarChart3, BookOpenCheck, BriefcaseBusiness, Bot, CalendarDays, Compass, House, LayoutDashboard, Layers3, LogOut, MessageSquareText, PanelsTopLeft, Search, Sparkles, UserRound } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import MobileBottomNavigation from './components/MobileBottomNavigation';
import { getProfileImageUrl } from './services/api';
import { trackRecentPage } from './services/recentPages';
import HomePage from './pages/HomePage';
import MobileHomePage from './pages/MobileHomePage';
import ExploreCategoriesPage from './pages/ExploreCategoriesPage';
import RegisterPage from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AssessmentPage from './pages/AssessmentPage';
import ResumePage from './pages/ResumePage';
import AnalysisPage from './pages/AnalysisPage';
import CareerRecommendationsPage from './pages/CareerRecommendationsPage';
import LearningPage from './pages/LearningPage';
import ProfilePage from './pages/ProfilePage';
import JobsPage from './pages/JobsPage';
import InterviewPage from './pages/InterviewPage';
import ChatbotPage from './pages/ChatbotPage';
import PortfolioPage from './pages/PortfolioPage';
import PublicPortfolioPage from './pages/PublicPortfolioPage';
import OnboardingPage from './pages/OnboardingPage';
import StudyPlannerPage from './pages/StudyPlannerPage';
import FlashcardsPage from './pages/FlashcardsPage';
import CertificatePage from './pages/CertificatePage';
import SkillProfilePage from './pages/SkillProfilePage';
import './App.css';
import './professional-theme.css';

const studentNavItems = [
  { label: 'Home', path: '/home', icon: House },
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'Career Goals', path: '/onboarding', icon: Compass },
  { label: 'My Skills', path: '/skills', icon: Sparkles },
  { label: 'Assessment', path: '/assessment', icon: BarChart3 },
  { label: 'Certificates', path: '/certificates', icon: Award },
  { label: 'Resume Upload', path: '/resume', icon: BookOpenCheck },
  { label: 'AI Analysis', path: '/analysis', icon: BriefcaseBusiness },
  { label: 'Careers', path: '/careers', icon: BriefcaseBusiness },
  { label: 'Learning', path: '/learning', icon: BookOpenCheck },
  { label: 'Study Planner', path: '/study-planner', icon: CalendarDays },
  { label: 'AI Flashcards', path: '/flashcards', icon: Layers3 },
  { label: 'Jobs', path: '/jobs', icon: Search },
  { label: 'Mock Interview', path: '/interview', icon: MessageSquareText },
  { label: 'Career Chat', path: '/chat', icon: Bot },
  { label: 'Portfolio', path: '/portfolio', icon: PanelsTopLeft },
  { label: 'Profile', path: '/profile', icon: UserRound },
];

const StudentLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [logoutError, setLogoutError] = useState('');

  useEffect(() => {
    trackRecentPage(location.pathname);
  }, [location.pathname]);

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      setLogoutError(error.message || 'Could not securely clear your sign-in session.');
    }
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-wrap sidebar-brand">
          <div className="brand-mark" aria-hidden="true">S</div>
          <span>SkillSync AI<small>CAREER STUDIO</small></span>
        </div>

        <nav className="sidebar-nav">
          <span className="sidebar-nav-label">YOUR WORKSPACE</span>
          {studentNavItems.map(({ label, path, icon: Icon }) => (
            <NavLink key={path} to={path} className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')} end={path === '/dashboard'}>
              <Icon size={18} />
              <span>{label}</span>
              <span className="nav-item-indicator" aria-hidden="true" />
            </NavLink>
          ))}
        </nav>

        <div className="user-card">
          {user?.profileImage ? <img className="user-avatar" src={getProfileImageUrl(user.profileImage)} alt="" /> : <span className="user-avatar sidebar-avatar-fallback">{user?.name?.charAt(0)?.toUpperCase() || 'S'}</span>}
          <div>
            <strong>{user?.name || 'Student'}</strong>
            <small>{user?.email || 'student@skillsync.ai'}</small>
          </div>
          <button type="button" className="logout-button" onClick={handleLogout} aria-label="Sign out">
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <main className="main-panel">
        {logoutError ? <p className="auth-storage-error" role="alert">{logoutError}</p> : null}
        <Outlet />
      </main>
      <MobileBottomNavigation />
    </div>
  );
};

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/register" element={<RegisterPage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/p/:slug" element={<PublicPortfolioPage />} />
    <Route path="/certificate/:credentialId" element={<CertificatePage />} />

    <Route element={<ProtectedRoute><StudentLayout /></ProtectedRoute>}>
      <Route path="/home" element={<MobileHomePage />} />
      <Route path="/categories" element={<ExploreCategoriesPage />} />
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/onboarding" element={<OnboardingPage />} />
      <Route path="/skills" element={<SkillProfilePage />} />
      <Route path="/assessment" element={<AssessmentPage />} />
      <Route path="/certificates" element={<CertificatePage />} />
      <Route path="/resume" element={<ResumePage />} />
      <Route path="/analysis" element={<AnalysisPage />} />
      <Route path="/careers" element={<CareerRecommendationsPage />} />
      <Route path="/learning" element={<LearningPage />} />
      <Route path="/study-planner" element={<StudyPlannerPage />} />
      <Route path="/flashcards" element={<FlashcardsPage />} />
      <Route path="/jobs" element={<JobsPage />} />
      <Route path="/interview" element={<InterviewPage />} />
      <Route path="/chat" element={<ChatbotPage />} />
      <Route path="/portfolio" element={<PortfolioPage />} />
      <Route path="/profile" element={<ProfilePage />} />
    </Route>

    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

const App = () => (
  <AuthProvider>
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  </AuthProvider>
);

export default App;
