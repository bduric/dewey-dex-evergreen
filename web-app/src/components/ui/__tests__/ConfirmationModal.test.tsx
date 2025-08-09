import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ConfirmationModal from '../ConfirmationModal';

describe('ConfirmationModal Component', () => {
  const mockProps = {
    isOpen: true,
    title: 'Test Title',
    message: 'Test Message',
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    onConfirm: jest.fn(),
    onCancel: jest.fn(),
  };
  
  it('renders correctly when open', () => {
    render(<ConfirmationModal {...mockProps} />);
    
    expect(screen.getByText('Test Title')).toBeInTheDocument();
    expect(screen.getByText('Test Message')).toBeInTheDocument();
    expect(screen.getByText('Confirm')).toBeInTheDocument();
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });
  
  it('does not render when closed', () => {
    render(<ConfirmationModal {...mockProps} isOpen={false} />);
    
    expect(screen.queryByText('Test Title')).not.toBeInTheDocument();
    expect(screen.queryByText('Test Message')).not.toBeInTheDocument();
  });
  
  it('calls onConfirm when confirm button is clicked', () => {
    render(<ConfirmationModal {...mockProps} />);
    
    fireEvent.click(screen.getByText('Confirm'));
    
    expect(mockProps.onConfirm).toHaveBeenCalledTimes(1);
    expect(mockProps.onCancel).not.toHaveBeenCalled();
  });
  
  it('calls onCancel when cancel button is clicked', () => {
    render(<ConfirmationModal {...mockProps} />);
    
    fireEvent.click(screen.getByText('Cancel'));
    
    expect(mockProps.onCancel).toHaveBeenCalledTimes(1);
    expect(mockProps.onConfirm).not.toHaveBeenCalled();
  });
});