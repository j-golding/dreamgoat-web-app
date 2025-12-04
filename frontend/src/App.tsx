import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './state/authStore';
import { AuthService } from './services/authService';

// Auth screens
import WelcomeScreen from './screens/auth/WelcomeScreen';
import SignInScreen from './screens/auth/SignInScreen';
import AuthCallback from './screens/auth/AuthCallback';

// Placeholder screens (to be built)
function FamilySetupScreen() {
  return <div className="min-h-screen bg-white flex items-center justify-center">
    <div className="text-center">
      <h1 className="text-2xl font-bold text-gray-800 mb-4">Family Setup</h1>
      <p className="text-gray-600">This screen will be built in Week 2</p>
    </div>
  </div>;
}

function HomeScreen() {
  return <div className="min-h-screen bg-white flex items-center justify-center">
    <div className="text-center">
      <h1 className="text-2xl font-bold text-gray-800 mb-4">Home</h1>
      <p className="text-gray-600">This screen will be built in Week 2</p>
      <button
        onClick={() => AuthService.signOut()}
        className="mt-4 bg-red-500 text-white px-6 py-2 rounded-lg hover:bg-red-600"
      >
        Sign Out
      </button>
    </div>
  </div>;
}

function App() {
  const { isAuthenticated } = useAuthStore();

  // Restore session on app load
  useEffect(() => {
    AuthService.restoreSession();
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<WelcomeScreen />} />
        <Route path="/auth/signin" element={<SignInScreen />} />
        <Route path="/auth/callback" element={<AuthCallback />} />

        {/* Protected routes */}
        <Route
          path="/family-setup"
          element={
            isAuthenticated ? <FamilySetupScreen /> : <Navigate to="/auth/signin" />
          }
        />
        <Route
          path="/home"
          element={
            isAuthenticated ? <HomeScreen /> : <Navigate to="/auth/signin" />
          }
        />

        {/* Catch-all redirect */}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
