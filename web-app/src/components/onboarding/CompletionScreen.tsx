import React from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/types';

interface CompletionScreenProps {
  onComplete: () => void;
}

const CompletionScreen: React.FC<CompletionScreenProps> = ({ onComplete }) => {
  const { user } = useSelector((state: RootState) => state.auth);
  
  return (
    <div className="text-center">
      <div className="mb-8">
        <div className="mx-auto h-24 w-24 bg-green-500 rounded-full flex items-center justify-center mb-6">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-white" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
        </div>
        
        <h2 className="text-3xl font-bold mb-4">You're All Set!</h2>
        
        <p className="text-xl mb-6">
          Thanks, {user?.name || 'there'}! Your profile is now complete.
        </p>
        
        <p className="text-gray-400 mb-8">
          We've personalized your DeweyDex experience based on your interests.
          You're ready to start discovering amazing content from your library.
        </p>
        
        <div className="bg-gray-800 rounded-lg p-6 mb-8 max-w-md mx-auto">
          <h3 className="font-semibold text-lg mb-3">What's Next?</h3>
          <ul className="text-left space-y-3">
            <li className="flex items-start">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-red-600 mr-2 mt-0.5" viewBox="0 0 20 20" fill="currentColor">
                <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
              </svg>
              <span>Explore your personalized recommendations on the home page</span>
            </li>
            <li className="flex items-start">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-red-600 mr-2 mt-0.5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
              </svg>
              <span>Try the conversational AI search to find exactly what you want</span>
            </li>
            <li className="flex items-start">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-red-600 mr-2 mt-0.5" viewBox="0 0 20 20" fill="currentColor">
                <path d="M5 4a2 2 0 012-2h6a2 2 0 012 2v14l-5-2.5L5 18V4z" />
              </svg>
              <span>Create your personal list of items you want to borrow later</span>
            </li>
          </ul>
        </div>
      </div>
      
      <button
        onClick={onComplete}
        className="bg-red-600 hover:bg-red-700 text-white font-semibold py-3 px-8 rounded-md transition duration-200"
      >
        Start Exploring
      </button>
    </div>
  );
};

export default CompletionScreen;