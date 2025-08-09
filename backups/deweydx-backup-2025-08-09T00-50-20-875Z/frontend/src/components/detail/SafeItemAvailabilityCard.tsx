import React from 'react';
import { ItemAvailability } from '../../types/shared';

interface ItemAvailabilityCardProps {
  availability: ItemAvailability;
}

const SafeItemAvailabilityCard: React.FC<ItemAvailabilityCardProps> = ({ availability }) => {
  // Handle null or undefined availability
  if (!availability) {
    return (
      <div className="bg-gray-800 rounded-lg p-4 mb-6">
        <h3 className="text-xl font-semibold mb-4">Availability</h3>
        <p className="text-gray-400">Availability information not available</p>
      </div>
    );
  }

  // Format date for display
  const formatDate = (date: Date | string | undefined) => {
    if (!date) return 'Unknown';
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  // Default values for availability properties
  const isAvailable = availability.isAvailable ?? false;
  const availableCopies = availability.availableCopies ?? 0;
  const totalCopies = availability.totalCopies ?? 0;
  const holdQueueLength = availability.holdQueueLength ?? 0;

  return (
    <div className="bg-gray-800 rounded-lg p-4 mb-6">
      <h3 className="text-xl font-semibold mb-4">Availability</h3>
      
      <div className="mb-4">
        <div className="flex items-center mb-2">
          <div 
            className={`w-3 h-3 rounded-full mr-2 ${
              isAvailable ? 'bg-green-500' : 'bg-red-500'
            }`}
          />
          <span className="font-medium">
            {isAvailable ? 'Available' : 'Currently unavailable'}
          </span>
        </div>
        
        <p className="text-gray-400 text-sm">
          {availableCopies} of {totalCopies} copies available
        </p>
      </div>
      
      {!isAvailable && availability.dueDate && (
        <div className="mb-4">
          <p className="text-sm">
            <span className="text-gray-400">Expected return date:</span>{' '}
            <span>{formatDate(availability.dueDate)}</span>
          </p>
        </div>
      )}
      
      {holdQueueLength > 0 && (
        <div className="mb-4">
          <p className="text-sm">
            <span className="text-gray-400">Current holds:</span>{' '}
            <span>{holdQueueLength}</span>
          </p>
          
          {availability.estimatedWaitDays && (
            <p className="text-sm">
              <span className="text-gray-400">Estimated wait:</span>{' '}
              <span>
                {availability.estimatedWaitDays} {availability.estimatedWaitDays === 1 ? 'day' : 'days'}
              </span>
            </p>
          )}
        </div>
      )}
      
      {availability.digitalRights && (
        <div className="mb-4">
          <h4 className="font-medium mb-1">Digital Format</h4>
          <p className="text-sm">
            <span className="text-gray-400">Format:</span>{' '}
            <span>{availability.digitalRights.format}</span>
          </p>
          <p className="text-sm">
            <span className="text-gray-400">Provider:</span>{' '}
            <span>{availability.digitalRights.provider}</span>
          </p>
          {availability.digitalRights.restrictions && availability.digitalRights.restrictions.length > 0 && (
            <div className="mt-1">
              <span className="text-gray-400 text-sm">Restrictions:</span>
              <ul className="list-disc list-inside text-sm ml-2">
                {availability.digitalRights.restrictions.map((restriction, index) => (
                  <li key={index}>{restriction}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      
      {availability.locationCode && (
        <div className="mb-4">
          <h4 className="font-medium mb-1">Physical Location</h4>
          <p className="text-sm">
            <span className="text-gray-400">Location:</span>{' '}
            <span>{availability.locationCode}</span>
          </p>
          {availability.callNumber && (
            <p className="text-sm">
              <span className="text-gray-400">Call Number:</span>{' '}
              <span>{availability.callNumber}</span>
            </p>
          )}
        </div>
      )}
      
      <div className="text-xs text-gray-500">
        Last updated: {availability.lastUpdated ? formatDate(availability.lastUpdated) : 'Unknown'}
      </div>
    </div>
  );
};

export default SafeItemAvailabilityCard;