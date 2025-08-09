import React from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/types';

interface WelcomeScreenProps {
  onNext: () => void;
}

const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onNext }) => {
  const { user } = useSelector((state: RootState) => state.auth);
  
  return (
    <div className="text-center">
      <h2 className="text-3xl font-bold mb-6">Welcome to DeweyDex!</h2>
      
      <div className="mb-8">
        <img 
          src="/assets/welcome-illustration.svg" 
          alt="Welcome to DeweyDex" 
          className="mx-auto h-48 mb-6"
          onError={(e) => {
            // Fallback if image doesn't exist
            e.currentTarget.style.display = 'none';
          }}
        />
        
        <p className="text-xl mb-4">
          Hello {user?.name || 'there'}! We're excited to have you join us.
        </p>
        
        <p className="text-gray-400 mb-6">
          Let's set up your account to provide you with personalized recommendations
          and make your library experience even better.
        </p>
        
        <div className="space-y-4 text-left mx-auto max-w-md">
          <div className="flex items-start">
            <div className="bg-red-600 rounded-full p-2 mr-4">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-white" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            </div>
            <div>
              <h3 className="font-semibold text-lg">Select Your Interests</h3>
              <p className="text-gray-400">Tell us what you like to read, watch, or listen to.</p>
            </div>
          </div>
          
          <div className="flex items-start">
            <div className="bg-red-600 rounded-full p-2 mr-4">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-white" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
              </svg>
            </div>
            <div>
              <h3 className="font-semibold text-lg">Complete Your Profile</h3>
              <p className="text-gray-400">Verify your information to personalize your experience.</p>
            </div>
          </div>
          
          <div className="flex items-start">
            <div className="bg-red-600 rounded-full p-2 mr-4">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-white" viewBox="0 0 20 20" fill="currentColor">
                <path d="M5 4a2 2 0 012-2h6a2 2 0 012 2v14l-5-2.5L5 18V4z" />
              </svg>
            </div>
            <div>
              <h3 className="font-semibold text-lg">Start Discovering</h3>
              <p className="text-gray-400">Get personalized recommendations based on your interests.</p>
            </div>
          </div>
        </div>
      </div>
      
      <button
        onClick={onNext}
        className="bg-red-600 hover:bg-red-700 text-white font-semibold py-3 px-8 rounded-md transition duration-200"
      >
        Let's Get Started
      </button>
    </div>
  );
};

export default WelcomeScreen;