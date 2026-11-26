
import type {
  CartItem,
  ProcessedCartItem,
  PageFinancialSummary
} from "./types";

import {
  sumDetailsPrice,
  sumDetailsWeight
} from "./invoiceUtils";

type ExtendedPageFinancialSummary = PageFinancialSummary & {
  pageExchangeValue: number;
};

export const processCartItems = (
  cart: CartItem[]
): ProcessedCartItem[] =>
  cart.map((item) => {
    const netW = Number(item.netWeight) || 0;

    const wasteW =
      item.wastageGram !== undefined &&
        item.wastageGram !== null &&
        item.wastageGram !== ""
        ? Number(item.wastageGram) || 0
        : (netW * (Number(item.wastagePercent) || 0)) / 100;

    const grossMetalWeight = netW + wasteW;

    const stonePrice =
      sumDetailsPrice(item.stoneDetails) +
      sumDetailsPrice(item.diamondDetails) +
      sumDetailsPrice(item.beadDetails);

    // Gross item amount before discount and advance.
    const itemTotal = Number(item.peritemTotal) || 0;

    const absoluteMetalPrice = itemTotal - stonePrice;

    const structuralAccentsWeight =
      sumDetailsWeight(item.diamondDetails) +
      sumDetailsWeight(item.stoneDetails) +
      sumDetailsWeight(item.beadDetails);

    return {
      ...item,
      netW,
      wasteW,
      grossMetalWeight,
      stonePrice,
      absoluteMetalPrice,
      structuralAccentsWeight,
    };
  });

export const paginateCartItems = (
  items: ProcessedCartItem[],
  itemsPerPage = 2
): ProcessedCartItem[][] => {
  const pages: ProcessedCartItem[][] = [];

  for (let i = 0; i < items.length; i += itemsPerPage) {
    pages.push(items.slice(i, i + itemsPerPage));
  }

  return pages;
};

export const calculatePageFinancialSummaries = (
  pages: ProcessedCartItem[][],
  advance: number,
  discount: number,
  exchangeValue = 0
): ExtendedPageFinancialSummary[] => {

  let remainingAdvance = Math.max(Number(advance) || 0, 0);
  let remainingDiscount = Math.max(Number(discount) || 0, 0);
  let remainingExchange = Math.max(Number(exchangeValue) || 0, 0);

  return pages.map((pageItems, pageIndex) => {

    const isLastPage = pageIndex === pages.length - 1;

    const pageTotalAmount = pageItems.reduce(
      (sum, item) =>
        sum + (Number(item.peritemTotal) || 0),
      0
    );

    // Allocate advance against the page amount.
    const pageAdvance = Math.min(
      remainingAdvance,
      pageTotalAmount
    );

    remainingAdvance -= pageAdvance;

    const amountAfterAdvance = Math.max(
      pageTotalAmount - pageAdvance,
      0
    );

    /*
     * Allocate discount.
     *
     * On the last page, include the complete remaining
     * discount, even if it is slightly greater than
     * the amount remaining after advance.
     *
     * This prevents the displayed discount from being
     * reduced artificially.
     */
    const pageDiscount = isLastPage
      ? remainingDiscount
      : Math.min(
        remainingDiscount,
        amountAfterAdvance
      );

    remainingDiscount -= pageDiscount;

    const amountAfterDiscount = Math.max(
      amountAfterAdvance - pageDiscount,
      0
    );

    /*
     * Allocate exchange value using the same approach.
     * The complete remaining exchange value is displayed
     * on the last page.
     */
    const pageExchangeValue = isLastPage
      ? remainingExchange
      : Math.min(
        remainingExchange,
        amountAfterDiscount
      );

    remainingExchange -= pageExchangeValue;

    // Only the final balance is clamped to zero.
    const pageNetBalance = Math.max(
      0,
      Math.round(
        (
          amountAfterDiscount -
          pageExchangeValue
        ) * 100
      ) / 100
    );

    return {
      pageTotalAmount,
      pageAdvance,
      pageDiscount,
      pageExchangeValue,
      pageNetBalance,
      remainingAdvance,
      remainingDiscount,
    };
  });
};
