import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import FamilyLinkingForm from '../FamilyLinkingForm';
import { linkMinorAccount } from '../../../store/slices/familySlice';

// Mock Redux store
const middlewares = [thunk];
const mockStore = configureStore(middlewares);

// Mock the linkMinorAccount action
jest.mock('../../../store/slices/familySlice', () => ({
  linkMinorAccount: jest.fn(),
  clearFamilyError: jest.fn(),
}));

describe('FamilyLinkingForm Component', () => {
  let store: any;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Setup initial store state
    store = mockStore({
      family: {
        linkedAccounts: [],
        familyActivity: [],
        loading: false,
        error: null,
      },
    });

    // Mock the dispatch function
    store.dispatch = jest.fn().mockImplementation(() => Promise.resolve({ unwrap: () => Promise.resolve() }));
  });

  test('renders the form correctly', () => {
    render(
      <Provider store={store}>
        <FamilyLinkingForm />
      </Provider>
    );

    // Check if the form elements are rendered
    expect(screen.getByText('Link Minor Account')).toBeInTheDocument();
    expect(screen.getByLabelText("Minor's Library Card ID")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Link Account/i })).toBeInTheDocument();
  });

  test('button is disabled when input is empty', () => {
    render(
      <Provider store={store}>
        <FamilyLinkingForm />
      </Provider>
    );

    // Check if the button is disabled
    const button = screen.getByRole('button', { name: /Link Account/i });
    expect(button).toBeDisabled();
  });

  test('button is enabled when input has value', () => {
    render(
      <Provider store={store}>
        <FamilyLinkingForm />
      </Provider>
    );

    // Enter a value in the input
    const input = screen.getByLabelText("Minor's Library Card ID");
    fireEvent.change(input, { target: { value: '12345678' } });

    // Check if the button is enabled
    const button = screen.getByRole('button', { name: /Link Account/i });
    expect(button).not.toBeDisabled();
  });

  test('submits the form and calls linkMinorAccount', async () => {
    render(
      <Provider store={store}>
        <FamilyLinkingForm />
      </Provider>
    );

    // Enter a value in the input
    const input = screen.getByLabelText("Minor's Library Card ID");
    fireEvent.change(input, { target: { value: '12345678' } });

    // Submit the form
    const button = screen.getByRole('button', { name: /Link Account/i });
    fireEvent.click(button);

    // Check if the action was dispatched
    await waitFor(() => {
      expect(store.dispatch).toHaveBeenCalled();
    });
  });

  test('displays error message when there is an error', () => {
    // Setup store with error
    store = mockStore({
      family: {
        linkedAccounts: [],
        familyActivity: [],
        loading: false,
        error: 'Failed to link account',
      },
    });

    render(
      <Provider store={store}>
        <FamilyLinkingForm />
      </Provider>
    );

    // Check if error message is displayed
    expect(screen.getByText('Failed to link account')).toBeInTheDocument();
  });

  test('displays loading state when loading', () => {
    // Setup store with loading state
    store = mockStore({
      family: {
        linkedAccounts: [],
        familyActivity: [],
        loading: true,
        error: null,
      },
    });

    render(
      <Provider store={store}>
        <FamilyLinkingForm />
      </Provider>
    );

    // Check if loading state is displayed
    const button = screen.getByRole('button', { name: /Linking.../i });
    expect(button).toBeInTheDocument();
    expect(button).toBeDisabled();
  });
});