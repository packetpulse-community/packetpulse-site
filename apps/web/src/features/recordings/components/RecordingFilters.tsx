"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { categoriesClientApi } from "@/features/categories/api/categories.api";

export function RecordingFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const debouncedSearch = useDebouncedValue(search, 300);
  const categoryId = searchParams.get("categoryId") ?? "";
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: categoriesClientApi.list });

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());
    if (debouncedSearch) params.set("search", debouncedSearch);
    else params.delete("search");
    params.delete("page");
    router.push(`/recordings?${params.toString()}`);
  }, [debouncedSearch]);

  function handleCategoryChange(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set("categoryId", value);
    else params.delete("categoryId");
    params.delete("page");
    router.push(`/recordings?${params.toString()}`);
  }

  return (
    <div className="border border-border bg-surface flex flex-col gap-3 rounded-grove-card p-4 sm:flex-row sm:items-center">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search recordings…"
        aria-label="Search recordings"
        className="flex-1 rounded-grove-control border border-input bg-background px-3 py-2 text-sm"
      />
      <select
        aria-label="Filter by category"
        value={categoryId}
        onChange={(e) => handleCategoryChange(e.target.value)}
        className="rounded-grove-control border border-input bg-background px-3 py-2 text-sm"
      >
        <option value="">All categories</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </div>
  );
}
