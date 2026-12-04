import Link from "next/link";
import { BUTTON_PRIMARY } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-xl font-semibold">We couldn&apos;t find that page</h1>
      <p className="mt-2 text-sm text-muted">
        The idea may have been renamed or removed.
      </p>
      <Link href="/" className={`${BUTTON_PRIMARY} mt-5`}>
        Browse all ideas
      </Link>
    </div>
  );
}
