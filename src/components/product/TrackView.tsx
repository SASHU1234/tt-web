"use client";

import { useEffect } from "react";
import type { ProductId } from "@/config/site";
import { track } from "@/lib/analytics";

/** Fires view_product once per page view. */
export function TrackView({ product }: { product: ProductId }) {
  useEffect(() => track("view_product", { product, source: "product-page" }), [product]);
  return null;
}
