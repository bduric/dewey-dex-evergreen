import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import RegistrationForm from '../RegistrationForm';

// Mock the ID upload component
jest.mock('../id-verification/IDUploadComponent', () => ({
  IDUploadComponent: ({ onDataExtracted }: any) => (
    <div data-testid="id-upload-component">
      <button 
        onClick={() => onDataExtracted({
          documentType: 'DRIVERS_LICENSE',
          firstName: 'John',
          lastName: 'Doe',
          fullName: 'John Doe',
          address: '123 Test St',
          city: 'Test City',
          state: 'CA',
          zipCode: '12345',
          dateOfBirth: '1990-01-01',
          imageUrl: 'test-image-url',
          ocrConfidence: 0.95
        })}
      >
        Mock ID Upload
      </button>
    </div>
  )
}));

// Mock the API
jest.mock('../../../services/api', () => ({
  api: {
    auth: {
      register: jest.fn(),
    },
  },
}));

const mockStore = configureStore([]);

describe('RegistrationForm with ID Upload Integration', () => {
  let store: any;

  beforeEach(() => {
    store = mockStore({
      auth: {
        user: null,
        token: null,
        isLoading: false,
        error: null,
      },
    });
    store.dispatch = jest.fn();
  });

  const renderRegistrationForm = () => {
    return render(
      <Provider store={store}>
        <BrowserRouter>
          <RegistrationForm />
        </BrowserRouter>
      </Provider>
    );
  };

  test('renders registration form with ID upload section', () => {
    renderRegistrationForm();
    
    expect(screen.getByText('Identity Verification')).toBeInTheDocument();
    expect(screen.getByText('Upload ID')).toBeInTheDocument();
    expect(screen.getByText('Personal Information')).toBeInTheDocument();
    expect(screen.getByText('Account Security')).toBeInTheDocument();
  });

  test('shows ID upload component when upload button is clicked', () => {
    renderRegistrationForm();
    
    fireEvent.click(screen.getByText('Upload ID'));
    
    expect(screen.getByTestId('id-upload-component')).toBeInTheDocument();
  });

  test('pre-populates form fields when ID data is extracted', async () => {
    renderRegistrationForm();
    
    // Click upload ID button
    fireEvent.click(screen.getByText('Upload ID'));
    
    // Simulate ID data extraction
    fireEvent.click(screen.getByText('Mock ID Upload'));
    
    // Check that form fields are populated
    await waitFor(() => {
      expect(screen.getByDisplayValue('John Doe')).toBeInTheDocument();
      expect(screen.getByDisplayValue('123 Test St')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Test City')).toBeInTheDocument();
      expect(screen.getByDisplayValue('CA')).toBeInTheDocument();
      expect(screen.getByDisplayValue('12345')).toBeInTheDocument();
      expect(screen.getByDisplayValue('1990-01-01')).toBeInTheDocument();
    });
    
    // Check that success message is shown
    expect(screen.getByText('ID verified - Information has been auto-filled below')).toBeInTheDocument();
  });

  test('allows editing of auto-filled information', async () => {
    renderRegistrationForm();
    
    // Click upload ID button and extract data
    fireEvent.click(screen.getByText('Upload ID'));
    fireEvent.click(screen.getByText('Mock ID Upload'));
    
    // Wait for form to be populated
    await waitFor(() => {
      expect(screen.getByDisplayValue('John Doe')).toBeInTheDocument();
    });
    
    // Edit the name field
    const nameField = screen.getByDisplayValue('John Doe');
    fireEvent.change(nameField, { target: { value: 'Jane Doe' } });
    
    expect(screen.getByDisplayValue('Jane Doe')).toBeInTheDocument();
  });
});