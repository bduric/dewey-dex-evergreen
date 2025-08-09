import React from 'react';
import { render, screen } from '@testing-library/react';
import SkeletonLoader from '../SkeletonLoader';

describe('SkeletonLoader', () => {
  test('renders text skeleton with default props', () => {
    render(<SkeletonLoader type="text" />);
    
    const skeleton = screen.getByRole('status');
    expect(skeleton).toBeInTheDocument();
    expect(skeleton.firstChild).toHaveClass('animate-pulse');
    expect(skeleton.firstChild).toHaveClass('h-4');
    expect(skeleton.firstChild).toHaveClass('w-full');
  });
  
  test('renders rectangle skeleton with custom dimensions', () => {
    render(<SkeletonLoader type="rectangle" width="w-1/2" height="h-20" />);
    
    const skeleton = screen.getByRole('status');
    expect(skeleton).toBeInTheDocument();
    expect(skeleton.firstChild).toHaveClass('w-1/2');
    expect(skeleton.firstChild).toHaveClass('h-20');
  });
  
  test('renders circle skeleton', () => {
    render(<SkeletonLoader type="circle" />);
    
    const skeleton = screen.getByRole('status');
    expect(skeleton).toBeInTheDocument();
    expect(skeleton.firstChild).toHaveClass('rounded-full');
  });
  
  test('renders multiple skeletons when count > 1', () => {
    render(<SkeletonLoader type="text" count={3} />);
    
    const skeleton = screen.getByRole('status');
    expect(skeleton.children.length).toBe(3);
  });
  
  test('renders row skeleton with expected structure', () => {
    render(<SkeletonLoader type="row" />);
    
    const skeleton = screen.getByRole('status');
    expect(skeleton.firstChild).toHaveClass('flex');
    expect(skeleton.firstChild.childNodes.length).toBe(2); // Circle and text container
  });
  
  test('renders card skeleton with expected structure', () => {
    render(<SkeletonLoader type="card" />);
    
    const skeleton = screen.getByRole('status');
    expect(skeleton.firstChild).toHaveClass('rounded-md');
    // Should have image area and text area
    expect(skeleton.firstChild.childNodes.length).toBe(2);
  });
  
  test('renders detail skeleton with expected structure', () => {
    render(<SkeletonLoader type="detail" />);
    
    const skeleton = screen.getByRole('status');
    expect(skeleton.firstChild).toHaveClass('flex');
    // Should have image area and content area
    expect(skeleton.firstChild.childNodes.length).toBe(2);
  });
  
  test('renders list skeleton with multiple items', () => {
    render(<SkeletonLoader type="list" />);
    
    const skeleton = screen.getByRole('status');
    // List should contain 3 items by default
    expect(skeleton.firstChild.childNodes.length).toBe(3);
  });
  
  test('applies custom className', () => {
    render(<SkeletonLoader type="text" className="custom-class" />);
    
    const skeleton = screen.getByRole('status');
    expect(skeleton.firstChild).toHaveClass('custom-class');
  });
});