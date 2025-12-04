import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthService } from '../../services/authService';
import { useAuthStore } from '../../state/authStore';
import Modal from '../../components/ui/Modal';

export default function SignInScreen() {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const { setLoading } = useAuthStore();
  const [modal, setModal] = useState<{
    visible: boolean;
    title?: string;
    message?: string;
  }>({ visible: false });

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setLoading(true);

    try {
      await AuthService.signInWithGoogle();
      // User will be redirected to Cognito Hosted UI
    } catch (error) {
      setModal({
        visible: true,
        title: 'Sign In Failed',
        message: 'Please try again',
      });
      setIsLoading(false);
      setLoading(false);
    }
  };

  const handleDemoSignIn = async () => {
    setIsLoading(true);
    setLoading(true);

    try {
      const user = await AuthService.signInDemo();
      if (user) {
        if (!user.family_group_id) {
          navigate('/family-setup');
        } else {
          navigate('/home');
        }
      }
    } catch (error) {
      setModal({
        visible: true,
        title: 'Sign In Failed',
        message: 'Please try again',
      });
    } finally {
      setIsLoading(false);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex items-center justify-center px-6">
      <div className="max-w-md w-full">
        <h1 className="text-3xl font-bold text-center text-blue-600 mb-8">
          Welcome to DreamGoat
        </h1>

        <p className="text-lg text-center text-gray-600 mb-8">
          Sign in to start creating magical stories with your family
        </p>

        <button
          onClick={handleGoogleSignIn}
          disabled={isLoading}
          className={`bg-blue-500 text-white font-semibold text-lg px-8 py-4 rounded-full w-full mb-4 hover:bg-blue-600 transition ${
            isLoading ? 'opacity-50 cursor-not-allowed' : ''
          }`}
        >
          {isLoading ? 'Signing In...' : 'Sign in with Google'}
        </button>

        <button
          onClick={handleDemoSignIn}
          disabled={isLoading}
          className={`bg-gray-500 text-white font-semibold text-lg px-8 py-4 rounded-full w-full mb-4 hover:bg-gray-600 transition ${
            isLoading ? 'opacity-50 cursor-not-allowed' : ''
          }`}
        >
          Demo Sign In
        </button>

        <button
          onClick={() => navigate('/')}
          className="mt-4 text-blue-500 hover:text-blue-600 mx-auto block"
        >
          Back
        </button>
      </div>

      <Modal
        visible={modal.visible}
        title={modal.title}
        message={modal.message}
        onClose={() => setModal({ visible: false })}
      />
    </div>
  );
}
