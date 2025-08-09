import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { updateUser } from '../../store/slices/authSlice';
import { RootState } from '../../store/types';
import InterestSelection from './InterestSelection';
import ProfileSetup from './ProfileSetup';
import WelcomeScreen from './WelcomeScreen';
import CompletionScreen from './CompletionScreen';
import { api } from '../../services/api';

// Define the steps in the onboarding process
enum OnboardingStep {
  WELCOME = 0,
  INTERESTS = 1,
  PROFILE = 2,
  COMPLETION = 3,
}

const OnboardingWizard: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { user } = useSelector((state: RootState) => state.auth);
  
  const [currentStep, setCurrentStep] = useState<OnboardingStep>(OnboardingStep.WELCOME);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [profileData, setProfileData] = useState({
    name: user?.name || '',
    email: user?.email || '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // If user is not authenticated, redirect to login
  useEffect(() => {
    if (!user) {
      navigate('/login');
    }
  }, [user, navigate]);

  const handleNext = () => {
    setCurrentStep((prev) => (prev < OnboardingStep.COMPLETION ? prev + 1 : prev));
  };

  const handleBack = () => {
    setCurrentStep((prev) => (prev > OnboardingStep.WELCOME ? prev - 1 : prev));
  };

  const handleInterestsSubmit = async (interests: string[]) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await api.user.setInterests(interests);
      setSelectedInterests(interests);
      dispatch(updateUser({ interests }));
      handleNext();
    } catch (err: any) {
      console.error('Failed to save interests:', err);
      setError(err.error?.message || 'Failed to save your interests. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleProfileSubmit = async (profileData: { name: string; email: string }) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await api.user.updateProfile(profileData);
      dispatch(updateUser(profileData));
      handleNext();
    } catch (err: any) {
      console.error('Failed to update profile:', err);
      setError(err.error?.message || 'Failed to update your profile. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleComplete = () => {
    // Get the intended destination from location state (passed from LoginForm)
    const from = (location.state as any)?.from || '/';
    navigate(from, { replace: true });
  };

  // Render the current step
  const renderStep = () => {
    switch (currentStep) {
      case OnboardingStep.WELCOME:
        return <WelcomeScreen onNext={handleNext} />;
      
      case OnboardingStep.INTERESTS:
        return (
          <InterestSelection 
            onSubmit={handleInterestsSubmit}
            onBack={handleBack}
            initialInterests={selectedInterests}
            isLoading={isLoading}
            error={error}
          />
        );
      
      case OnboardingStep.PROFILE:
        return (
          <ProfileSetup
            onSubmit={handleProfileSubmit}
            onBack={handleBack}
            initialData={profileData}
            isLoading={isLoading}
            error={error}
          />
        );
      
      case OnboardingStep.COMPLETION:
        return <CompletionScreen onComplete={handleComplete} />;
      
      default:
        return <WelcomeScreen onNext={handleNext} />;
    }
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="mb-8">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-3xl font-bold text-red-600">DeweyDex</h1>
            <div className="flex items-center">
              <div className="flex space-x-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    key={index}
                    className={`h-2 w-12 rounded-full ${
                      index <= currentStep ? 'bg-red-600' : 'bg-gray-700'
                    }`}
                  />
                ))}
              </div>
              <span className="ml-4 text-sm text-gray-400">
                Step {currentStep + 1} of 4
              </span>
            </div>
          </div>
        </div>
        
        <div className="bg-gray-900 rounded-lg p-8 shadow-lg">
          {renderStep()}
        </div>
      </div>
    </div>
  );
};

export default OnboardingWizard;