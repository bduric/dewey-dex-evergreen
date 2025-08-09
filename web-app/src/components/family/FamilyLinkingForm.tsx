import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '../../store';
import { linkMinorAccount, clearFamilyError } from '../../store/slices/familySlice';

/**
 * Form component for linking minor accounts to parent account
 */
const FamilyLinkingForm: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { loading, error } = useSelector((state: RootState) => state.family);
  const [minorLibraryCardId, setMinorLibraryCardId] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage('');
    
    try {
      await dispatch(linkMinorAccount(minorLibraryCardId)).unwrap();
      setMinorLibraryCardId('');
      setSuccessMessage('Minor account linked successfully!');
      
      // Clear success message after 5 seconds
      setTimeout(() => {
        setSuccessMessage('');
      }, 5000);
    } catch (error) {
      console.error('Error linking minor account:', error);
    }
  };

  // Clear error when input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (error) {
      dispatch(clearFamilyError());
    }
    setMinorLibraryCardId(e.target.value);
  };

  return (
    <div className="bg-gray-800 rounded-lg p-6 mb-6">
      <h3 className="text-xl font-semibold mb-4 text-white">Link Minor Account</h3>
      
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="minorLibraryCardId" className="block text-sm font-medium text-gray-300 mb-1">
            Minor's Library Card ID
          </label>
          <input
            type="text"
            id="minorLibraryCardId"
            value={minorLibraryCardId}
            onChange={handleInputChange}
            className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-red-500"
            placeholder="Enter library card ID"
            required
          />
          <p className="mt-1 text-sm text-gray-400">
            Enter the library card ID of the minor you want to link to your account.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-red-900/50 border border-red-800 rounded-md">
            <p className="text-red-200 text-sm">{error}</p>
          </div>
        )}

        {successMessage && (
          <div className="p-3 bg-green-900/50 border border-green-800 rounded-md">
            <p className="text-green-200 text-sm">{successMessage}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !minorLibraryCardId}
          className={`w-full py-2 px-4 rounded-md text-white font-medium ${
            loading || !minorLibraryCardId
              ? 'bg-gray-600 cursor-not-allowed'
              : 'bg-red-600 hover:bg-red-700'
          }`}
        >
          {loading ? 'Linking...' : 'Link Account'}
        </button>
      </form>
    </div>
  );
};

export default FamilyLinkingForm;