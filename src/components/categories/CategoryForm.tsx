"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  CURATED_CATEGORY_ICONS,
  EXPENSE_GROUP_ORDER,
  formatGroupName,
  formatShortCategory,
  getCategoryIcon,
} from "@/src/lib/format/category";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { CategoryEmojiIcon } from "@/src/components/ui/CategoryAvatar";
import { useFeedback } from "@/src/components/ui/Feedback";
import { FintechSelect, FintechSwitch } from "@/src/components/ui/FormControls";
import { ChevronDownIcon, PlusIcon, StarIcon } from "@/src/components/ui/Icons";

/** An existing category, or a new one, under a parent or on its own. */
export type CategoryTarget =
  | { kind: "edit"; category: CategoryRecord }
  | { kind: "add"; type: "income" | "expense"; parent: CategoryRecord | null; name?: string };

type ListChange = (change: (prev: CategoryRecord[]) => CategoryRecord[]) => void;

const CHIP_CLASS =
  "inline-flex min-h-[44px] max-w-full items-center gap-1.5 rounded-[12px] px-3 text-sm leading-[1.5] transition-colors hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-subtle)] lg:min-h-[38px]";

function SwitchRow({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: ReactNode;
  hint: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <span className="block text-base font-bold leading-[1.5]">{label}</span>
        <span
          className="block text-sm font-normal leading-[1.5]"
          style={{ color: "var(--text-secondary)" }}
        >
          {hint}
        </span>
      </label>
      <FintechSwitch id={id} checked={checked} onChange={onChange} />
    </div>
  );
}

