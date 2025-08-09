/**
 * Consent Form Component
 * Handles user consent for ID processing and data handling
 */

import React, { useState, useEffect } from 'react';

export interface ConsentFormProps {
  onConsentChange: (consents: Record<string, boolean>) => void;
  onSubmit: (consents: Record<string, boolean>) => void;
  isSubmitting?: boolean;
  className?: string;
}

interface ConsentItem {
  id: string;
  title: string;
  description: string;
  required: boolean;
  details?: string[];
}

const CONSENT_ITEMS: ConsentItem[] = [
  {
    id: 'ID_PROCESSING',
    title: 'ID Document Processing',
    description: 'Allow us to process your ID document to extract personal information for account verification.',
    required: true,
    details: [
      'We will use optical character recognition (OCR) to read text from your ID',
      'Extracted information will be used to verify your identity',
      'Processing is performed securely using encrypted connections'
    ]
  },
  {
    id: 'DATA_STORAGE',
    title: 'Secure Data Storage',
    description: 'Store your ID image and extracted personal information securely in our system.',
    required: true,
    details: [
      'Your ID image will be encrypted and stored securely',
      'Personal information will be encrypted in our database',
      'Data is protected with industry-standard security measures',
      'You can request deletion of your data at any time'
    ]
  },
  {
    id: 'OCR_ANALYSIS',
    title: 'Automated Text Recognition',
    description: 'Use automated text recognition technology to read information from your ID document.',
    required: true,
    details: [
      'OCR technology automatically extracts text from your ID',
      'This eliminates the need for manual data entry',
      'Processing is performed by secure, trusted services',
      'No human review of your ID image is required'
    ]
  },
  {
    id: 'ANALYTICS',
    title: 'Service Improvement Analytics',
    description: 'Use anonymized data to improve our ID verification services and user experience.',
    required: false,
    details: [
      'Data is anonymized and cannot be traced back to you',
      'Used to improve OCR accuracy and processing speed',
      'Helps us identify and fix common issues',
      'No personal information is included in analytics'
    ]
  }
];

export const ConsentForm: React.FC<ConsentFormProps> = ({
  onConsentChange,
  onSubmit,
  isSubmitting = false,
  className = ''
}) => {
  const [consents, setConsents] = useState<Record<string, boolean>>({});
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [hasInteracted, setHasInteracted] = useState(false);

  // Initialize consents - required items default to false to force user interaction
  useEffect(() => {
    const initialConsents: Record<string, boolean> = {};
    CONSENT_ITEMS.forEach(item => {
      initialConsents[item.id] = false;
    });
    setConsents(initialConsents);
  }, []);

  // Notify parent of consent changes
  useEffect(() => {
    if (hasInteracted) {
      onConsentChange(consents);
    }
  }, [consents, hasInteracted, onConsentChange]);

  const handleConsentChange = (consentId: string, granted: boolean) => {
    setHasInteracted(true);
    setConsents(prev => ({
      ...prev,
      [consentId]: granted
    }));
  };

  const toggleExpanded = (consentId: string) => {
    setExpandedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(consentId)) {
        newSet.delete(consentId);
      } else {
        newSet.add(consentId);
      }
      return newSet;
    });
  };

  const canSubmit = () => {
    // All required consents must be granted
    const requiredConsents = CONSENT_ITEMS.filter(item => item.required);
    return requiredConsents.every(item => consents[item.id] === true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canSubmit() && !isSubmitting) {
      onSubmit(consents);
    }
  };

  return (
    <div className={`max-w-2xl mx-auto ${className}`}>
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            Privacy and Consent
          </h2>
          <p className="text-gray-600 text-sm">
            Before we can process your ID document, we need your consent for the following data processing activities. 
            Items marked with an asterisk (*) are required for ID verification.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {CONSENT_ITEMS.map((item) => (
            <div
              key={item.id}
              className={`border rounded-lg p-4 transition-colors ${
                consents[item.id] 
                  ? 'border-green-200 bg-green-50' 
                  : item.required && hasInteracted && !consents[item.id]
                  ? 'border-red-200 bg-red-50'
                  : 'border-gray-200 bg-gray-50'
              }`}
            >
              <div className="flex items-start space-x-3">
                <div className="flex-shrink-0 mt-1">
                  <input
                    type="checkbox"
                    id={`consent-${item.id}`}
                    checked={consents[item.id] || false}
                    onChange={(e) => handleConsentChange(item.id, e.target.checked)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    disabled={isSubmitting}
                  />
                </div>
                
                <div className="flex-grow min-w-0">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor={`consent-${item.id}`}
                      className="text-sm font-medium text-gray-900 cursor-pointer"
                    >
                      {item.title}
                      {item.required && <span className="text-red-500 ml-1">*</span>}
                    </label>
                    
                    {item.details && (
                      <button
                        type="button"
                        onClick={() => toggleExpanded(item.id)}
                        className="text-blue-600 hover:text-blue-800 text-xs font-medium focus:outline-none focus:underline"
                        disabled={isSubmitting}
                      >
                        {expandedItems.has(item.id) ? 'Less info' : 'More info'}
                      </button>
                    )}
                  </div>
                  
                  <p className="text-sm text-gray-600 mt-1">
                    {item.description}
                  </p>
                  
                  {item.details && expandedItems.has(item.id) && (
                    <div className="mt-3 p-3 bg-white rounded border border-gray-200">
                      <h4 className="text-xs font-medium text-gray-900 mb-2">
                        Additional Details:
                      </h4>
                      <ul className="text-xs text-gray-600 space-y-1">
                        {item.details.map((detail, index) => (
                          <li key={index} className="flex items-start">
                            <span className="text-gray-400 mr-2">•</span>
                            <span>{detail}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

          {/* Summary and validation */}
          <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-start space-x-2">
              <svg className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div className="text-sm">
                <p className="text-blue-800 font-medium mb-1">
                  Your Privacy Rights
                </p>
                <p className="text-blue-700">
                  You can withdraw your consent at any time by contacting us. 
                  You also have the right to request access to, correction of, or deletion of your personal data.
                </p>
              </div>
            </div>
          </div>

          {/* Validation messages */}
          {hasInteracted && !canSubmit() && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-start space-x-2">
                <svg className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div className="text-sm">
                  <p className="text-red-800 font-medium">
                    Required Consent Missing
                  </p>
                  <p className="text-red-700">
                    Please provide consent for all required items (marked with *) to continue with ID verification.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Submit button */}
          <div className="mt-6 flex justify-end space-x-3">
            <button
              type="submit"
              disabled={!canSubmit() || isSubmitting}
              className={`px-6 py-2 rounded-md text-sm font-medium transition-colors ${
                canSubmit() && !isSubmitting
                  ? 'bg-blue-600 text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              {isSubmitting ? (
                <div className="flex items-center space-x-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Processing...</span>
                </div>
              ) : (
                'Continue with ID Upload'
              )}
            </button>
          </div>
        </form>

        {/* Legal notice */}
        <div className="mt-6 pt-4 border-t border-gray-200">
          <p className="text-xs text-gray-500">
            By providing consent, you acknowledge that you have read and understood our privacy practices. 
            This consent is specific to ID verification and does not affect other privacy settings for your account.
          </p>
        </div>
      </div>
    </div>
  );
};