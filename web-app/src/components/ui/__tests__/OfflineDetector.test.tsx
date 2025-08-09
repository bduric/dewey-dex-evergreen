import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import OfflineDetector from '../OfflineDetector';

describe('OfflineDetector', () => {
  // Save original navigator.onLine value
  const originalOnline = window.navigator.onLine;
  
  // Mock window.location.reload
  const mockReload = jest.fn();
  Object.defineProperty(window, 'location', {
    writable: true,
    value: { reload: mockReload },
  });
  
  // Mock navigator.onLine getter
  let mockOnline = true;
  Object.defineProperty(navigator, 'onLine', {
    configurable: true,
    get: () => mockOnline,
  });
  
  // Reset mocks after each test
  afterEach(() => {
    mockReload.mockClear();
    mockOnline = true;
  });
  
  // Restore original navigator.onLine after all tests
  afterAll(() => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => originalOnline,
    });
  });
  
  test('renders children when online', () => {
    mockOnline = true;
    
    render(
      <OfflineDetector>
        <div data-testid="child">Online content</div>
      </OfflineDetector>
    );
    
    expect(screen.getByTestId('child')).toBeInTheDocument();
    expect(screen.queryByText("You're offline")).not.toBeInTheDocument();
  });
  
  test('renders offline message when offline', () => {
    mockOnline = false;
    
    render(
      <OfflineDetector>
        <div data-testid="child">Online content</div>
      </OfflineDetector>
    );
    
    expect(screen.queryByTestId('child')).not.toBeInTheDocument();
    expect(screen.getByText("You're offline")).toBeInTheDocument();
    expect(screen.getByText('Please check your internet connection and try again.')).toBeInTheDocument();
  });
  
  test('renders custom fallback when offline and fallback provided', () => {
    mockOnline = false;
    
    render(
      <OfflineDetector fallback={<div data-testid="custom-fallback">Custom offline message</div>}>
        <div data-testid="child">Online content</div>
      </OfflineDetector>
    );
    
    expect(screen.queryByTestId('child')).not.toBeInTheDocument();
    expect(screen.getByTestId('custom-fallback')).toBeInTheDocument();
  });
  
  test('retry button calls window.location.reload', () => {
    mockOnline = false;
    
    render(
      <OfflineDetector>
        <div>Online content</div>
      </OfflineDetector>
    );
    
    fireEvent.click(screen.getByText('Retry Connection'));
    expect(mockReload).toHaveBeenCalledTimes(1);
  });
  
  test('responds to online/offline events', () => {
    mockOnline = true;
    
    render(
      <OfflineDetector>
        <div data-testid="child">Online content</div>
      </OfflineDetector>
    );
    
    // Initially online
    expect(screen.getByTestId('child')).toBeInTheDocument();
    
    // Trigger offline event
    act(() => {
      mockOnline = false;
      window.dispatchEvent(new Event('offline'));
    });
    
    // Should show offline message
    expect(screen.queryByTestId('child')).not.toBeInTheDocument();
    expect(screen.getByText("You're offline")).toBeInTheDocument();
    
    // Trigger online event
    act(() => {
      mockOnline = true;
      window.dispatchEvent(new Event('online'));
    });
    
    // Should show content again
    expect(screen.getByTestId('child')).toBeInTheDocument();
    expect(screen.queryByText("You're offline")).not.toBeInTheDocument();
  });
});