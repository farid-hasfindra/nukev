import { ensureProfile, getMe } from "@/app/actions";
import ProfileEditor from "@/components/ProfileEditor";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

export default async function ProfilePage() {
  const { userId } = auth();
  if (!userId) redirect("/sign-in");

  await ensureProfile();
  const profile = await getMe();

  if (!profile) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#121212] text-white">
        Profile tidak ditemukan.
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#121212] flex flex-col items-center py-20 px-4 overflow-y-auto">
      <ProfileEditor profile={profile} />
    </div>
  );
}
