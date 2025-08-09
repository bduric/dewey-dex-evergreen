import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { AppDispatch, RootState } from '../store';
import { updateUserProfile, fetchUserProfile, logout } from '../store/slices/authSlice';
import { clearMyListAsync, fetchMyList } from '../store/slices/myListSlice';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import ErrorMessage from '../components/ui/ErrorMessage';
import InterestSelector from '../components/profile/InterestSelector';

const ProfilePage: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { user, isAuthenticated, loading, error } = useSelector((state: RootState) => state.auth);
  const { items: myListItems } = useSelector((state: RootState) => state.myList);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    interests: [] as string[]
  });

  const [saveLoading, setSaveLoading] = useState(false);

  // Fetch user profile on mount
  useEffect(() => {
    if (isAuthenticated && !user) {
      dispatch(fetchUserProfile());
    }
  }, [dispatch, isAuthenticated, user]);

  // Initialize form with user data
  useEffect(() => {
    if (user) {
      setEditForm({
        name: user.name || '',
        email: user.email || '',
        interests: user.interests || []
      });
    }
  }, [user]);

  const handleEditToggle = () => {
    setIsEditing(!isEditing);
    if (!isEditing && user) {
      // Reset form when starting to edit
      setEditForm({
        name: user.name || '',
        email: user.email || '',
        interests: user.interests || []
      });
    }
  };

  const handleSave = async () => {
    setSaveLoading(true);
    try {
      await dispatch(updateUserProfile(editForm)).unwrap();
      setIsEditing(false);
      alert('Profile updated successfully!');
    } catch (error) {
      alert('Failed to update profile. Please try again.');
    } finally {
      setSaveLoading(false);
    }
  };

  const handleLogout = () => {
    if (window.confirm('Are you sure you want to log out?')) {
      dispatch(logout());
      // Clear any stored tokens
      localStorage.removeItem('token');
      // Note: We don't clear My List here anymore - it persists across sessions
      // Redirect to home page
      window.location.href = '/';
    }
  };

  const handleClearMyList = async () => {
    if (window.confirm('Are you sure you want to clear your entire list? This action cannot be undone.')) {
      try {
        await dispatch(clearMyListAsync()).unwrap();
        alert('Your list has been cleared.');
      } catch (error) {
        alert('Failed to clear your list. Please try again.');
      }
    }
  };

  const handleClearAllUsers = async () => {
    if (window.confirm('⚠️ DEVELOPMENT ONLY: Clear all registered users? This will reset the user database.')) {
      try {
        const response = await fetch('/api/dev/reset-users', { method: 'POST' });
        if (response.ok) {
          alert('All users cleared. Default test users are still available.');
        } else {
          // Fallback to localStorage method
          localStorage.removeItem('deweyDex_users');
          alert('Users cleared from localStorage. You may need to refresh the page.');
        }
      } catch (error) {
        // Fallback to localStorage method
        localStorage.removeItem('deweyDex_users');
        alert('Users cleared from localStorage. You may need to refresh the page.');
      }
    }
  };

  const handleSeedUsers = async () => {
    if (window.confirm('Add development test users to the database?')) {
      try {
        const response = await fetch('/api/dev/seed-users', { method: 'POST' });
        if (response.ok) {
          const data = await response.json();
          alert(`Added ${data.users?.length || 0} development users.`);
        } else {
          alert('Failed to seed users.');
        }
      } catch (error) {
        alert('Failed to seed users.');
      }
    }
  };

  const handleListUsers = async () => {
    try {
      const response = await fetch('/api/dev/list-users');
      if (response.ok) {
        const data = await response.json();
        const userList = data.users?.map((u: any) => `${u.name} (${u.email})`).join('\n') || 'No users found';
        alert(`Current users:\n\n${userList}`);
      } else {
        alert('Failed to list users.');
      }
    } catch (error) {
      alert('Failed to list users.');
    }
  };

  const handleSyncMyList = async () => {
    if (window.confirm('Sync My List with server data? This will refresh your list from the server.')) {
      try {
        await dispatch(fetchMyList()).unwrap();
        alert('My List has been synced with server data.');
      } catch (error) {
        alert('Failed to sync My List.');
      }
    }
  };



  if (!isAuthenticated) {
    return (
      <div className="container mx-auto p-4 max-w-4xl">
        <div className="bg-gray-800 rounded-lg p-8 text-center">
          <h2 className="text-2xl font-bold mb-4">Please log in to view your profile</h2>
          <Link to="/login" className="px-6 py-2 bg-red-600 text-white rounded hover:bg-red-700">
            Log In
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 max-w-4xl">
      <div className="bg-gray-800 rounded-lg p-6 mb-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">My Profile</h1>
          <div className="flex gap-3">
            <button
              onClick={handleEditToggle}
              className={`px-4 py-2 rounded-md font-medium transition-colors ${
                isEditing 
                  ? 'bg-gray-600 hover:bg-gray-700 text-white' 
                  : 'bg-red-600 hover:bg-red-700 text-white'
              }`}
            >
              {isEditing ? 'Cancel' : 'Edit Profile'}
            </button>
            <button
              onClick={handleLogout}
              className="px-4 py-2 bg-red-800 hover:bg-red-900 text-white rounded-md font-medium transition-colors flex items-center"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              Log Out
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Basic Information */}
          <div className="space-y-4">
            <h2 className="text-xl font-semibold mb-4">Basic Information</h2>
            
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Name</label>
              {isEditing ? (
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              ) : (
                <p className="text-gray-100">{user?.name || 'Not provided'}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Email</label>
              {isEditing ? (
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              ) : (
                <p className="text-gray-100">{user?.email || 'Not provided'}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Library Card ID</label>
              <p className="text-gray-100">{user?.libraryCardId || 'Not provided'}</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Account Type</label>
              <p className="text-gray-100">{user?.isMinor ? 'Minor Account' : 'Adult Account'}</p>
            </div>
          </div>

          {/* Account Statistics */}
          <div className="space-y-4">
            <h2 className="text-xl font-semibold mb-4">Account Statistics</h2>
            
            <div className="bg-gray-700 rounded-lg p-4">
              <div className="grid grid-cols-2 gap-4 text-center">
                <div>
                  <div className="text-2xl font-bold text-red-500">{myListItems?.length || 0}</div>
                  <div className="text-sm text-gray-300">Items in My List</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-blue-500">0</div>
                  <div className="text-sm text-gray-300">Current Holds</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-green-500">0</div>
                  <div className="text-sm text-gray-300">Items Borrowed</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-yellow-500">0</div>
                  <div className="text-sm text-gray-300">Overdue Items</div>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Member Since</label>
              <p className="text-gray-100">
                {user?.createdAt 
                  ? new Date(user.createdAt).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })
                  : 'Unknown'
                }
              </p>
            </div>
          </div>
        </div>

        {/* Interests Section */}
        <div className="mt-8">
          <h2 className="text-xl font-semibold mb-4">Reading Interests</h2>
          
          {isEditing ? (
            <div className="space-y-4">
              <InterestSelector
                selectedInterests={editForm.interests}
                onInterestsChange={(interests) => setEditForm({ ...editForm, interests })}
                isLoading={saveLoading}
              />
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {(user?.interests || []).length > 0 ? (
                user?.interests?.map((interest, index) => (
                  <span
                    key={index}
                    className="px-3 py-1 bg-red-600 text-white rounded-full text-sm"
                  >
                    {interest}
                  </span>
                ))
              ) : (
                <p className="text-gray-400">No interests added yet</p>
              )}
            </div>
          )}
        </div>

        {/* Save Button */}
        {isEditing && (
          <div className="mt-6 flex justify-end">
            <button
              onClick={handleSave}
              disabled={saveLoading}
              className="px-6 py-2 bg-green-600 hover:bg-green-700 disabled:bg-green-400 disabled:cursor-not-allowed text-white rounded-md font-medium transition-colors flex items-center"
            >
              {saveLoading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </button>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mt-4">
            <ErrorMessage message={error} />
          </div>
        )}
      </div>

      {/* Development Info */}
      <div className="bg-gray-800 rounded-lg p-6 mb-6">
        <h2 className="text-xl font-semibold mb-4">Development Info</h2>
        <div className="bg-gray-700 rounded-lg p-4">
          <h3 className="font-medium mb-2">Default Test Users (Always Available):</h3>
          <div className="text-sm text-gray-300 space-y-1">
            <div>• <strong>test@example.com</strong> / Password123!</div>
            <div>• <strong>minor@example.com</strong> / MinorPass123!</div>
          </div>
          <p className="text-xs text-gray-400 mt-2">
            These users are always available, even in incognito mode.
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-semibold mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-4">
          <Link
            to="/my-list"
            className="block p-4 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors text-center"
          >
            <div className="text-2xl mb-2">📚</div>
            <div className="font-medium">My List</div>
            <div className="text-sm text-gray-400">View saved items ({myListItems?.length || 0})</div>
          </Link>
          
          <Link
            to="/family"
            className="block p-4 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors text-center"
          >
            <div className="text-2xl mb-2">👨‍👩‍👧‍👦</div>
            <div className="font-medium">Family</div>
            <div className="text-sm text-gray-400">Manage family accounts</div>
          </Link>
          
          <button
            onClick={handleClearMyList}
            className="block p-4 bg-red-700 hover:bg-red-600 rounded-lg transition-colors text-center w-full"
          >
            <div className="text-2xl mb-2">🗑️</div>
            <div className="font-medium">Clear My List</div>
            <div className="text-sm text-gray-400">Remove all saved items</div>
          </button>

          <button
            onClick={handleClearAllUsers}
            className="block p-4 bg-yellow-700 hover:bg-yellow-600 rounded-lg transition-colors text-center w-full"
          >
            <div className="text-2xl mb-2">⚠️</div>
            <div className="font-medium">Reset Users (Dev)</div>
            <div className="text-sm text-gray-400">Reset to default test users</div>
          </button>

          <button
            onClick={handleSeedUsers}
            className="block p-4 bg-blue-700 hover:bg-blue-600 rounded-lg transition-colors text-center w-full"
          >
            <div className="text-2xl mb-2">🌱</div>
            <div className="font-medium">Seed Users (Dev)</div>
            <div className="text-sm text-gray-400">Add test users</div>
          </button>

          <button
            onClick={handleListUsers}
            className="block p-4 bg-purple-700 hover:bg-purple-600 rounded-lg transition-colors text-center w-full"
          >
            <div className="text-2xl mb-2">👥</div>
            <div className="font-medium">List Users (Dev)</div>
            <div className="text-sm text-gray-400">Show all users</div>
          </button>

          <button
            onClick={handleSyncMyList}
            className="block p-4 bg-green-700 hover:bg-green-600 rounded-lg transition-colors text-center w-full"
          >
            <div className="text-2xl mb-2">🔄</div>
            <div className="font-medium">Sync My List</div>
            <div className="text-sm text-gray-400">Refresh from server</div>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;