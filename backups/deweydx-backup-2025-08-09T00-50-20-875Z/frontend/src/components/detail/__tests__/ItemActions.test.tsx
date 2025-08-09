import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import configureStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import ItemActions from '../ItemActions';
import { addToMyList, removeFromMyList } from '../../../store/slices/myListSlice';

// Mock the redux-thunk actions
jest.mock('../../../store/slices/myListSlice', () => ({
  addToMyList: jest.fn(),
  removeFromMyList: jest.fn()
}));

// Mock react-router-dom's useNavigate
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate
}));

const mockStore = configureStore([thunk]);

describe('ItemActions Component', () => {
  let store: any;
  
  const mockItem = {
    id: 'book1',
    title: 'Test Book',
    authors: ['Test Author'],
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
  };
  
  beforeEach(() => {
    // Reset mocks
    (addToMyList as jest.Mock).mockReset();
    (removeFromMyList as jest.Mock).mockReset();
    mockNavigate.mockReset();
    
    // Mock successful action creators
    (addToMyList as jest.Mock).mockReturnValue({ type: 'myList/addItem/fulfilled' });
    (removeFromMyList as jest.Mock).mockReturnValue({ type: 'myList/removeItem/fulfilled' });
    
    // Mock localStorage
    Storage.prototype.getItem = jest.fn();
    Storage.prototype.setItem = jest.fn();
  });
  
  const renderWithStore = (initialState: any) => {
    store = mockStore(initialState);
    store.dispatch = jest.fn();
    
    return render(
      <Provider store={store}>
        <BrowserRouter>
          <ItemActions item={mockItem} />
        </BrowserRouter>
      </Provider>
    );
  };
  
  it('shows "Add to My List" button when item is not in list', () => {
    renderWithStore({
      auth: { isAuthenticated: true },
      myList: { items: [] }
    });
    
    expect(screen.getByText('Add to My List')).toBeInTheDocument();
    expect(screen.queryByText('Remove from My List')).not.toBeInTheDocument();
  });
  
  it('shows "Remove from My List" button when item is in list', () => {
    renderWithStore({
      auth: { isAuthenticated: true },
      myList: { 
        items: [
          { catalogItemId: 'book1', catalogItem: mockItem }
        ] 
      }
    });
    
    expect(screen.getByText('Remove from My List')).toBeInTheDocument();
    expect(screen.queryByText('Add to My List')).not.toBeInTheDocument();
  });
  
  it('dispatches addToMyList action when "Add to My List" button is clicked', async () => {
    renderWithStore({
      auth: { isAuthenticated: true },
      myList: { items: [] }
    });
    
    fireEvent.click(screen.getByText('Add to My List'));
    
    expect(store.dispatch).toHaveBeenCalledWith(addToMyList('book1'));
  });
  
  it('dispatches removeFromMyList action when "Remove from My List" button is clicked', async () => {
    renderWithStore({
      auth: { isAuthenticated: true },
      myList: { 
        items: [
          { catalogItemId: 'book1', catalogItem: mockItem }
        ] 
      }
    });
    
    fireEvent.click(screen.getByText('Remove from My List'));
    
    expect(store.dispatch).toHaveBeenCalledWith(removeFromMyList('book1'));
  });
  
  it('shows "Borrow Now" button when item is available', () => {
    renderWithStore({
      auth: { isAuthenticated: true },
      myList: { items: [] }
    });
    
    expect(screen.getByText('Borrow Now')).toBeInTheDocument();
    expect(screen.queryByText('Place Hold')).not.toBeInTheDocument();
  });
  
  it('shows "Place Hold" button when item is not available', () => {
    const unavailableItem = {
      ...mockItem,
      availability: {
        ...mockItem.availability,
        isAvailable: false,
        availableCopies: 0
      }
    };
    
    renderWithStore({
      auth: { isAuthenticated: true },
      myList: { items: [] }
    });
    
    // Re-render with unavailable item
    store = mockStore({
      auth: { isAuthenticated: true },
      myList: { items: [] }
    });
    store.dispatch = jest.fn();
    
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ItemActions item={unavailableItem} />
        </BrowserRouter>
      </Provider>
    );
    
    expect(screen.getByText('Place Hold')).toBeInTheDocument();
    expect(screen.queryByText('Borrow Now')).not.toBeInTheDocument();
  });
  
  it('redirects to login when user is not authenticated and tries to add to list', () => {
    // Mock window.location.href
    const originalLocation = window.location;
    delete window.location;
    window.location = { ...originalLocation, href: '' } as any;
    
    renderWithStore({
      auth: { isAuthenticated: false },
      myList: { items: [] }
    });
    
    fireEvent.click(screen.getByText('Add to My List'));
    
    expect(window.location.href).toBe('/login?redirect=/catalog/book1');
    
    // Restore window.location
    window.location = originalLocation;
  });
  
  it('shows "Ask AI for Similar Books" button', () => {
    renderWithStore({
      auth: { isAuthenticated: true },
      myList: { items: [] }
    });
    
    expect(screen.getByText('Ask AI for Similar Books')).toBeInTheDocument();
    expect(screen.getByTestId('ask-ai-button')).toBeInTheDocument();
  });
  
  it('navigates to search page with query params when "Ask AI for Similar Books" is clicked without session', () => {
    (localStorage.getItem as jest.Mock).mockReturnValue(null);
    
    renderWithStore({
      auth: { isAuthenticated: true },
      myList: { items: [] }
    });
    
    fireEvent.click(screen.getByTestId('ask-ai-button'));
    
    expect(mockNavigate).toHaveBeenCalledWith('/search?refine=similar&itemId=book1');
  });
  
  it('navigates to search page with session ID when "Ask AI for Similar Books" is clicked with session', () => {
    (localStorage.getItem as jest.Mock).mockReturnValue('test-session-id');
    
    renderWithStore({
      auth: { isAuthenticated: true },
      myList: { items: [] }
    });
    
    fireEvent.click(screen.getByTestId('ask-ai-button'));
    
    expect(mockNavigate).toHaveBeenCalledWith('/search/test-session-id?refine=similar&itemId=book1');
  });
});