import React, { useState, useEffect, useRef } from "react";
import { CatalogItem } from "../../types/shared";
import LazyImage from "./LazyImage";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../../store";
import { fetchCatalogItem, updateItemAvailability as updateCatalogAvailability } from "../../store/slices/catalogSlice";
import {
  addToMyList,
  removeFromMyList,
  selectIsItemInList,
} from "../../store/slices/myListSlice";
import { selectIsItemBorrowed } from "../../store/slices/borrowedItemsSlice";
import LoadingSpinner from "./LoadingSpinner";
import { usePreferReducedMotion } from "../../hooks/usePreferReducedMotion";
import { api } from "../../services/api";
import { updateItemAvailability as updateRecommendationsAvailability } from "../../store/slices/recommendationsSlice";

interface ItemDropdownProps {
  item: CatalogItem;
  isOpen: boolean;
  onClose: () => void;
  position: { top: number; left: number };
}

const ItemDropdown: React.FC<ItemDropdownProps> = ({
  item,
  isOpen,
  onClose,
  position,
}) => {
  const dispatch = useDispatch<AppDispatch>();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const { selectedItem, loading } = useSelector(
    (state: RootState) => state.catalog
  );
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);
  const { loading: myListLoading } = useSelector(
    (state: RootState) => state.myList
  );
  const isInList = useSelector((state: RootState) =>
    selectIsItemInList(state, item.id)
  );
  const isItemBorrowed = useSelector((state: RootState) =>
    selectIsItemBorrowed(state, item.id)
  );
  const [detailedItem, setDetailedItem] = useState<CatalogItem | null>(null);
  const prefersReducedMotion = usePreferReducedMotion();
  const [previouslyFocusedElement, setPreviouslyFocusedElement] =
    useState<HTMLElement | null>(null);
  const [isBorrowing, setIsBorrowing] = useState(false);
  const [isPlacingHold, setIsPlacingHold] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const handleAddToList = async () => {
    if (!isAuthenticated || isInList) {
      if (!isAuthenticated) {
        alert("Please sign in to add items to your list");
      }
      return;
    }

    const itemToAdd = detailedItem || item;

    try {
      await dispatch(addToMyList(itemToAdd.id)).unwrap();
      alert(`"${itemToAdd.title}" has been added to your list!`);
      // Auto-close the popup after successful addition
      onClose();
    } catch (error) {
      alert(
        `Failed to add "${itemToAdd.title}" to your list. Please try again.`
      );
    }
  };

  const handleRemoveFromList = async () => {
    if (!isAuthenticated || !isInList) {
      return;
    }

    const itemToRemove = detailedItem || item;

    try {
      await dispatch(removeFromMyList(itemToRemove.id)).unwrap();
      alert(`"${itemToRemove.title}" has been removed from your list!`);
      // Auto-close the popup after successful removal
      onClose();
    } catch (error) {
      alert(
        `Failed to remove "${itemToRemove.title}" from your list. Please try again.`
      );
    }
  };

  const handleBorrowItem = async () => {
    if (!isAuthenticated) {
      alert("Please sign in to borrow items");
      return;
    }

    const itemToBorrow = detailedItem || item;

    try {
      setIsBorrowing(true);
      const response = await api.catalog.borrow(itemToBorrow.id);

      if (response.success) {
        alert(
          `"${
            itemToBorrow.title
          }" has been borrowed successfully! Due date: ${new Date(
            response.dueDate
          ).toLocaleDateString()}`
        );
        // Update availability in all relevant stores
        const newAvailableCopies = Math.max(0, (itemToBorrow.availability.availableCopies || 1) - 1);
        const updatedAvailability = {
          ...itemToBorrow.availability,
          isAvailable: newAvailableCopies > 0,
          availableCopies: newAvailableCopies
        };
        
        // Update availability in stores immediately
        console.log(`📚 Updating availability for item ${itemToBorrow.id}:`, updatedAvailability);
        
        dispatch(updateCatalogAvailability({ 
          itemId: itemToBorrow.id, 
          availability: updatedAvailability 
        }));
        console.log(`✅ Catalog store updated for item ${itemToBorrow.id}`);
        
        dispatch(updateRecommendationsAvailability({ 
          itemId: itemToBorrow.id, 
          availability: updatedAvailability 
        }));
        console.log(`✅ Recommendations store updated for item ${itemToBorrow.id}`);
        
        // Debug: Log current state after update
        setTimeout(() => {
          console.log('🔍 Checking if item was updated in store...');
        }, 100);
        
        // Refresh the detailed item view and borrowed items list
        dispatch(fetchCatalogItem(itemToBorrow.id));
        import("../../store/slices/borrowedItemsSlice").then(
          ({ fetchBorrowedItems }) => {
            dispatch(fetchBorrowedItems());
          }
        );
        onClose();
      }
    } catch (error: any) {
      const errorMessage =
        error.error?.message || "Failed to borrow item. Please try again.";
      alert(`Failed to borrow "${itemToBorrow.title}": ${errorMessage}`);
    } finally {
      setIsBorrowing(false);
    }
  };

  const handlePlaceHold = async () => {
    if (!isAuthenticated) {
      alert("Please sign in to place holds");
      return;
    }

    const itemToHold = detailedItem || item;

    try {
      setIsPlacingHold(true);
      const response = await api.user.placeHold(itemToHold.id);

      if (response.success) {
        alert(
          `Hold placed successfully for "${itemToHold.title}"! You are #${response.position || response.data?.position || 'unknown'} in line.`
        );
        // Update availability in all relevant stores
        const updatedAvailability = {
          ...itemToHold.availability,
          holdQueueLength: (itemToHold.availability.holdQueueLength || 0) + 1
        };
        
        // Update availability in stores immediately
        dispatch(updateCatalogAvailability({ 
          itemId: itemToHold.id, 
          availability: updatedAvailability 
        }));
        
        dispatch(updateRecommendationsAvailability({ 
          itemId: itemToHold.id, 
          availability: updatedAvailability 
        }));
        
        // Refresh the detailed item view and holds list
        dispatch(fetchCatalogItem(itemToHold.id));
        import("../../store/slices/holdsSlice").then(
          ({ fetchUserHolds }) => {
            dispatch(fetchUserHolds());
          }
        );
        onClose();
      }
    } catch (error: any) {
      const errorMessage =
        error.error?.message || "Failed to place hold. Please try again.";
      alert(`Failed to place hold for "${itemToHold.title}": ${errorMessage}`);
    } finally {
      setIsPlacingHold(false);
    }
  };

  // Listen for item return events to refresh data
  useEffect(() => {
    const handleItemReturned = (event: CustomEvent) => {
      if (event.detail.itemId === item.id) {
        console.log(`Item ${item.id} was returned, refreshing data`);
        setRefreshTrigger((prev) => prev + 1);
      }
    };

    window.addEventListener(
      "itemReturned",
      handleItemReturned as EventListener
    );
    return () => {
      window.removeEventListener(
        "itemReturned",
        handleItemReturned as EventListener
      );
    };
  }, [item.id]);

  // Fetch detailed item data when dropdown opens or when refresh is triggered
  useEffect(() => {
    if (isOpen && item.id) {
      console.log(
        `ItemDropdown opened for item: ${item.id}, fetching fresh data (refresh: ${refreshTrigger})`
      );
      // Always fetch fresh catalog item data
      dispatch(fetchCatalogItem(item.id));
      // Also fetch borrowed items to check if this item is borrowed
      if (isAuthenticated) {
        import("../../store/slices/borrowedItemsSlice").then(
          ({ fetchBorrowedItems }) => {
            dispatch(fetchBorrowedItems());
          }
        );
      }
    }
  }, [isOpen, item.id, dispatch, isAuthenticated, refreshTrigger]);

  // Update detailed item when selectedItem changes
  useEffect(() => {
    if (selectedItem && selectedItem.id === item.id) {
      setDetailedItem(selectedItem);
    }
  }, [selectedItem, item.id]);

  // Store the previously focused element when the modal opens
  useEffect(() => {
    if (isOpen) {
      setPreviouslyFocusedElement(document.activeElement as HTMLElement);
    }
  }, [isOpen]);

  // Focus management - focus the close button when modal opens and restore focus when it closes
  useEffect(() => {
    if (isOpen && closeButtonRef.current) {
      // Set focus to the close button when the modal opens
      closeButtonRef.current.focus();
    }

    return () => {
      // Return focus to the previously focused element when the modal closes
      if (!isOpen && previouslyFocusedElement) {
        previouslyFocusedElement.focus();
      }
    };
  }, [isOpen, previouslyFocusedElement]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.body.style.overflow = "hidden"; // Prevent background scrolling

      // Add ARIA-hidden to the main content for screen readers
      document
        .querySelectorAll("body > *:not(.modal-container)")
        .forEach((element) => {
          if (
            element instanceof HTMLElement &&
            !element.contains(dropdownRef.current)
          ) {
            element.setAttribute("aria-hidden", "true");
          }
        });
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.body.style.overflow = "unset";

      // Remove ARIA-hidden from the main content
      document.querySelectorAll('[aria-hidden="true"]').forEach((element) => {
        element.removeAttribute("aria-hidden");
      });
    };
  }, [isOpen, onClose]);

  // Close on Escape key and implement focus trap
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Close on Escape key
      if (event.key === "Escape") {
        onClose();
        return;
      }

      // Implement focus trap for Tab key
      if (event.key === "Tab" && dropdownRef.current) {
        // Get all focusable elements in the modal
        const focusableElements = dropdownRef.current.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );

        if (focusableElements.length === 0) return;

        const firstElement = focusableElements[0] as HTMLElement;
        const lastElement = focusableElements[
          focusableElements.length - 1
        ] as HTMLElement;

        // If shift+tab and focus is on first element, move to last element
        if (event.shiftKey && document.activeElement === firstElement) {
          event.preventDefault();
          lastElement.focus();
        }
        // If tab and focus is on last element, move to first element
        else if (!event.shiftKey && document.activeElement === lastElement) {
          event.preventDefault();
          firstElement.focus();
        }
      }
    };

    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Use selectedItem from Redux if available, otherwise use detailedItem or prop item
  const displayItem = selectedItem || detailedItem || item;

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-75 z-50 flex items-center justify-center p-4 modal-container"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        ref={dropdownRef}
        className="bg-gray-900 rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto relative"
        style={{
          animation: prefersReducedMotion ? "none" : "fadeIn 0.2s ease-out",
        }}
      >
        {/* Close button */}
        <button
          ref={closeButtonRef}
          onClick={onClose}
          className="absolute top-4 right-4 z-10 bg-black bg-opacity-50 rounded-full p-2 text-white hover:bg-opacity-75 transition-all focus:outline-none focus:ring-2 focus:ring-red-500"
          aria-label="Close details dialog"
        >
          <svg
            className="w-6 h-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>

        {loading ? (
          <div className="flex items-center justify-center p-12">
            <LoadingSpinner />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6">
            {/* Hidden title for screen readers */}
            <h2 id="modal-title" className="sr-only">
              Item Details for {displayItem.title}
            </h2>

            {/* Left side - Cover image */}
            <div className="md:col-span-1">
              <div className="aspect-[3/4] rounded-lg overflow-hidden">
                <LazyImage
                  src={displayItem.coverImageUrl || '/placeholder-cover.jpg'}
                  alt={`Cover for ${displayItem.title}`}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Right side - Item details */}
            <div className="md:col-span-2 space-y-6">
              {/* Header section */}
              <div>
                <h3 className="text-3xl font-bold text-white mb-2">
                  {displayItem.title}
                </h3>
                <p className="text-xl text-gray-300 mb-4">
                  by {displayItem.authors.join(", ")}
                </p>

                {/* Rating and publication info */}
                <div className="flex items-center mb-4">
                  {displayItem.rating && (
                    <div className="flex items-center mr-6">
                      <div
                        className="flex mr-2"
                        role="img"
                        aria-label={`Rating: ${displayItem.rating} out of 5 stars`}
                      >
                        {[1, 2, 3, 4, 5].map((star) => (
                          <svg
                            key={star}
                            className={`w-5 h-5 ${
                              star <= Math.round(displayItem.rating || 0)
                                ? "text-yellow-400"
                                : "text-gray-600"
                            }`}
                            fill="currentColor"
                            viewBox="0 0 20 20"
                            aria-hidden="true"
                          >
                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                          </svg>
                        ))}
                      </div>
                      <span className="text-gray-300">
                        {typeof displayItem.rating === "number"
                          ? displayItem.rating.toFixed(1)
                          : displayItem.rating}
                        {displayItem.ratingCount &&
                          ` (${displayItem.ratingCount})`}
                      </span>
                    </div>
                  )}

                  {displayItem.publicationYear && (
                    <div className="text-gray-400 mr-4">
                      {displayItem.publicationYear}
                    </div>
                  )}

                  {displayItem.pageCount && (
                    <div className="text-gray-400">
                      {displayItem.pageCount} pages
                    </div>
                  )}
                </div>

                {/* Genres */}
                {displayItem.genres && displayItem.genres.length > 0 && (
                  <div className="mb-4">
                    <span id="genres-label" className="sr-only">
                      Genres:
                    </span>
                    <ul
                      className="flex flex-wrap gap-2"
                      aria-labelledby="genres-label"
                    >
                      {displayItem.genres.map((genre, index) => (
                        <li
                          key={index}
                          className="px-3 py-1 bg-gray-800 text-gray-300 text-sm rounded-full"
                        >
                          {genre}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* About this title section */}
              <div>
                <h4 className="text-2xl font-semibold text-white mb-4">
                  About this title
                </h4>

                {/* Synopsis/Description */}
                {(displayItem.synopsis || displayItem.description) && (
                  <div className="mb-6">
                    <p className="text-gray-300 leading-relaxed">
                      {displayItem.synopsis || displayItem.description}
                    </p>
                  </div>
                )}

                {/* Additional info - Optimized */}
                <div className="flex flex-wrap gap-x-8 gap-y-2 mb-4">
                  {displayItem.publisher && (
                    <div className="flex items-center">
                      <span className="text-gray-400 mr-2">Publisher:</span>
                      <span className="text-gray-300">
                        {displayItem.publisher}
                      </span>
                    </div>
                  )}
                  {displayItem.language && (
                    <div className="flex items-center">
                      <span className="text-gray-400 mr-2">Language:</span>
                      <span className="text-gray-300">
                        {displayItem.language}
                      </span>
                    </div>
                  )}
                  {displayItem.isbn && (
                    <div className="flex items-center">
                      <span className="text-gray-400 mr-2">ISBN:</span>
                      <span className="text-gray-300">{displayItem.isbn}</span>
                    </div>
                  )}
                  {displayItem.series && (
                    <div className="flex items-center">
                      <span className="text-gray-400 mr-2">Series:</span>
                      <span className="text-gray-300">
                        {displayItem.series}{" "}
                        {displayItem.seriesOrder &&
                          `(Book ${displayItem.seriesOrder})`}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Availability section with action buttons in column */}
              <div className="bg-gray-800 rounded-lg p-4">
                <h4 className="text-xl font-semibold text-white mb-4">
                  Availability
                </h4>

                <div className="flex flex-col md:flex-row gap-4">
                  {/* Left column - Availability info */}
                  <div className="flex-1">
                    <div className="mb-4">
                      <div className="flex items-center mb-2">
                        <div
                          className={`w-3 h-3 rounded-full mr-2 ${
                            displayItem.availability.isAvailable
                              ? "bg-green-500"
                              : "bg-red-500"
                          }`}
                          aria-hidden="true"
                        />
                        <span className="font-medium text-white">
                          {displayItem.availability.isAvailable
                            ? "Available"
                            : "Currently unavailable"}
                        </span>
                      </div>

                      <p className="text-gray-400 text-sm">
                        {displayItem.availability.availableCopies || 0} copies
                        available
                      </p>
                    </div>

                    {!displayItem.availability.isAvailable &&
                      displayItem.availability.dueDate && (
                        <div className="mb-4">
                          <p className="text-sm">
                            <span className="text-gray-400">
                              Expected return date:
                            </span>{" "}
                            <span className="text-gray-300">
                              {new Date(
                                displayItem.availability.dueDate
                              ).toLocaleDateString("en-US", {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                              })}
                            </span>
                          </p>
                        </div>
                      )}

                    {displayItem.availability.holdQueueLength > 0 && (
                      <div className="mb-4">
                        <p className="text-sm">
                          <span className="text-gray-400">Current holds:</span>{" "}
                          <span className="text-gray-300">
                            {displayItem.availability.holdQueueLength}
                          </span>
                        </p>

                        {displayItem.availability.estimatedWaitTime && (
                          <p className="text-sm">
                            <span className="text-gray-400">
                              Estimated wait:
                            </span>{" "}
                            <span className="text-gray-300">
                              {displayItem.availability.estimatedWaitTime}
                            </span>
                          </p>
                        )}
                      </div>
                    )}

                    {/* Physical location info */}
                    {displayItem.availability.locationCode && (
                      <div className="mb-4">
                        <h5 className="font-medium mb-1 text-white">
                          Physical Location
                        </h5>
                        <dl>
                          <div className="flex text-sm">
                            <dt className="text-gray-400 mr-1">Location:</dt>
                            <dd className="text-gray-300">
                              {displayItem.availability.locationCode}
                            </dd>
                          </div>
                          {displayItem.availability.callNumber && (
                            <div className="flex text-sm">
                              <dt className="text-gray-400 mr-1">
                                Call Number:
                              </dt>
                              <dd className="text-gray-300">
                                {displayItem.availability.callNumber}
                              </dd>
                            </div>
                          )}
                        </dl>
                      </div>
                    )}

                    <div className="text-xs text-gray-500 mt-3">
                      Last updated:{" "}
                      {displayItem.availability.lastUpdated
                        ? new Date(
                            displayItem.availability.lastUpdated
                          ).toLocaleDateString("en-US", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })
                        : "Unknown"}
                    </div>
                  </div>

                  {/* Right column - Action buttons */}
                  <div className="flex flex-col gap-3 md:w-1/3">
                    <button
                      onClick={
                        isItemBorrowed
                          ? undefined
                          : displayItem.availability.isAvailable
                          ? handleBorrowItem
                          : handlePlaceHold
                      }
                      disabled={
                        isBorrowing ||
                        isPlacingHold ||
                        !isAuthenticated ||
                        isItemBorrowed
                      }
                      className={`w-full font-semibold py-3 px-6 rounded-lg transition-colors flex items-center justify-center ${
                        isItemBorrowed
                          ? "bg-green-700 text-white cursor-default"
                          : "bg-red-600 hover:bg-red-700 disabled:bg-gray-500 disabled:cursor-not-allowed text-white"
                      }`}
                    >
                      {isBorrowing || isPlacingHold ? (
                        <>
                          <svg
                            className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                          >
                            <circle
                              className="opacity-25"
                              cx="12"
                              cy="12"
                              r="10"
                              stroke="currentColor"
                              strokeWidth="4"
                            ></circle>
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            ></path>
                          </svg>
                          {displayItem.availability.isAvailable
                            ? "Borrowing..."
                            : "Placing Hold..."}
                        </>
                      ) : isItemBorrowed ? (
                        <>
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-5 w-5 mr-2"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                            />
                          </svg>
                          Borrowed
                        </>
                      ) : displayItem.availability.isAvailable ? (
                        "Borrow Now"
                      ) : (
                        "Place Hold"
                      )}
                    </button>
                    {isInList ? (
                      <button
                        onClick={handleRemoveFromList}
                        disabled={myListLoading || !isAuthenticated}
                        className="w-full font-semibold py-3 px-6 rounded-lg transition-colors flex items-center justify-center bg-gray-700 hover:bg-gray-600 text-white"
                        aria-label={`Remove ${displayItem.title} from your list`}
                      >
                        {myListLoading ? (
                          <>
                            <svg
                              className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                              xmlns="http://www.w3.org/2000/svg"
                              fill="none"
                              viewBox="0 0 24 24"
                            >
                              <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="4"
                              ></circle>
                              <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                              ></path>
                            </svg>
                            Removing...
                          </>
                        ) : (
                          <>
                            <svg
                              className="w-5 h-5 mr-2"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                            Remove
                          </>
                        )}
                      </button>
                    ) : (
                      <button
                        onClick={handleAddToList}
                        disabled={myListLoading || !isAuthenticated}
                        className={`w-full font-semibold py-3 px-6 rounded-lg transition-colors flex items-center justify-center ${
                          myListLoading || !isAuthenticated
                            ? "bg-gray-500 text-gray-300 cursor-not-allowed"
                            : "bg-gray-700 hover:bg-gray-600 text-white"
                        }`}
                        aria-label={`Add ${displayItem.title} to your list`}
                      >
                        {myListLoading ? (
                          <>
                            <svg
                              className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                              xmlns="http://www.w3.org/2000/svg"
                              fill="none"
                              viewBox="0 0 24 24"
                            >
                              <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="4"
                              ></circle>
                              <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                              ></path>
                            </svg>
                            Adding...
                          </>
                        ) : isAuthenticated ? (
                          "Add to List"
                        ) : (
                          "Sign in to Add"
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ItemDropdown;
