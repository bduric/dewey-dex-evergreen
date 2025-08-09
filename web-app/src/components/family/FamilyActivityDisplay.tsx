import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import { FamilyActivity } from '../../types/shared';
import SkeletonLoader from '../ui/SkeletonLoader';
import ErrorMessage from '../ui/ErrorMessage';

/**
 * Component for displaying family activity dashboard
 */
const FamilyActivityDisplay: React.FC = () => {
  const { familyActivity, loading } = useSelector((state: RootState) => state.family);
  const [selectedMember, setSelectedMember] = useState<string | null>(null);

  // Format date for display
  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  // Calculate days until due
  const getDaysUntilDue = (dueDate: Date): number => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(dueDate);
    due.setHours(0, 0, 0, 0);
    const diffTime = due.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  // Get due date notification class and text
  const getDueDateNotification = (dueDate: Date) => {
    const daysUntilDue = getDaysUntilDue(dueDate);
    
    if (daysUntilDue < 0) {
      return {
        className: 'bg-red-900 text-red-100',
        text: `Overdue by ${Math.abs(daysUntilDue)} day${Math.abs(daysUntilDue) !== 1 ? 's' : ''}!`
      };
    } else if (daysUntilDue <= 3) {
      return {
        className: 'bg-yellow-800 text-yellow-100',
        text: `Due soon (${daysUntilDue} day${daysUntilDue !== 1 ? 's' : ''})!`
      };
    } else {
      return {
        className: 'bg-blue-900 text-blue-100',
        text: `Due in ${daysUntilDue} days`
      };
    }
  };



  // Get all activity items for timeline view
  const getAllActivityItems = () => {
    if (!familyActivity || !Array.isArray(familyActivity)) {
      return [];
    }
    
    return familyActivity.map(activity => ({
      ...activity,
      type: activity.activityType === 'HOLD' ? 'hold' : 'checkout',
      isMinor: true // This would come from linked accounts data
    }))
    .sort((a, b) => {
      return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    });
  };

  // If loading, show a loading state
  if (loading) {
    return (
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-xl font-semibold mb-4 text-white">Family Activity</h3>
        <div className="space-y-4">
          <SkeletonLoader type="row" count={3} />
        </div>
      </div>
    );
  }

  // If no activity, show a message
  if (!familyActivity || familyActivity.length === 0) {
    return (
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-xl font-semibold mb-4 text-white">Family Activity</h3>
        <p className="text-gray-400">No recent family activity to display.</p>
      </div>
    );
  }

  // Get all activity items for timeline view
  const allActivityItems = getAllActivityItems();

  return (
    <div className="bg-gray-800 rounded-lg p-6">
      <h3 className="text-xl font-semibold mb-4 text-white">Family Activity Dashboard</h3>
      
      {/* View selector tabs */}
      <div className="flex mb-6 border-b border-gray-700">
        <button 
          className={`px-4 py-2 font-medium ${selectedMember === null ? 'text-red-500 border-b-2 border-red-500' : 'text-gray-400 hover:text-white'}`}
          onClick={() => setSelectedMember(null)}
        >
          Timeline View
        </button>
        {(familyActivity || []).map((member) => (
          <button 
            key={member.userId}
            className={`px-4 py-2 font-medium ${selectedMember === member.userId ? 'text-red-500 border-b-2 border-red-500' : 'text-gray-400 hover:text-white'}`}
            onClick={() => setSelectedMember(member.userId)}
          >
            {member.userName} {member.isMinor ? '(Minor)' : ''}
          </button>
        ))}
      </div>
      
      {/* Timeline view (all family members) */}
      {selectedMember === null && (
        <div className="space-y-4">
          <h4 className="text-lg font-medium text-white mb-3">Family Activity Timeline</h4>
          
          {allActivityItems.length > 0 ? (
            <div className="relative">
              {/* Timeline line */}
              <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-700"></div>
              
              {/* Timeline items */}
              <div className="space-y-4">
                {allActivityItems.map((item, index) => (
                  <div key={`${item.type}-${item.id}`} className="relative pl-12">
                    {/* Timeline dot */}
                    <div className={`absolute left-0 top-4 w-8 h-8 rounded-full flex items-center justify-center ${item.type === 'checkout' ? 'bg-blue-900' : 'bg-purple-900'}`}>
                      <span className="text-xs font-bold text-white">
                        {item.type === 'checkout' ? 'C' : 'H'}
                      </span>
                    </div>
                    
                    {/* Item card */}
                    <div className="p-3 bg-gray-700 rounded-md border border-gray-600">
                      <div className="flex justify-between items-start">
                        <div>
                          <h6 className="text-white font-medium">{item.title}</h6>
                          <p className="text-sm text-gray-400">
                            {item.userName} {item.isMinor ? '(Minor)' : ''}
                          </p>
                        </div>
                        <div className="flex flex-col items-end">
                          <span className="text-sm bg-gray-800 text-gray-300 px-2 py-0.5 rounded mb-1">
                            {item.itemType}
                          </span>
                          <span className="text-xs text-gray-400">
                            {new Date(item.activityDate).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric'
                            })}
                          </span>
                        </div>
                      </div>
                      
                      {/* Due date or hold position */}
                      {item.type === 'checkout' && item.dueDate && (
                        <div className="mt-2">
                          <span className={`text-xs px-2 py-1 rounded ${getDueDateNotification(item.dueDate).className}`}>
                            {getDueDateNotification(item.dueDate).text}
                          </span>
                        </div>
                      )}
                      
                      {item.type === 'hold' && (
                        <p className="text-sm text-gray-400 mt-2">
                          Hold Position: {item.holdPosition || 'Unknown'}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-gray-400 text-sm">No activity to display</p>
          )}
        </div>
      )}
      
      {/* Individual member view */}
      {selectedMember !== null && (() => {
        // Filter activities for the selected member
        const memberActivities = (familyActivity || []).filter((activity: FamilyActivity) => 
          activity.userId === selectedMember
        );
        
        if (memberActivities.length === 0) {
          return <p className="text-gray-400 text-sm">No activity found for this member</p>;
        }
        
        const firstActivity = memberActivities[0];
        const checkouts = memberActivities.filter(activity => 
          activity.activityType === 'BORROW' || activity.activityType === 'RENEW'
        );
        const holds = memberActivities.filter(activity => 
          activity.activityType === 'HOLD'
        );
        
        return (
          <div key={selectedMember}>
            <h4 className="text-lg font-medium text-white mb-3">
              {firstActivity.userName}'s Activity
            </h4>
            
            {/* Activity summary */}
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="bg-gray-700 p-4 rounded-md">
                <h5 className="text-md font-medium text-gray-300 mb-2">Checkouts</h5>
                <p className="text-2xl font-bold text-white">{checkouts.length}</p>
              </div>
              <div className="bg-gray-700 p-4 rounded-md">
                <h5 className="text-md font-medium text-gray-300 mb-2">Holds</h5>
                <p className="text-2xl font-bold text-white">{holds.length}</p>
              </div>
            </div>
            
            {/* Checkouts section */}
            {checkouts.length > 0 && (
              <div className="mb-6">
                <h5 className="text-md font-medium text-gray-300 mb-2">Current Checkouts</h5>
                <div className="space-y-3">
                  {checkouts.map((activity: FamilyActivity) => (
                    <div 
                      key={activity.id} 
                      className="p-3 bg-gray-700 rounded-md border border-gray-600"
                    >
                      <div className="flex justify-between">
                        <h6 className="text-white font-medium">{activity.itemTitle}</h6>
                        <span className="text-sm bg-blue-900 text-blue-200 px-2 py-0.5 rounded">
                          {activity.activityType}
                        </span>
                      </div>
                      
                      <div className="flex justify-between items-center mt-2">
                        <p className="text-sm text-gray-400">
                          Borrowed: {formatDate(new Date(activity.timestamp))}
                        </p>
                        
                        {activity.dueDate && (
                          <span className={`text-xs px-2 py-1 rounded ${getDueDateNotification(new Date(activity.dueDate)).className}`}>
                            {getDueDateNotification(new Date(activity.dueDate)).text}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {/* Holds section */}
            {holds.length > 0 && (
              <div>
                <h5 className="text-md font-medium text-gray-300 mb-2">Current Holds</h5>
                <div className="space-y-3">
                  {holds.map((activity: FamilyActivity) => (
                    <div 
                      key={activity.id} 
                      className="p-3 bg-gray-700 rounded-md border border-gray-600"
                    >
                      <div className="flex justify-between">
                        <h6 className="text-white font-medium">{activity.itemTitle}</h6>
                        <span className="text-sm bg-purple-900 text-purple-200 px-2 py-0.5 rounded">
                          {activity.activityType}
                        </span>
                      </div>
                      
                      <div className="flex justify-between items-center mt-2">
                        <p className="text-sm text-gray-400">
                          Requested: {formatDate(new Date(activity.timestamp))}
                        </p>
                        
                        <div className="flex items-center">
                          <span className="text-xs bg-gray-800 text-gray-300 px-2 py-1 rounded">
                            Status: Active
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {/* No activity message */}
            {checkouts.length === 0 && holds.length === 0 && (
              <p className="text-gray-400 text-sm">No current activity</p>
            )}
          </div>
        );
      })()}
    </div>
  );
};

export default FamilyActivityDisplay;