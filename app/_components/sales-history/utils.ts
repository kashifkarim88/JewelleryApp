import type { MoneyValue } from "./types";

export const money = (value: MoneyValue) =>
    `Rs. ${Number(value || 0).toLocaleString("en-PK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

export const numeric = (value: MoneyValue, digits = 3) =>
    value === null || value === undefined || value === ""
        ? "—"
        : Number(value).toLocaleString("en-PK", {
              maximumFractionDigits: digits,
          });

export const dateText = (value: string) =>
    new Date(value).toLocaleString("en-PK", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
