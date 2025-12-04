import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AuthService } from '../../services/authService';

export default function AuthCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleCallback = async () => {
      try {
        const code = searchParams.get('code');
        const errorParam = searchParams.get('error');

        if (errorParam) {
          setError('Authentication failed. Please try again.');
          setTimeout(() => navigate('/auth/signin'), 3000);
          return;
        }

        if (!code) {
          setError('No authorization code received.');
          setTimeout(() => navigate('/auth/signin'), 3000);
          return;
        }

        // Exchange code for tokens and get user
        const user = await AuthService.handleOAuthCallback(code);

        if (user) {
          if (!user.family_group_id) {
            navigate('/family-setup');
          } else {
            navigate('/home');
          }
        } else {
          setError('Failed to authenticate. Please try again.');
          setTimeout(() => navigate('/auth/signin'), 3000);
        }
      } catch (err) {
        console.error('Auth callback error:', err);
        setError('An error occurred during sign in.');
        setTimeout(() => navigate('/auth/signin'), 3000);
      }
    };

    handleCallback();
  }, [navigate, searchParams]);

  if (error) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center px-6">
        <div className="max-w-md w-full text-center">
          <div className="text-red-500 text-xl font-semibold mb-4">
            {error}
          </div>
          <p className="text-gray-600">
            Redirecting back to sign in...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white flex items-center justify-center px-6">
      <div className="max-w-md w-full text-center">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <p className="text-gray-600 text-lg">
          Signing you in...
        </p>
      </div>
    </div>
  );
}
