import React from 'react';
import { AuthLayout, RegistrationForm } from '../../components/auth';

const RegisterPage: React.FC = () => {
  return (
    <AuthLayout
      title="Create Your Account"
      subtitle="Join DeweyDex to discover your next favorite book"
    >
      <RegistrationForm />
    </AuthLayout>
  );
};

export default RegisterPage;