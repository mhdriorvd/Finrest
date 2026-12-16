"use client";

import { useState } from "react";

export function PdfPassword({
  wrong,
  onSubmit,
}: {
  wrong: boolean;
  onSubmit: (password: string) => void;
}) {
  const [password, setPassword] = useState("");
  return (
    <form
      className="space-y-4 px-4 pb-6 pt-2 sm:px-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (password) onSubmit(password);
      }}
    >
      <div>
        <label htmlFor="pdf-password" className="field-label">
          PDF password
        </label>
        <input
          id="pdf-password"
          type="password"
          // Keeps browsers from offering to save it as the Finrest password.
          autoComplete="off"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={wrong}
          aria-describedby="pdf-password-hint"
          className="control-input"
        />
        {wrong && (
          <p
            role="alert"
            className="pt-2 text-sm font-bold leading-[1.5]"
            style={{ color: "var(--status-danger)" }}
          >
            Wrong password. Try again.
          </p>
        )}
        <p
          id="pdf-password-hint"
          className="pt-2 text-sm leading-[1.5]"
          style={{ color: "var(--text-secondary)" }}
        >
          Used only on this device. Never sent or saved.
        </p>
      </div>
      <button
        type="submit"
        disabled={!password}
        className="btn-primary min-h-[48px] w-full text-base"
      >
        Open PDF
      </button>
    </form>
  );
}
