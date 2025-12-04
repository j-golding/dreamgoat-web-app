import React from 'react';

interface ModalProps {
  visible: boolean;
  title?: string;
  message?: string;
  onClose: () => void;
}

export default function Modal({ visible, title, message, onClose }: ModalProps) {
  if (!visible) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 max-w-sm w-full mx-4">
        {title && (
          <h2 className="text-xl font-bold mb-4 text-gray-900">{title}</h2>
        )}
        {message && (
          <p className="text-gray-600 mb-6">{message}</p>
        )}
        <button
          onClick={onClose}
          className="w-full bg-blue-500 text-white py-2 px-4 rounded-lg hover:bg-blue-600 transition"
        >
          OK
        </button>
      </div>
    </div>
  );
}
