import { NextResponse, type NextRequest } from "next/server";
import { products } from "@/config/site";

const known = new Set(products.map((p) => `/products/${p.id}`));

/**
 * Unknown product URLs must return a real 404. With Cache Components the page shell can
 * stream with status 200 before `notFound()` runs, which search engines treat as a soft 404.
 * The rewrite target is derived from nextUrl (same origin by construction), never from the
 * Host header, so it can't be turned into an external rewrite.
 */
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname.replace(/\/$/, "");
  if (known.has(path)) return;
  const notFound = request.nextUrl.clone();
  notFound.pathname = "/_404";
  notFound.search = "";
  return NextResponse.rewrite(notFound, { status: 404 });
}

export const config = { matcher: "/products/:path+" };
