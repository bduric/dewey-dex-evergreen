import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import MyListPage from '../MyListPage';
import { fetchMyList, removeFromMyList } from '../../store/slices/myListSlice';

// Mock the redux-thunk actions
jest.mock('../../store/slices/myListSlice', () => ({
  fetchMyList: jest.fn(),
  removeFromMyList: jest.fn()
}));

const mockStore = configureStore([thunk]);

describe('MyListPage Component', () => {
  let store: any;
  
  beforeEach(() => {
    // Reset mocks
    (fetchMyList as jest.Mock).mockReset();
    (removeFromMyList as jest.Mock).mockReset();
    
    // Mock successful action creators
    (fetchMyList as jest.Mock).mockReturnValue({ type: 'myList/fetchItems/fulfilled' });
    (removeFromMyList as jest.Mock).mockReturnValue({ type: 'myList/removeItem/fulfilled' });
  });
  
  const renderWithStore = (initialState: any) => {
    store = mockStore(initialState);
    store.dispatch = jest.fn();
    
    return render(
      <Provider store={store}>
        <BrowserRouter>
          <MyListPage />
        </BrowserRouter>
      </Provider>
    );
  };
  
  it('shows login prompt when user is not authenticated', () => {
    renderWithStore({
      auth: { isAuthenticated: false },
      myList: { items: [], loading: false, error: null }
    });
    
    expect(screen.getByText('Please log in to view your list')).toBeInTheDocument();
    expect(screen.getByText('Log In')).toBeInTheDocument();
    expect(store.dispatch).not.toHaveBeenCalled();
  });
  
  it('shows loading spinner when loading items', () => {
    renderWithStore({
      auth: { isAuthenticated: true },
      myList: { items: [], loading: true, error: null }
    });
    
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(store.dispatch).toHaveBeenCalledWith(fetchMyList());
  });
  
  it('shows empty list message when no items are in the list', () => {
    renderWithStore({
      auth: { isAuthenticated: true },
      myList: { items: [], loading: false, error: null }
    });
    
    expect(screen.getByText('Your list is empty')).toBeInTheDocument();
    expect(screen.getByText('Browse Catalog')).toBeInTheDocument();
    expect(store.dispatch).toHaveBeenCalledWith(fetchMyList());
  });
  
  it('displays list items when available', () => {
    const mockItems = [
      {
        id: '1',
        userId: 'user1',
        catalogItemId: 'book1',
        addedAt: new Date(),
        catalogItem: {
          id: 'book1',
          title: 'Test Book 1',
          authors: ['Author 1'],
          genres: ['Fiction'],
          synopsis: 'Test synopsis',
          publicationYear: 2022,
          itemType: 'PHYSICAL_BOOK',
          availability: {
            isAvailable: true,
            totalCopies: 3,
            availableCopies: 2,
            holdQueueLength: 0
          }
        }
      },
      {
        id: '2',
        userId: 'user1',
        catalogItemId: 'book2',
        addedAt: new Date(),
        catalogItem: {
          id: 'book2',
          title: 'Test Book 2',
          authors: ['Author 2'],
          genres: ['Non-Fiction'],
          synopsis: 'Another test synopsis',
          publicationYear: 2021,
          itemType: 'EBOOK',
          availability: {
            isAvailable: false,
            totalCopies: 1,
            availableCopies: 0,
            holdQueueLength: 2,
            dueDate: new Date('2023-12-31')
          }
        }
      }
    ];
    
    renderWithStore({
      auth: { isAuthenticated: true },
      myList: { items: mockItems, loading: false, error: null }
    });
    
    expect(screen.getByText('My List')).toBeInTheDocument();
    expect(screen.getByText('Test Book 1')).toBeInTheDocument();
    expect(screen.getByText('Test Book 2')).toBeInTheDocument();
    expect(screen.getByText('Author 1')).toBeInTheDocument();
    expect(screen.getByText('Author 2')).toBeInTheDocument();
    expect(screen.getByText('Available')).toBeInTheDocument();
    expect(screen.getByText('Currently unavailable')).toBeInTheDocument();
    expect(store.dispatch).toHaveBeenCalledWith(fetchMyList());
  });
  
  it('handles item removal', async () => {
    const mockItems = [
      {
        id: '1',
        userId: 'user1',
        catalogItemId: 'book1',
        addedAt: new Date(),
        catalogItem: {
          id: 'book1',
          title: 'Test Book 1',
          authors: ['Author 1'],
          genres: ['Fiction'],
          synopsis: 'Test synopsis',
          publicationYear: 2022,
          itemType: 'PHYSICAL_BOOK',
          availability: {
            isAvailable: true,
            totalCopies: 3,
            availableCopies: 2,
            holdQueueLength: 0
          }
        }
      }
    ];
    
    renderWithStore({
      auth: { isAuthenticated: true },
      myList: { items: mockItems, loading: false, error: null }
    });
    
    // Click remove button
    fireEvent.click(screen.getAllByText('Remove from My List')[0]);
    
    // Confirmation modal should appear
    expect(screen.getByText('Are you sure you want to remove this item from your list?')).toBeInTheDocument();
    
    // Confirm removal
    fireEvent.click(screen.getByText('Remove'));
    
    // Check that the remove action was dispatched
    expect(store.dispatch).toHaveBeenCalledWith(removeFromMyList('book1'));
  });
  
  it('displays error message when there is an error', () => {
    renderWithStore({
      auth: { isAuthenticated: true },
      myList: { items: [], loading: false, error: 'Failed to load your list' }
    });
    
    expect(screen.getByText('Failed to load your list')).toBeInTheDocument();
    expect(store.dispatch).toHaveBeenCalledWith(fetchMyList());
  });
});