/** Everything about one category, shown in a sheet that the Categories page opens. */
export function CategoryForm({
  target,
  categories,
  onListChange,
  onOpen,
  onDone,
}: {
  target: CategoryTarget;
  categories: readonly CategoryRecord[];
  onListChange: ListChange;
  /** Opens one of its subcategories, or a new one. */
  onOpen: (next: CategoryTarget) => void;
  /** Saved or deleted. */
  onDone: () => void;
}) {
  const { notify, confirm } = useFeedback();
  const editing = target.kind === "edit" ? target.category : null;
  const type = editing?.type ?? (target.kind === "add" ? target.type : "expense");
  const initialName = editing
    ? formatShortCategory(editing.name)
    : target.kind === "add"
      ? (target.name ?? "")
      : "";
  const initialParentId = editing?.parentId ?? (target.kind === "add" ? target.parent?.id : "") ?? "";

  const [name, setName] = useState(initialName);
  const [icon, setIcon] = useState(
    editing
      ? getCategoryIcon(editing.name, editing.icon, editing.type)
      : ((target.kind === "add" && target.parent?.icon) || (type === "income" ? "💰" : "🏷️"))
  );
  const [iconsOpen, setIconsOpen] = useState(false);
  const [favorite, setFavorite] = useState(editing?.isFavorite ?? false);
  const [essential, setEssential] = useState(editing?.isEssential ?? false);
  const [groupName, setGroupName] = useState(editing?.groupName || "OTHERS");
  const [parentId, setParentId] = useState(initialParentId);
  const [moveOpen, setMoveOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const children = editing
    ? categories
        .filter((c) => c.parentId === editing.id)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    : [];
  const mainCategories = categories
    .filter((c) => c.type === type && !c.parentId && c.id !== editing?.id)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  const isMain = parentId === "";

  const sectionField = type === "expense" && isMain && (
    <div>
      <label htmlFor="cat-section" className="field-label">
        Section
      </label>
      <FintechSelect
        id="cat-section"
        ariaLabel="Section"
        value={groupName.toUpperCase()}
        onChange={setGroupName}
        searchable={false}
        options={EXPENSE_GROUP_ORDER.map((g) => ({ value: g, label: formatGroupName(g) }))}
      />
    </div>
  );

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    setSaving(true);
    try {
      if (editing) {
        const { category } = await apiRequest<{ category: CategoryRecord }>(
          `/api/categories/${editing.id}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              // Older names are shown translated: saving something else must not rename them.
              name: trimmed === initialName ? undefined : trimmed,
              icon,
              isFavorite: favorite,
              isEssential: type === "expense" && isMain ? essential : undefined,
              groupName: type === "expense" && isMain ? groupName : undefined,
              parentId: parentId === initialParentId ? undefined : parentId || null,
            }),
          }
        );
        onListChange((prev) =>
          prev.map((c) => {
            if (c.id === category.id) return category;
            // Subcategories follow their parent, here as on the server.
            if (c.parentId === category.id) {
              return { ...c, groupName: category.groupName, isEssential: category.isEssential };
            }
            return c;
          })
        );
      } else {
        const { category } = await apiRequest<{ category: CategoryRecord }>("/api/categories", {
          method: "POST",
          body: JSON.stringify({
            name: trimmed,
            type,
            parentId: parentId || null,
            groupName: type === "expense" && isMain ? groupName : undefined,
            icon,
            isEssential: type === "expense" && isMain && essential,
            isFavorite: favorite,
          }),
        });
        onListChange((prev) => [...prev, category]);
      }
      onDone();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save this category.", "error");
      setSaving(false);
    }
  }

  async function handleDelete(category: CategoryRecord) {
    const also =
      children.length > 0
        ? `Its ${children.length} ${children.length === 1 ? "subcategory goes" : "subcategories go"} too. `
        : "";
    const agreed = await confirm({
      title: `Delete ${formatShortCategory(category.name)}?`,
      message: `${also}Past transactions stay, but without a category.`,
      confirmLabel: "Delete",
    });
    if (!agreed) return;
    setSaving(true);
    try {
      await apiRequest(`/api/categories/${category.id}`, { method: "DELETE" });
      onListChange((prev) =>
        prev.filter((c) => c.id !== category.id && c.parentId !== category.id)
      );
      onDone();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not delete this category.", "error");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div>
        <label htmlFor="cat-name" className="field-label">
          Icon and name
        </label>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => setIconsOpen((v) => !v)}
            aria-expanded={iconsOpen}
            aria-controls="cat-icons"
            aria-label="Change icon"
            className="inline-flex h-11 shrink-0 items-center gap-1 rounded-[12px] px-2.5 text-xl leading-[1.2] transition-colors hover:bg-[var(--bg-subtle)]"
            style={{ border: "1px solid var(--border-input)", backgroundColor: "var(--bg-input)" }}
          >
            <span aria-hidden="true">{icon}</span>
            <ChevronDownIcon
              size={14}
              className={`transition-transform duration-150 ${iconsOpen ? "rotate-180" : ""}`}
              style={{ color: "var(--text-secondary)" }}
            />
          </button>
          <input
            id="cat-name"
            required
            minLength={2}
            maxLength={60}
            autoComplete="off"
            placeholder={initialParentId ? "e.g. Bubble tea" : "e.g. Laundry"}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="control-input min-w-0 flex-1"
          />
        </div>
        <div
          id="cat-icons"
          hidden={!iconsOpen}
          role="group"
          aria-label="Icons"
          className="mt-2.5 max-h-[204px] overflow-y-auto overscroll-contain thin-scroll"
        >
          <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1.5">
            {CURATED_CATEGORY_ICONS.map((emoji) => {
              const chosen = icon === emoji;
              return (
                <button
                  key={emoji}
                  type="button"
                  aria-pressed={chosen}
                  onClick={() => {
                    setIcon(emoji);
                    setIconsOpen(false);
                  }}
                  className="inline-flex h-11 items-center justify-center rounded-[10px] text-xl leading-[1.2] transition-colors hover:bg-[var(--bg-subtle)]"
                  style={{
                    backgroundColor: chosen ? "var(--brand-tint)" : undefined,
                    boxShadow: chosen ? "inset 0 0 0 1.5px var(--brand-primary)" : undefined,
                  }}
                >
                  {emoji}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {!editing && sectionField}

      <div className="soft-divide">
        <SwitchRow
          id="cat-favorite"
          label={
            <span className="inline-flex items-center gap-1.5">
              Favorite
              <StarIcon size={15} filled style={{ color: "#EAB308" }} />
            </span>
          }
          hint="First in the list when you add a transaction."
          checked={favorite}
          onChange={setFavorite}
        />
        {type === "expense" && isMain && (
          <SwitchRow
            id="cat-essential"
            label="Essential"
            hint="Counts toward your emergency fund."
            checked={essential}
            onChange={setEssential}
          />
        )}
      </div>

      {editing && !editing.parentId && (
        <div>
          <p className="field-label">Subcategories</p>
          <ul className="flex flex-wrap gap-2">
            {children.map((child) => (
              <li key={child.id} className="max-w-full">
                <button
                  type="button"
                  onClick={() => onOpen({ kind: "edit", category: child })}
                  className={`font-normal ${CHIP_CLASS}`}
                  style={{ border: "1px solid var(--border-input)" }}
                >
                  <CategoryEmojiIcon name={child.name} type={child.type} icon={child.icon} size="sm" />
                  <span className="truncate">{formatShortCategory(child.name)}</span>
                  {child.isFavorite && (
                    <StarIcon size={13} filled className="shrink-0" style={{ color: "#EAB308" }} />
                  )}
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => onOpen({ kind: "add", type, parent: editing })}
                className={`font-bold ${CHIP_CLASS}`}
                style={{ border: "1px dashed var(--border-control)", color: "var(--brand-accent)" }}
              >
                <PlusIcon size={14} />
                Add subcategory
              </button>
            </li>
          </ul>
        </div>
      )}

      {editing && (type === "expense" || children.length === 0) && (
        <div>
          <button
            type="button"
            onClick={() => setMoveOpen((v) => !v)}
            aria-expanded={moveOpen}
            aria-controls="cat-move"
            className="flex min-h-[44px] w-full items-center justify-between gap-3 text-sm font-bold leading-[1.5]"
            style={{ color: "var(--brand-accent)" }}
          >
            Move to another place
            <ChevronDownIcon
              size={16}
              className={`transition-transform duration-150 ${moveOpen ? "rotate-180" : ""}`}
            />
          </button>
          <div id="cat-move" hidden={!moveOpen}>
            <div className="grid grid-cols-1 gap-3.5 pt-2 sm:grid-cols-2">
              {children.length === 0 && (
                <div>
                  <label htmlFor="cat-parent" className="field-label">
                    Part of
                  </label>
                  <FintechSelect
                    id="cat-parent"
                    ariaLabel="Part of"
                    value={parentId}
                    onChange={setParentId}
                    options={[
                      { value: "", label: "No other category" },
                      ...mainCategories.map((c) => ({
                        value: c.id,
                        label: formatShortCategory(c.name),
                        leading: (
                          <CategoryEmojiIcon name={c.name} type={c.type} icon={c.icon} size="sm" />
                        ),
                      })),
                    ]}
                    searchPlaceholder="Search categories..."
                  />
                </div>
              )}
              {sectionField}
            </div>
          </div>
        </div>
      )}

      <div
        className="flex flex-wrap justify-between gap-2 pt-3"
        style={{ borderTop: "1px solid var(--border-subtle)" }}
      >
        {editing && (
          <button
            type="button"
            onClick={() => handleDelete(editing)}
            disabled={saving}
            className="btn-danger"
          >
            Delete
          </button>
        )}
        <button type="submit" disabled={saving} className="btn-primary ml-auto px-5">
          {saving ? "Saving..." : "Save Category"}
        </button>
      </div>
    </form>
  );
}
