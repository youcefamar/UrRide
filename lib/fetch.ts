import { useDemo, demoApi } from "./demo";
import { useClerk } from "@clerk/expo";
import { useFocusEffect } from "expo-router";
import { AppState } from "react-native";
import { useState, useCallback, useRef } from "react";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code?: string,
  ) {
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
      if (demo) {
        try {
          return await demoApi(url, options);
        } catch (e) {
          throw new ApiError(409, e instanceof Error ? e.message : undefined);
        }
      }
      const token = await clerk.session?.getToken();
      if (!token) throw new Error("Sign in required");
      const headers = new Headers(options?.headers);
      headers.set("Authorization", "Bearer " + token);
      const response = await fetch(url, { ...options, headers });
      if (response.status === 401) throw new Error("Please sign in again.");
      if (!response.ok)
        throw new ApiError(
          response.status,
          (await response.json().catch(() => null))?.error,
        );
      return response.json();
    },
    [clerk, demo],
  );
}

export const useFetch = <T>(
  url: string | null | undefined,
  watch?: (data: T) => boolean,
) => {
  const fetchAPI = useApi();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [received, setReceived] = useState(0);
  const generation = useRef(0);
  const fetching = useRef(false);
  const fetchData = useCallback(
    async (quiet = false) => {
      if (!url || (quiet && fetching.current)) return;
      fetching.current = true;

      const id = ++generation.current;
      if (!quiet) setLoading(true);

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const result = await fetchAPI(url, { signal: controller.signal });
        if (result?.error) {
          throw new Error(
            typeof result.error === "string"
              ? result.error
              : JSON.stringify(result.error),
          );
        }
        if (id !== generation.current) return;
        setReceived(Date.now());
        setError(null);
        setData(result?.data !== undefined ? result.data : result);
      } catch (err) {
        if (id !== generation.current) return;
        setError((err as Error).message);
      } finally {
        clearTimeout(timeout);
        if (id === generation.current) {
          fetching.current = false;
          setLoading(false);
        }
      }
    },
    [url, fetchAPI],
  );

  useFocusEffect(
    useCallback(() => {
      void fetchData();
    }, [fetchData]),
  );

  const poll = !!watch && (!!error || !!(data && watch(data)));
  useFocusEffect(
    useCallback(() => {
      if (!watch) return;
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active") void fetchData(true);
      });
      const timer = poll
        ? setInterval(() => {
            if (AppState.currentState !== "background" && !loading)
              void fetchData(true);
          }, 6000)
        : undefined;
      return () => {
        sub.remove();
        clearInterval(timer);
      };
    }, [poll, watch, fetchData, loading]),
  );
  return { data, loading, error, received, refetch: () => fetchData() };
};
