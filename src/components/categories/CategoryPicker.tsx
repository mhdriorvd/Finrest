"use client";

import { AnimatePresence, motion } from "motion/react";
import { useMemo, useRef, useState } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  buildCategoryGroups,
  filterCategoryGroups,
  formatShortCategory,
} from "@/src/lib/format/category";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { CategoryEmojiIcon } from "@/src/components/ui/CategoryAvatar";
import { useFeedback } from "@/src/components/ui/Feedback";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  CloseIcon,
  PlusIcon,
  SearchIcon,
  StarIcon,
} from "@/src/components/ui/Icons";

/** Choosing a category for a transaction. Changing them is done on the Categories page. */
export function CategoryPicker({
  categories,
  type,
  selectedCategoryId,
  onSelectCategory,
  onCategoriesChange,
  onBack,
}: {
  categories: CategoryRecord[];
  type: "income" | "expense";
  selectedCategoryId?: string;
  onSelectCategory: (category: CategoryRecord) => void;
  onCategoriesChange: (updater: (prev: CategoryRecord[]) => CategoryRecord[]) => void;
  onBack: () => void;
}) {
  const [search, setSearch] = useState("");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const { notify } = useFeedback();

  // Inline custom category input triggered by clicking "Others"
  const [customOtherOpen, setCustomOtherOpen] = useState(false);
  const [customOtherName, setCustomOtherName] = useState("");
  const [customOtherSaving, setCustomOtherSaving] = useState(false);
  const customOtherInputRef = useRef<HTMLInputElement | null>(null);

  const groups = useMemo(() => buildCategoryGroups(categories, type), [categories, type]);

  const query = search.trim().toLowerCase();

  const filteredGroups = useMemo(() => filterCategoryGroups(groups, query), [groups, query]);

  const favoriteCategories = useMemo(
    () =>
      categories
        .filter((c) => c.type === type && c.isFavorite)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [categories, type]
  );

  function toggleExpand(parentId: string, defaultExpanded = false) {
    setExpandedIds((prev) => ({
      ...prev,
      [parentId]: !(prev[parentId] ?? defaultExpanded),
    }));
  }

  async function handleToggleFavorite(cat: CategoryRecord) {
    const nextFav = !cat.isFavorite;
    setError(null);
    // Optimistic update for snappy feel
    onCategoriesChange((prev) =>
      prev.map((c) => (c.id === cat.id ? { ...c, isFavorite: nextFav } : c))
    );
    try {
      const res = await apiRequest<{ category: CategoryRecord }>(`/api/categories/${cat.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isFavorite: nextFav }),
      });
      onCategoriesChange((prev) =>
        prev.map((c) => (c.id === cat.id ? res.category : c))
      );
    } catch (err) {
      // Revert on failure
      onCategoriesChange((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, isFavorite: cat.isFavorite } : c))
      );
      notify(err instanceof Error ? err.message : "Could not update favorite status.", "error");
    }
  }

  async function handleCustomOtherSubmit(rawName?: string) {
    const trimmed = (rawName ?? customOtherName).trim();
    if (trimmed.length < 2) {
      setError("Category name must be at least 2 characters.");
      customOtherInputRef.current?.focus();
      return;
    }
    const existing = categories.find(
      (c) =>
        c.type === type &&
        (c.name.trim().toLowerCase() === trimmed.toLowerCase() ||
          formatShortCategory(c.name).toLowerCase() === trimmed.toLowerCase())
    );
    if (existing) {
      setCustomOtherOpen(false);
      setCustomOtherName("");
      onSelectCategory(existing);
      return;
    }
    setCustomOtherSaving(true);
    setError(null);
    try {
      const res = await apiRequest<{ category: CategoryRecord }>("/api/categories", {
        method: "POST",
        body: JSON.stringify({
          name: trimmed,
          type,
          parentId: null,
          groupName: type === "income" ? "INCOME CATEGORIES" : "OTHERS",
          icon: type === "income" ? "💰" : "🏷️",
          isEssential: false,
          isFavorite: false,
        }),
      });
      onCategoriesChange((prev) => [...prev, res.category]);
      setCustomOtherOpen(false);
      setCustomOtherName("");
      onSelectCategory(res.category);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create custom category.");
    } finally {
      setCustomOtherSaving(false);
    }
  }

  return (
    <div className="flex flex-col min-h-0 flex-1 space-y-4">
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="tap-target inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-[var(--bg-subtle)]"
          style={{ color: "var(--text-primary)" }}
        >
          <ChevronLeftIcon size={20} />
        </button>
        <h2 className="truncate text-xl font-bold leading-[1.2] tracking-[-0.015em]">
          Select Category
        </h2>
      </div>

      {/* Search Pill */}
      <div
        className="flex items-center gap-2.5 rounded-[16px] px-4 min-h-[46px] transition-shadow focus-within:ring-2 focus-within:ring-[var(--brand-focus)]"
        style={{
          backgroundColor: "var(--bg-input)",
          border: "1px solid var(--border-input)",
        }}
      >
        <SearchIcon size={18} style={{ color: "var(--text-secondary)" }} className="shrink-0" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search category"
          placeholder="Search category"
          className="w-full self-stretch bg-transparent text-base font-normal leading-[1.5] outline-none placeholder:text-[var(--text-placeholder)]"
          style={{ color: "var(--text-primary)" }}
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            aria-label="Clear search"
            className="tap-target inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
            style={{ backgroundColor: "var(--bg-subtle)", color: "var(--text-secondary)" }}
          >
            <CloseIcon size={12} />
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[14px] px-3.5 py-2.5 text-sm font-bold leading-[1.5]"
          style={{ backgroundColor: "var(--status-danger-bg)", color: "var(--status-danger)" }}
        >
          {error}
        </div>
      )}

      {/* Favorites Quick Section — Vertical 1-row-per-item list */}
      {!query && favoriteCategories.length > 0 && (
        <section className="space-y-1.5">
          <h3
            className="text-sm font-bold leading-[1.5] uppercase tracking-[0.06em] px-1"
            style={{ color: "var(--text-secondary)" }}
          >
            FAVORITES
          </h3>
          <div className="space-y-0.5">
            {favoriteCategories.map((fav) => {
              const selected = fav.id === selectedCategoryId;
              const favLabel = formatShortCategory(fav.name);
              return (
                <div
                  key={`fav-row-${fav.id}`}
                  className="flex items-center justify-between gap-2 rounded-[14px] px-1 py-1 sm:px-2.5 sm:py-2.5 transition-colors hover:bg-[var(--bg-subtle)]"
                  style={
                    selected
                      ? {
                          backgroundColor: "var(--brand-tint)",
                          color: "var(--brand-text-on-tint)",
                        }
                      : undefined
                  }
                >
                  <button
                    type="button"
                    onClick={() => onSelectCategory(fav)}
                    className="flex min-h-[44px] lg:min-h-0 flex-1 min-w-0 items-center gap-2.5 sm:gap-3 text-left"
                  >
                    <CategoryEmojiIcon name={fav.name} type={fav.type} icon={fav.icon} />
                    <span
                      className={`text-base leading-[1.35] line-clamp-2 break-words ${
                        selected ? "font-bold" : "font-normal"
                      }`}
                    >
                      {favLabel}
                    </span>
                    {selected && (
                      <CheckIcon
                        size={16}
                        className="shrink-0"
                        style={{ color: "var(--brand-primary)" }}
                      />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleToggleFavorite(fav)}
                    aria-label={`Remove ${favLabel} from favorites`}
                    aria-pressed
                    className="tap-target inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90"
                    style={{ color: "#EAB308" }}
                  >
                    <StarIcon size={18} filled />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Grouped Accordion List (Exact ICON1 structure) */}
      <div className="space-y-5">
        {filteredGroups.length === 0 ? (
          <div
            className="rounded-[16px] p-5 text-center space-y-3 text-sm font-normal leading-[1.5]"
            style={{
              backgroundColor: "var(--bg-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            <p>No categories matching &quot;{search}&quot;.</p>
            {search.trim().length >= 2 && (
              <button
                type="button"
                disabled={customOtherSaving}
                onClick={() => void handleCustomOtherSubmit(search.trim())}
                className="btn-primary min-h-[44px] sm:min-h-[40px] px-4 text-sm"
              >
                <PlusIcon size={15} />
                <span>
                  {customOtherSaving ? "Creating..." : `Add "${search.trim()}"`}
                </span>
              </button>
            )}
          </div>
        ) : (
          filteredGroups.map((group) => (
            <section key={group.groupName} className="space-y-1.5">
              <h3
                className="text-sm font-bold leading-[1.5] uppercase tracking-[0.06em] px-1"
                style={{ color: "var(--text-secondary)" }}
              >
                {group.groupName}
              </h3>

              <div className="space-y-0.5">
                {group.parents.map(({ category: parent, children }) => {
                  const hasChildren = children.length > 0;
                  const parentLabel = formatShortCategory(parent.name);
                  const isOthersCustomRow =
                    !hasChildren &&
                    (parentLabel.toLowerCase() === "others" ||
                      parentLabel.toLowerCase() === "other");
                  const defaultExpanded = type === "income" && hasChildren;
                  const isExpanded =
                    Boolean(query) || (expandedIds[parent.id] ?? defaultExpanded);
                  const parentSelected = selectedCategoryId === parent.id;

                  return (
                    <div key={parent.id} className="rounded-[14px]">
                      {/* Parent Row */}
                      <div
                        className="flex items-center justify-between gap-2 rounded-[14px] px-1 py-1 sm:px-2.5 sm:py-2.5 transition-colors hover:bg-[var(--bg-subtle)]"
                        style={
                          parentSelected || (isOthersCustomRow && customOtherOpen)
                            ? {
                                backgroundColor: "var(--brand-tint)",
                                color: "var(--brand-text-on-tint)",
                              }
                            : undefined
                        }
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (isOthersCustomRow) {
                              setCustomOtherOpen((prev) => {
                                const next = !prev;
                                if (next) {
                                  setError(null);
                                  window.setTimeout(() => customOtherInputRef.current?.focus(), 80);
                                }
                                return next;
                              });
                            } else {
                              onSelectCategory(parent);
                            }
                          }}
                          className="flex min-h-[44px] lg:min-h-0 flex-1 min-w-0 items-center gap-2.5 sm:gap-3 text-left"
                        >
                          <CategoryEmojiIcon
                            name={parent.name}
                            type={parent.type}
                            icon={parent.icon}
                          />
                          <span
                            className={`text-base leading-[1.35] line-clamp-2 break-words ${
                              parentSelected ? "font-bold" : "font-normal"
                            }`}
                          >
                            {parentLabel}
                          </span>
                          {parentSelected && (
                            <CheckIcon
                              size={16}
                              className="shrink-0"
                              style={{ color: "var(--brand-primary)" }}
                            />
                          )}
                        </button>

                        <div className="flex items-center sm:gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleToggleFavorite(parent)}
                            aria-label={
                              parent.isFavorite
                                ? `Remove ${parentLabel} from favorites`
                                : `Add ${parentLabel} to favorites`
                            }
                            aria-pressed={parent.isFavorite}
                            className="inline-flex h-11 w-10 lg:h-8 lg:w-8 items-center justify-center rounded-full transition-transform active:scale-90"
                            style={{
                              color: parent.isFavorite
                                ? "#EAB308"
                                : "var(--text-placeholder)",
                            }}
                          >
                            <StarIcon size={18} filled={parent.isFavorite} />
                          </button>

                          {hasChildren ? (
                            <button
                              type="button"
                              onClick={() => toggleExpand(parent.id, defaultExpanded)}
                              aria-expanded={isExpanded}
                              aria-label={
                                isExpanded
                                  ? `Collapse ${parentLabel} subcategories`
                                  : `Expand ${parentLabel} subcategories`
                              }
                              className="inline-flex h-11 w-10 lg:h-8 lg:w-8 items-center justify-center rounded-full transition-colors hover:bg-[var(--bg-surface)]"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              <ChevronDownIcon
                                size={18}
                                className={`transition-transform duration-200 ${
                                  isExpanded ? "rotate-180" : ""
                                }`}
                              />
                            </button>
                          ) : isOthersCustomRow ? (
                            <button
                              type="button"
                              onClick={() => {
                                setCustomOtherOpen((prev) => {
                                  const next = !prev;
                                  if (next) {
                                    setError(null);
                                    window.setTimeout(() => customOtherInputRef.current?.focus(), 80);
                                  }
                                  return next;
                                });
                              }}
                              aria-expanded={customOtherOpen}
                              aria-label="Enter custom category"
                              className="inline-flex h-11 w-10 lg:h-8 lg:w-8 items-center justify-center rounded-full transition-colors hover:bg-[var(--bg-surface)]"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              <ChevronDownIcon
                                size={18}
                                className={`transition-transform duration-200 ${
                                  customOtherOpen ? "rotate-180" : ""
                                }`}
                              />
                            </button>
                          ) : (
                            <span className="inline-block w-10 lg:w-8" aria-hidden="true" />
                          )}
                        </div>
                      </div>

                      {/* Inline Custom Category Input when clicking "Others" */}
                      <AnimatePresence initial={false}>
                        {isOthersCustomRow && customOtherOpen && (
                          <motion.div
                            key="custom-other-drawer"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                            className="overflow-hidden"
                          >
                            <div
                              className="mt-1.5 rounded-[14px] p-3 space-y-2.5"
                              style={{
                                backgroundColor: "var(--bg-subtle)",
                                border: "1px solid var(--border-subtle)",
                              }}
                            >
                              <label htmlFor="cm-custom-other-input" className="field-label">
                                Custom category name
                              </label>
                              <input
                                ref={customOtherInputRef}
                                id="cm-custom-other-input"
                                type="text"
                                maxLength={60}
                                value={customOtherName}
                                onChange={(e) => setCustomOtherName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    void handleCustomOtherSubmit();
                                  }
                                }}
                                placeholder="e.g. Laundry, Tailor, Hobby"
                                className="control-input"
                              />
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCustomOtherOpen(false);
                                    onSelectCategory(parent);
                                  }}
                                  className="btn-secondary min-h-[44px] lg:min-h-[38px] px-3.5 text-sm"
                                >
                                  Use &quot;Others&quot;
                                </button>
                                <button
                                  type="button"
                                  disabled={customOtherSaving || customOtherName.trim().length < 2}
                                  onClick={() => void handleCustomOtherSubmit()}
                                  className="btn-primary min-h-[44px] lg:min-h-[38px] px-4 text-sm"
                                >
                                  {customOtherSaving ? "Saving..." : "Save & Select"}
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Indented Subcategory Rows */}
                      <AnimatePresence initial={false}>
                        {hasChildren && isExpanded && (
                          <motion.div
                            key={`children-${parent.id}`}
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                            className="overflow-hidden"
                          >
                            <div className="pl-8 sm:pl-10 pr-1 py-0.5 space-y-0.5">
                              {children.map((child) => {
                                const childSelected = selectedCategoryId === child.id;
                                const childLabel = formatShortCategory(child.name);

                                return (
                                  <div
                                    key={child.id}
                                    className="flex items-center justify-between gap-2 rounded-[12px] px-1 py-1 sm:px-2.5 sm:py-2 transition-colors hover:bg-[var(--bg-subtle)]"
                                    style={
                                      childSelected
                                        ? {
                                            backgroundColor: "var(--brand-tint)",
                                            color: "var(--brand-text-on-tint)",
                                          }
                                        : undefined
                                    }
                                  >
                                    <button
                                      type="button"
                                      onClick={() => onSelectCategory(child)}
                                      className="flex min-h-[44px] lg:min-h-0 flex-1 min-w-0 items-center gap-2.5 sm:gap-3 text-left"
                                    >
                                      <CategoryEmojiIcon
                                        name={child.name}
                                        type={child.type}
                                        icon={child.icon}
                                      />
                                      <span
                                        className={`text-base leading-[1.35] line-clamp-2 break-words ${
                                          childSelected ? "font-bold" : "font-normal"
                                        }`}
                                      >
                                        {childLabel}
                                      </span>
                                      {childSelected && (
                                        <CheckIcon
                                          size={16}
                                          className="shrink-0"
                                          style={{ color: "var(--brand-primary)" }}
                                        />
                                      )}
                                    </button>

                                    <div className="flex items-center sm:gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => void handleToggleFavorite(child)}
                                        aria-label={
                                          child.isFavorite
                                            ? `Remove ${childLabel} from favorites`
                                            : `Add ${childLabel} to favorites`
                                        }
                                        aria-pressed={child.isFavorite}
                                        className="inline-flex h-11 w-10 lg:h-8 lg:w-8 items-center justify-center rounded-full transition-transform active:scale-90"
                                        style={{
                                          color: child.isFavorite
                                            ? "#EAB308"
                                            : "var(--text-placeholder)",
                                        }}
                                      >
                                        <StarIcon size={18} filled={child.isFavorite} />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
