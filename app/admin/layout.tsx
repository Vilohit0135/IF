import type { Metadata } from "next";

export const metadata: Metadata = { title: "Admin · Idea Factory" };

// Each admin page wraps its own content in <AdminOnly>, so access is checked
// right where the content is rendered rather than once up here.
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</div>;
}
