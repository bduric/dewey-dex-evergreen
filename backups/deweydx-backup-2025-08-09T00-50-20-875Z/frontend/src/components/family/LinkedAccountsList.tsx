import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '../../store';
import { unlinkMinorAccount } from '../../store/slices/familySlice';
import { FamilyAccount } from '../../types/shared';

/**
 * Component for displaying linked family accounts
 */
const LinkedAccountsList: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { linkedAccounts, loading } = useSelector((state: RootState) => state.family);

  // Handle unlinking a minor account
  const handleUnlink = async (minorId: string) => {
    if (window.confirm('Are you sure you want to unlink this account?')) {
      try {
        await dispatch(unlinkMinorAccount(minorId)).unwrap();
      } catch (error) {
        console.error('Error unlinking account:', error);
      }
    }
  };

  // If no linked accounts, show a message
  if (!linkedAccounts || linkedAccounts.length === 0) {
    return (
      <div className="bg-gray-800 rounded-lg p-6 mb-6">
        <h3 className="text-xl font-semibold mb-4 text-white">Linked Accounts</h3>
        <p className="text-gray-400">No minor accounts linked to your account yet.</p>
      </div>
    );
  }

  return (
    <div className="bg-gray-800 rounded-lg p-6 mb-6">
      <h3 className="text-xl font-semibold mb-4 text-white">Linked Accounts</h3>
      
      <div className="space-y-4">
        {(linkedAccounts || []).map((account: FamilyAccount) => (
          <div 
            key={account.id} 
            className="flex items-center justify-between p-4 bg-gray-700 rounded-md border border-gray-600"
          >
            <div>
              <h4 className="text-white font-medium">{account.minorName}</h4>
              <p className="text-sm text-gray-400">
                Linked on {new Date(account.linkCreatedAt).toLocaleDateString()}
              </p>
            </div>
            <button
              onClick={() => handleUnlink(account.id)}
              disabled={loading}
              className="px-3 py-1 text-sm bg-red-600 hover:bg-red-700 text-white rounded-md disabled:bg-gray-600 disabled:cursor-not-allowed"
            >
              {loading ? 'Unlinking...' : 'Unlink'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default LinkedAccountsList;