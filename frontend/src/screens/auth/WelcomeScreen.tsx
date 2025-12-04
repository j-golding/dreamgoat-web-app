import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function WelcomeScreen() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-white flex items-center justify-center px-6">
      <div className="max-w-md w-full text-center">
        <h1 className="text-4xl font-bold text-blue-600 mb-4">
          DreamGoat
        </h1>
        <p className="text-lg text-gray-600 mb-8">
          Create magical stories with your children using AI
        </p>

        <button
          onClick={() => navigate('/auth/signin')}
          className="bg-blue-500 text-white font-semibold text-lg px-8 py-4 rounded-full w-full mb-4 hover:bg-blue-600 transition"
        >
          Get Started
        </button>

        <p className="text-sm text-gray-500 mt-4">
          Join up to 5 family members in creating personalized, age-appropriate stories
        </p>
      </div>
    </div>
  );
}
