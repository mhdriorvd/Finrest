"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/src/lib/api/client";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { CategoryManager } from "@/src/components/categories/CategoryManager";
import { ErrorPanel, LoadingPanel } from "@/src/components/ui/Primitives";

export default function CategoriesPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [type, setType] = useState<"expense" | "income">("expense");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ categories: CategoryRecord[] }>("/api/categories");
      setCategories(res.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load categories.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  if (loading) return <LoadingPanel label="Loading your categories..." />;
  if (error) return <ErrorPanel message={error} onRetry={loadCategories} />;

  return (
    <div className="space-y-5 max-w-2xl">
      <section className="bento-card p-5 sm:p-6">
        <CategoryManager
          categories={categories}
          type={type}
          onChangeType={setType}
          initialMode="manage"
          onCategoriesChange={setCategories}
          onBack={() => router.back()}
          title="Manage Categories"
        />
      </section>
    </div>
  );
}
