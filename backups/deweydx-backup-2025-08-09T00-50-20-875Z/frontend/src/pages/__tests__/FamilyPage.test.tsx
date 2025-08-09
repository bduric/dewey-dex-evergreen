import React from 'react';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import FamilyPage from '../FamilyPage';
import { fetchLinkedAccounts, fetchFamilyActivity } from '../../store/slices/familySlice';

// Mock Redux store
const middlewares = [thunk];
const mockStore = configureStore(middlewares);

// Mock the family slice actions
jest.mock('../../store/slices/familySlice', () => ({
  fetchLinkedAccounts: jest.fn(),
  fetchFamilyActivity: jest.fn(),
}));

describe('FamilyPage Component', () => {
  let store: any;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Setup initial store state
    store = mockStore({
      auth: {
        user: {
          id: '456',
          name: 'Parent User',
          isMinor: false,
        },
        isAuthenticated: true,
      },
      family: {
        linkedAccounts: [],
        familyActivity: [],
        loading: false,
        error: null,
      },
    });

    // Mock the dispatch function
    store.dispatch = jest.fn();
  });

  test('renders the family page correctly for adult users', () => {
    render(
      <Provider store={store}>
        <FamilyPage />
      </Provider>
    );

    // Check if the page title is rendered
    expect(screen.getByText('Family Management')).toBeInTheDocument();
    
    // Check if the actions are dispatched
    expect(store.dispatch).toHaveBeenCalledTimes(2);
  });

  test('shows message for minor users', () => {
    // Setup store with minor user
    store = mockStore({
      auth: {
        user: {
          id: '123',
          name: 'Minor User',
          isMinor: true,
        },
        isAuthenticated: true,
      },
      family: {
        linkedAccounts: [],
        familyActivity: [],
        loading: false,
        error: null,
      },
    });

    render(
      <Provider store={store}>
        <FamilyPage />
      </Provider>
    );

    // Check if the message for minor users is displayed
    expect(screen.getByText('This feature is only available for adult accounts. Minor accounts cannot manage family settings.')).toBeInTheDocument();
    
    // Check that the actions are not dispatched
    expect(store.dispatch).not.toHaveBeenCalled();
  });

  test('displays error message when there is an error', () => {
    // Setup store with error
    store = mockStore({
      auth: {
        user: {
          id: '456',
          name: 'Parent User',
          isMinor: false,
        },
        isAuthenticated: true,
      },
      family: {
        linkedAccounts: [],
        familyActivity: [],
        loading: false,
        error: 'Failed to fetch family data',
      },
    });

    render(
      <Provider store={store}>
        <FamilyPage />
      </Provider>
    );

    // Check if the error message is displayed
    expect(screen.getByText('Failed to fetch family data')).toBeInTheDocument();
  });
});