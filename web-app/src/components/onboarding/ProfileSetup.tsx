import React, { useState } from 'react';
import FormInput from '../auth/FormInput';
import FormAlert from '../auth/FormAlert';

interface ProfileSetupProps {
  onSubmit: (data: { name: string; email: string }) => void;
  onBack: () => void;
  initialData: { name: string; email: string };
  isLoading: boolean;
  error: string | null;
}

const ProfileSetup: React.FC<ProfileSetupProps> = ({
  onSubmit,
  onBack,
  initialData,
  isLoading,
  error
}) => {
  const [formData, setFormData] = useState(initialData);
  const [formErrors, setFormErrors] = useState<{ name?: string; email?: string }>({});

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    
    // Clear specific field error when user starts typing
    if (formErrors[name as keyof typeof formErrors]) {
      setFormErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name as keyof typeof formErrors];
        return newErrors;
      });
    }
  };

  const validateForm = (): boolean => {
    const errors: { name?: string; email?: string } = {};
    
    if (!formData.name.trim()) {
      errors.name = 'Name is required';
    }
    
    if (!formData.email.trim()) {
      errors.email = 'Email is required';
    } else if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(formData.email)) {
      errors.email = 'Invalid email address';
    }
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (validateForm()) {
      onSubmit(formData);
    }
  };

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Complete Your Profile</h2>
      
      <p className="text-gray-400 mb-6">
        Please verify your information to help us personalize your experience.
      </p>
      
      {error && (
        <FormAlert 
          type="error" 
          message={error} 
          onClose={() => {}} 
        />
      )}
      
      <form onSubmit={handleSubmit} className="space-y-6">
        <FormInput
          id="name"
          name="name"
          label="Full Name"
          type="text"
          value={formData.name}
          onChange={handleChange}
          error={formErrors.name}
          placeholder="Your full name"
          required
        />
        
        <FormInput
          id="email"
          name="email"
          label="Email Address"
          type="email"
          value={formData.email}
          onChange={handleChange}
          error={formErrors.email}
          placeholder="your@email.com"
          required
        />
        
        <div className="flex justify-between mt-8">
          <button
            type="button"
            onClick={onBack}
            className="px-6 py-2 border border-gray-600 rounded-md text-gray-300 hover:bg-gray-800 transition duration-200"
          >
            Back
          </button>
          
          <button
            type="submit"
            disabled={isLoading}
            className="bg-red-600 hover:bg-red-700 text-white font-medium px-8 py-2 rounded-md transition duration-200"
          >
            {isLoading ? (
              <div className="flex items-center">
                <div className="animate-spin h-5 w-5 mr-2 border-t-2 border-b-2 border-white rounded-full"></div>
                Saving...
              </div>
            ) : (
              'Continue'
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ProfileSetup;