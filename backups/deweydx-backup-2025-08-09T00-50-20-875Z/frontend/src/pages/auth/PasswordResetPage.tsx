import React from 'react';
import { AuthLayout, PasswordResetForm } from '../../components/auth';

const PasswordResetPage: React.FC = () => {
  return (
    <AuthLayout
      title="Reset Your Password"
      subtitle="Enter your new password below"
    >
      <PasswordResetForm />
    </AuthLayout>
  );
};

export default PasswordResetPage;