import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { RegistrationForm } from '../RegistrationForm';
import { ExtractedIDData } from '../../../shared/src/types/idProcessing';

// Mock fetch
global.fetch = jest.fn();

// Mock ID Upload Component
jest.mock('../id-verification/IDUploadComponent', () => ({
  IDUploadComponent: ({ onDataExtracted, onError }: any) => (
    <div data-testid="id-upload-component">
      <button 
        onClick={() => onDataExtracted({
          documentType: 'DRIVERS_LICENSE',
          firstName: 'John',
          lastName: 'Doe',
          fullName: 'John Doe',
          address: '123 Main St',
          city: 'Anytown',
          state: 'CA',
          zipCode: '12345',
          dateOfBirth: '1990-01-01',
          imageUrl: 'mock-url',
          ocrConfidence: 0.95
        })}
        data-testid="mock-extract-data"
      >
        Extract Data
      </button>
      <button 
        onClick={() => onError('OCR failed')}
        data-testid="mock-error"
      >
        Trigger Error
      </button>
    </div>
  )
}));

describe('RegistrationForm Integration with ID Upload', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        success: true,
        data: {
          user: { id: 'user-123', email: 'test@example.com' },
          token: 'mock-token'
        }
      })
    });
  });

  describe('Complete Registration Flow', () => {
    it('should complete registration with ID data extraction', async () => {
      render(<RegistrationForm />);

      // Step 1: Fill basic registration info
      await fireEvent.change(screen.getByLabelText(/email/i), {
        target: { value: 'test@example.com' }
      });
      await fireEvent.change(screen.getByLabelText(/password/i), {
        target: { value: 'TestPassword123!' }
      });
      await fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'TestPassword123!' }
      });

      // Step 2: Proceed to ID verification
      fireEvent.click(screen.getByText('Continue to ID Verification'));

      // Should show ID upload component
      await waitFor(() => {
        expect(screen.getByTestId('id-upload-component')).toBeInTheDocument();
      });

      // Step 3: Extract data from ID
      fireEvent.click(screen.getByTestId('mock-extract-data'));

      // Step 4: Verify form is populated with extracted data
      await waitFor(() => {
        expect(screen.getByDisplayValue('John')).toBeInTheDocument();
        expect(screen.getByDisplayValue('Doe')).toBeInTheDocument();
        expect(screen.getByDisplayValue('123 Main St')).toBeInTheDocument();
        expect(screen.getByDisplayValue('Anytown')).toBeInTheDocument();
        expect(screen.getByDisplayValue('CA')).toBeInTheDocument();
        expect(screen.getByDisplayValue('12345')).toBeInTheDocument();
      });

      // Step 5: User can edit extracted data
      const firstNameInput = screen.getByDisplayValue('John');
      fireEvent.change(firstNameInput, { target: { value: 'Jonathan' } });

      // Step 6: Complete registration
      fireEvent.click(screen.getByText('Complete Registration'));

      // Should submit with combined data
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith('/api/auth/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            email: 'test@example.com',
            password: 'TestPassword123!',
            firstName: 'Jonathan', // User edited value
            lastName: 'Doe',
            address: '123 Main St',
            city: 'Anytown',
            state: 'CA',
            zipCode: '12345',
            dateOfBirth: '1990-01-01',
            idData: {
              documentType: 'DRIVERS_LICENSE',
              firstName: 'John', // Original OCR value
              lastName: 'Doe',
              fullName: 'John Doe',
              address: '123 Main St',
              city: 'Anytown',
              state: 'CA',
              zipCode: '12345',
              dateOfBirth: '1990-01-01',
              imageUrl: 'mock-url',
              ocrConfidence: 0.95
            }
          })
        });
      });
    });

    it('should handle registration without ID verification', async () => {
      render(<RegistrationForm />);

      // Fill basic info
      fireEvent.change(screen.getByLabelText(/email/i), {
        target: { value: 'test@example.com' }
      });
      fireEvent.change(screen.getByLabelText(/password/i), {
        target: { value: 'TestPassword123!' }
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'TestPassword123!' }
      });

      // Fill manual data
      fireEvent.change(screen.getByLabelText(/first name/i), {
        target: { value: 'Jane' }
      });
      fireEvent.change(screen.getByLabelText(/last name/i), {
        target: { value: 'Smith' }
      });

      // Skip ID verification
      fireEvent.click(screen.getByText('Skip ID Verification'));

      // Complete registration
      fireEvent.click(screen.getByText('Complete Registration'));

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith('/api/auth/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            email: 'test@example.com',
            password: 'TestPassword123!',
            firstName: 'Jane',
            lastName: 'Smith'
          })
        });
      });
    });

    it('should handle ID verification errors gracefully', async () => {
      render(<RegistrationForm />);

      // Fill basic info and proceed to ID verification
      fireEvent.change(screen.getByLabelText(/email/i), {
        target: { value: 'test@example.com' }
      });
      fireEvent.change(screen.getByLabelText(/password/i), {
        target: { value: 'TestPassword123!' }
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'TestPassword123!' }
      });

      fireEvent.click(screen.getByText('Continue to ID Verification'));

      // Trigger ID verification error
      fireEvent.click(screen.getByTestId('mock-error'));

      // Should show error message
      await waitFor(() => {
        expect(screen.getByText(/OCR failed/)).toBeInTheDocument();
      });

      // Should allow fallback to manual entry
      expect(screen.getByText('Enter Information Manually')).toBeInTheDocument();
      fireEvent.click(screen.getByText('Enter Information Manually'));

      // Should show manual form fields
      expect(screen.getByLabelText(/first name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/last name/i)).toBeInTheDocument();
    });
  });

  describe('Form Validation', () => {
    it('should validate required fields before allowing ID verification', async () => {
      render(<RegistrationForm />);

      // Try to proceed without filling required fields
      fireEvent.click(screen.getByText('Continue to ID Verification'));

      // Should show validation errors
      await waitFor(() => {
        expect(screen.getByText(/email is required/i)).toBeInTheDocument();
        expect(screen.getByText(/password is required/i)).toBeInTheDocument();
      });

      // Should not proceed to ID verification
      expect(screen.queryByTestId('id-upload-component')).not.toBeInTheDocument();
    });

    it('should validate extracted data before submission', async () => {
      render(<RegistrationForm />);

      // Fill basic info and proceed
      fireEvent.change(screen.getByLabelText(/email/i), {
        target: { value: 'test@example.com' }
      });
      fireEvent.change(screen.getByLabelText(/password/i), {
        target: { value: 'TestPassword123!' }
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'TestPassword123!' }
      });

      fireEvent.click(screen.getByText('Continue to ID Verification'));

      // Extract data with missing fields
      fireEvent.click(screen.getByTestId('mock-extract-data'));

      // Clear required field
      const firstNameInput = screen.getByDisplayValue('John');
      fireEvent.change(firstNameInput, { target: { value: '' } });

      // Try to submit
      fireEvent.click(screen.getByText('Complete Registration'));

      // Should show validation error
      await waitFor(() => {
        expect(screen.getByText(/first name is required/i)).toBeInTheDocument();
      });

      // Should not submit
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('should validate date of birth format', async () => {
      render(<RegistrationForm />);

      // Complete flow to extracted data
      fireEvent.change(screen.getByLabelText(/email/i), {
        target: { value: 'test@example.com' }
      });
      fireEvent.change(screen.getByLabelText(/password/i), {
        target: { value: 'TestPassword123!' }
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'TestPassword123!' }
      });

      fireEvent.click(screen.getByText('Continue to ID Verification'));
      fireEvent.click(screen.getByTestId('mock-extract-data'));

      // Enter invalid date format
      const dobInput = screen.getByDisplayValue('1990-01-01');
      fireEvent.change(dobInput, { target: { value: 'invalid-date' } });

      fireEvent.click(screen.getByText('Complete Registration'));

      // Should show validation error
      await waitFor(() => {
        expect(screen.getByText(/invalid date format/i)).toBeInTheDocument();
      });
    });
  });

  describe('User Experience', () => {
    it('should show progress indicators during registration', async () => {
      (global.fetch as jest.Mock).mockImplementation(() => 
        new Promise(resolve => setTimeout(() => resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            data: { user: { id: 'user-123' }, token: 'token' }
          })
        }), 100))
      );

      render(<RegistrationForm />);

      // Complete form
      fireEvent.change(screen.getByLabelText(/email/i), {
        target: { value: 'test@example.com' }
      });
      fireEvent.change(screen.getByLabelText(/password/i), {
        target: { value: 'TestPassword123!' }
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'TestPassword123!' }
      });

      fireEvent.click(screen.getByText('Continue to ID Verification'));
      fireEvent.click(screen.getByTestId('mock-extract-data'));
      fireEvent.click(screen.getByText('Complete Registration'));

      // Should show loading state
      expect(screen.getByText(/creating account/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /complete registration/i })).toBeDisabled();

      // Should complete
      await waitFor(() => {
        expect(screen.getByText(/registration successful/i)).toBeInTheDocument();
      });
    });

    it('should allow navigation between steps', async () => {
      render(<RegistrationForm />);

      // Fill basic info
      fireEvent.change(screen.getByLabelText(/email/i), {
        target: { value: 'test@example.com' }
      });
      fireEvent.change(screen.getByLabelText(/password/i), {
        target: { value: 'TestPassword123!' }
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'TestPassword123!' }
      });

      // Go to ID verification
      fireEvent.click(screen.getByText('Continue to ID Verification'));
      expect(screen.getByTestId('id-upload-component')).toBeInTheDocument();

      // Go back to basic info
      fireEvent.click(screen.getByText('Back'));
      expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
      expect(screen.getByDisplayValue('test@example.com')).toBeInTheDocument();
    });

    it('should preserve form data when navigating between steps', async () => {
      render(<RegistrationForm />);

      // Fill basic info
      fireEvent.change(screen.getByLabelText(/email/i), {
        target: { value: 'test@example.com' }
      });
      fireEvent.change(screen.getByLabelText(/password/i), {
        target: { value: 'TestPassword123!' }
      });

      // Go to ID verification and extract data
      fireEvent.click(screen.getByText('Continue to ID Verification'));
      fireEvent.click(screen.getByTestId('mock-extract-data'));

      // Edit extracted data
      const firstNameInput = screen.getByDisplayValue('John');
      fireEvent.change(firstNameInput, { target: { value: 'Jonathan' } });

      // Go back and forward
      fireEvent.click(screen.getByText('Back'));
      fireEvent.click(screen.getByText('Continue to ID Verification'));

      // Should preserve edited data
      expect(screen.getByDisplayValue('Jonathan')).toBeInTheDocument();
    });
  });

  describe('Error Handling', () => {
    it('should handle registration API errors', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 400,
        json: () => Promise.resolve({
          success: false,
          error: 'Email already exists'
        })
      });

      render(<RegistrationForm />);

      // Complete registration flow
      fireEvent.change(screen.getByLabelText(/email/i), {
        target: { value: 'existing@example.com' }
      });
      fireEvent.change(screen.getByLabelText(/password/i), {
        target: { value: 'TestPassword123!' }
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'TestPassword123!' }
      });

      fireEvent.click(screen.getByText('Continue to ID Verification'));
      fireEvent.click(screen.getByTestId('mock-extract-data'));
      fireEvent.click(screen.getByText('Complete Registration'));

      // Should show error message
      await waitFor(() => {
        expect(screen.getByText(/email already exists/i)).toBeInTheDocument();
      });

      // Should re-enable form
      expect(screen.getByRole('button', { name: /complete registration/i })).not.toBeDisabled();
    });

    it('should handle network errors during registration', async () => {
      (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

      render(<RegistrationForm />);

      // Complete registration flow
      fireEvent.change(screen.getByLabelText(/email/i), {
        target: { value: 'test@example.com' }
      });
      fireEvent.change(screen.getByLabelText(/password/i), {
        target: { value: 'TestPassword123!' }
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'TestPassword123!' }
      });

      fireEvent.click(screen.getByText('Continue to ID Verification'));
      fireEvent.click(screen.getByTestId('mock-extract-data'));
      fireEvent.click(screen.getByText('Complete Registration'));

      // Should show network error
      await waitFor(() => {
        expect(screen.getByText(/network error/i)).toBeInTheDocument();
      });
    });
  });

  describe('Accessibility', () => {
    it('should maintain focus management between steps', async () => {
      render(<RegistrationForm />);

      // Fill basic info
      fireEvent.change(screen.getByLabelText(/email/i), {
        target: { value: 'test@example.com' }
      });
      fireEvent.change(screen.getByLabelText(/password/i), {
        target: { value: 'TestPassword123!' }
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'TestPassword123!' }
      });

      // Navigate to next step
      const continueButton = screen.getByText('Continue to ID Verification');
      fireEvent.click(continueButton);

      // Focus should move to ID verification step
      await waitFor(() => {
        expect(screen.getByTestId('id-upload-component')).toBeInTheDocument();
      });
    });

    it('should announce step changes to screen readers', async () => {
      render(<RegistrationForm />);

      // Should have proper ARIA labels
      expect(screen.getByRole('form')).toHaveAttribute('aria-label', 'Registration form');

      // Step indicators should be properly labeled
      const stepIndicator = screen.getByText('Step 1 of 3');
      expect(stepIndicator).toHaveAttribute('aria-live', 'polite');
    });
  });
});