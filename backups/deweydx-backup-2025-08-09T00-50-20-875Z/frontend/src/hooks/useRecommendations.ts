import { useState, useEffect } from "react";
import axios from "axios";
import { CatalogItem } from "@shared/types/catalog";

type RecommendationType =
  | "similar"
  | "for-you"
  | "top-titles"
  | "by-category"
  | "trending";

interface RecommendationOptions {
  type: RecommendationType;
  itemId?: string;
  category?: string;
  limit?: number;
  useExternalRatings?: boolean;
  days?: number;
}

interface RecommendationResult {
  items: CatalogItem[];
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

/**
 * Custom hook to fetch recommendations from the API
 * @param options Recommendation options
 * @returns Recommendation result with items, loading state, error, and refresh function
 */
const useRecommendations = (
  options: RecommendationOptions
): RecommendationResult => {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0);

  const {
    type,
    itemId,
    category,
    limit = 10,
    useExternalRatings = false,
    days = 30,
  } = options;

  useEffect(() => {
    const fetchRecommendations = async () => {
      setLoading(true);
      setError(null);

      try {
        let endpoint = "";
        const params: Record<string, string | number | boolean> = { limit };

        // Determine the endpoint based on the recommendation type
        switch (type) {
          case "similar":
            if (!itemId) {
              throw new Error(
                "Item ID is required for similar recommendations"
              );
            }
            endpoint = `/api/recommendations/similar/${itemId}`;
            break;
          case "for-you":
            endpoint = "/api/recommendations/for-you";
            break;
          case "top-titles":
            endpoint = "/api/recommendations/top-titles";
            if (useExternalRatings) {
              params.externalRatings = useExternalRatings;
            }
            break;
          case "by-category":
            if (!category) {
              throw new Error(
                "Category is required for category recommendations"
              );
            }
            endpoint = `/api/recommendations/by-category/${category}`;
            break;
          case "trending":
            endpoint = "/api/recommendations/trending";
            params.days = days;
            break;
          default:
            throw new Error("Invalid recommendation type");
        }

        // Get the authentication token if needed
        const token =
          type === "for-you" ? localStorage.getItem("token") : null;
        const headers = token ? { Authorization: `Bearer ${token}` } : {};

        // Make the API request
        const response = await axios.get<CatalogItem[]>(endpoint, {
          params,
          headers,
        });

        setItems(response.data);
      } catch (err) {
        console.error("Error fetching recommendations:", err);
        setError(
          err instanceof Error ? err.message : "Failed to fetch recommendations"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchRecommendations();
  }, [type, itemId, category, limit, useExternalRatings, days, refreshTrigger]);

  // Function to manually refresh the recommendations
  const refresh = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  return { items, loading, error, refresh };
};

export default useRecommendations;
