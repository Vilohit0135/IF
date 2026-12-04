import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileForm } from "@/components/profile-form";
import { formatDate, ProfileHeader, ProfilePanel, ProfileSkeleton } from "@/components/profile-ui";
import { requireViewer } from "@/lib/auth";

export const metadata: Metadata = { title: "Personal information · Idea Factory" };

export default function ProfilePage() {
  return (
    <>
      <ProfileHeader title="Personal information" description="Who you are in Idea Factory." />
      <Suspense fallback={<ProfileSkeleton />}>
        <PersonalInformation />
      </Suspense>
    </>
  );
}

async function PersonalInformation() {
  const viewer = await requireViewer("/profile");
  const facts = [
    { label: "Member since", value: formatDate(viewer.joinedAt) },
    { label: "Access", value: viewer.isAdmin ? "Admin" : "Member" },
  ];

  return (
    <div className="space-y-5">
      <ProfilePanel title="Your details" description="How other people see you here.">
        <ProfileForm name={viewer.name} email={viewer.email} />
      </ProfilePanel>

      <ProfilePanel title="Account" description="When you joined and what you can do here.">
        <dl className="divide-y divide-line">
          {facts.map((fact) => (
            <div
              key={fact.label}
              className="flex items-baseline justify-between gap-4 px-5 py-3.5 text-sm sm:px-6"
            >
              <dt className="text-muted">{fact.label}</dt>
              <dd className="font-medium">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </ProfilePanel>
    </div>
  );
}
