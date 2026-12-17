"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  buildCategoryGroups,
  CURATED_CATEGORY_ICONS,
  EXPENSE_GROUP_ORDER,
  formatShortCategory,
  getCategoryIcon,
  INCOME_GROUP_ORDER,
} from "@/src/lib/format/category";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { CategoryEmojiIcon } from "@/src/components/ui/CategoryAvatar";
import { useFeedback } from "@/src/components/ui/Feedback";
import {
  FintechSelect,
  FintechSwitch,
  SegmentedControl,
} from "@/src/components/ui/FormControls";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  CloseIcon,
  EditIcon,
  PlusIcon,
  SearchIcon,
  StarIcon,
  TrashIcon,
} from "@/src/components/ui/Icons";

export interface CategoryManagerProps {
  categories: CategoryRecord[];
  type: "income" | "expense";
  onChangeType?: (next: "income" | "expense") => void;
  initialMode?: "picker" | "manage";
  allowModeSwitch?: boolean;
  selectedCategoryId?: string;
  onSelectCategory?: (category: CategoryRecord) => void;
  onCategoriesChange: (updater: (prev: CategoryRecord[]) => CategoryRecord[]) => void;
  onBack?: () => void;
  title?: string;
  compactHeader?: boolean;
}

export function CategoryManager({
  categories,
  type,
  onChangeType,
  initialMode = "manage",
  allowModeSwitch = false,
  selectedCategoryId,
  onSelectCategory,
  onCategoriesChange,
  onBack,
  title,
  compactHeader = false,
}: CategoryManagerProps) {
  const [mode, setMode] = useState<"picker" | "manage">(initialMode);
  const [search, setSearch] = useState("");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { notify, confirm } = useFeedback();

  // Add New Category form state
  const [addOpen, setAddOpen] = useState(false);
  const [addName, setAddName] = useState("");
  const [addParentId, setAddParentId] = useState<string>("");
  const [addGroupName, setAddGroupName] = useState<string>(
    type === "income" ? "INCOME CATEGORIES" : "DAILY NEEDS"
  );
  const [addIcon, setAddIcon] = useState<string>(type === "income" ? "💰" : "🍜");
  const [addEssential, setAddEssential] = useState(false);
  const [addFavorite, setAddFavorite] = useState(false);
  const [addSaving, setAddSaving] = useState(false);

  // Edit / Rename Category state
  const [editingCat, setEditingCat] = useState<CategoryRecord | null>(null);
  const [editName, setEditName] = useState("");
  const [editIcon, setEditIcon] = useState("");
  const [editGroupName, setEditGroupName] = useState("");
  const [editParentId, setEditParentId] = useState("");
  const [editEssential, setEditEssential] = useState(false);
  const [editSaving, setEditSaving] = useState(false);

  // Inline custom category input triggered by clicking "Others" in picker mode
  const [customOtherOpen, setCustomOtherOpen] = useState(false);
  const [customOtherName, setCustomOtherName] = useState("");
  const [customOtherSaving, setCustomOtherSaving] = useState(false);
  const editFormRef = useRef<HTMLFormElement | null>(null);
  const customOtherInputRef = useRef<HTMLInputElement | null>(null);

  const isManage = mode === "manage";
  const groupOrder: readonly string[] =
    type === "income" ? INCOME_GROUP_ORDER : EXPENSE_GROUP_ORDER;

  const groups = useMemo(() => buildCategoryGroups(categories, type), [categories, type]);

  const topLevelParents = useMemo(
    () =>
      categories
        .filter((c) => c.type === type && !c.parentId)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [categories, type]
  );

  const query = search.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    if (!query) return groups;
    return groups
      .map((g) => {
        const matchedParents = g.parents
          .map((node) => {
            const pLabel = formatShortCategory(node.category.name).toLowerCase();
            const pMatch =
              pLabel.includes(query) ||
              node.category.name.toLowerCase().includes(query) ||
              g.groupName.toLowerCase().includes(query);
            const matchedChildren = node.children.filter((ch) => {
              const cLabel = formatShortCategory(ch.name).toLowerCase();
              return cLabel.includes(query) || ch.name.toLowerCase().includes(query);
            });
            if (pMatch) return node;
            if (matchedChildren.length > 0) {
              return { category: node.category, children: matchedChildren };
            }
            return null;
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);
        return { groupName: g.groupName, parents: matchedParents };
      })
      .filter((g) => g.parents.length > 0);
  }, [groups, query]);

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

  function openAddForm(presetParentId = "") {
    const parent = presetParentId
      ? categories.find((c) => c.id === presetParentId)
      : undefined;
    setEditingCat(null);
    setAddName("");
    setAddParentId(presetParentId);
    setAddGroupName(
      parent?.groupName || (type === "income" ? "INCOME CATEGORIES" : "DAILY NEEDS")
    );
    setAddIcon(parent?.icon || (type === "income" ? "💰" : "🏷️"));
    setAddEssential(parent?.isEssential ?? false);
    setAddFavorite(false);
    setError(null);
    setAddOpen(true);
  }

  function openEditForm(cat: CategoryRecord) {
    setAddOpen(false);
    setEditingCat(cat);
    setEditName(formatShortCategory(cat.name));
    setEditIcon(getCategoryIcon(cat.name, cat.icon, cat.type));
    setEditGroupName(cat.groupName || (cat.type === "income" ? "INCOME CATEGORIES" : "OTHERS"));
    setEditParentId(cat.parentId ?? "");
    setEditEssential(cat.isEssential);
    setError(null);
  }

  // The form opens above the list, out of view when the row is far down.
  const editingId = editingCat?.id;
  useEffect(() => {
    if (!editingId) return;
    // Waits for the form to finish opening, so its full height is known.
    const timer = window.setTimeout(
      () => editFormRef.current?.scrollIntoView({ block: "start", behavior: "instant" }),
      200
    );
    return () => window.clearTimeout(timer);
  }, [editingId]);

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

  async function handleAddSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = addName.trim();
    if (trimmed.length < 2) {
      setError("Category name must be at least 2 characters.");
      return;
    }
    setAddSaving(true);
    setError(null);
    try {
      const res = await apiRequest<{ category: CategoryRecord }>("/api/categories", {
        method: "POST",
        body: JSON.stringify({
          name: trimmed,
          type,
          parentId: addParentId || null,
          groupName: addParentId ? undefined : addGroupName,
          icon: addIcon || (type === "income" ? "💰" : "🏷️"),
          isEssential: type === "expense" ? addEssential : false,
          isFavorite: addFavorite,
        }),
      });
      onCategoriesChange((prev) => [...prev, res.category]);
      if (addParentId) {
        setExpandedIds((prev) => ({ ...prev, [addParentId]: true }));
      }
      setAddOpen(false);
      setAddName("");
      if (!isManage && onSelectCategory) {
        onSelectCategory(res.category);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create category.");
    } finally {
      setAddSaving(false);
    }
  }

  async function handleEditSubmit(e: FormEvent) {
    e.preventDefault();
    if (!editingCat) return;
    const trimmed = editName.trim();
    if (trimmed.length < 2) {
      setError("Category name must be at least 2 characters.");
      return;
    }
    setEditSaving(true);
    setError(null);
    try {
      const hasChildren = categories.some((c) => c.parentId === editingCat.id);
      const res = await apiRequest<{ category: CategoryRecord }>(
        `/api/categories/${editingCat.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            name: trimmed,
            icon: editIcon,
            groupName: hasChildren || !editParentId ? editGroupName : undefined,
            parentId: hasChildren ? null : editParentId || null,
            isEssential: editingCat.type === "expense" ? editEssential : false,
          }),
        }
      );
      onCategoriesChange((prev) =>
        prev.map((c) => {
          if (c.id === editingCat.id) return res.category;
          if (!res.category.parentId && c.parentId === editingCat.id) {
            return { ...c, groupName: res.category.groupName };
          }
          return c;
        })
      );
      setEditingCat(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update category.");
    } finally {
      setEditSaving(false);
    }
  }

  async function handleDelete(cat: CategoryRecord) {
    const childCount = categories.filter((c) => c.parentId === cat.id).length;
    const agreed = await confirm({
      title: `Delete ${formatShortCategory(cat.name)}?`,
      message:
        childCount > 0
          ? `Its ${childCount} ${childCount === 1 ? "subcategory goes" : "subcategories go"} too. Past transactions stay.`
          : "Past transactions stay.",
      confirmLabel: "Delete",
    });
    if (!agreed) return;
    setBusyId(cat.id);
    setError(null);
    try {
      await apiRequest(`/api/categories/${cat.id}`, { method: "DELETE" });
      onCategoriesChange((prev) =>
        prev.filter((c) => c.id !== cat.id && c.parentId !== cat.id)
      );
      if (editingCat?.id === cat.id) setEditingCat(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not delete category.", "error");
    } finally {
      setBusyId(null);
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
      onSelectCategory?.(existing);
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
      onSelectCategory?.(res.category);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create custom category.");
    } finally {
      setCustomOtherSaving(false);
    }
  }

  const Heading = compactHeader ? "h2" : "h1";
  const headerTitle =
    title ?? (isManage ? "Manage Categories" : "Select Category");

  const editingHasChildren = editingCat
    ? categories.some((c) => c.parentId === editingCat.id)
    : false;

  return (
    <div className="flex flex-col min-h-0 flex-1 space-y-4">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              className={`tap-target inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-[var(--bg-subtle)] ${
                compactHeader ? "" : "lg:w-auto lg:gap-1 lg:pl-1.5 lg:pr-3"
              }`}
              style={{ color: "var(--text-primary)" }}
            >
              <ChevronLeftIcon size={20} />
              {!compactHeader && (
                <span className="hidden text-sm font-bold leading-[1.5] lg:inline">Back</span>
              )}
            </button>
          )}
          {/* Not compact means a page of its own, whose title the desktop top bar shows. */}
          <Heading
            className={`${
              compactHeader
                ? "text-xl font-bold leading-[1.2] tracking-[-0.015em]"
                : "text-[length:var(--type-title)] font-bold leading-[1.2] tracking-[-0.025em] lg:sr-only"
            } truncate`}
          >
            {headerTitle}
          </Heading>
        </div>

        {allowModeSwitch && (
          <button
            type="button"
            onClick={() => {
              setMode((m) => (m === "picker" ? "manage" : "picker"));
              setEditingCat(null);
            }}
            className="btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 text-sm shrink-0"
          >
            {isManage ? "Done" : "Manage"}
          </button>
        )}
      </div>

      {/* Optional Expense / Income Type Switcher (used in standalone Manage Categories) */}
      {onChangeType && (
        <SegmentedControl
          layoutId="cat-mgr-type"
          value={type}
          onChange={(next) => {
            onChangeType(next);
            setSearch("");
            setAddOpen(false);
            setEditingCat(null);
            setAddGroupName(next === "income" ? "INCOME CATEGORIES" : "DAILY NEEDS");
            setAddIcon(next === "income" ? "💰" : "🍜");
          }}
          options={[
            { value: "expense", label: "Expense", tone: "expense" },
            { value: "income", label: "Income", tone: "income" },
          ]}
        />
      )}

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

      {/* Add New Category Soft Ocean Blue Banner Button (only in Manage mode) */}
      {isManage && (
        <button
          type="button"
          onClick={() => (addOpen ? setAddOpen(false) : openAddForm(""))}
          aria-expanded={addOpen}
          className="w-full flex items-center justify-between rounded-[16px] px-4 min-h-[48px] text-base font-bold leading-[1.5] transition-opacity hover:opacity-90"
          style={{
            backgroundColor: "var(--brand-tint)",
            color: "var(--brand-text-on-tint)",
          }}
        >
          <span className="flex-1 text-center pl-6">
            {addOpen ? "Close New Category Form" : "Add New Category"}
          </span>
          <span
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
            style={{ backgroundColor: "var(--brand-primary)", color: "#ffffff" }}
            aria-hidden="true"
          >
            {addOpen ? <CloseIcon size={13} /> : <PlusIcon size={14} />}
          </span>
        </button>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-[14px] px-3.5 py-2.5 text-sm font-bold leading-[1.5]"
          style={{ backgroundColor: "var(--status-danger-bg)", color: "var(--status-danger)" }}
        >
          {error}
        </div>
      )}

      {/* Inline Add New Category Form */}
      <AnimatePresence initial={false}>
        {addOpen && (
          <motion.form
            key="add-cat-form"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onSubmit={handleAddSubmit}
            className="overflow-hidden"
          >
            <div
              className="rounded-[18px] p-4 space-y-3.5"
              style={{
                backgroundColor: "var(--bg-subtle)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <div className="flex items-center justify-between">
                <p className="text-base font-bold leading-[1.2]">New {type === "income" ? "Income" : "Expense"} Category</p>
                <span className="text-xl leading-[1.2]" aria-hidden="true">{addIcon}</span>
              </div>

              <div>
                <label htmlFor="cm-add-name" className="field-label">
                  Category name
                </label>
                <input
                  id="cm-add-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={addName}
                  onChange={(e) => setAddName(e.target.value)}
                  placeholder={addParentId ? "e.g. Bubble Tea, Gym Pass" : "e.g. Subscriptions, Side Hustle"}
                  className="control-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cm-add-parent" className="field-label">
                    Nest under parent (optional)
                  </label>
                  <FintechSelect
                    id="cm-add-parent"
                    ariaLabel="Parent category"
                    value={addParentId}
                    onChange={(v) => {
                      setAddParentId(v);
                      const parent = categories.find((c) => c.id === v);
                      if (parent) {
                        setAddGroupName(parent.groupName);
                        setAddEssential(parent.isEssential);
                      }
                    }}
                    options={[
                      { value: "", label: "Top-level category" },
                      ...topLevelParents.map((p) => ({
                        value: p.id,
                        label: formatShortCategory(p.name),
                        description: p.groupName,
                        leading: <CategoryEmojiIcon name={p.name} type={p.type} icon={p.icon} size="sm" />,
                      })),
                    ]}
                    searchPlaceholder="Search parent..."
                  />
                </div>

                {!addParentId && (
                  <div>
                    <label htmlFor="cm-add-group" className="field-label">
                      Section group
                    </label>
                    <FintechSelect
                      id="cm-add-group"
                      ariaLabel="Section group"
                      value={addGroupName}
                      onChange={setAddGroupName}
                      searchable={false}
                      options={groupOrder.map((g) => ({ value: g, label: g }))}
                    />
                  </div>
                )}
              </div>

              <div>
                <span className="field-label">Choose icon</span>
                <div className="flex flex-wrap gap-1.5 max-sm:max-h-[204px] max-sm:overflow-y-auto max-sm:overscroll-contain thin-scroll">
                  {CURATED_CATEGORY_ICONS.map((emoji, idx) => {
                    const active = addIcon === emoji;
                    return (
                      <button
                        key={`${emoji}-${idx}`}
                        type="button"
                        onClick={() => setAddIcon(emoji)}
                        className="h-11 w-11 sm:h-9 sm:w-9 rounded-[10px] inline-flex items-center justify-center text-base leading-[1.2] transition-all"
                        style={{
                          backgroundColor: active ? "var(--brand-tint)" : "var(--bg-surface)",
                          border: active
                            ? "1.5px solid var(--brand-primary)"
                            : "1px solid var(--border-subtle)",
                        }}
                      >
                        {emoji}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-bold leading-[1.5]">
                    <FintechSwitch
                      id="cm-add-fav"
                      size="sm"
                      checked={addFavorite}
                      onChange={setAddFavorite}
                      ariaLabel="Mark as favorite"
                    />
                    <span>Favorite ★</span>
                  </label>
                  {type === "expense" && !addParentId && (
                    <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-bold leading-[1.5]">
                      <FintechSwitch
                        id="cm-add-ess"
                        size="sm"
                        checked={addEssential}
                        onChange={setAddEssential}
                        ariaLabel="Mark as essential expense"
                      />
                      <span>Essential</span>
                    </label>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAddOpen(false)}
                    className="btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addSaving}
                    className="btn-primary min-h-[44px] sm:min-h-[38px] px-4 text-sm"
                  >
                    {addSaving ? "Saving..." : "Save Category"}
                  </button>
                </div>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Inline Edit / Rename Form */}
      <AnimatePresence initial={false}>
        {editingCat && (
          <motion.form
            key="edit-cat-form"
            ref={editFormRef}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onSubmit={handleEditSubmit}
            className="scroll-mt-[calc(74px+env(safe-area-inset-top,0px))] overflow-hidden"
          >
            <div
              className="rounded-[18px] p-4 space-y-3.5"
              style={{
                backgroundColor: "var(--bg-subtle)",
                border: "1.5px solid var(--brand-primary)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-base font-bold leading-[1.2] truncate">
                  Edit: {formatShortCategory(editingCat.name)}
                </p>
                <span className="text-xl leading-[1.2]" aria-hidden="true">{editIcon}</span>
              </div>

              <div>
                <label htmlFor="cm-edit-name" className="field-label">
                  Category name
                </label>
                <input
                  id="cm-edit-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="control-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {!editingHasChildren && (
                  <div>
                    <label htmlFor="cm-edit-parent" className="field-label">
                      Parent category
                    </label>
                    <FintechSelect
                      id="cm-edit-parent"
                      ariaLabel="Edit parent category"
                      value={editParentId}
                      onChange={setEditParentId}
                      options={[
                        { value: "", label: "Top-level category" },
                        ...topLevelParents
                          .filter((p) => p.id !== editingCat.id)
                          .map((p) => ({
                            value: p.id,
                            label: formatShortCategory(p.name),
                            description: p.groupName,
                            leading: (
                              <CategoryEmojiIcon name={p.name} type={p.type} icon={p.icon} size="sm" />
                            ),
                          })),
                      ]}
                      searchPlaceholder="Search parent..."
                    />
                  </div>
                )}

                {(editingHasChildren || !editParentId) && (
                  <div>
                    <label htmlFor="cm-edit-group" className="field-label">
                      Section group
                    </label>
                    <FintechSelect
                      id="cm-edit-group"
                      ariaLabel="Edit section group"
                      value={editGroupName}
                      onChange={setEditGroupName}
                      searchable={false}
                      options={groupOrder.map((g) => ({ value: g, label: g }))}
                    />
                  </div>
                )}
              </div>

              <div>
                <span className="field-label">Choose icon</span>
                <div className="flex flex-wrap gap-1.5 max-sm:max-h-[204px] max-sm:overflow-y-auto max-sm:overscroll-contain thin-scroll">
                  {CURATED_CATEGORY_ICONS.map((emoji, idx) => {
                    const active = editIcon === emoji;
                    return (
                      <button
                        key={`edit-${emoji}-${idx}`}
                        type="button"
                        onClick={() => setEditIcon(emoji)}
                        className="h-11 w-11 sm:h-9 sm:w-9 rounded-[10px] inline-flex items-center justify-center text-base leading-[1.2] transition-all"
                        style={{
                          backgroundColor: active ? "var(--brand-tint)" : "var(--bg-surface)",
                          border: active
                            ? "1.5px solid var(--brand-primary)"
                            : "1px solid var(--border-subtle)",
                        }}
                      >
                        {emoji}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                {editingCat.type === "expense" ? (
                  <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-bold leading-[1.5]">
                    <FintechSwitch
                      id="cm-edit-ess"
                      size="sm"
                      checked={editEssential}
                      onChange={setEditEssential}
                      ariaLabel="Essential expense"
                    />
                    <span>Essential</span>
                  </label>
                ) : (
                  <span />
                )}

                <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:[&>*]:flex-auto">
                  <button
                    type="button"
                    disabled={busyId === editingCat.id}
                    onClick={() => void handleDelete(editingCat)}
                    className="btn-ghost min-h-[44px] sm:min-h-[38px] px-3 text-sm"
                    style={{ color: "var(--status-danger)" }}
                  >
                    <TrashIcon size={15} />
                    <span>Delete</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCat(null)}
                    className="btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={editSaving}
                    className="btn-primary min-h-[44px] sm:min-h-[38px] px-4 text-sm"
                  >
                    {editSaving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Favorites Quick Section — Vertical 1-row-per-item list */}
      {!isManage && !query && favoriteCategories.length > 0 && (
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
                    onClick={() => onSelectCategory?.(fav)}
                    className="flex min-h-[44px] sm:min-h-0 flex-1 min-w-0 items-center gap-2.5 sm:gap-3 text-left"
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
            {!isManage && search.trim().length >= 2 && (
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
                    !isManage &&
                    !hasChildren &&
                    (parentLabel.toLowerCase() === "others" ||
                      parentLabel.toLowerCase() === "other");
                  const defaultExpanded = type === "income" && hasChildren;
                  const isExpanded =
                    Boolean(query) || (expandedIds[parent.id] ?? defaultExpanded);
                  const parentSelected = !isManage && selectedCategoryId === parent.id;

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
                            } else if (!isManage && onSelectCategory) {
                              onSelectCategory(parent);
                            } else if (hasChildren) {
                              toggleExpand(parent.id, defaultExpanded);
                            } else {
                              openEditForm(parent);
                            }
                          }}
                          className="flex min-h-[44px] sm:min-h-0 flex-1 min-w-0 items-center gap-2.5 sm:gap-3 text-left"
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
                          {isManage && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditForm(parent)}
                                aria-label={`Edit ${parentLabel}`}
                                title="Edit category"
                                className="inline-flex h-11 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-full transition-colors hover:bg-[var(--bg-surface)]"
                                style={{ color: "var(--text-secondary)" }}
                              >
                                <EditIcon size={15} />
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => void handleToggleFavorite(parent)}
                            aria-label={
                              parent.isFavorite
                                ? `Remove ${parentLabel} from favorites`
                                : `Add ${parentLabel} to favorites`
                            }
                            aria-pressed={parent.isFavorite}
                            className="inline-flex h-11 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-full transition-transform active:scale-90"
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
                              className="inline-flex h-11 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-full transition-colors hover:bg-[var(--bg-surface)]"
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
                              className="inline-flex h-11 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-full transition-colors hover:bg-[var(--bg-surface)]"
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
                            <span className="inline-block w-10 sm:w-8" aria-hidden="true" />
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
                                    onSelectCategory?.(parent);
                                  }}
                                  className="btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 text-sm"
                                >
                                  Use &quot;Others&quot;
                                </button>
                                <button
                                  type="button"
                                  disabled={customOtherSaving || customOtherName.trim().length < 2}
                                  onClick={() => void handleCustomOtherSubmit()}
                                  className="btn-primary min-h-[44px] sm:min-h-[38px] px-4 text-sm"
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
                                const childSelected =
                                  !isManage && selectedCategoryId === child.id;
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
                                      onClick={() => {
                                        if (!isManage && onSelectCategory) {
                                          onSelectCategory(child);
                                        } else {
                                          openEditForm(child);
                                        }
                                      }}
                                      className="flex min-h-[44px] sm:min-h-0 flex-1 min-w-0 items-center gap-2.5 sm:gap-3 text-left"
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
                                      {isManage && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => openEditForm(child)}
                                            aria-label={`Edit ${childLabel}`}
                                            title="Edit subcategory"
                                            className="inline-flex h-11 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-full transition-colors hover:bg-[var(--bg-surface)]"
                                            style={{ color: "var(--text-secondary)" }}
                                          >
                                            <EditIcon size={15} />
                                          </button>
                                        </>
                                      )}

                                      <button
                                        type="button"
                                        onClick={() => void handleToggleFavorite(child)}
                                        aria-label={
                                          child.isFavorite
                                            ? `Remove ${childLabel} from favorites`
                                            : `Add ${childLabel} to favorites`
                                        }
                                        aria-pressed={child.isFavorite}
                                        className="inline-flex h-11 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-full transition-transform active:scale-90"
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

                              {isManage && (
                                <button
                                  type="button"
                                  onClick={() => openAddForm(parent.id)}
                                  className="inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-sm font-bold leading-[1.5] transition-opacity hover:opacity-80"
                                  style={{ color: "var(--brand-accent)" }}
                                >
                                  <PlusIcon size={14} />
                                  <span>Add subcategory to {parentLabel}</span>
                                </button>
                              )}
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
