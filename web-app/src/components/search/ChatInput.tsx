import React, { useState, FormEvent, useRef, useEffect } from "react";
import {
  FiSend,
  FiPaperclip,
  FiSmile,
  FiClock,
  FiTrendingUp,
  FiX,
} from "react-icons/fi";
import { useDebounce } from "../../hooks/useDebounce";

// Common emojis for book discussions
const COMMON_EMOJIS = [
  "😀",
  "👍",
  "👎",
  "❤️",
  "😍",
  "🤔",
  "📚",
  "🔍",
  "👀",
  "✨",
  "🎉",
  "👏",
  "🙌",
  "🤩",
  "😊",
  "🧐",
];

// Popular search suggestions
const POPULAR_SUGGESTIONS = [
  "Science fiction books",
  "Mystery novels",
  "Romance books",
  "Fantasy series",
  "Historical fiction",
  "Self-help books",
  "Biographies",
  "Cookbooks",
  "Children's books",
  "Poetry collections",
];

// Helper functions for search history
const getSearchHistory = (): string[] => {
  try {
    const history = localStorage.getItem("searchHistory");
    return history ? JSON.parse(history) : [];
  } catch {
    return [];
  }
};

const saveToSearchHistory = (query: string): void => {
  try {
    const history = getSearchHistory();
    const updatedHistory = [
      query,
      ...history.filter((item) => item !== query),
    ].slice(0, 10);
    localStorage.setItem("searchHistory", JSON.stringify(updatedHistory));
  } catch {
    // Silently fail if localStorage is not available
  }
};

const clearSearchHistory = (): void => {
  try {
    localStorage.removeItem("searchHistory");
  } catch {
    // Silently fail if localStorage is not available
  }
};

interface ChatInputProps {
  onSendMessage: (message: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

/**
 * Component for the chat input field with attachments, emoji options, and search suggestions
 */
const ChatInput: React.FC<ChatInputProps> = ({
  onSendMessage,
  disabled = false,
  placeholder = "Ask DeweyDex Bot about books...",
}) => {
  const [message, setMessage] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(-1);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  // Debounce the message input for better performance
  const debouncedMessage = useDebounce(message, 300);

  // Load search history on component mount
  useEffect(() => {
    setSearchHistory(getSearchHistory());
  }, []);

  // Handle clicks outside to close suggestions
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (message.trim() && !disabled) {
      const query = message.trim();
      saveToSearchHistory(query);
      setSearchHistory(getSearchHistory());
      onSendMessage(query);
      setMessage("");
      setShowEmojiPicker(false);
      setShowSuggestions(false);
    }
  };

  const handleInputFocus = () => {
    setShowSuggestions(true);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMessage(e.target.value);
    setShowSuggestions(true);
    setSelectedSuggestionIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!shouldShowSuggestions) return;

    const allSuggestions = [...filteredHistory, ...filteredPopular];

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setSelectedSuggestionIndex((prev) =>
          prev < allSuggestions.length - 1 ? prev + 1 : 0
        );
        break;
      case "ArrowUp":
        e.preventDefault();
        setSelectedSuggestionIndex((prev) =>
          prev > 0 ? prev - 1 : allSuggestions.length - 1
        );
        break;
      case "Enter":
        if (
          selectedSuggestionIndex >= 0 &&
          allSuggestions[selectedSuggestionIndex]
        ) {
          e.preventDefault();
          handleSuggestionClick(allSuggestions[selectedSuggestionIndex]);
        }
        break;
      case "Escape":
        setShowSuggestions(false);
        setSelectedSuggestionIndex(-1);
        break;
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    setMessage(suggestion);
    setShowSuggestions(false);
    setSelectedSuggestionIndex(-1);
    inputRef.current?.focus();
  };

  const handleClearHistory = () => {
    clearSearchHistory();
    setSearchHistory([]);
  };

  // Filter suggestions based on debounced input
  const filteredHistory = searchHistory.filter(
    (item) =>
      debouncedMessage.length === 0 ||
      item.toLowerCase().includes(debouncedMessage.toLowerCase())
  );

  const filteredPopular = POPULAR_SUGGESTIONS.filter(
    (item) =>
      (debouncedMessage.length === 0 ||
        item.toLowerCase().includes(debouncedMessage.toLowerCase())) &&
      !searchHistory.includes(item)
  );

  const shouldShowSuggestions =
    showSuggestions &&
    (filteredHistory.length > 0 ||
      filteredPopular.length > 0 ||
      debouncedMessage.length === 0);

