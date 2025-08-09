import React from 'react';

interface AuthLayoutProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
}

const AuthLayout: React.FC<AuthLayoutProps> = ({ children, title, subtitle }) => {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md md:max-w-4xl lg:max-w-6xl xl:max-w-7xl">
        <div className="text-center">
          <img
            className="mx-auto h-16 w-auto"
            src="/logo.png"
            alt="DeweyDex Library"
          />
          {title && <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">{title}</h2>}
          {subtitle && <p className="mt-2 text-center text-sm text-gray-600">{subtitle}</p>}
        </div>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md md:max-w-4xl lg:max-w-6xl xl:max-w-7xl">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-6 md:px-8 lg:px-12">
          {children}
        </div>
      </div>
      
      <div className="mt-8 text-center text-sm text-gray-500">
        <p>© {new Date().getFullYear()} DeweyDex Library. All rights reserved.</p>
      </div>
    </div>
  );
};

export default AuthLayout;