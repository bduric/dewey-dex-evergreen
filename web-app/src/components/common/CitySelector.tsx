import React from 'react';
import { useCity } from '../../contexts/CityContext';

interface CitySelectorProps {
  className?: string;
  showLabel?: boolean;
}

const CitySelector: React.FC<CitySelectorProps> = ({ 
  className = '', 
  showLabel = true 
}) => {
  const { currentCityId, availableCities, switchCity, isLoading } = useCity();

  if (isLoading) {
    return (
      <div className={`city-selector ${className}`}>
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-24"></div>
        </div>
      </div>
    );
  }

  // Group cities by region for better organization
  const groupedCities = {
    demo: availableCities.filter(city => city.id === 'default'),
    hamptonRoads: availableCities.filter(city => 
      ['chesapeake-city', 'hampton-city', 'newport-news-city', 'norfolk-city', 
       'portsmouth-city', 'suffolk-city', 'virginia-beach-city'].includes(city.id)
    ),
    other: availableCities.filter(city => 
      ['springfield-city', 'chicago-city', 'boston-city'].includes(city.id)
    )
  };

  return (
    <div className={`city-selector ${className}`}>
      {showLabel && (
        <label htmlFor="city-select" className="block text-sm font-medium text-gray-300 mb-1">
          Library System
        </label>
      )}
      <select
        id="city-select"
        value={currentCityId}
        onChange={(e) => switchCity(e.target.value)}
        className="block w-full px-4 py-2.5 bg-gray-800 text-white rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm hover:bg-gray-700 transition-colors duration-200 min-w-[220px]"
      >
        {/* Demo Library */}
        {groupedCities.demo.map((city) => (
          <option key={city.id} value={city.id} className="py-1">
            {city.name}
          </option>
        ))}
        
        {/* Hampton Roads Area */}
        {groupedCities.hamptonRoads.length > 0 && (
          <optgroup label="Hampton Roads Area" className="text-gray-300 font-medium">
            {groupedCities.hamptonRoads.map((city) => (
              <option key={city.id} value={city.id} className="py-1 pl-4">
                {city.name}
              </option>
            ))}
          </optgroup>
        )}
        
        {/* Other Cities */}
        {groupedCities.other.length > 0 && (
          <optgroup label="Other Cities" className="text-gray-300 font-medium">
            {groupedCities.other.map((city) => (
              <option key={city.id} value={city.id} className="py-1 pl-4">
                {city.name}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </div>
  );
};

export default CitySelector;