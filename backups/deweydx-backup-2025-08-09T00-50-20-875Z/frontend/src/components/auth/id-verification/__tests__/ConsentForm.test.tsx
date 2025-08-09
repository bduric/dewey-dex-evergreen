import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ConsentForm } from '../ConsentForm';

describe('ConsentForm', () => {
  const mockOnConsent = jest.fn();
  const mockOnDecline = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders consent form with all required elements', () => {
    render(<ConsentForm onConsent={mockOnConsent} onDecline={mockOnDecline} />);
    
    expect(screen.getByText('ID Verification Consent')).toBeInTheDocument();
    expect(screen.getByText(/By proceeding, you consent to/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toBeInTheDocument();
    expect(screen.getByText('I Agree')).toBeInTheDocument();
    expect(screen.getByText('Decline')).toBeInTheDocument();
  });

  it('disables agree button when checkbox is not checked', () => {
    render(<ConsentForm onConsent={mockOnConsent} onDecline={mockOnDecline} />);
    
    const agreeButton = screen.getByText('I Agree');
    expect(agreeButton).toBeDisabled();
  });

  it('enables agree button when checkbox is checked', () => {
    render(<ConsentForm onConsent={mockOnConsent} onDecline={mockOnDecline} />);
    
    const checkbox = screen.getByRole('checkbox');
    const agreeButton = screen.getByText('I Agree');
    
    fireEvent.click(checkbox);
    
    expect(agreeButton).not.toBeDisabled();
  });

  it('calls onConsent when agree button is clicked', () => {
    render(<ConsentForm onConsent={mockOnConsent} onDecline={mockOnDecline} />);
    
    const checkbox = screen.getByRole('checkbox');
    const agreeButton = screen.getByText('I Agree');
    
    fireEvent.click(checkbox);
    fireEvent.click(agreeButton);
    
    expect(mockOnConsent).toHaveBeenCalled();
  });

  it('calls onDecline when decline button is clicked', () => {
    render(<ConsentForm onConsent={mockOnConsent} onDecline={mockOnDecline} />);
    
    const declineButton = screen.getByText('Decline');
    
    fireEvent.click(declineButton);
    
    expect(mockOnDecline).toHaveBeenCalled();
  });

  it('displays privacy policy and terms links', () => {
    render(<ConsentForm onConsent={mockOnConsent} onDecline={mockOnDecline} />);
    
    expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
    expect(screen.getByText('Terms of Service')).toBeInTheDocument();
  });

  it('shows detailed consent information', () => {
    render(<ConsentForm onConsent={mockOnConsent} onDecline={mockOnDecline} />);
    
    expect(screen.getByText(/capture and process your ID/)).toBeInTheDocument();
    expect(screen.getByText(/extract personal information/)).toBeInTheDocument();
    expect(screen.getByText(/store encrypted images/)).toBeInTheDocument();
  });

  it('has proper accessibility attributes', () => {
    render(<ConsentForm onConsent={mockOnConsent} onDecline={mockOnDecline} />);
    
    const checkbox = screen.getByRole('checkbox');
    expect(checkbox).toHaveAttribute('aria-describedby');
    
    const agreeButton = screen.getByText('I Agree');
    expect(agreeButton).toHaveAttribute('aria-disabled', 'true');
  });

  it('toggles checkbox state correctly', () => {
    render(<ConsentForm onConsent={mockOnConsent} onDecline={mockOnDecline} />);
    
    const checkbox = screen.getByRole('checkbox') as HTMLInputElement;
    
    expect(checkbox.checked).toBe(false);
    
    fireEvent.click(checkbox);
    expect(checkbox.checked).toBe(true);
    
    fireEvent.click(checkbox);
    expect(checkbox.checked).toBe(false);
  });
});