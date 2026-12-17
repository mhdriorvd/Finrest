"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  buildCategoryGroups,
  formatGroupName,
  formatShortCategory,
  matchesCategory,
} from "@/src/lib/format/category";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { CategoryForm, type CategoryTarget } from "@/src/components/categories/CategoryForm";
import { CategoryEmojiIcon } from "@/src/components/ui/CategoryAvatar";
import { SearchInput, SegmentedControl } from "@/src/components/ui/FormControls";
import { PlusIcon, StarIcon } from "@/src/components/ui/Icons";
import {
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  Modal,
  PageHeader,
} from "@/src/components/ui/Primitives";

function CategoryRow({
  category,
  note,
  onOpen,
}: {
  category: CategoryRecord;
  note?: ReactNode;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className="@container -mx-2.5 flex min-h-[48px] w-[calc(100%+1.25rem)] items-center gap-3 rounded-[12px] px-2.5 py-1.5 text-left transition-colors hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-subtle)]"
    >
      <CategoryEmojiIcon name={category.name} type={category.type} icon={category.icon} />
      <span className="flex min-w-0 max-w-[55cqw] items-center gap-1.5">
        <span className="truncate text-base font-normal leading-[1.5]">
          {formatShortCategory(category.name)}
        </span>
        {category.isFavorite && (
          <>
            <StarIcon size={15} filled className="shrink-0" style={{ color: "#EAB308" }} />
            <span className="sr-only">Favorite</span>
          </>
        )}
      </span>
      {note && (
        <span
          className="ml-auto max-w-[45cqw] shrink-0 truncate text-sm font-normal leading-[1.5]"
          style={{ color: "var(--text-secondary)" }}
        >
          {note}
        </span>
      )}
    </button>
  );
}

/** On narrow phones only the number shows, so the category name stays readable. */
function SubcategoryCount({ count }: { count: number }) {
  return (
    <>
      {count}
      <span className="sr-only @[18.5rem]:not-sr-only">
        {count === 1 ? " subcategory" : " subcategories"}
      </span>
    </>
  );
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<CategoryRecord[] | null>(null);
  const [type, setType] = useState<"expense" | "income">("expense");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  // A subcategory opened from its parent goes back there, so the sheets are a stack.
  const [sheets, setSheets] = useState<CategoryTarget[]>([]);
  const closeSheets = useCallback(() => setSheets([]), []);

  const loadCategories = useCallback(async () => {
    setError(null);
    try {
      const res = await apiRequest<{ categories: CategoryRecord[] }>("/api/categories");
      setCategories(res.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load categories.");
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const query = search.trim();
  const groups = useMemo(() => buildCategoryGroups(categories ?? [], type), [categories, type]);
  // A search lists every match by itself, so a subcategory is one tap away too.
  const found = useMemo(
    () =>
      query
        ? groups.flatMap((g) =>
            g.parents
              .flatMap((node) => [node.category, ...node.children])
              .filter((c) => matchesCategory(c, query))
          )
        : null,
    [groups, query]
  );

  const sheet = sheets.at(-1) ?? null;
  // The list may have changed since the sheet below was opened, such as by a new subcategory.
  const target: CategoryTarget | null =
    sheet?.kind === "edit"
      ? {
          kind: "edit",
          category: categories?.find((c) => c.id === sheet.category.id) ?? sheet.category,
        }
      : sheet;

  function openCategory(category: CategoryRecord) {
    setSheets([{ kind: "edit", category }]);
  }

  function parentName(category: CategoryRecord): string | undefined {
    const parent = categories?.find((c) => c.id === category.parentId);
    return parent && `Part of ${formatShortCategory(parent.name)}`;
  }

  function openAdd(name?: string) {
    setSheets([{ kind: "add", type, parent: null, name }]);
  }

  function sheetHeading(): { title: string; description?: string } {
    if (!target) return { title: "" };
    if (target.kind === "edit") {
      const { category } = target;
      return {
        title: formatShortCategory(category.name),
        description:
          parentName(category) ??
          (category.type === "expense" ? formatGroupName(category.groupName || "OTHERS") : "Income"),
      };
    }
    return target.parent
      ? {
          title: "Add Subcategory",
          description: `Part of ${formatShortCategory(target.parent.name)}`,
        }
      : { title: "Add Category", description: target.type === "expense" ? "Expense" : "Income" };
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Categories"
        description="What your income and expenses are sorted into."
        back={{ href: "/settings", label: "Back to App Settings" }}
      >
        <button type="button" onClick={() => openAdd()} className="btn-primary px-4 text-sm">
          <PlusIcon size={16} />
          <span>Add Category</span>
        </button>
      </PageHeader>

      {error && <ErrorPanel message={error} onRetry={loadCategories} />}
      {!categories && !error && <LoadingPanel label="Loading your categories..." />}

      {categories && (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SegmentedControl
              layoutId="category-type"
              value={type}
              onChange={setType}
              className="sm:w-64 sm:shrink-0"
              options={[
                { value: "expense", label: "Expense", tone: "surface" },
                { value: "income", label: "Income", tone: "surface" },
              ]}
            />
            <SearchInput
              value={search}
              onChange={setSearch}
              ariaLabel="Search categories"
              placeholder="Search categories"
              className="min-w-0 flex-auto sm:flex-1"
            />
          </div>

          {(found ?? groups).length === 0 ? (
            <EmptyState
              title={query ? `Nothing called "${query}"` : "No categories yet"}
              description={
                query
                  ? `It is not among your ${type} categories yet.`
                  : "Add one to sort your transactions into."
              }
              actionLabel={query.length >= 2 ? `Add "${query}"` : "Add Category"}
              onAction={() => openAdd(query)}
            />
          ) : (
            <section
              aria-label={type === "expense" ? "Expense categories" : "Income categories"}
              className={`bento-card p-5 py-2.5 ${!found && groups.length > 1 ? "gap-x-10 md:columns-2" : ""}`}
            >
              {found ? (
                <ul className="grid grid-cols-1 gap-x-10 md:grid-cols-2">
                  {found.map((category) => (
                    <li key={category.id} className="min-w-0">
                      <CategoryRow
                        category={category}
                        note={parentName(category)}
                        onOpen={() => openCategory(category)}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                groups.map((group) => (
                  <div key={group.groupName} className="break-inside-avoid py-2.5">
                    {/* Income has one group only, and the choice above already names it. */}
                    {type === "expense" && (
                      <h2
                        className="mb-0.5 text-sm font-bold leading-[1.5]"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {formatGroupName(group.groupName)}
                      </h2>
                    )}
                    <ul
                      className={
                        groups.length === 1 ? "grid grid-cols-1 gap-x-10 md:grid-cols-2" : undefined
                      }
                    >
                      {group.parents.map(({ category, children }) => (
                        <li key={category.id} className="min-w-0">
                          <CategoryRow
                            category={category}
                            note={children.length > 0 && <SubcategoryCount count={children.length} />}
                            onOpen={() => openCategory(category)}
                          />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </section>
          )}
        </>
      )}

      <Modal open={target !== null} {...sheetHeading()} onClose={closeSheets}>
        {target && categories && (
          <CategoryForm
            key={target.kind === "edit" ? target.category.id : `new-${sheets.length}`}
            target={target}
            categories={categories}
            onListChange={(change) => setCategories((prev) => change(prev ?? []))}
            onOpen={(next) => setSheets((prev) => [...prev, next])}
            onDone={() => setSheets((prev) => prev.slice(0, -1))}
          />
        )}
      </Modal>
    </div>
  );
}
