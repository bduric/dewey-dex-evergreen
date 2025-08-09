import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { cityUtils } from '../services/api';

interface City {
  id: string;
  name: string;
  domain: string;
}

interface CityContextType {
  currentCityId: string;
  currentCity: City | null;
  availableCities: City[];
  switchCity: (cityId: string) => void;
  isLoading: boolean;
}

const CityContext = createContext<CityContextType | undefined>(undefined);

interface CityProviderProps {
  children: ReactNode;
}

export const CityProvider: React.FC<CityProviderProps> = ({ children }) => {
  const [currentCityId, setCurrentCityId] = useState<string>('default');
  const [isLoading, setIsLoading] = useState(true);
  
  const availableCities = cityUtils.getAvailableCities();
  const currentCity = availableCities.find(city => city.id === currentCityId) || null;

  useEffect(() => {
    // Initialize city from detection logic
    const detectedCityId = cityUtils.getCurrentCityId();
    setCurrentCityId(detectedCityId);
    setIsLoading(false);

    // Listen for city changes
    const handleCityChange = (event: CustomEvent) => {
      setCurrentCityId(event.detail.cityId);
    };

    window.addEventListener('cityChanged', handleCityChange as EventListener);
    
    return () => {
      window.removeEventListener('cityChanged', handleCityChange as EventListener);
    };
  }, []);

  const switchCity = (cityId: string) => {
    cityUtils.switchCity(cityId);
    setCurrentCityId(cityId);
  };

  const value: CityContextType = {
    currentCityId,
    currentCity,
    availableCities,
    switchCity,
    isLoading
  };

  return (
    <CityContext.Provider value={value}>
      {children}
    </CityContext.Provider>
  );
};

export const useCity = (): CityContextType => {
  const context = useContext(CityContext);
  if (context === undefined) {
    throw new Error('useCity must be used within a CityProvider');
  }
  return context;
};

export default CityContext;