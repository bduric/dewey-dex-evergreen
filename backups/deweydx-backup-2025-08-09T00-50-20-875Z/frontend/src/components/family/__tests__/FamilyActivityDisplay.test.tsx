import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import FamilyActivityDisplay from '../FamilyActivityDisplay';

// Mock Redux store
const middlewares = [thunk];
const mockStore = configureStore(middlewares);

describe('FamilyActivityDisplay Component', () => {
  let store: any;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
  });

  test('renders loading state correctly', () => {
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
        <FamilyActivityDisplay />
      </Provider>
    );

    // Check if the component title is rendered
    expect(screen.getByText('Family Activity')).toBeInTheDocument();
    
    // Check if loading spinner is present (we can't directly check for the spinner,
    // but we can check that the empty state message is not present)
    expect(screen.queryByText('No recent family activity to display.')).not.toBeInTheDocument();
  });

  test('renders empty state correctly', () => {
    // Setup store with no activity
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
        <FamilyActivityDisplay />
      </Provider>
    );

    // Check if the empty state message is displayed
    expect(screen.getByText('No recent family activity to display.')).toBeInTheDocument();
  });

  test('renders family activity dashboard correctly with timeline view', () => {
    // Setup store with family activity
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 7); // Due date 7 days from now
    
    const overdueDate = new Date();
    overdueDate.setDate(overdueDate.getDate() - 2); // Overdue by 2 days
    
    const activityDate = new Date();
    
    store = mockStore({
      family: {
        linkedAccounts: [],
        familyActivity: [
          {
            userId: '123',
            userName: 'John Doe',
            isMinor: true,
            checkouts: [
              {
                id: 'c1',
                catalogItemId: 'book1',
                title: 'Harry Potter',
                itemType: 'PHYSICAL_BOOK',
                dueDate: dueDate.toISOString(),
                activityDate: activityDate.toISOString(),
              },
              {
                id: 'c2',
                catalogItemId: 'book3',
                title: 'The Hobbit',
                itemType: 'AUDIOBOOK',
                dueDate: overdueDate.toISOString(),
                activityDate: activityDate.toISOString(),
              },
            ],
            holds: [
              {
                id: 'h1',
                catalogItemId: 'book2',
                title: 'Lord of the Rings',
                itemType: 'EBOOK',
                holdPosition: 3,
                activityDate: activityDate.toISOString(),
              },
            ],
          },
          {
            userId: '456',
            userName: 'Jane Doe',
            isMinor: false,
            checkouts: [],
            holds: [],
          },
        ],
        loading: false,
        error: null,
      },
    });

    render(
      <Provider store={store}>
        <FamilyActivityDisplay />
      </Provider>
    );

    // Check if the component title is rendered
    expect(screen.getByText('Family Activity Dashboard')).toBeInTheDocument();
    
    // Check if the timeline view is active by default
    expect(screen.getByText('Timeline View')).toBeInTheDocument();
    expect(screen.getByText('Family Activity Timeline')).toBeInTheDocument();
    
    // Check if user tabs are displayed
    expect(screen.getByRole('button', { name: /John Doe \(Minor\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Jane Doe/i })).toBeInTheDocument();
    
    // Check if timeline items are displayed
    expect(screen.getAllByText('Harry Potter')).toHaveLength(1);
    expect(screen.getAllByText('Lord of the Rings')).toHaveLength(1);
    expect(screen.getAllByText('The Hobbit')).toHaveLength(1);
    
    // Check if due date notifications are displayed in timeline view
    expect(screen.getByText(/Due in 7 days/)).toBeInTheDocument();
    expect(screen.getByText(/Overdue by 2 days!/)).toBeInTheDocument();
    
    // Check if hold position is displayed in timeline view
    expect(screen.getByText('Hold Position: 3')).toBeInTheDocument();
  });

  test('switches to individual member view when tab is clicked', () => {
    // Setup store with family activity
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 7); // Due date 7 days from now
    
    const activityDate = new Date();
    
    store = mockStore({
      family: {
        linkedAccounts: [],
        familyActivity: [
          {
            userId: '123',
            userName: 'John Doe',
            isMinor: true,
            checkouts: [
              {
                id: 'c1',
                catalogItemId: 'book1',
                title: 'Harry Potter',
                itemType: 'PHYSICAL_BOOK',
                dueDate: dueDate.toISOString(),
                activityDate: activityDate.toISOString(),
              },
            ],
            holds: [
              {
                id: 'h1',
                catalogItemId: 'book2',
                title: 'Lord of the Rings',
                itemType: 'EBOOK',
                holdPosition: 3,
                activityDate: activityDate.toISOString(),
              },
            ],
          },
          {
            userId: '456',
            userName: 'Jane Doe',
            isMinor: false,
            checkouts: [],
            holds: [],
          },
        ],
        loading: false,
        error: null,
      },
    });

    render(
      <Provider store={store}>
        <FamilyActivityDisplay />
      </Provider>
    );

    // Click on John Doe's tab
    fireEvent.click(screen.getByRole('button', { name: /John Doe \(Minor\)/i }));
    
    // Check if individual view is displayed
    expect(screen.getByText("John Doe's Activity (Minor)")).toBeInTheDocument();
    
    // Check if activity summary is displayed
    expect(screen.getByText('Checkouts')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument(); // 1 checkout
    expect(screen.getByText('Holds')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument(); // 1 hold
    
    // Check if borrowed date is displayed
    expect(screen.getByText(/Borrowed:/)).toBeInTheDocument();
    
    // Check if requested date is displayed
    expect(screen.getByText(/Requested:/)).toBeInTheDocument();
    
    // Click on Jane Doe's tab
    fireEvent.click(screen.getByRole('button', { name: /Jane Doe/i }));
    
    // Check if Jane's view is displayed
    expect(screen.getByText("Jane Doe's Activity")).toBeInTheDocument();
    
    // Check if "no activity" message is displayed for Jane
    expect(screen.getByText('No current activity')).toBeInTheDocument();
    
    // Switch back to timeline view
    fireEvent.click(screen.getByRole('button', { name: /Timeline View/i }));
    
    // Check if timeline view is displayed again
    expect(screen.getByText('Family Activity Timeline')).toBeInTheDocument();
  });

  test('displays due date notifications correctly', () => {
    // Setup dates for testing different notification states
    const dueSoonDate = new Date();
    dueSoonDate.setDate(dueSoonDate.getDate() + 2); // Due in 2 days
    
    const overdueDate = new Date();
    overdueDate.setDate(overdueDate.getDate() - 3); // Overdue by 3 days
    
    const normalDueDate = new Date();
    normalDueDate.setDate(normalDueDate.getDate() + 10); // Due in 10 days
    
    const activityDate = new Date();
    
    store = mockStore({
      family: {
        linkedAccounts: [],
        familyActivity: [
          {
            userId: '123',
            userName: 'John Doe',
            isMinor: true,
            checkouts: [
              {
                id: 'c1',
                catalogItemId: 'book1',
                title: 'Due Soon Book',
                itemType: 'PHYSICAL_BOOK',
                dueDate: dueSoonDate.toISOString(),
                activityDate: activityDate.toISOString(),
              },
              {
                id: 'c2',
                catalogItemId: 'book2',
                title: 'Overdue Book',
                itemType: 'PHYSICAL_BOOK',
                dueDate: overdueDate.toISOString(),
                activityDate: activityDate.toISOString(),
              },
              {
                id: 'c3',
                catalogItemId: 'book3',
                title: 'Normal Due Book',
                itemType: 'PHYSICAL_BOOK',
                dueDate: normalDueDate.toISOString(),
                activityDate: activityDate.toISOString(),
              },
            ],
            holds: [],
          },
        ],
        loading: false,
        error: null,
      },
    });

    render(
      <Provider store={store}>
        <FamilyActivityDisplay />
      </Provider>
    );

    // Click on John Doe's tab to see individual view
    fireEvent.click(screen.getByRole('button', { name: /John Doe \(Minor\)/i }));
    
    // Check if due date notifications are displayed correctly
    expect(screen.getByText('Due soon (2 days)!')).toBeInTheDocument();
    expect(screen.getByText('Overdue by 3 days!')).toBeInTheDocument();
    expect(screen.getByText('Due in 10 days')).toBeInTheDocument();
  });

  test('displays hold position with "Ready soon" notification for position 1', () => {
    const activityDate = new Date();
    
    store = mockStore({
      family: {
        linkedAccounts: [],
        familyActivity: [
          {
            userId: '123',
            userName: 'John Doe',
            isMinor: true,
            checkouts: [],
            holds: [
              {
                id: 'h1',
                catalogItemId: 'book1',
                title: 'Ready Soon Book',
                itemType: 'EBOOK',
                holdPosition: 1,
                activityDate: activityDate.toISOString(),
              },
              {
                id: 'h2',
                catalogItemId: 'book2',
                title: 'Waiting Book',
                itemType: 'PHYSICAL_BOOK',
                holdPosition: 5,
                activityDate: activityDate.toISOString(),
              },
            ],
          },
        ],
        loading: false,
        error: null,
      },
    });

    render(
      <Provider store={store}>
        <FamilyActivityDisplay />
      </Provider>
    );

    // Click on John Doe's tab
    fireEvent.click(screen.getByRole('button', { name: /John Doe \(Minor\)/i }));
    
    // Check if "Ready soon!" notification is displayed for position 1
    expect(screen.getByText('Ready soon!')).toBeInTheDocument();
    
    // Check if position is displayed for both holds
    expect(screen.getByText('Position: 1')).toBeInTheDocument();
    expect(screen.getByText('Position: 5')).toBeInTheDocument();
  });
});