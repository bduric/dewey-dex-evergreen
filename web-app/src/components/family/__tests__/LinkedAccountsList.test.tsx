import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import LinkedAccountsList from '../LinkedAccountsList';
import { unlinkMinorAccount } from '../../../store/slices/familySlice';

// Mock Redux store
const middlewares = [thunk];
const mockStore = configureStore(middlewares);

// Mock the unlinkMinorAccount action
jest.mock('../../../store/slices/familySlice', () => ({
  unlinkMinorAccount: jest.fn(),
}));

// Mock window.confirm
const originalConfirm = window.confirm;

describe('LinkedAccountsList Component', () => {
  let store: any;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Mock window.confirm
    window.confirm = jest.fn().mockImplementation(() => true);
    
    // Setup initial store state with linked accounts
    store = mockStore({
      family: {
        linkedAccounts: [
          {
            minorUserId: '123',
            parentUserId: '456',
            minorName: 'John Doe',
            linkCreatedAt: new Date().toISOString(),
          },
          {
            minorUserId: '789',
            parentUserId: '456',
            minorName: 'Jane Doe',
            linkCreatedAt: new Date().toISOString(),
          },
        ],
        familyActivity: [],
        loading: false,
        error: null,
      },
    });

    // Mock the dispatch function
    store.dispatch = jest.fn().mockImplementation(() => Promise.resolve({ unwrap: () => Promise.resolve() }));
  });

  afterEach(() => {
    // Restore window.confirm
    window.confirm = originalConfirm;
  });

  test('renders the linked accounts list correctly', () => {
    render(
      <Provider store={store}>
        <LinkedAccountsList />
      </Provider>
    );

    // Check if the component title is rendered
    expect(screen.getByText('Linked Accounts')).toBeInTheDocument();
    
    // Check if both accounts are rendered
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
    
    // Check if unlink buttons are rendered
    const unlinkButtons = screen.getAllByText('Unlink');
    expect(unlinkButtons).toHaveLength(2);
  });

  test('shows message when no accounts are linked', () => {
    // Setup store with no linked accounts
    store = mockStore({
      family: {
        linkedAccounts: [],
        familyActivity: [],
        loading: false,
        error: null,
      },
    });

    render(
      <Provider store={store}>
        <LinkedAccountsList />
      </Provider>
    );

    // Check if the message is displayed
    expect(screen.getByText('No minor accounts linked to your account yet.')).toBeInTheDocument();
  });

  test('calls unlinkMinorAccount when unlink button is clicked', async () => {
    render(
      <Provider store={store}>
        <LinkedAccountsList />
      </Provider>
    );

    // Click the first unlink button
    const unlinkButtons = screen.getAllByText('Unlink');
    fireEvent.click(unlinkButtons[0]);

    // Check if confirm was called
    expect(window.confirm).toHaveBeenCalledWith('Are you sure you want to unlink this account?');
    
    // Check if the action was dispatched
    await waitFor(() => {
      expect(store.dispatch).toHaveBeenCalled();
    });
  });

  test('does not call unlinkMinorAccount when confirm is canceled', async () => {
    // Mock window.confirm to return false
    window.confirm = jest.fn().mockImplementation(() => false);

    render(
      <Provider store={store}>
        <LinkedAccountsList />
      </Provider>
    );

    // Click the first unlink button
    const unlinkButtons = screen.getAllByText('Unlink');
    fireEvent.click(unlinkButtons[0]);

    // Check if confirm was called
    expect(window.confirm).toHaveBeenCalledWith('Are you sure you want to unlink this account?');
    
    // Check that the action was not dispatched
    expect(store.dispatch).not.toHaveBeenCalled();
  });

  test('displays loading state when loading', () => {
    // Setup store with loading state
    store = mockStore({
      family: {
        linkedAccounts: [
          {
            minorUserId: '123',
            parentUserId: '456',
            minorName: 'John Doe',
            linkCreatedAt: new Date().toISOString(),
          },
        ],
        familyActivity: [],
        loading: true,
        error: null,
      },
    });

    render(
      <Provider store={store}>
        <LinkedAccountsList />
      </Provider>
    );

    // Check if loading state is displayed
    const unlinkButton = screen.getByText('Unlinking...');
    expect(unlinkButton).toBeInTheDocument();
    expect(unlinkButton).toBeDisabled();
  });
});