import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import Navigation from '../Navigation';

const mockStore = configureStore([]);

describe('Navigation Component', () => {
  let store: any;
  
  const renderWithStore = (initialState: any) => {
    store = mockStore(initialState);
    
    return render(
      <Provider store={store}>
        <BrowserRouter>
          <Navigation />
        </BrowserRouter>
      </Provider>
    );
  };
  
  it('renders navigation links correctly', () => {
    renderWithStore({
      auth: { isAuthenticated: false, user: null }
    });
    
    expect(screen.getByText('DeweyDex')).toBeInTheDocument();
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('Browse')).toBeInTheDocument();
    expect(screen.getByText('Search')).toBeInTheDocument();
    expect(screen.getByText('Log In')).toBeInTheDocument();
    expect(screen.queryByText('My List')).not.toBeInTheDocument();
  });
  
  it('shows My List link when user is authenticated', () => {
    renderWithStore({
      auth: { isAuthenticated: true, user: { name: 'Test User' } }
    });
    
    expect(screen.getByText('My List')).toBeInTheDocument();
    expect(screen.getByText('Test User')).toBeInTheDocument();
    expect(screen.queryByText('Log In')).not.toBeInTheDocument();
  });
  
  it('toggles mobile menu when button is clicked', () => {
    renderWithStore({
      auth: { isAuthenticated: false, user: null }
    });
    
    // Mobile menu should be hidden initially
    expect(screen.getByText('Home').closest('div')?.className).toContain('hidden');
    
    // Click the mobile menu button
    fireEvent.click(screen.getByLabelText('Open main menu'));
    
    // Mobile menu should be visible
    expect(screen.getByText('Home').closest('div')?.className).not.toContain('hidden');
    
    // Click the mobile menu button again
    fireEvent.click(screen.getByLabelText('Open main menu'));
    
    // Mobile menu should be hidden again
    expect(screen.getByText('Home').closest('div')?.className).toContain('hidden');
  });
});