  const handleAttachment = () => {
    // Trigger the hidden file input
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      // For now, just add the filename to the message
      const fileName = files[0].name;
      setMessage((prev) => prev + ` [Attachment: ${fileName}]`);

      // Reset the file input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      // In a real implementation, you would upload the file to a server
      // and then add a reference to it in the message
    }
  };

  const handleEmoji = () => {
    setShowEmojiPicker(!showEmojiPicker);
  };

  const addEmoji = (emoji: string) => {
    setMessage((prev) => prev + emoji);
    setShowEmojiPicker(false);
  };

  return (
    <div className="relative">
      {/* Search Suggestions Dropdown */}
      {shouldShowSuggestions && (
        <div
          ref={suggestionsRef}
          className="absolute bottom-full left-0 right-0 bg-white rounded-lg shadow-lg border border-gray-200 mb-2 max-h-80 overflow-y-auto z-20"
        >
          {/* Recent Searches */}
          {filteredHistory.length > 0 && (
            <div className="p-2">
              <div className="flex items-center justify-between px-2 py-1 text-sm text-gray-500">
                <div className="flex items-center">
                  <FiClock className="w-4 h-4 mr-1" />
                  Recent Searches
                </div>
                <button
                  onClick={handleClearHistory}
                  className="text-red-500 hover:text-red-700 text-xs"
                  aria-label="Clear search history"
                >
                  <FiX className="w-4 h-4" />
                </button>
              </div>
              {filteredHistory.map((item, index) => (
                <button
                  key={`history-${index}`}
                  onClick={() => handleSuggestionClick(item)}
                  className={`w-full text-left px-3 py-2 rounded text-gray-700 text-sm ${
                    selectedSuggestionIndex === index
                      ? "bg-red-100 text-red-800"
                      : "hover:bg-gray-100"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          )}

          {/* Divider */}
          {filteredHistory.length > 0 && filteredPopular.length > 0 && (
            <div className="border-t border-gray-200"></div>
          )}

          {/* Popular Suggestions */}
          {filteredPopular.length > 0 && (
            <div className="p-2">
              <div className="flex items-center px-2 py-1 text-sm text-gray-500">
                <FiTrendingUp className="w-4 h-4 mr-1" />
                Popular Searches
              </div>
              {filteredPopular.map((item, index) => (
                <button
                  key={`popular-${index}`}
                  onClick={() => handleSuggestionClick(item)}
                  className={`w-full text-left px-3 py-2 rounded text-gray-700 text-sm ${
                    selectedSuggestionIndex === filteredHistory.length + index
                      ? "bg-red-100 text-red-800"
                      : "hover:bg-gray-100"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          )}

          {/* No suggestions message */}
          {debouncedMessage.length > 0 &&
            filteredHistory.length === 0 &&
            filteredPopular.length === 0 && (
              <div className="p-4 text-center text-gray-500 text-sm">
                No matching suggestions found
              </div>
            )}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="flex items-center border-t border-gray-200 p-3 bg-gray-50 relative"
      >
        {/* Hidden file input */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          className="hidden"
          accept="image/*,.pdf,.doc,.docx"
        />

        {/* Attachment and Emoji buttons */}
        <div className="flex space-x-2 mr-2">
          <button
            type="button"
            onClick={handleAttachment}
            className="p-2 rounded-full text-gray-600 hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-red-500"
            aria-label="Add attachment"
          >
            <FiPaperclip className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleEmoji}
            className={`p-2 rounded-full ${
              showEmojiPicker
                ? "bg-gray-200 text-red-500"
                : "text-gray-600 hover:bg-gray-200"
            } focus:outline-none focus:ring-2 focus:ring-red-500`}
            aria-label="Add emoji"
            aria-expanded={showEmojiPicker}
          >
            <FiSmile className="w-5 h-5" />
          </button>
        </div>

        {/* Emoji picker */}
        {showEmojiPicker && (
          <div className="absolute bottom-16 left-0 bg-white rounded-lg shadow-lg border border-gray-200 p-2 z-10">
            <div className="grid grid-cols-8 gap-2">
              {COMMON_EMOJIS.map((emoji, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => addEmoji(emoji)}
                  className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 rounded"
                  aria-label={`Emoji ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Text input */}
        <input
          ref={inputRef}
          type="text"
          value={message}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          className="flex-grow px-4 py-3 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-red-500 text-gray-900"
          data-testid="chat-input"
          aria-label="Type your message"
          aria-expanded={shouldShowSuggestions}
          aria-haspopup="listbox"
          autoComplete="off"
        />

        {/* Send button */}
        <button
          type="submit"
          disabled={!message.trim() || disabled}
          className={`ml-2 p-3 rounded-full transition-colors ${
            !message.trim() || disabled
              ? "bg-gray-300 text-gray-500 cursor-not-allowed"
              : "bg-red-600 text-white hover:bg-red-700"
          } focus:outline-none focus:ring-2 focus:ring-red-500`}
          data-testid="send-button"
          aria-label="Send message"
        >
          <FiSend className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
};

export default ChatInput;
