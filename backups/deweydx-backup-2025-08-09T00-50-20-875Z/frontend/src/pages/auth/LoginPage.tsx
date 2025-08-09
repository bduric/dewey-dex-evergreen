import React from 'react';
import { AuthLayout, LoginForm } from '../../components/auth';

const LoginPage: React.FC = () => {
  return (
    <AuthLayout
      title="Welcome Back"
      subtitle="Sign in to your DeweyDex account"
    >
      <LoginForm />
    </AuthLayout>
  );
};

export default LoginPage;