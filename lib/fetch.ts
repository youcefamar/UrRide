import { useDemo, demoApi } from "./demo";
import { useClerk } from "@clerk/expo";
import { useFocusEffect } from "expo-router";
import { useState, useCallback } from "react";

export class ApiError extends Error {
  constructor(public status: number) {
    super("Request failed (" + status + ")");
  }
}

export function useApi() {
  const clerk = useClerk();
  const demo = useDemo((s) => s.account);
  return useCallback(
    async (url: string, options?: RequestInit) => {
      if (!url.startsWith("/(api)/"))
        throw new Error("Expected a local API route");
      if (demo) return demoApi(url, options);
      const token = await clerk.session?.getToken();
      if (!token) throw new Error("Sign in required");
      const headers = new Headers(options?.headers);
      headers.set("Authorization", "Bearer " + token);
      const response = await fetch(url, { ...options, headers });
      if (response.status === 401) throw new Error("Please sign in again.");
      if (!response.ok) throw new ApiError(response.status);
      return response.json();
    },
    [clerk, demo],
  );
}

export const useFetch = <T>(url: string | null | undefined) => {
  const fetchAPI = useApi();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!url) return;

    setLoading(true);
    setError(null);

    try {
      const result = await fetchAPI(url);
      if (result?.error) {
        throw new Error(
          typeof result.error === "string"
            ? result.error
            : JSON.stringify(result.error),
        );
      }
      setData(result?.data !== undefined ? result.data : result);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [url, fetchAPI]);

  useFocusEffect(
    useCallback(() => {
      void fetchData();
    }, [fetchData]),
  );

  return { data, loading, error, refetch: fetchData };
};
