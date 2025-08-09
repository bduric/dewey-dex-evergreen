import React, { useState } from 'react';
// Fix the import path for your API service
import { api } from '../services/api'; // Use the correct relative path

const ChatbotPopup = () => {
  const [messages, setMessages] = useState<Array<{ role: string, content: string }>>([]);
  const [inputValue, setInputValue] = useState('');
  const [sessionId, setSessionId] = useState<string>(''); // Always a string

  const handleSendMessage = async (message: string) => {
    try {
      const response = await api.search.conversation(message, sessionId || undefined);
      console.log('Chatbot API response:', response);

      // Update sessionId if returned by backend
      if (response.data?.session?.id) {
        setSessionId(response.data.session.id);
      } else if (response.data?.sessionId) {
        setSessionId(response.data.sessionId);
      }

      // If backend returns messages array, use it
      if (response.data?.messages && Array.isArray(response.data.messages)) {
        setMessages(response.data.messages);
      } else if (response.data?.reply) {
        // Always append both user and assistant message for reply-only responses
        setMessages(prev => [
          ...prev,
          { role: 'user', content: message },
          { role: 'assistant', content: response.data.reply }
        ]);
      }
    } catch (error) {
      setMessages(prev => [...prev, { role: 'assistant', content: '[Error: Unable to get reply]' }]);
      console.error('Chatbot API error:', error);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;
    handleSendMessage(inputValue.trim());
    setInputValue('');
  };

  return (
    <div className="chatbot-popup">
      <div className="chatbot-messages">
        {messages.map((msg, index) => (
          <div key={index} className={`message ${msg.role}`}>
            {msg.content}
          </div>
        ))}
      </div>
      <form onSubmit={handleSubmit} className="chatbot-input-form">
        <input
          type="text"
          value={inputValue}
          onChange={e => setInputValue(e.target.value)}
          placeholder="Type your message..."
          className="chatbot-input"
        />
        <button type="submit" className="chatbot-send-button">Send</button>
      </form>
    </div>
  );
};

export default ChatbotPopup;

// ...existing styles and other components...